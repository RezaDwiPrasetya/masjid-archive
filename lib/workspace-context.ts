import { prisma } from "@/lib/prisma";

export type PlatformRole = "SUPER_ADMIN" | null;
export type WorkspaceRole = "OWNER" | "ADMIN" | "BENDAHARA";

export const WORKSPACE_ROLES: readonly WorkspaceRole[] = [
  "OWNER",
  "ADMIN",
  "BENDAHARA",
] as const;

export const RESERVED_WORKSPACE_SLUGS = new Set([
  "api",
  "app",
  "auth",
  "login",
  "logout",
  "signin",
  "signout",
  "signup",
  "register",
  "daftar",
  "dashboard",
  "unggah",
  "keuangan",
  "donatur",
  "pengeluaran",
  "cari",
  "laporan",
  "pengguna",
  "langganan",
  "pengaturan",
  "pending",
  "undang",
  "invite",
  "legal",
  "syarat",
  "privasi",
  "terms",
  "privacy",
  "admin",
  "superadmin",
  "platform",
  "billing",
  "payment",
  "payments",
  "webhook",
  "webhooks",
  "m",
  "www",
  "static",
  "public",
  "assets",
  "images",
  "demo",
  "default",
  "support",
  "help",
  "status",
  "health",
  "_next",
  "favicon",
  "manifest",
  "robots",
  "sitemap",
]);

export const WORKSPACE_SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])$/;

export function normalizeWorkspaceSlug(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
}

export function validateWorkspaceSlug(slug: string): {
  ok: boolean;
  slug: string;
  error?: string;
} {
  const normalized = slug.trim().toLowerCase();

  if (normalized.length < 3 || normalized.length > 50) {
    return {
      ok: false,
      slug: normalized,
      error: "Slug masjid harus terdiri dari 3 hingga 50 karakter.",
    };
  }

  if (!WORKSPACE_SLUG_REGEX.test(normalized)) {
    return {
      ok: false,
      slug: normalized,
      error:
        "Slug hanya boleh menggunakan huruf kecil (a-z), angka (0-9), dan tanda hubung (-), serta tidak boleh diawali/diakhiri tanda hubung.",
    };
  }

  if (normalized.includes("--")) {
    return {
      ok: false,
      slug: normalized,
      error: "Slug tidak boleh mengandung tanda hubung ganda (--).",
    };
  }

  if (RESERVED_WORKSPACE_SLUGS.has(normalized)) {
    return {
      ok: false,
      slug: normalized,
      error: `Slug "${normalized}" dicadangkan oleh sistem dan tidak dapat digunakan.`,
    };
  }

  return { ok: true, slug: normalized };
}

export function normalizeWorkspaceRole(role: string | null | undefined): WorkspaceRole | null {
  const upper = role?.trim().toUpperCase();
  if (upper === "OWNER" || upper === "ADMIN" || upper === "BENDAHARA") {
    return upper;
  }
  return null;
}

export function normalizePlatformRole(role: string | null | undefined): PlatformRole {
  return role?.trim().toUpperCase() === "SUPER_ADMIN" ? "SUPER_ADMIN" : null;
}

export function isWorkspaceOwnerRole(role: string | null | undefined): boolean {
  return normalizeWorkspaceRole(role) === "OWNER";
}

export function isWorkspaceAdminRole(role: string | null | undefined): boolean {
  const normalized = normalizeWorkspaceRole(role);
  return normalized === "OWNER" || normalized === "ADMIN";
}

export function isWorkspaceStaffRole(role: string | null | undefined): boolean {
  return normalizeWorkspaceRole(role) !== null;
}

export interface SessionLike {
  user?: {
    id?: string | null;
    email?: string | null;
    role?: string | null;
    platformRole?: string | null;
  } | null;
}

export function isPlatformSuperAdmin(session: SessionLike | null | undefined): boolean {
  return normalizePlatformRole(session?.user?.platformRole) === "SUPER_ADMIN";
}

