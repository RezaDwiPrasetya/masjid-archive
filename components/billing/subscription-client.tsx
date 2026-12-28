"use client";

import * as React from "react";
import Script from "next/script";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  ShieldAlert,
  Sparkles,
  HardDrive,
  RefreshCw,
  CreditCard,
  XCircle,
  FlaskConical,
  ArrowRight,
  Lock,
  Users,
  FileText,
  QrCode,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { PageShell } from "@/components/page-shell";

declare global {
  interface Window {
    snap?: {
      pay: (
        token: string,
        callbacks?: {
          onSuccess?: (result: unknown) => void;
          onPending?: (result: unknown) => void;
          onError?: (result: unknown) => void;
          onClose?: () => void;
        }
      ) => void;
    };
  }
}

interface EntitlementData {
  planCode: "STARTER" | "PRO_MONTHLY" | "PRO_YEARLY";
  planName: string;
  effectiveStatus:
    | "STARTER"
    | "ACTIVE"
    | "PAST_DUE"
    | "CANCELLED"
    | "EXPIRED"
    | "SUSPENDED";
  hasProAccess: boolean;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  gracePeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  daysRemaining: number | null;
  aiQuota: {
    used: number;
    limit: number;
    remaining: number;
    limitType: "TOTAL" | "MONTHLY";
  };
  storageQuota: {
    usedBytes: number;
    limitBytes: number;
    remainingBytes: number;
  };
  planLimits?: {
    maxMembers: number;
    memberCount: number;
    maxReportsPerMonth: number | null;
    reportsThisMonth: number;
    publicArchiveMonths: number | null;
    showWatermark: boolean;
  };
  entitlements: {
    canExtractAi: boolean;
    canUploadMore: boolean;
    canCreateReport?: boolean;
    canAddMember?: boolean;
    canAutoCategorize: boolean;
    canManageTreasury: boolean;
    canExportYearly: boolean;
    showWatermark?: boolean;
  };
}

interface BillingOrderItem {
  orderId: string;
  planCode: string;
  grossAmount: number;
  status: string;
  midtransStatus: string | null;
  paymentType: string | null;
  snapToken: string | null;
  snapRedirectUrl: string | null;
  paidAt: string | null;
  createdAt: string;
}

const SOURCE_MESSAGES: Record<string, { title: string; desc: string }> = {
  "ai-limit": {
    title: "Kuota Percobaan AI Tulisan Tangan (4/4) Telah Habis",
    desc: "Upgrade ke Paket Pro DKM untuk mendapatkan kuota 50 ekstraksi AI/bulan. Impor Excel & PDF teks digital tetap gratis tanpa potong kuota.",
  },
  "storage-limit": {
    title: "Kapasitas Penyimpanan Starter (50 MB) Telah Penuh",
    desc: "Upgrade ke Paket Pro DKM untuk membuka ruang arsip 10 GB agar unggahan laporan mingguan tetap lancar.",
  },
  yearly: {
    title: "Ekspor Laporan Tahunan 12 Bulan Khusus Paket Pro DKM",
    desc: "Aktifkan Paket Pro untuk mencetak laporan pertanggungjawaban kas tahunan resmi (PDF A4 & Excel).",
  },
  treasury: {
    title: "Manajemen Mutasi Kas Tunai ↔ Bank Khusus Paket Pro DKM",
    desc: "Aktifkan Paket Pro untuk mencatat setor/tarik kas brankas ke rekening bank dan mengubah kanal transaksi.",
  },
  renewal: {
    title: "Perpanjang Paket Pro DKM Masjid Archive",
    desc: "Lakukan perpanjangan manual via QRIS atau Transfer Virtual Account Bank agar fitur Pro tetap aktif tanpa jeda.",
  },
};

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(amount);
}

