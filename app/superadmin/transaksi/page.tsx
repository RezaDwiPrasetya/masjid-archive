import { Suspense } from "react";
import { SuperAdminTransactionsClient } from "@/components/superadmin/transactions-client";

export const metadata = {
  title: "Transaksi & Webhook",
};

export default function SuperAdminTransaksiPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-[#404c44]">Memuat...</div>}>
      <SuperAdminTransactionsClient />
    </Suspense>
  );
}