export interface PublicWorkspaceProfile {
  id: string;
  slug: string;
  name: string;
  legalTitle: string | null;
  address: string | null;
  city: string | null;
  chairpersonName: string | null;
  logoUrl: string | null;
  bankAccounts: unknown;
  qrisImageUrl: string | null;
  showDonorNamesPublicly: boolean;
  isPublicPortalEnabled: boolean;
  isDemo: boolean;
  status: string;
}

/**
 * Resolusi workspace publik berdasarkan slug untuk rute /m/[slug] & API publik.
 * Mengembalikan null bila slug tidak ditemukan, nonaktif, atau portal publik dimatikan.
 */
export async function resolvePublicWorkspace(
  slug: string | null | undefined
): Promise<PublicWorkspaceProfile | null> {
  if (!slug) return null;
  const normalized = slug.trim().toLowerCase();
  if (!normalized || normalized.length > 50) return null;

  const workspace = await prisma.workspace.findUnique({
    where: { slug: normalized },
    select: {
      id: true,
      slug: true,
      name: true,
      legalTitle: true,
      address: true,
      city: true,
      chairpersonName: true,
      logoUrl: true,
      bankAccounts: true,
      qrisImageUrl: true,
      showDonorNamesPublicly: true,
      isPublicPortalEnabled: true,
      isDemo: true,
      status: true,
    },
  });

  if (!workspace) return null;
  if (workspace.status !== "ACTIVE" || !workspace.isPublicPortalEnabled) {
    return null;
  }

  return workspace;
}

export interface WorkspaceContext {
  userId: string;
  platformRole: PlatformRole;
  workspaceId: string;
  workspaceSlug: string;
  workspaceName: string;
  workspaceStatus: string;
  isDemo: boolean;
  showDonorNamesPublicly: boolean;
  isPublicPortalEnabled: boolean;
  role: WorkspaceRole;
}

export type WorkspaceAuthResult =
  | { ok: true; context: WorkspaceContext }
  | { ok: false; status: 401 | 403; error: string };

/**
 * Mengambil workspace aktif milik user langsung dari database (fail-closed).
 * Jika targetWorkspaceId diberikan, user wajib benar-benar terdaftar sebagai anggota workspace tersebut.
 */
export async function resolveUserActiveWorkspace(
  userId: string,
  targetWorkspaceId?: string | null
): Promise<WorkspaceContext | null> {
  if (!userId) return null;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      platformRole: true,
      activeWorkspaceId: true,
      memberships: {
        where: {
          workspace: { status: "ACTIVE" },
        },
        orderBy: { joinedAt: "asc" },
        select: {
          role: true,
          workspaceId: true,
          workspace: {
            select: {
              id: true,
              slug: true,
              name: true,
              status: true,
              isDemo: true,
              showDonorNamesPublicly: true,
              isPublicPortalEnabled: true,
            },
          },
        },
      },
    },
  });

  if (!user || user.memberships.length === 0) return null;

  let selected = targetWorkspaceId
    ? user.memberships.find((m) => m.workspaceId === targetWorkspaceId)
    : undefined;

  if (targetWorkspaceId && !selected) {
    // Fail-closed: jangan diam-diam fallback ke masjid lain jika target spesifik ditolak
    return null;
  }

  if (!selected && user.activeWorkspaceId) {
    selected = user.memberships.find(
      (m) => m.workspaceId === user.activeWorkspaceId
    );
  }

  if (!selected) {
    selected = user.memberships[0];
  }

  const normalizedRole = normalizeWorkspaceRole(selected.role);
  if (!normalizedRole) return null;

  return {
    userId: user.id,
    platformRole: normalizePlatformRole(user.platformRole),
    workspaceId: selected.workspace.id,
    workspaceSlug: selected.workspace.slug,
    workspaceName: selected.workspace.name,
    workspaceStatus: selected.workspace.status,
    isDemo: selected.workspace.isDemo,
    showDonorNamesPublicly: selected.workspace.showDonorNamesPublicly,
    isPublicPortalEnabled: selected.workspace.isPublicPortalEnabled,
    role: normalizedRole,
  };
}

