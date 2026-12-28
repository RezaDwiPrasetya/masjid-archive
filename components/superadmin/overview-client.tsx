"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CreditCard,
  HardDrive,
  Loader2,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

interface OverviewData {
  kpis: {
    totalWorkspaces: number;
    realWorkspaces: number;
    demoWorkspaces: number;
    activeWorkspaces: number;
    suspendedWorkspaces: number;
    starterWorkspaces: number;
    proWorkspaces: number;
    proMonthlyWorkspaces: number;
    proYearlyWorkspaces: number;
    pastDueWorkspaces: number;
    totalRevenuePaid: number;
    estimatedMrr: number;
    pendingOrdersCount: number;
    aiExtractionsThisMonth: number;
    totalStorageBytes: number;
    openDeletionRequestsCount: number;
    totalUsers: number;
    unassignedUsers: number;
  };
  charts: {
    workspaceGrowth: Array<{ month: string; count: number }>;
    monthlyRevenue: Array<{ month: string; revenue: number }>;
    planDistribution: Array<{ name: string; value: number }>;
    paymentMethods: Array<{ name: string; value: number }>;
  };
  alerts: {
    pastDueWorkspaces: Array<{ id: string; slug: string; name: string }>;
    pendingOrdersCount: number;
    openDeletionRequestsCount: number;
    unassignedUsers: number;
  };
}

