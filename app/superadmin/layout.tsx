import { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { requirePlatformSuperAdmin } from "@/lib/super-admin";
import { isMidtransProduction } from "@/lib/midtrans";
import { SuperAdminShell } from "@/components/superadmin/superadmin-shell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "Root Control Plane | Masjid Archive",
    template: "%s | Masjid Archive Root",
  },
  description: "Panel kendali platform multi-tenant khusus tim pengembang Masjid Archive.",
};

export default async function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);
  const authRes = await requirePlatformSuperAdmin(session);

  if (!authRes.ok) {
    if (authRes.status === 401) {
      redirect("/login?callbackUrl=/superadmin");
    }
    redirect("/?error=forbidden");
  }

  return (
    <SuperAdminShell
      adminEmail={authRes.context.email}
      adminName={authRes.context.name}
      isEnvBootstrap={authRes.context.isEnvBootstrap}
      midtransProduction={isMidtransProduction()}
    >
      {children}
    </SuperAdminShell>
  );
}
