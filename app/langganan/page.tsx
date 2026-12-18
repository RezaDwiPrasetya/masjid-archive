import { Suspense } from "react";
import { SubscriptionClient } from "@/components/billing/subscription-client";
import { getMidtransSnapScriptUrl, isMidtransProduction } from "@/lib/midtrans";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Masjid Archive | Langganan",
};

export default function LanggananPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Memuat halaman langganan...</div>}>
      <SubscriptionClient
        midtransClientKey={process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY || ""}
        snapScriptUrl={getMidtransSnapScriptUrl()}
        isSandbox={!isMidtransProduction()}
      />
    </Suspense>
  );
}
