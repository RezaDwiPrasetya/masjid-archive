"use client";

import * as React from "react";
import {
  Activity,
  CheckCircle2,
  Database,
  Loader2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface SystemPayload {
  runtime: {
    nodeEnv: string;
    midtransMode: string;
    demoSimulateBlocked: boolean;
    dbLatencyMs: number;
    serverTime: string;
  };
  tableCounts: Record<string, number>;
  latestMigrations: Array<{ migration_name: string; finished_at: string | null }>;
  envChecks: Array<{ key: string; configured: boolean; group: string }>;
  planCatalog: Array<{
    code: string;
    name: string;
    price: number;
    aiLimit: number;
    aiLimitType: string;
    maxMembers: number;
    maxReportsPerMonth: number | null;
    publicArchiveMonths: number | null;
    showWatermark: boolean;
  }>;
}

export function SuperAdminSystemClient() {
  const [data, setData] = React.useState<SystemPayload | null>(null);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/superadmin/system", { cache: "no-store" });
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    fetch("/api/superadmin/system", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json) setData(json);
        if (active) setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading && !data) {
    return (
      <div className="p-16 flex items-center justify-center gap-2 text-sm text-[#404c44]">
        <Loader2 size={16} className="animate-spin text-[#0e3824]" />
        <span>Memeriksa kesehatan sistem...</span>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-900">
        Gagal memuat status sistem.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-3xl bg-[#0e3824] text-white p-6 sm:p-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#c2eed0]">
            <Activity size={14} />
            <span>Kesehatan Sistem</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Status Integrasi &amp; Database
          </h1>
          <p className="text-xs sm:text-sm text-[#c2eed0]/85">
            Hanya menampilkan status boolean konfigurasi (tanpa pernah membocorkan isi rahasia env).
          </p>
        </div>
        <Button
          type="button"
          onClick={() => void load()}
          className="h-10 rounded-xl bg-white text-[#0e3824] hover:bg-[#edf2eb] text-xs font-bold gap-1.5 cursor-pointer shrink-0"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Ping Ulang
        </Button>
      </section>

      {/* Runtime Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#d0dbd2] bg-white p-4">
          <div className="text-xs text-[#404c44]">Latensi DB</div>
          <div className="text-2xl font-extrabold text-[#0e3824] tabular-nums mt-1">
            {data.runtime.dbLatencyMs} ms
          </div>
        </div>
        <div className="rounded-2xl border border-[#d0dbd2] bg-white p-4">
          <div className="text-xs text-[#404c44]">NODE_ENV</div>
          <div className="text-xl font-extrabold uppercase mt-1">{data.runtime.nodeEnv}</div>
        </div>
        <div className="rounded-2xl border border-[#d0dbd2] bg-white p-4">
          <div className="text-xs text-[#404c44]">Mode Midtrans</div>
          <div className="text-xl font-extrabold mt-1">{data.runtime.midtransMode}</div>
        </div>
        <div className="rounded-2xl border border-[#d0dbd2] bg-white p-4">
          <div className="text-xs text-[#404c44]">demo-simulate</div>
          <div className="text-sm font-extrabold mt-2">
            {data.runtime.demoSimulateBlocked ? "TERBLOKIR AMAN" : "AKTIF (SANDBOX)"}
          </div>
        </div>
      </section>

      {/* Env Checklist */}
      <section className="rounded-2xl border border-[#d0dbd2] bg-white p-5 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck size={17} className="text-[#0e3824]" />
          <h2 className="text-base font-bold text-[#111a14]">
            Status Environment Variables (Zero Secret Leak)
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          {data.envChecks.map((item) => (
            <div
              key={item.key}
              className="rounded-xl border border-[#d0dbd2] bg-[#f8faf6] px-3.5 py-2.5 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="font-mono font-bold truncate text-[11px]">{item.key}</div>
                <div className="text-[10px] text-[#404c44]">{item.group}</div>
              </div>
              {item.configured ? (
                <span className="inline-flex items-center gap-1 text-emerald-700 font-bold shrink-0">
                  <CheckCircle2 size={14} /> OK
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-rose-700 font-bold shrink-0">
                  <XCircle size={14} /> Kosong
                </span>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Table counts & Migrations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-2xl border border-[#d0dbd2] bg-white p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Database size={16} className="text-[#0e3824]" />
            <h2 className="text-base font-bold text-[#111a14]">Jumlah Baris Database</h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            {Object.entries(data.tableCounts).map(([table, count]) => (
              <div key={table} className="rounded-xl bg-[#f8faf6] border border-[#edf2eb] p-3">
                <div className="text-[#404c44] capitalize">{table}</div>
                <div className="text-lg font-extrabold tabular-nums text-[#0e3824]">{count}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-[#d0dbd2] bg-white p-5 space-y-3">
          <h2 className="text-base font-bold text-[#111a14]">Migrasi Prisma Terakhir</h2>
          <div className="divide-y divide-[#edf2eb] text-xs">
            {data.latestMigrations.map((m) => (
              <div key={m.migration_name} className="py-2">
                <div className="font-mono text-[11px] font-bold text-[#0e3824]">
                  {m.migration_name}
                </div>
                <div className="text-[11px] text-[#404c44]">
                  {m.finished_at ? new Date(m.finished_at).toLocaleString("id-ID") : "Pending"}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Plan Catalog Reference */}
      <section className="rounded-2xl border border-[#d0dbd2] bg-white p-5 space-y-3">
        <h2 className="text-base font-bold text-[#111a14]">Referensi Katalog Paket &amp; Limit</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#f8faf6] border-b border-[#d0dbd2] text-[11px] font-bold uppercase text-[#404c44]">
              <tr>
                <th className="px-4 py-2.5">Kode</th>
                <th className="px-4 py-2.5">Harga</th>
                <th className="px-4 py-2.5">AI</th>
                <th className="px-4 py-2.5">Pengurus</th>
                <th className="px-4 py-2.5">Laporan/Bln</th>
                <th className="px-4 py-2.5">Arsip Publik</th>
                <th className="px-4 py-2.5">Watermark</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf2eb]">
              {data.planCatalog.map((p) => (
                <tr key={p.code}>
                  <td className="px-4 py-2.5 font-bold">{p.code}</td>
                  <td className="px-4 py-2.5 tabular-nums">
                    Rp {p.price.toLocaleString("id-ID")}
                  </td>
                  <td className="px-4 py-2.5 tabular-nums">
                    {p.aiLimit} ({p.aiLimitType})
                  </td>
                  <td className="px-4 py-2.5 tabular-nums">{p.maxMembers}</td>
                  <td className="px-4 py-2.5">{p.maxReportsPerMonth ?? "Tanpa batas"}</td>
                  <td className="px-4 py-2.5">
                    {p.publicArchiveMonths ? `${p.publicArchiveMonths} bln` : "Penuh"}
                  </td>
                  <td className="px-4 py-2.5">{p.showWatermark ? "Ya" : "Tidak"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
