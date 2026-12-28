"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  CreditCard,
  Download,
  Loader2,
  RefreshCw,
  Search,
} from "lucide-react";
import { Input } from "@/components/ui/input";

interface OrderRow {
  id: string;
  orderId: string;
  planCode: string;
  grossAmount: number;
  status: string;
  midtransStatus: string | null;
  paymentType: string | null;
  paidAt: string | null;
  createdAt: string;
  workspace: { id: string; slug: string; name: string; isDemo: boolean };
  createdBy: { name: string | null; email: string | null };
}

interface PaymentEventRow {
  id: string;
  eventKey: string;
  source: string;
  midtransStatus: string;
  rawPayload: unknown;
  processedAt: string;
  billingOrder: {
    orderId: string;
    subscription: { workspace: { name: string; slug: string } };
  };
}

function fmtRupiah(n: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(n);
}

export function SuperAdminTransactionsClient() {
  const searchParams = useSearchParams();
  const [orders, setOrders] = React.useState<OrderRow[]>([]);
  const [events, setEvents] = React.useState<PaymentEventRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [q, setQ] = React.useState("");
  const [status, setStatus] = React.useState(searchParams.get("status") || "ALL");
  const [plan, setPlan] = React.useState("ALL");
  const [syncingId, setSyncingId] = React.useState<string | null>(null);
  const [banner, setBanner] = React.useState<string | null>(null);
  const [expandedEventId, setExpandedEventId] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (status !== "ALL") params.set("status", status);
    if (plan !== "ALL") params.set("plan", plan);
    const res = await fetch(`/api/superadmin/transactions?${params.toString()}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const json = await res.json();
      setOrders(Array.isArray(json.orders) ? json.orders : []);
      setEvents(Array.isArray(json.events) ? json.events : []);
    }
    setLoading(false);
  }, [q, status, plan]);

  React.useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (status !== "ALL") params.set("status", status);
    if (plan !== "ALL") params.set("plan", plan);
    fetch(`/api/superadmin/transactions?${params.toString()}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json) return;
        setOrders(Array.isArray(json.orders) ? json.orders : []);
        setEvents(Array.isArray(json.events) ? json.events : []);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [q, status, plan]);

  const handleSync = async (orderId: string) => {
    setSyncingId(orderId);
    setBanner(null);
    try {
      const res = await fetch(`/api/superadmin/transactions/${encodeURIComponent(orderId)}/sync`, {
        method: "POST",
      });
      const json = await res.json();
      setBanner(
        res.ok
          ? `Order ${orderId}: ${json.outcome || json.orderStatus || "tersinkron"}.`
          : json.error || "Gagal sinkronisasi."
      );
      await load();
    } finally {
      setSyncingId(null);
    }
  };

  const csvParams = new URLSearchParams({ format: "csv" });
  if (q.trim()) csvParams.set("q", q.trim());
  if (status !== "ALL") csvParams.set("status", status);
  if (plan !== "ALL") csvParams.set("plan", plan);

  return (
    <div className="space-y-6">
      <section className="rounded-3xl bg-[#0e3824] text-white p-6 sm:p-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#c2eed0]">
            <CreditCard size={14} />
            <span>Billing &amp; Rekonsiliasi</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Transaksi &amp; Webhook Midtrans
          </h1>
          <p className="text-xs sm:text-sm text-[#c2eed0]/85">
            Pantau semua tagihan langganan lintas masjid, sinkronkan status, dan periksa payload webhook.
          </p>
        </div>
        <a
          href={`/api/superadmin/transactions?${csvParams.toString()}`}
          download
          className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-white text-[#0e3824] text-xs font-bold hover:bg-[#edf2eb] shrink-0"
        >
          <Download size={14} />
          Ekspor CSV
        </a>
      </section>

      {banner && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 size={15} />
          <span>{banner}</span>
        </div>
      )}

      <div className="rounded-2xl border border-[#d0dbd2] bg-white p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-6 relative">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#404c44]" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari order ID, nama masjid, atau email..."
            className="pl-10 h-10 rounded-xl border-[#d0dbd2]"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="sm:col-span-3 h-10 rounded-xl border border-[#d0dbd2] bg-white px-3 text-xs font-semibold"
        >
          <option value="ALL">Semua Status</option>
          <option value="PAID">PAID</option>
          <option value="PENDING">PENDING</option>
          <option value="FAILED">FAILED</option>
          <option value="CANCELLED">CANCELLED</option>
          <option value="EXPIRED">EXPIRED</option>
          <option value="REFUNDED">REFUNDED</option>
        </select>
        <select
          value={plan}
          onChange={(e) => setPlan(e.target.value)}
          className="sm:col-span-3 h-10 rounded-xl border border-[#d0dbd2] bg-white px-3 text-xs font-semibold"
        >
          <option value="ALL">Semua Paket</option>
          <option value="PRO_YEARLY">PRO_YEARLY</option>
          <option value="PRO_MONTHLY">PRO_MONTHLY</option>
        </select>
      </div>

      <div className="rounded-2xl border border-[#d0dbd2] bg-white overflow-hidden">
        {loading ? (
          <div className="p-12 flex items-center justify-center gap-2 text-sm text-[#404c44]">
            <Loader2 size={16} className="animate-spin text-[#0e3824]" />
            <span>Memuat transaksi...</span>
          </div>
        ) : orders.length === 0 ? (
          <div className="p-12 text-center text-sm text-[#404c44]">
            Belum ada transaksi yang sesuai filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f8faf6] border-b border-[#d0dbd2] text-[11px] font-bold uppercase tracking-wider text-[#404c44]">
                <tr>
                  <th className="px-5 py-3">Order ID</th>
                  <th className="px-4 py-3">Masjid</th>
                  <th className="px-4 py-3">Paket</th>
                  <th className="px-4 py-3">Nominal</th>
                  <th className="px-4 py-3">Metode</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf2eb]">
                {orders.map((o) => (
                  <tr key={o.orderId} className="hover:bg-[#f8faf6]/70">
                    <td className="px-5 py-3">
                      <div className="font-mono font-bold text-[11px]">{o.orderId}</div>
                      <div className="text-[11px] text-[#404c44]">
                        {new Date(o.paidAt || o.createdAt).toLocaleString("id-ID")}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/superadmin/masjid/${o.workspace.id}`}
                        className="font-bold text-[#0e3824] hover:underline"
                      >
                        {o.workspace.name}
                      </Link>
                      <div className="text-[11px] text-[#404c44]">{o.createdBy.email}</div>
                    </td>
                    <td className="px-4 py-3 font-semibold">{o.planCode}</td>
                    <td className="px-4 py-3 font-bold tabular-nums">{fmtRupiah(o.grossAmount)}</td>
                    <td className="px-4 py-3 uppercase text-[#404c44]">{o.paymentType || "-"}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          o.status === "PAID"
                            ? "bg-emerald-100 text-emerald-800"
                            : o.status === "PENDING"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {o.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        disabled={syncingId === o.orderId}
                        onClick={() => handleSync(o.orderId)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#0e3824] hover:underline cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw
                          size={12}
                          className={syncingId === o.orderId ? "animate-spin" : ""}
                        />
                        Sync
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Webhook Inspector */}
      <section className="rounded-2xl border border-[#d0dbd2] bg-white p-5 space-y-3">
        <h2 className="text-base font-bold text-[#111a14]">
          Log Event Webhook Midtrans Terbaru ({events.length})
        </h2>
        {events.length === 0 ? (
          <p className="text-xs text-[#404c44]">Belum ada webhook tercatat.</p>
        ) : (
          <div className="divide-y divide-[#edf2eb] text-xs">
            {events.map((ev) => (
              <div key={ev.id} className="py-2.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="space-x-2">
                    <span className="font-mono font-bold text-[#0e3824]">
                      {ev.billingOrder.orderId}
                    </span>
                    <span className="rounded-full bg-[#edf2eb] px-2 py-0.5 text-[10px] font-bold">
                      {ev.source}
                    </span>
                    <span className="font-semibold">{ev.midtransStatus}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedEventId(expandedEventId === ev.id ? null : ev.id)
                    }
                    className="text-[11px] font-bold text-[#0e3824] hover:underline cursor-pointer"
                  >
                    {expandedEventId === ev.id ? "Tutup JSON" : "Lihat JSON"}
                  </button>
                </div>
                {expandedEventId === ev.id && (
                  <pre className="text-[11px] bg-[#f8faf6] border border-[#edf2eb] rounded-lg p-3 overflow-x-auto text-[#404c44]">
                    {JSON.stringify(ev.rawPayload, null, 2)}
                  </pre>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