async function requireWorkspaceRoles({
  session,
  allowedRoles,
  forbiddenMessage,
  targetWorkspaceId,
}: {
  session: SessionLike | null | undefined;
  allowedRoles: readonly WorkspaceRole[];
  forbiddenMessage: string;
  targetWorkspaceId?: string | null;
}): Promise<WorkspaceAuthResult> {
  const userId = session?.user?.id;
  if (!userId) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  const context = await resolveUserActiveWorkspace(userId, targetWorkspaceId);
  if (!context) {
    return {
      ok: false,
      status: 403,
      error: "Forbidden: Anda tidak memiliki akses ke workspace masjid aktif ini.",
    };
  }

  if (!allowedRoles.includes(context.role)) {
    return { ok: false, status: 403, error: forbiddenMessage };
  }

  return { ok: true, context };
}

export async function requireWorkspaceMember(
  session: SessionLike | null | undefined,
  targetWorkspaceId?: string | null
): Promise<WorkspaceAuthResult> {
  return requireWorkspaceRoles({
    session,
    allowedRoles: ["OWNER", "ADMIN", "BENDAHARA"],
    forbiddenMessage:
      "Forbidden: Hanya pengurus terdaftar yang dapat mengakses workspace masjid ini.",
    targetWorkspaceId,
  });
}

export async function requireWorkspaceStaff(
  session: SessionLike | null | undefined,
  targetWorkspaceId?: string | null
): Promise<WorkspaceAuthResult> {
  return requireWorkspaceRoles({
    session,
    allowedRoles: ["OWNER", "ADMIN", "BENDAHARA"],
    forbiddenMessage:
      "Forbidden: Hanya staf DKM (Owner, Admin, atau Bendahara) yang dapat melakukan tindakan ini.",
    targetWorkspaceId,
  });
}

export async function requireWorkspaceAdmin(
  session: SessionLike | null | undefined,
  targetWorkspaceId?: string | null
): Promise<WorkspaceAuthResult> {
  return requireWorkspaceRoles({
    session,
    allowedRoles: ["OWNER", "ADMIN"],
    forbiddenMessage:
      "Forbidden: Hanya Owner atau Admin DKM yang dapat melakukan tindakan ini.",
    targetWorkspaceId,
  });
}

export async function requireWorkspaceOwner(
  session: SessionLike | null | undefined,
  targetWorkspaceId?: string | null
): Promise<WorkspaceAuthResult> {
  return requireWorkspaceRoles({
    session,
    allowedRoles: ["OWNER"],
    forbiddenMessage:
      "Forbidden: Hanya Owner DKM yang dapat melakukan tindakan ini.",
    targetWorkspaceId,
  });
}

export const DEFAULT_PUBLIC_WORKSPACE_SLUG =
  process.env.DEFAULT_WORKSPACE_SLUG?.trim().toLowerCase() || "masjid-al-luqman";

export type PublicApiWorkspaceResult =
  | { ok: true; workspace: PublicWorkspaceProfile }
  | { ok: false; status: 404; error: string };

/**
 * Resolusi workspace untuk API publik (tanpa login).
 * Jika query param `slug` atau `workspaceSlug` diberikan, pencocokan bersifat ketat
 * (404 jika tidak ditemukan/hidden/suspended, tidak pernah fallback ke tenant lain).
 * Jika tidak diberikan (kompatibilitas UI pra-M3), hanya mengarah ke DEFAULT_PUBLIC_WORKSPACE_SLUG.
 */
export async function resolvePublicApiWorkspace(
  request: Request
): Promise<PublicApiWorkspaceResult> {
  const { searchParams } = new URL(request.url);
  const explicitSlug =
    searchParams.get("slug")?.trim() ||
    searchParams.get("workspaceSlug")?.trim() ||
    null;

  const targetSlug = explicitSlug || DEFAULT_PUBLIC_WORKSPACE_SLUG;
  const workspace = await resolvePublicWorkspace(targetSlug);

  if (!workspace) {
    return {
      ok: false,
      status: 404,
      error: "Portal masjid tidak ditemukan atau sedang tidak aktif.",
    };
  }

  return { ok: true, workspace };
}

export type ApiReadWorkspaceResult =
  | {
      ok: true;
      workspace: PublicWorkspaceProfile;
      isStaffViewer: boolean;
      role: WorkspaceRole | null;
      userId: string | null;
    }
  | { ok: false; status: 404; error: string };

