import { Suspense } from "react";
import { SuperAdminWorkspacesClient } from "@/components/superadmin/workspaces-client";

export const metadata = {
  title: "Direktori Masjid",
};

export default function SuperAdminMasjidPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-[#404c44]">Memuat...</div>}>
      <SuperAdminWorkspacesClient />
    </Suspense>
  );
}