function formatDate(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

const STATUS_BADGE: Record<
  EntitlementData["effectiveStatus"],
  { label: string; className: string; desc: string }
> = {
  STARTER: {
    label: "Starter (Gratis)",
    className: "bg-white/15 text-emerald-100 border border-white/25",
    desc: "Paket dasar gratis selamanya · 4x percobaan AI tulisan tangan & 50 MB storage.",
  },
  ACTIVE: {
    label: "Pro DKM Aktif",
    className: "bg-emerald-400/25 text-emerald-100 border border-emerald-300/40",
    desc: "Seluruh fitur Pro aktif penuh (50 AI/bulan, 10 GB storage, ekspor tahunan, mutasi kas).",
  },
  PAST_DUE: {
    label: "Masa Tenggang (Past Due)",
    className: "bg-amber-400/25 text-amber-100 border border-amber-300/50",
    desc: "Masa aktif berakhir. Akses Pro masih aman selama Masa Tenggang 7 hari, segera perpanjang.",
  },
  CANCELLED: {
    label: "Perpanjangan Dihentikan",
    className: "bg-sky-400/20 text-sky-100 border border-sky-300/40",
    desc: "Akses Pro tetap berjalan hingga akhir periode aktif, lalu kembali ke batas Starter.",
  },
  EXPIRED: {
    label: "Kedaluwarsa (Kembali Starter)",
    className: "bg-slate-400/25 text-slate-100 border border-slate-300/40",
    desc: "Masa aktif & tenggang berakhir. Semua arsip kas lama 100% aman; aktifkan Pro kembali kapan saja.",
  },
  SUSPENDED: {
    label: "Dibekukan (Suspended)",
    className: "bg-rose-500/30 text-rose-100 border border-rose-300/50",
    desc: "Akses Pro dibekukan sementara akibat pengembalian dana (refund) atau peninjauan Admin.",
  },
};

export function SubscriptionClient({
  midtransClientKey,
  snapScriptUrl,
  isSandbox,
}: {
  midtransClientKey: string;
  snapScriptUrl: string;
  isSandbox: boolean;
}) {
  const searchParams = useSearchParams();
  const source = searchParams.get("source");
  const sourceInfo = source ? SOURCE_MESSAGES[source] : null;

  const [data, setData] = React.useState<EntitlementData | null>(null);
  const [orders, setOrders] = React.useState<BillingOrderItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [checkoutLoading, setCheckoutLoading] = React.useState<string | null>(null);
  const [syncingOrderId, setSyncingOrderId] = React.useState<string | null>(null);
  const [cancellingOrderId, setCancellingOrderId] = React.useState<string | null>(null);
  const [cancelling, setCancelling] = React.useState(false);
  const [simulating, setSimulating] = React.useState<string | null>(null);
  const [billingCycle, setBillingCycle] = React.useState<"PRO_YEARLY" | "PRO_MONTHLY">("PRO_YEARLY");
  const [banner, setBanner] = React.useState<{
    type: "success" | "pending" | "error";
    text: string;
  } | null>(null);
  const [snapReady, setSnapReady] = React.useState(false);

  const loadAll = React.useCallback(async () => {
    try {
      const [subRes, payRes] = await Promise.all([
        fetch("/api/subscription", { cache: "no-store" }),
        fetch("/api/payments?limit=10", { cache: "no-store" }),
      ]);
      if (subRes.ok) {
        setData(await subRes.json());
      }
      if (payRes.ok) {
        const pJson = await payRes.json();
        setOrders(pJson.items || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openSnapPopup = React.useCallback(
    (token: string | null, redirectUrl: string | null, orderId: string) => {
      if (token && typeof window !== "undefined" && window.snap) {
        window.snap.pay(token, {
          onSuccess: async () => {
            setBanner({
              type: "pending",
              text: `Pembayaran untuk ${orderId} sedang diverifikasi server (Webhook / Sinkronisasi)...`,
            });
            // Sinkronkan status agar langsung terasa responsif di Sandbox/Preview
            await fetch(`/api/payments/${encodeURIComponent(orderId)}/sync`, {
              method: "POST",
            }).catch(() => {});
            await loadAll();
            setBanner({
              type: "success",
              text: "Alhamdulillah! Pembayaran terverifikasi dan Paket Pro DKM kini aktif.",
            });
          },
          onPending: async () => {
            await loadAll();
            setBanner({
              type: "pending",
              text: `Order ${orderId} berstatus Menunggu Pembayaran. Selesaikan pembayaran lalu klik "Cek Status".`,
            });
          },
          onError: async () => {
            await loadAll();
            setBanner({
              type: "error",
              text: `Pembayaran untuk ${orderId} gagal diproses. Paket tidak berubah, silakan coba lagi.`,
            });
          },
          onClose: async () => {
            await loadAll();
            setBanner({
              type: "pending",
              text: `Jendela pembayaran ditutup. Order ${orderId} masih menunggu. Klik "Lanjutkan Bayar" atau "Cek Status".`,
            });
          },
        });
      } else if (redirectUrl) {
        window.open(redirectUrl, "_blank", "noopener,noreferrer");
      } else {
        setBanner({
          type: "error",
          text: "Gagal memuat jendela pembayaran Midtrans Snap. Periksa koneksi atau nonaktifkan ad-blocker.",
        });
      }
    },
    [loadAll]
  );

  const handleCheckout = async (planCode: "PRO_MONTHLY" | "PRO_YEARLY") => {
    setCheckoutLoading(planCode);
    setBanner(null);
    try {
      const res = await fetch("/api/payments/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planCode }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({
          type: "error",
          text: json.error || "Gagal memulai transaksi pembayaran.",
        });
        return;
      }
      await loadAll();
      openSnapPopup(json.snapToken, json.redirectUrl, json.orderId);
    } catch {
      setBanner({
        type: "error",
        text: "Tidak dapat terhubung ke server pembayaran.",
      });
    } finally {
      setCheckoutLoading(null);
    }
  };

  const handleSyncOrder = async (orderId: string) => {
    setSyncingOrderId(orderId);
    try {
      const res = await fetch(`/api/payments/${encodeURIComponent(orderId)}/sync`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({
          type: "error",
          text: json.error || "Gagal mengecek status pembayaran ke Midtrans.",
        });
        return;
      }
      await loadAll();
      if (json.orderStatus === "PAID") {
        setBanner({
          type: "success",
          text: `Pembayaran ${orderId} lunas! Paket Pro DKM sudah aktif.`,
        });
      } else if (json.outcome === "NOT_SELECTED_YET") {
        setBanner({
          type: "pending",
          text: json.message,
        });
      } else {
        setBanner({
          type: "pending",
          text: `Status terbaru ${orderId}: ${json.orderStatus}.`,
        });
      }
    } finally {
      setSyncingOrderId(null);
    }
  };

  const handleCancelPendingOrder = async (orderId: string) => {
    setCancellingOrderId(orderId);
    try {
      const res = await fetch(`/api/payments/${encodeURIComponent(orderId)}/cancel`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({
          type: "error",
          text: json.error || "Gagal membatalkan order pembayaran.",
        });
        return;
      }
      await loadAll();
      setBanner({
        type: "pending",
        text: `Order ${orderId} telah dibatalkan. Paket tidak berubah.`,
      });
    } finally {
      setCancellingOrderId(null);
    }
  };

  const handleCancelSubscription = async () => {
    if (
      !confirm(
        "Hentikan perpanjangan Paket Pro? Akses Pro Anda tetap berjalan hingga akhir periode aktif."
      )
    ) {
      return;
    }
    setCancelling(true);
    try {
      const res = await fetch("/api/subscription/cancel", { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: json.error || "Gagal membatalkan langganan." });
        return;
      }
      await loadAll();
      setBanner({
        type: "pending",
        text: "Perpanjangan dihentikan. Akses Pro tetap aktif sampai akhir masa berlaku.",
      });
    } finally {
      setCancelling(false);
    }
  };

  const handleSimulate = async (action: string) => {
    setSimulating(action);
    try {
      const res = await fetch("/api/subscription/demo-simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (res.ok && json.entitlement) {
        setData(json.entitlement);
        setBanner({
          type: "success",
          text: `Simulasi Demo Sandbox berhasil: status kini "${json.entitlement.effectiveStatus}".`,
        });
      }
    } finally {
      setSimulating(null);
    }
  };

  const pendingOrder = orders.find((o) => o.status === "PENDING");
  const statusInfo = data ? STATUS_BADGE[data.effectiveStatus] : null;
  const aiPct = data
    ? Math.min(100, Math.round((data.aiQuota.used / Math.max(1, data.aiQuota.limit)) * 100))
    : 0;
  const storagePct = data
    ? Math.min(
        100,
        Math.round(
          (data.storageQuota.usedBytes / Math.max(1, data.storageQuota.limitBytes)) * 100
        )
      )
    : 0;

  return (
    <AppShell active="/langganan">
      {midtransClientKey && (
        <Script
          src={snapScriptUrl}
          data-client-key={midtransClientKey}
          strategy="afterInteractive"
          onLoad={() => setSnapReady(true)}
        />
      )}

      <PageShell className="space-y-6">
        {/* Hero Header */}
        <section className="rounded-3xl bg-[#0e3824] text-white p-6 sm:p-8 shadow-sm border border-emerald-950/30">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                  Langganan & Billing DKM
                </span>
                {statusInfo && (
                  <span className={`text-xs font-semibold px-3 py-1 rounded-full ${statusInfo.className}`}>
                    {statusInfo.label}
                  </span>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                {data?.planName || "Memuat Paket Masjid Archive..."}
              </h1>
              <p className="text-sm text-emerald-100/85">
                {statusInfo?.desc || "Memeriksa status langganan dan kuota operasional masjid."}
              </p>
              {data?.currentPeriodEnd && (
                <p className="text-xs text-emerald-200/90 pt-1">
                  Periode aktif s/d <strong>{formatDate(data.currentPeriodEnd)}</strong>
                  {data.daysRemaining !== null && data.daysRemaining > 0
                    ? ` (${data.daysRemaining} hari tersisa)`
                    : ""}
                </p>
              )}
            </div>

            {/* Meteran Kuota AI, Storage, Pengurus & Laporan */}
            {data && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full lg:w-[440px] shrink-0">
                <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5">
                  <div className="flex items-center justify-between text-xs text-emerald-100 mb-1.5">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Sparkles size={13} /> Kuota AI
                    </span>
                    <span className="font-bold tabular-nums">
                      {data.aiQuota.used}/{data.aiQuota.limit}{" "}
                      {data.aiQuota.limitType === "TOTAL" ? "total" : "/bln"}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        aiPct >= 100 ? "bg-rose-400" : "bg-emerald-300"
                      }`}
                      style={{ width: `${aiPct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-emerald-100/75 mt-1">
                    Excel &amp; PDF teks rapi gratis 0 kuota.
                  </p>
                </div>

                <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5">
                  <div className="flex items-center justify-between text-xs text-emerald-100 mb-1.5">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <HardDrive size={13} /> Storage
                    </span>
                    <span className="font-bold tabular-nums">
                      {formatBytes(data.storageQuota.usedBytes)} /{" "}
                      {formatBytes(data.storageQuota.limitBytes)}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        storagePct >= 90 ? "bg-amber-300" : "bg-emerald-300"
                      }`}
                      style={{ width: `${storagePct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-emerald-100/75 mt-1">
                    Kompresi WebP hemat ~85% ruang.
                  </p>
                </div>

                {data.planLimits && (
                  <>
                    <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5">
                      <div className="flex items-center justify-between text-xs text-emerald-100">
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <Users size={13} /> Pengurus
                        </span>
                        <span className="font-bold tabular-nums">
                          {data.planLimits.memberCount}/{data.planLimits.maxMembers}
                        </span>
                      </div>
                      <p className="text-[11px] text-emerald-100/75 mt-1">
                        Starter maks 2, Pro maks 5 pengurus.
                      </p>
                    </div>

                    <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5">
                      <div className="flex items-center justify-between text-xs text-emerald-100">
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <FileText size={13} /> Laporan Bulan Ini
                        </span>
                        <span className="font-bold tabular-nums">
                          {data.planLimits.reportsThisMonth}/
                          {data.planLimits.maxReportsPerMonth ?? "Tanpa batas"}
                        </span>
                      </div>
                      <p className="text-[11px] text-emerald-100/75 mt-1">
                        {data.planLimits.publicArchiveMonths !== null
                          ? `Arsip publik ${data.planLimits.publicArchiveMonths} bulan terakhir.`
                          : "Seluruh arsip publik terbuka."}
                      </p>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Contextual Trigger Banner */}
        {sourceInfo && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex items-start gap-3 text-amber-950">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold">{sourceInfo.title}</p>
              <p className="text-xs text-amber-900 mt-0.5">{sourceInfo.desc}</p>
            </div>
          </div>
        )}

        {/* Action Feedback Banner */}
        {banner && (
          <div
            className={`rounded-2xl border p-4 flex items-start justify-between gap-3 ${
              banner.type === "success"
                ? "bg-emerald-50 border-emerald-300 text-emerald-950"
                : banner.type === "pending"
                ? "bg-amber-50 border-amber-300 text-amber-950"
                : "bg-rose-50 border-rose-300 text-rose-950"
            }`}
          >
            <div className="flex items-start gap-3">
              {banner.type === "success" ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : banner.type === "pending" ? (
                <Clock className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              ) : (
                <ShieldAlert className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
              )}
              <p className="text-sm font-medium">{banner.text}</p>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="Tutup pesan"
              className="text-xs font-semibold opacity-60 hover:opacity-100 px-1.5 py-0.5 cursor-pointer shrink-0"
            >
              ✕
            </button>
          </div>
        )}

        {/* Pending Order Banner */}
        {pendingOrder && (
          <div className="rounded-2xl border border-amber-300 bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
            <div className="flex items-start gap-3">
              <Clock className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Pembayaran Menunggu Diselesaikan ({pendingOrder.orderId})
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Nominal {formatRupiah(pendingOrder.grossAmount)} · Paket Pro belum aktif sebelum transaksi lunas.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  openSnapPopup(
                    pendingOrder.snapToken,
                    pendingOrder.snapRedirectUrl,
                    pendingOrder.orderId
                  )
                }
                className="px-3.5 py-2 rounded-xl bg-[#0e3824] text-white text-xs font-semibold hover:bg-emerald-900 cursor-pointer"
              >
                Lanjutkan Bayar
              </button>
              <button
                type="button"
                disabled={syncingOrderId === pendingOrder.orderId}
                onClick={() => handleSyncOrder(pendingOrder.orderId)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  size={13}
                  className={syncingOrderId === pendingOrder.orderId ? "animate-spin" : ""}
                />
                Cek Status
              </button>
              <button
                type="button"
                disabled={cancellingOrderId === pendingOrder.orderId}
                onClick={() => handleCancelPendingOrder(pendingOrder.orderId)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 cursor-pointer disabled:opacity-50"
              >
                <XCircle size={13} />
                {cancellingOrderId === pendingOrder.orderId ? "Membatalkan..." : "Batalkan"}
              </button>
            </div>
          </div>
        )}

        {/* Pilihan Paket (Ketat 2 Tier: Starter vs Pro DKM) */}
        <section className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            {/* Tier 1: Starter */}
            <div className="rounded-3xl border border-[#d0dbd2] bg-white p-6 sm:p-7 flex flex-col justify-between shadow-xs">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Paket Dasar
                </span>
                <h2 className="text-xl font-bold text-[#111a14] mt-1">Starter</h2>
                <p className="text-3xl font-extrabold text-[#111a14] mt-3 tabular-nums">
                  Rp0 <span className="text-xs font-normal text-slate-500">/ selamanya</span>
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Cocok untuk uji coba bersama bendahara sebelum migrasi penuh.
                </p>
                <ul className="mt-5 space-y-2.5 text-xs sm:text-sm text-slate-700">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 size={16} className="text-emerald-700 shrink-0 mt-0.5" />
                    <span>Maksimal <strong>2 pengurus</strong> (Owner + Bendahara)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 size={16} className="text-emerald-700 shrink-0 mt-0.5" />
                    <span><strong>4x ekstraksi AI</strong> tulisan tangan (total)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 size={16} className="text-emerald-700 shrink-0 mt-0.5" />
                    <span>Storage arsip <strong>50 MB</strong> &amp; maks <strong>2 laporan/bulan</strong></span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 size={16} className="text-emerald-700 shrink-0 mt-0.5" />
                    <span>Impor Excel &amp; PDF teks digital tanpa batas AI</span>
                  </li>
                  <li className="flex items-start gap-2 text-slate-500">
                    <Lock size={15} className="shrink-0 mt-0.5" />
                    <span>Portal publik tampil 3 bulan terakhir (data lama tetap aman) + watermark kecil</span>
                  </li>
                  <li className="flex items-start gap-2 text-slate-500">
                    <Lock size={15} className="shrink-0 mt-0.5" />
                    <span>Ekspor Tahunan, Mutasi Tunai/Bank &amp; privasi nama donatur terkunci</span>
                  </li>
                </ul>
              </div>
              <div className="mt-6 pt-4 border-t border-slate-100">
                <span className="inline-flex w-full justify-center py-2.5 rounded-xl bg-slate-100 text-slate-600 text-xs font-semibold">
                  {!data?.hasProAccess ? "Paket Aktif Saat Ini" : "Paket Bawaan"}
                </span>
              </div>
            </div>

            {/* Tier 2: Pro DKM (Tahunan / Bulanan toggle) */}
            <div className="rounded-3xl bg-[#0e3824] text-white p-6 sm:p-7 flex flex-col justify-between shadow-md">
              <div>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#c2eed0]">
                    Paling Direkomendasikan
                  </span>
                  <div className="inline-flex rounded-xl bg-white/10 p-1 border border-white/15">
                    <button
                      type="button"
                      onClick={() => setBillingCycle("PRO_YEARLY")}
                      className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        billingCycle === "PRO_YEARLY"
                          ? "bg-white text-[#0e3824]"
                          : "text-emerald-100 hover:text-white"
                      }`}
                    >
                      Tahunan
                    </button>
                    <button
                      type="button"
                      onClick={() => setBillingCycle("PRO_MONTHLY")}
                      className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        billingCycle === "PRO_MONTHLY"
                          ? "bg-white text-[#0e3824]"
                          : "text-emerald-100 hover:text-white"
                      }`}
                    >
                      Bulanan
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 mt-3 flex-wrap">
                  <h2 className="text-xl font-bold">Pro DKM</h2>
                  {billingCycle === "PRO_YEARLY" && (
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#b8860b] text-white">
                      Hemat 2 Bulan (16,7%)
                    </span>
                  )}
                </div>

                <p className="text-3xl sm:text-4xl font-extrabold mt-2 tabular-nums">
                  {billingCycle === "PRO_YEARLY" ? "Rp490.000" : "Rp49.000"}{" "}
                  <span className="text-xs font-normal text-[#c2eed0]">
                    {billingCycle === "PRO_YEARLY" ? "/ tahun (365 hari)" : "/ bulan (30 hari)"}
                  </span>
                </p>
                <p className="text-xs text-[#c2eed0] mt-1">
                  {billingCycle === "PRO_YEARLY"
                    ? "Hemat Rp98.000 dibanding bayar bulanan. Ideal untuk anggaran tahunan DKM."
                    : "Setara ~Rp12.250 per pekan. Tanpa auto-debit, bebas PayLater."}
                </p>

                <ul className="mt-5 space-y-2.5 text-xs sm:text-sm text-white/95">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 size={16} className="text-[#c2eed0] shrink-0 mt-0.5" />
                    <span>Hingga <strong>5 pengurus</strong> dalam satu masjid</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 size={16} className="text-[#c2eed0] shrink-0 mt-0.5" />
                    <span><strong>50 ekstraksi AI</strong> foto tulisan tangan / bulan</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 size={16} className="text-[#c2eed0] shrink-0 mt-0.5" />
                    <span><strong>10 GB</strong> storage arsip &amp; laporan mingguan tanpa batas</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 size={16} className="text-[#c2eed0] shrink-0 mt-0.5" />
                    <span>Arsip publik penuh <strong>tanpa watermark</strong></span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 size={16} className="text-[#c2eed0] shrink-0 mt-0.5" />
                    <span>Ekspor PDF A4 &amp; Excel Tahunan, auto-kategorisasi, dan mutasi kas tunai/bank</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 size={16} className="text-[#c2eed0] shrink-0 mt-0.5" />
                    <span>Kontrol privasi nama donatur di portal publik</span>
                  </li>
                </ul>
              </div>

              <div className="mt-6 pt-4 border-t border-white/15 space-y-2.5">
                <div className="rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-[11px] text-[#c2eed0] flex items-center gap-2">
                  <QrCode size={14} className="shrink-0" />
                  <span>
                    Disarankan membayar dengan <strong>QRIS</strong> agar lebih hemat biaya admin dibanding Virtual Account.
                  </span>
                </div>
                <button
                  type="button"
                  disabled={loading || checkoutLoading !== null}
                  onClick={() => handleCheckout(billingCycle)}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-white text-[#0e3824] text-xs sm:text-sm font-bold hover:bg-[#edf2eb] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <CreditCard size={16} />
                  {checkoutLoading === billingCycle
                    ? "Menyiapkan Snap..."
                    : data?.hasProAccess
                    ? billingCycle === "PRO_YEARLY"
                      ? "Perpanjang 365 Hari (+Rp490rb)"
                      : "Perpanjang 30 Hari (+Rp49rb)"
                    : billingCycle === "PRO_YEARLY"
                    ? "Pilih Pro Tahunan (Rp490rb)"
                    : "Pilih Pro Bulanan (Rp49rb)"}
                  <ArrowRight size={15} />
                </button>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-center text-slate-500">
            Dengan berlangganan, Anda menyetujui{" "}
            <Link href="/legal/syarat" className="font-semibold text-[#0e3824] hover:underline">
              Syarat &amp; Ketentuan
            </Link>{" "}
            dan{" "}
            <Link href="/legal/privasi" className="font-semibold text-[#0e3824] hover:underline">
              Kebijakan Privasi
            </Link>{" "}
            Masjid Archive.
          </p>
        </section>

        {/* Pengelolaan Paket Aktif (Cancel) */}
        {data && (data.effectiveStatus === "ACTIVE" || data.effectiveStatus === "PAST_DUE") && (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-slate-900">Kelola Perpanjangan Paket</p>
              <p className="text-xs text-slate-600 mt-0.5">
                Jika dihentikan, akses Pro tetap aktif hingga {formatDate(data.currentPeriodEnd)} lalu kembali ke Starter (arsip lama tetap aman).
              </p>
            </div>
            <button
              type="button"
              disabled={cancelling}
              onClick={handleCancelSubscription}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-rose-300 text-rose-700 text-xs font-semibold hover:bg-rose-50 cursor-pointer shrink-0 disabled:opacity-50"
            >
              <XCircle size={15} />
              {cancelling ? "Memproses..." : "Hentikan Perpanjangan"}
            </button>
          </div>
        )}

        {/* Riwayat Tagihan / Invoice */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Riwayat Pembayaran & Invoice</h2>
              <p className="text-xs text-slate-500">
                Daftar transaksi Midtrans Snap ({snapReady ? "Snap JS Siap" : "Memuat Snap JS"}).
              </p>
            </div>
          </div>

          {orders.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              Belum ada riwayat transaksi pembayaran.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2.5 pr-4 font-semibold">Order ID</th>
                    <th className="py-2.5 pr-4 font-semibold">Paket</th>
                    <th className="py-2.5 pr-4 font-semibold">Nominal</th>
                    <th className="py-2.5 pr-4 font-semibold">Metode</th>
                    <th className="py-2.5 pr-4 font-semibold">Status</th>
                    <th className="py-2.5 pr-4 font-semibold">Tanggal</th>
                    <th className="py-2.5 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map((o) => (
                    <tr key={o.orderId}>
                      <td className="py-3 pr-4 font-mono text-[11px] text-slate-800">{o.orderId}</td>
                      <td className="py-3 pr-4 font-medium">{o.planCode}</td>
                      <td className="py-3 pr-4 font-semibold">{formatRupiah(o.grossAmount)}</td>
                      <td className="py-3 pr-4 uppercase text-slate-600">{o.paymentType || "-"}</td>
                      <td className="py-3 pr-4">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${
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
                      <td className="py-3 pr-4 text-slate-600">
                        {formatDate(o.paidAt || o.createdAt)}
                      </td>
                      <td className="py-3 text-right">
                        {o.status === "PENDING" && (
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => handleSyncOrder(o.orderId)}
                              disabled={syncingOrderId === o.orderId}
                              className="text-emerald-700 hover:underline font-semibold cursor-pointer"
                            >
                              {syncingOrderId === o.orderId ? "Mengecek..." : "Cek Status"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCancelPendingOrder(o.orderId)}
                              disabled={cancellingOrderId === o.orderId}
                              className="text-rose-600 hover:underline font-semibold cursor-pointer"
                            >
                              {cancellingOrderId === o.orderId ? "..." : "Batalkan"}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Panel Simulasi Demo Sandbox (Hanya muncul di non-production) */}
        {isSandbox && (
          <section className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5">
            <div className="flex items-center gap-2 text-slate-800 mb-2">
              <FlaskConical size={16} className="text-emerald-700" />
              <h3 className="text-sm font-bold">
                Mode Demo Sandbox (Simulasi Status untuk Presentasi Mentor)
              </h3>
            </div>
            <p className="text-xs text-slate-600 mb-3">
              Hanya aktif di environment Sandbox. Gunakan tombol di bawah untuk menguji perilaku seluruh status langganan secara instan:
            </p>
            <div className="flex flex-wrap gap-2">
              {[
                { action: "RESET_STARTER", label: "Reset ke Starter (0/4 AI)" },
                { action: "ACTIVATE_PRO", label: "Simulasi Active (Pro)" },
                { action: "SET_PAST_DUE", label: "Simulasi Past Due (7 hr)" },
                { action: "SET_CANCELLED", label: "Simulasi Cancelled" },
                { action: "SET_EXPIRED", label: "Simulasi Expired" },
                { action: "SET_SUSPENDED", label: "Simulasi Suspended" },
              ].map((btn) => (
                <button
                  key={btn.action}
                  type="button"
                  disabled={simulating !== null}
                  onClick={() => handleSimulate(btn.action)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:border-emerald-400 hover:text-emerald-900 cursor-pointer disabled:opacity-50"
                >
                  {simulating === btn.action ? "Memproses..." : btn.label}
                </button>
              ))}
            </div>
          </section>
        )}
      </PageShell>
    </AppShell>
  );
}
