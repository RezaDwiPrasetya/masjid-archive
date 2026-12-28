import { SuperAdminWorkspaceDetailClient } from "@/components/superadmin/workspace-detail-client";

export const metadata = {
  title: "Detail Masjid",
};

export default async function SuperAdminMasjidDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SuperAdminWorkspaceDetailClient workspaceId={id} />;
}
