import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { sendOtpEmail } from "@/lib/email";

export const OTP_EXPIRY_MINUTES = 10;
export const OTP_COOLDOWN_SECONDS = 60;
export const OTP_MAX_REQUESTS_PER_WINDOW = 5;
export const OTP_RATE_WINDOW_MINUTES = 15;
export const OTP_MAX_VERIFY_ATTEMPTS = 5;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(raw: string | null | undefined): string {
  return (raw || "").trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return email.length >= 5 && email.length <= 254 && EMAIL_REGEX.test(email);
}

function getOtpPepper(): string {
  return (
    process.env.OTP_PEPPER?.trim() ||
    process.env.NEXTAUTH_SECRET?.trim() ||
    "masjid-archive-dev-otp-pepper"
  );
}

export function otpIdentifierFor(email: string): string {
  return `otp:${normalizeEmail(email)}`;
}

export function generateOtpCode(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

export function hashOtpCode(email: string, code: string): string {
  return crypto
    .createHmac("sha256", getOtpPepper())
    .update(`${normalizeEmail(email)}:${code.trim()}`)
    .digest("hex");
}

function safeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}

export type RequestOtpResult =
  | {
      ok: true;
      email: string;
      delivered: boolean;
      expiresMinutes: number;
      skippedReason?: string;
    }
  | {
      ok: false;
      status: 400 | 429 | 500;
      code: "INVALID_EMAIL" | "OTP_COOLDOWN" | "OTP_RATE_LIMIT" | "EMAIL_FAILED";
      error: string;
      retryAfterSeconds?: number;
    };

export async function requestEmailOtp(
  rawEmail: string,
  options?: {
    skipEmailSend?: boolean;
    customCode?: string;
  }
): Promise<RequestOtpResult> {
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_EMAIL",
      error: "Format alamat email tidak valid.",
    };
  }

  const now = new Date();
  const windowStart = new Date(now.getTime() - OTP_RATE_WINDOW_MINUTES * 60 * 1000);

  const recentRequests = await prisma.auditLog.findMany({
    where: {
      action: "OTP_REQUESTED",
      entityType: "EmailOtp",
      entityId: email,
      createdAt: { gte: windowStart },
    },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });

  if (recentRequests.length > 0) {
    const elapsedSec = Math.floor(
      (now.getTime() - recentRequests[0].createdAt.getTime()) / 1000
    );
    if (elapsedSec < OTP_COOLDOWN_SECONDS) {
      const wait = OTP_COOLDOWN_SECONDS - elapsedSec;
      return {
        ok: false,
        status: 429,
        code: "OTP_COOLDOWN",
        error: `Tunggu ${wait} detik sebelum meminta kode baru.`,
        retryAfterSeconds: wait,
      };
    }
  }

  if (recentRequests.length >= OTP_MAX_REQUESTS_PER_WINDOW) {
    return {
      ok: false,
      status: 429,
      code: "OTP_RATE_LIMIT",
      error: `Terlalu banyak permintaan kode OTP. Coba lagi dalam ${OTP_RATE_WINDOW_MINUTES} menit.`,
    };
  }

  const code = options?.customCode ?? generateOtpCode();
  const tokenHash = hashOtpCode(email, code);
  const identifier = otpIdentifierFor(email);
  const expires = new Date(now.getTime() + OTP_EXPIRY_MINUTES * 60 * 1000);

  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { identifier } }),
    prisma.verificationToken.create({
      data: { identifier, token: tokenHash, expires },
    }),
    prisma.auditLog.create({
      data: {
        action: "OTP_REQUESTED",
        entityType: "EmailOtp",
        entityId: email,
        metadata: { expiresAt: expires.toISOString() },
      },
    }),
  ]);

  let delivered = false;
  let skippedReason: string | undefined;

  if (!options?.skipEmailSend) {
    const sendRes = await sendOtpEmail({
      to: email,
      code,
      expiresMinutes: OTP_EXPIRY_MINUTES,
    });
    if (!sendRes.ok) {
      return {
        ok: false,
        status: 500,
        code: "EMAIL_FAILED",
        error: "Gagal mengirim email kode OTP. Silakan coba lagi beberapa saat.",
      };
    }
    delivered = sendRes.delivered;
    skippedReason = sendRes.skippedReason;
    if (!delivered && process.env.NODE_ENV === "development") {
      console.info(`[DEV_OTP] ${email} -> ${code} (berlaku ${OTP_EXPIRY_MINUTES} menit)`);
    }
  }

  return {
    ok: true,
    email,
    delivered,
    expiresMinutes: OTP_EXPIRY_MINUTES,
    skippedReason,
  };
}

