import { prisma } from "@/lib/prisma";
import {
  DEFAULT_PUBLIC_WORKSPACE_SLUG,
  resolveUserActiveWorkspace,
  type WorkspaceRole,
  type PublicWorkspaceProfile,
} from "@/lib/workspace-context";
import { safeGetServerSession } from "@/lib/auth";

export interface SwitcherWorkspaceItem {
  id: string;
  slug: string;
  name: string;
  role: WorkspaceRole;
}

const PUBLIC_WORKSPACE_SELECT = {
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
} as const;

export async function getActiveOrDefaultWorkspace(): Promise<{
  workspace: PublicWorkspaceProfile;
  isStaffViewer: boolean;
  role: WorkspaceRole | null;
  userId: string | null;
}> {
  const session = await safeGetServerSession();
  const userId = session?.user?.id ?? null;

  if (userId) {
    const memberCtx = await resolveUserActiveWorkspace(userId);
    if (memberCtx) {
      const ws = await prisma.workspace.findUnique({
        where: { id: memberCtx.workspaceId },
        select: PUBLIC_WORKSPACE_SELECT,
      });
      if (ws) {
        return {
          workspace: ws,
          isStaffViewer: true,
          role: memberCtx.role,
          userId,
        };
      }
    }
  }

  const defaultWs = await prisma.workspace.findUnique({
    where: { slug: DEFAULT_PUBLIC_WORKSPACE_SLUG },
    select: PUBLIC_WORKSPACE_SELECT,
  });

  if (!defaultWs) {
    throw new Error(
      `Workspace default "${DEFAULT_PUBLIC_WORKSPACE_SLUG}" belum tersedia di database.`
    );
  }

  return {
    workspace: defaultWs,
    isStaffViewer: false,
    role: null,
    userId,
  };
}

export async function getUserWorkspacesForSwitcher(
  userId: string | null | undefined
): Promise<SwitcherWorkspaceItem[]> {
  if (!userId) return [];

  const memberships = await prisma.workspaceMember.findMany({
    where: {
      userId,
      workspace: { status: "ACTIVE" },
    },
    orderBy: { joinedAt: "asc" },
    select: {
      role: true,
      workspace: {
        select: { id: true, slug: true, name: true },
      },
    },
  });

  return memberships
    .filter(
      (m): m is typeof m & { role: WorkspaceRole } =>
        m.role === "OWNER" || m.role === "ADMIN" || m.role === "BENDAHARA"
    )
    .map((m) => ({
      id: m.workspace.id,
      slug: m.workspace.slug,
      name: m.workspace.name,
      role: m.role,
    }));
}
