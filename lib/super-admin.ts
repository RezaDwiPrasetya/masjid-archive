import { prisma } from "@/lib/prisma";
import { normalizePlatformRole, type SessionLike } from "@/lib/workspace-context";

export function parsePlatformAdminEmails(raw?: string | null): Set<string> {
  const source = raw ?? process.env.PLATFORM_ADMIN_EMAILS ?? "";
  const set = new Set<string>();
  for (const part of source.split(",")) {
    const cleaned = part.trim().toLowerCase();
    if (cleaned.includes("@")) {
      set.add(cleaned);
    }
  }
  return set;
}

export function isEmailInPlatformAdminAllowlist(
  email: string | null | undefined,
  rawAllowlist?: string | null
): boolean {
  if (!email) return false;
  return parsePlatformAdminEmails(rawAllowlist).has(email.trim().toLowerCase());
}

export interface PlatformAdminUserRecord {
  id: string;
  email: string | null;
  name: string | null;
  platformRole: string | null;
  emailVerified: Date | null;
  hasGoogleAccount: boolean;
}

export function computeIsPlatformSuperAdmin(
  record: PlatformAdminUserRecord | null | undefined,
  rawAllowlist?: string | null
): { isSuperAdmin: boolean; isEnvBootstrap: boolean } {
  if (!record) return { isSuperAdmin: false, isEnvBootstrap: false };

  const hasVerifiedEmail = Boolean(record.emailVerified || record.hasGoogleAccount);
  const isEnvBootstrap =
    hasVerifiedEmail && isEmailInPlatformAdminAllowlist(record.email, rawAllowlist);
  const hasDbRole = normalizePlatformRole(record.platformRole) === "SUPER_ADMIN";

  return {
    isSuperAdmin: isEnvBootstrap || hasDbRole,
    isEnvBootstrap,
  };
}

export interface SuperAdminContext {
  userId: string;
  email: string | null;
  name: string | null;
  isEnvBootstrap: boolean;
}

export type SuperAdminAuthResult =
  | { ok: true; context: SuperAdminContext }
  | { ok: false; status: 401 | 403; error: string };

/**
 * Validasi SUPER_ADMIN fail-closed langsung ke database (tidak hanya percaya cookie JWT).
 * Mengizinkan user dengan platformRole = "SUPER_ADMIN" ATAU email terverifikasi
 * (emailVerified atau Google OAuth) yang cocok persis di env PLATFORM_ADMIN_EMAILS.
 */
export async function requirePlatformSuperAdmin(
  session: SessionLike | null | undefined
): Promise<SuperAdminAuthResult> {
  const userId = session?.user?.id;
  if (!userId) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      platformRole: true,
      emailVerified: true,
      accounts: {
        where: { provider: "google" },
        select: { id: true },
        take: 1,
      },
    },
  });

  if (!user) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  const check = computeIsPlatformSuperAdmin({
    id: user.id,
    email: user.email,
    name: user.name,
    platformRole: user.platformRole,
    emailVerified: user.emailVerified,
    hasGoogleAccount: user.accounts.length > 0,
  });

  if (!check.isSuperAdmin) {
    return {
      ok: false,
      status: 403,
      error: "Forbidden: Halaman ini khusus Administrator Platform (SUPER_ADMIN).",
    };
  }

  return {
    ok: true,
    context: {
      userId: user.id,
      email: user.email,
      name: user.name,
      isEnvBootstrap: check.isEnvBootstrap,
    },
  };
}

export function sanitizeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? "" : String(value);
  // Cegah formula injection di Excel/Sheets
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}
