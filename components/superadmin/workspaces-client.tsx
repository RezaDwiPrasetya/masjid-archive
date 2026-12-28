"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Building2,
  ExternalLink,
  Loader2,
  Search,
  Trash2,
} from "lucide-react";
import { Input } from "@/components/ui/input";

interface WorkspaceRow {
  id: string;
  slug: string;
  name: string;
  city: string | null;
  isDemo: boolean;
  isPublicPortalEnabled: boolean;
  status: string;
  createdAt: string;
  planCode: string;
  effectiveStatus: string;
  hasProAccess: boolean;
  currentPeriodEnd: string | null;
  daysRemaining: number | null;
  storageBytes: number;
  hasPendingDeletion: boolean;
  counts: {
    members: number;
    reports: number;
    transactions: number;
    donors: number;
  };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export function SuperAdminWorkspacesClient() {
  const searchParams = useSearchParams();
  const [items, setItems] = React.useState<WorkspaceRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [q, setQ] = React.useState("");
  const [status, setStatus] = React.useState("ALL");
  const [plan, setPlan] = React.useState(searchParams.get("plan") || "ALL");
  const [demo, setDemo] = React.useState("ALL");

  React.useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (status !== "ALL") params.set("status", status);
    if (plan !== "ALL") params.set("plan", plan);
    if (demo !== "ALL") params.set("demo", demo);

    fetch(`/api/superadmin/workspaces?${params.toString()}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { items: [] }))
      .then((json) => {
        if (active) {
          setItems(Array.isArray(json.items) ? json.items : []);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [q, status, plan, demo]);

  return (
    <div className="space-y-6">
      <section className="rounded-3xl bg-[#0e3824] text-white p-6 sm:p-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#c2eed0]">
            <Building2 size={14} />
            <span>Direktori Tenant</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Semua Masjid Terdaftar
          </h1>
          <p className="text-xs sm:text-sm text-[#c2eed0]/85">
            Kelola status workspace, masa aktif langganan, dan portal publik tiap masjid secara nyata.
          </p>
        </div>
        <div className="text-2xl font-extrabold tabular-nums">
          {items.length} Masjid
        </div>
      </section>

      {/* Filters */}
      <div className="rounded-2xl border border-[#d0dbd2] bg-white p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-5 relative">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#404c44]" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama, slug, atau kota..."
            className="pl-10 h-10 rounded-xl border-[#d0dbd2]"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="sm:col-span-2 h-10 rounded-xl border border-[#d0dbd2] bg-white px-3 text-xs font-semibold"
        >
          <option value="ALL">Semua Status</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="SUSPENDED">SUSPENDED</option>
          <option value="ARCHIVED">ARCHIVED</option>
        </select>
        <select
          value={plan}
          onChange={(e) => setPlan(e.target.value)}
          className="sm:col-span-3 h-10 rounded-xl border border-[#d0dbd2] bg-white px-3 text-xs font-semibold"
        >
          <option value="ALL">Semua Paket</option>
          <option value="PRO">Pro Aktif</option>
          <option value="PRO_YEARLY">Pro Tahunan</option>
          <option value="PRO_MONTHLY">Pro Bulanan</option>
          <option value="STARTER">Starter</option>
          <option value="PAST_DUE">Past Due (Tenggang)</option>
        </select>
        <select
          value={demo}
          onChange={(e) => setDemo(e.target.value)}
          className="sm:col-span-2 h-10 rounded-xl border border-[#d0dbd2] bg-white px-3 text-xs font-semibold"
        >
          <option value="ALL">Real &amp; Demo</option>
          <option value="REAL">Real Saja</option>
          <option value="DEMO">Demo Saja</option>
        </select>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-[#d0dbd2] bg-white overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-12 flex items-center justify-center gap-2 text-sm text-[#404c44]">
            <Loader2 size={16} className="animate-spin text-[#0e3824]" />
            <span>Memuat daftar masjid...</span>
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-sm text-[#404c44]">
            Tidak ada masjid yang cocok dengan filter saat ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f8faf6] border-b border-[#d0dbd2] text-[11px] font-bold uppercase tracking-wider text-[#404c44]">
                <tr>
                  <th className="px-5 py-3.5">Masjid</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Paket &amp; Sisa</th>
                  <th className="px-4 py-3.5">Statistik</th>
                  <th className="px-4 py-3.5">Storage</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf2eb]">
                {items.map((ws) => (
                  <tr key={ws.id} className="hover:bg-[#f8faf6]/70">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link
                          href={`/superadmin/masjid/${ws.id}`}
                          className="font-bold text-sm text-[#111a14] hover:text-[#0e3824] hover:underline"
                        >
                          {ws.name}
                        </Link>
                        {ws.isDemo && (
                          <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-bold">
                            DEMO
                          </span>
                        )}
                        {ws.hasPendingDeletion && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 text-rose-800 px-2 py-0.5 text-[10px] font-bold">
                            <Trash2 size={10} /> Hapus Diminta
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#404c44] mt-0.5">
                        /m/{ws.slug}
                        {ws.city ? ` (${ws.city})` : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          ws.status === "ACTIVE"
                            ? "bg-emerald-100 text-emerald-800"
                            : ws.status === "SUSPENDED"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {ws.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-bold text-[#111a14]">
                        {ws.planCode} ({ws.effectiveStatus})
                      </div>
                      {ws.daysRemaining !== null && (
                        <div className="text-[11px] text-[#404c44]">
                          {ws.daysRemaining} hari tersisa
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 tabular-nums text-[#404c44]">
                      <div>{ws.counts.members} pengurus</div>
                      <div>
                        {ws.counts.reports} laporan, {ws.counts.transactions} transaksi
                      </div>
                    </td>
                    <td className="px-4 py-3.5 tabular-nums font-medium">
                      {formatBytes(ws.storageBytes)}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-2">
                      <Link
                        href={`/m/${ws.slug}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 text-[#404c44] hover:text-[#0e3824] font-semibold"
                      >
                        <ExternalLink size={12} />
                        Portal
                      </Link>
                      <Link
                        href={`/superadmin/masjid/${ws.id}`}
                        className="inline-flex items-center px-3 py-1.5 rounded-lg bg-[#0e3824] hover:bg-[#1b4d36] text-white font-bold"
                      >
                        Kelola
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
