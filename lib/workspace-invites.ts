import crypto from "node:crypto";

export const INVITE_EXPIRY_DAYS = 7;

export function generateInviteToken(): string {
  return crypto.randomBytes(24).toString("base64url");
}

export function hashInviteToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken.trim()).digest("hex");
}

export function getInviteBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "") ||
    process.env.NEXTAUTH_URL?.trim().replace(/\/$/, "") ||
    "http://localhost:3000"
  );
}

export function buildInviteUrl(rawToken: string, origin?: string): string {
  const base = (origin || getInviteBaseUrl()).replace(/\/$/, "");
  return `${base}/undang/${encodeURIComponent(rawToken)}`;
}

export function buildWhatsAppInviteUrl(params: {
  mosqueName: string;
  role: "ADMIN" | "BENDAHARA";
  inviteUrl: string;
  inviterName?: string | null;
}): string {
  const roleLabel = params.role === "ADMIN" ? "Admin DKM" : "Bendahara";
  const from = params.inviterName ? ` oleh ${params.inviterName}` : "";
  const message =
    `Assalamu'alaikum. Anda diundang${from} menjadi ${roleLabel} di ${params.mosqueName} pada aplikasi Masjid Archive.\n\n` +
    `Buka tautan berikut untuk bergabung (berlaku ${INVITE_EXPIRY_DAYS} hari, satu kali pakai):\n${params.inviteUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function isInviteUsable(params: {
  expiresAt: Date;
  acceptedAt: Date | null;
  workspaceStatus: string;
  now?: Date;
}): { ok: true } | { ok: false; reason: string; code: "INVITE_USED" | "INVITE_EXPIRED" | "WORKSPACE_INACTIVE" } {
  const now = params.now ?? new Date();
  if (params.acceptedAt) {
    return {
      ok: false,
      code: "INVITE_USED",
      reason: "Tautan undangan ini sudah pernah digunakan.",
    };
  }
  if (params.expiresAt.getTime() <= now.getTime()) {
    return {
      ok: false,
      code: "INVITE_EXPIRED",
      reason: "Tautan undangan ini sudah kedaluwarsa. Minta pengurus membuat undangan baru.",
    };
  }
  if (params.workspaceStatus !== "ACTIVE") {
    return {
      ok: false,
      code: "WORKSPACE_INACTIVE",
      reason: "Workspace masjid sedang tidak aktif.",
    };
  }
  return { ok: true };
}