const PIE_COLORS = ["#859489", "#1b4d36", "#0e3824", "#b8860b"];

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(amount);
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export function SuperAdminOverviewClient() {
  const [data, setData] = React.useState<OverviewData | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    fetch("/api/superadmin/overview", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Gagal memuat ringkasan platform.");
        return res.json();
      })
      .then((json) => {
        if (active) setData(json);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
      });
    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-900">
        {error}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-[#404c44] gap-2">
        <Loader2 className="h-5 w-5 animate-spin text-[#0e3824]" />
        <span>Memuat ringkasan platform...</span>
      </div>
    );
  }

  const { kpis, charts, alerts } = data;
  const hasAlerts =
    alerts.pastDueWorkspaces.length > 0 ||
    alerts.pendingOrdersCount > 0 ||
    alerts.openDeletionRequestsCount > 0;

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="rounded-3xl bg-[#0e3824] text-white p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-1.5">
            <p className="text-xs font-bold uppercase tracking-wider text-[#c2eed0]">
              Command Center
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Ringkasan Platform Masjid Archive
            </h1>
            <p className="text-xs sm:text-sm text-[#c2eed0]/85 max-w-2xl">
              Pantau pertumbuhan masjid, langganan aktif, pendapatan lunas, dan pemakaian sumber daya secara real-time tanpa membuka data privat jemaah.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 shrink-0 min-w-[260px]">
            <div className="rounded-2xl bg-[#1b4d36] border border-white/10 p-4">
              <div className="text-[11px] text-[#c2eed0]">Omzet Lunas</div>
              <div className="text-lg font-extrabold tabular-nums mt-0.5">
                {formatRupiah(kpis.totalRevenuePaid)}
              </div>
            </div>
            <div className="rounded-2xl bg-[#1b4d36] border border-white/10 p-4">
              <div className="text-[11px] text-[#c2eed0]">Estimasi MRR</div>
              <div className="text-lg font-extrabold tabular-nums mt-0.5">
                {formatRupiah(kpis.estimatedMrr)}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Operational Alerts */}
      {hasAlerts && (
        <section className="rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:p-5 space-y-2.5 text-amber-950">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-800">
            <AlertTriangle size={15} />
            <span>Peringatan Operasional</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            {alerts.pastDueWorkspaces.length > 0 && (
              <Link
                href="/superadmin/masjid?plan=PAST_DUE"
                className="rounded-xl bg-white border border-amber-200 p-3 flex items-center justify-between hover:border-amber-400"
              >
                <span>
                  <strong>{alerts.pastDueWorkspaces.length}</strong> masjid masa tenggang
                </span>
                <ArrowRight size={14} />
              </Link>
            )}
            {alerts.pendingOrdersCount > 0 && (
              <Link
                href="/superadmin/transaksi?status=PENDING"
                className="rounded-xl bg-white border border-amber-200 p-3 flex items-center justify-between hover:border-amber-400"
              >
                <span>
                  <strong>{alerts.pendingOrdersCount}</strong> tagihan pending
                </span>
                <ArrowRight size={14} />
              </Link>
            )}
            {alerts.openDeletionRequestsCount > 0 && (
              <Link
                href="/superadmin/audit"
                className="rounded-xl bg-white border border-rose-200 p-3 flex items-center justify-between text-rose-900 hover:border-rose-400"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Trash2 size={13} />
                  <strong>{alerts.openDeletionRequestsCount}</strong> permintaan hapus
                </span>
                <ArrowRight size={14} />
              </Link>
            )}
          </div>
        </section>
      )}

      {/* KPI Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#d0dbd2] bg-white p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#404c44]">
            <span>Total Masjid</span>
            <Building2 size={15} className="text-[#0e3824]" />
          </div>
          <div className="text-2xl font-extrabold tabular-nums">{kpis.totalWorkspaces}</div>
          <div className="text-[11px] text-[#404c44]">
            {kpis.realWorkspaces} real, {kpis.demoWorkspaces} demo
          </div>
        </div>

        <div className="rounded-2xl border border-[#d0dbd2] bg-white p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#404c44]">
            <span>Paket Pro vs Starter</span>
            <CreditCard size={15} className="text-[#0e3824]" />
          </div>
          <div className="text-2xl font-extrabold tabular-nums">
            {kpis.proWorkspaces} <span className="text-sm font-medium text-[#404c44]">/ {kpis.starterWorkspaces}</span>
          </div>
          <div className="text-[11px] text-[#404c44]">
            {kpis.proYearlyWorkspaces} tahunan, {kpis.proMonthlyWorkspaces} bulanan
          </div>
        </div>

        <div className="rounded-2xl border border-[#d0dbd2] bg-white p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#404c44]">
            <span>Ekstraksi AI Bulan Ini</span>
            <Sparkles size={15} className="text-[#b8860b]" />
          </div>
          <div className="text-2xl font-extrabold tabular-nums">{kpis.aiExtractionsThisMonth}</div>
          <div className="text-[11px] text-[#404c44]">
            Dokumen Vision-LLM selesai
          </div>
        </div>

        <div className="rounded-2xl border border-[#d0dbd2] bg-white p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#404c44]">
            <span>Storage &amp; Pengguna</span>
            <HardDrive size={15} className="text-[#0e3824]" />
          </div>
          <div className="text-2xl font-extrabold tabular-nums">
            {formatBytes(kpis.totalStorageBytes)}
          </div>
          <div className="text-[11px] text-[#404c44] inline-flex items-center gap-1">
            <Users size={11} />
            {kpis.totalUsers} akun ({kpis.unassignedUsers} belum gabung)
          </div>
        </div>
      </section>

      {/* Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-[#d0dbd2] bg-white p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-[#111a14]">Pendaftaran Masjid (6 Bulan)</h2>
            <p className="text-xs text-[#404c44]">Jumlah workspace baru per bulan (UTC).</p>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.workspaceGrowth}>
                <CartesianGrid strokeDasharray="3 3" stroke="#edf2eb" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#404c44" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#404c44" }} />
                <Tooltip />
                <Bar dataKey="count" name="Masjid Baru" fill="#0e3824" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[#d0dbd2] bg-white p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-[#111a14]">Pendapatan Lunas (6 Bulan)</h2>
            <p className="text-xs text-[#404c44]">Total transaksi BillingOrder berstatus PAID.</p>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.monthlyRevenue}>
                <CartesianGrid strokeDasharray="3 3" stroke="#edf2eb" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#404c44" }} />
                <YAxis tick={{ fontSize: 11, fill: "#404c44" }} />
                <Tooltip formatter={(val) => formatRupiah(Number(val ?? 0))} />
                <Bar dataKey="revenue" name="Omzet" fill="#1b4d36" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[#d0dbd2] bg-white p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-[#111a14]">Distribusi Paket Masjid</h2>
            <p className="text-xs text-[#404c44]">Starter vs Pro Bulanan vs Pro Tahunan.</p>
          </div>
          <div className="h-56 w-full flex items-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.planDistribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={78}
                  label
                >
                  {charts.planDistribution.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[#d0dbd2] bg-white p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-[#111a14]">Metode Pembayaran Lunas</h2>
            <p className="text-xs text-[#404c44]">Sebaran kanal pembayaran Midtrans.</p>
          </div>
          {charts.paymentMethods.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-[#404c44] border border-dashed border-[#d0dbd2] rounded-xl">
              Belum ada pembayaran lunas tercatat.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={charts.paymentMethods}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={78}
                    label
                  >
                    {charts.paymentMethods.map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
