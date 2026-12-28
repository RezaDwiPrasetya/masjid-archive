import { Suspense } from "react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { resolveUserActiveWorkspace } from "@/lib/workspace-context";
import { SubscriptionClient } from "@/components/billing/subscription-client";
import { getMidtransSnapScriptUrl, isMidtransProduction } from "@/lib/midtrans";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Langganan",
};

export default async function LanggananPage() {
  const session = await getServerSession(authOptions);
  const ctx = session?.user?.id
    ? await resolveUserActiveWorkspace(session.user.id)
    : null;
  const allowSandboxPanel =
    process.env.NODE_ENV !== "production" &&
    !isMidtransProduction() &&
    Boolean(ctx?.isDemo);

  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Memuat halaman langganan...</div>}>
      <SubscriptionClient
        midtransClientKey={process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY || ""}
        snapScriptUrl={getMidtransSnapScriptUrl()}
        isSandbox={allowSandboxPanel}
      />
    </Suspense>
  );
}
