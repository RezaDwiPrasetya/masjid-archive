import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireWorkspaceAdmin } from "@/lib/workspace-context";
import { getWorkspaceEntitlement } from "@/lib/subscription";
import { parseBankAccounts } from "@/lib/workspace-profile";
import { AppShell } from "@/components/app-shell";
import { WorkspaceSettingsClient } from "@/components/workspace-settings-client";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Pengaturan Masjid | Masjid Archive",
  description:
    "Kelola identitas kop laporan, rekening resmi infaq, kode QRIS, dan pengaturan portal publik masjid.",
};

export default async function PengaturanPage() {
  const session = await getServerSession(authOptions);
  const authRes = await requireWorkspaceAdmin(session);

  if (!authRes.ok) {
    if (authRes.status === 401) {
      redirect("/login?callbackUrl=/pengaturan");
    }
    redirect("/?error=forbidden");
  }

  const { workspaceId, role } = authRes.context;
  const [workspace, entitlement] = await Promise.all([
    prisma.workspace.findUnique({
      where: { id: workspaceId },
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
    }),
    getWorkspaceEntitlement(workspaceId),
  ]);

  if (!workspace) {
    redirect("/dashboard");
  }

  return (
    <AppShell active="/pengaturan">
      <WorkspaceSettingsClient
        initialWorkspace={{
          ...workspace,
          bankAccounts: parseBankAccounts(workspace.bankAccounts),
        }}
        hasProAccess={entitlement.hasProAccess}
        planCode={entitlement.planCode}
        role={role}
      />
    </AppShell>
  );
}