/**
 * Resolusi workspace untuk endpoint baca [id] yang dipakai publik maupun staf.
 * - Jika ada `?slug=`: resolusi publik ketat; user yang login hanya dianggap staf
 *   jika benar-benar anggota workspace slug tersebut.
 * - Jika tidak ada `?slug=` dan user login sebagai staf: gunakan active workspace staf.
 * - Selain itu: gunakan DEFAULT_PUBLIC_WORKSPACE_SLUG (publik, isVerified=true).
 */
export async function resolveApiReadWorkspace(
  request: Request,
  session: SessionLike | null | undefined
): Promise<ApiReadWorkspaceResult> {
  const { searchParams } = new URL(request.url);
  const explicitSlug =
    searchParams.get("slug")?.trim() ||
    searchParams.get("workspaceSlug")?.trim() ||
    null;

  if (explicitSlug) {
    const publicRes = await resolvePublicApiWorkspace(request);
    if (!publicRes.ok) return publicRes;

    let isStaffViewer = false;
    let role: WorkspaceRole | null = null;
    const userId = session?.user?.id ?? null;

    if (userId) {
      const memberCtx = await resolveUserActiveWorkspace(
        userId,
        publicRes.workspace.id
      );
      if (memberCtx) {
        isStaffViewer = true;
        role = memberCtx.role;
      }
    }

    return {
      ok: true,
      workspace: publicRes.workspace,
      isStaffViewer,
      role,
      userId,
    };
  }

  if (session?.user?.id) {
    const memberCtx = await resolveUserActiveWorkspace(session.user.id);
    if (memberCtx) {
      const ws = await prisma.workspace.findUnique({
        where: { id: memberCtx.workspaceId },
        select: {
          id: true,
          slug: true,
          name: true,
          legalTitle: true,
          address: true,
          city: true,
          chairpersonName: true,
          logoUrl: true,
          bankAccounts: true,
          qrisImageUrl: true,
          showDonorNamesPublicly: true,
          isPublicPortalEnabled: true,
          isDemo: true,
          status: true,
        },
      });
      if (ws) {
        return {
          ok: true,
          workspace: ws,
          isStaffViewer: true,
          role: memberCtx.role,
          userId: memberCtx.userId,
        };
      }
    }
  }

  const fallbackRes = await resolvePublicApiWorkspace(request);
  if (!fallbackRes.ok) return fallbackRes;

  return {
    ok: true,
    workspace: fallbackRes.workspace,
    isStaffViewer: false,
    role: null,
    userId: session?.user?.id ?? null,
  };
}

/**
 * Mengambil ID workspace default untuk kompatibilitas halaman pra-M3.
 */
export async function getDefaultWorkspaceId(): Promise<string> {
  const ws = await prisma.workspace.findUnique({
    where: { slug: DEFAULT_PUBLIC_WORKSPACE_SLUG },
    select: { id: true },
  });
  if (!ws) {
    throw new Error(
      `Workspace default "${DEFAULT_PUBLIC_WORKSPACE_SLUG}" belum tersedia di database.`
    );
  }
  return ws.id;
}

/**
 * Menyamarkan nama donatur untuk tampilan/API publik jika masjid menonaktifkan
 * visibilitas nama donatur.
 */
export function maskDonorNameIfPrivate(
  name: string | null | undefined,
  showDonorNamesPublicly: boolean
): string | null {
  if (!name) return null;
  if (showDonorNamesPublicly) return name;
  return "Hamba Allah";
}

/**
 * Menghitung batas tanggal terlama (UTC) untuk arsip publik Starter.
 * Contoh: publicArchiveMonths = 3 pada Desember 2026 -> 1 Oktober 2026 UTC.
 */
export function getPublicArchiveCutoffDate(
  publicArchiveMonths: number | null,
  now = new Date()
): Date | null {
  if (publicArchiveMonths === null || publicArchiveMonths <= 0) {
    return null;
  }
  return new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth() - (publicArchiveMonths - 1),
      1,
      0,
      0,
      0,
      0
    )
  );
}