export type VerifyOtpResult =
  | {
      ok: true;
      user: {
        id: string;
        email: string | null;
        name: string | null;
        image: string | null;
      };
    }
  | {
      ok: false;
      code:
        | "INVALID_INPUT"
        | "OTP_NOT_FOUND"
        | "OTP_EXPIRED"
        | "OTP_TOO_MANY_ATTEMPTS"
        | "OTP_INVALID"
        | "OTP_ALREADY_USED";
      error: string;
    };

export async function verifyEmailOtp(
  rawEmail: string,
  rawCode: string
): Promise<VerifyOtpResult> {
  const email = normalizeEmail(rawEmail);
  const code = (rawCode || "").trim();

  if (!isValidEmail(email) || !/^\d{6}$/.test(code)) {
    return {
      ok: false,
      code: "INVALID_INPUT",
      error: "Email atau kode OTP 6 digit tidak valid.",
    };
  }

  const identifier = otpIdentifierFor(email);
  const record = await prisma.verificationToken.findFirst({
    where: { identifier },
  });

  if (!record) {
    return {
      ok: false,
      code: "OTP_NOT_FOUND",
      error: "Kode OTP tidak ditemukan. Silakan minta kode baru.",
    };
  }

  const now = new Date();
  if (record.expires.getTime() <= now.getTime()) {
    await prisma.verificationToken.deleteMany({ where: { identifier } });
    return {
      ok: false,
      code: "OTP_EXPIRED",
      error: "Kode OTP sudah kedaluwarsa. Silakan minta kode baru.",
    };
  }

  const issuedAtApprox = new Date(
    record.expires.getTime() - OTP_EXPIRY_MINUTES * 60 * 1000 - 5000
  );
  const failedCount = await prisma.auditLog.count({
    where: {
      action: "OTP_VERIFY_FAILED",
      entityType: "EmailOtp",
      entityId: email,
      createdAt: { gte: issuedAtApprox },
    },
  });

  if (failedCount >= OTP_MAX_VERIFY_ATTEMPTS) {
    await prisma.verificationToken.deleteMany({ where: { identifier } });
    return {
      ok: false,
      code: "OTP_TOO_MANY_ATTEMPTS",
      error: "Terlalu banyak percobaan salah. Silakan minta kode OTP baru.",
    };
  }

  const candidateHash = hashOtpCode(email, code);
  if (!safeHexEqual(candidateHash, record.token)) {
    await prisma.auditLog.create({
      data: {
        action: "OTP_VERIFY_FAILED",
        entityType: "EmailOtp",
        entityId: email,
        metadata: { attempt: failedCount + 1 },
      },
    });
    return {
      ok: false,
      code: "OTP_INVALID",
      error: "Kode OTP tidak sesuai. Periksa kembali email Anda.",
    };
  }

  // Konsumsi atomik satu kali pakai
  const consumed = await prisma.verificationToken.deleteMany({
    where: { identifier, token: record.token },
  });
  if (consumed.count !== 1) {
    return {
      ok: false,
      code: "OTP_ALREADY_USED",
      error: "Kode OTP sudah digunakan. Silakan minta kode baru.",
    };
  }

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, name: true, image: true, emailVerified: true },
  });

  const user = existing
    ? existing.emailVerified
      ? existing
      : await prisma.user.update({
          where: { id: existing.id },
          data: { emailVerified: now },
          select: { id: true, email: true, name: true, image: true },
        })
    : await prisma.user.create({
        data: {
          email,
          name: email.split("@")[0],
          emailVerified: now,
          role: null,
        },
        select: { id: true, email: true, name: true, image: true },
      });

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "OTP_VERIFIED",
      entityType: "EmailOtp",
      entityId: email,
    },
  });

  return {
    ok: true,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      image: user.image,
    },
  };
}
