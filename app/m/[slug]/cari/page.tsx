import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  getPublicArchiveCutoffDate,
  resolvePublicWorkspace,
} from "@/lib/workspace-context";
import { getWorkspaceEntitlement } from "@/lib/subscription";
import { AppShell } from "@/components/app-shell";
import { PageShell } from "@/components/page-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileSearch,
  FileText,
  Search,
} from "lucide-react";

export const dynamic = "force-dynamic";

const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function valueOf(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const workspace = await resolvePublicWorkspace(slug);
  return {
    title: workspace
      ? `Arsip Laporan | ${workspace.name}`
      : "Arsip Laporan Tidak Ditemukan",
  };
}

export default async function PublicMosqueArchivePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { slug } = await params;
  const workspace = await resolvePublicWorkspace(slug);
  if (!workspace) notFound();

  const entitlement = await getWorkspaceEntitlement(workspace.id);
  const cutoffDate = getPublicArchiveCutoffDate(
    entitlement.planLimits.publicArchiveMonths
  );

  const query = await searchParams;
  const keyword = valueOf(query.keyword);
  const year = valueOf(query.year);
  const month = valueOf(query.month);

  const reports = await prisma.report.findMany({
    where: {
      workspaceId: workspace.id,
      ...(cutoffDate ? { reportDate: { gte: cutoffDate } } : {}),
      ...(year ? { year: Number(year) } : {}),
      ...(month ? { month: Number(month) } : {}),
    },
    orderBy: { reportDate: "desc" },
    select: {
      id: true,
      reportDate: true,
      year: true,
      month: true,
      weekOfMonth: true,
      attachments: { select: { id: true, fileType: true, fileUrl: true } },
      transactions: {
        where: { workspaceId: workspace.id, isVerified: true },
        select: { type: true, amount: true },
      },
    },
  });

  const years = Array.from(new Set(reports.map((r) => r.year))).sort((a, b) => b - a);
  const filtered = keyword
    ? reports.filter((r) => {
        const monthName = MONTH_NAMES[r.month - 1] ?? "";
        const target = `${new Date(r.reportDate).toLocaleDateString("id-ID")} ${monthName} pekan ${r.weekOfMonth ?? ""}`.toLowerCase();
        return target.includes(keyword.toLowerCase());
      })
    : reports;

  const basePath = `/m/${workspace.slug}`;

  return (
    <AppShell
      active="/cari"
      forcePublicMode
      publicBrand={{
        name: workspace.name,
        slug: workspace.slug,
        subtitle: workspace.city
          ? `${workspace.city} · Arsip Laporan`
          : "Arsip Laporan Publik",
        isDemo: workspace.isDemo,
      }}
    >
      <PageShell>
        <div className="space-y-6">
          <div className="rounded-3xl bg-[#0e3824] text-white p-6 sm:p-8 shadow-sm relative overflow-hidden">
            <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                  {workspace.name}
                </p>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">
                  Arsip Laporan Kas Publik
                </h1>
                <p className="text-xs sm:text-sm text-emerald-100/80 mt-1">
                  {entitlement.planLimits.publicArchiveMonths !== null
                    ? `Menampilkan arsip ${entitlement.planLimits.publicArchiveMonths} bulan kalender terakhir.`
                    : "Seluruh pindaian buku kas mingguan terverifikasi."}
                </p>
              </div>
              <div className="text-2xl font-extrabold tabular-nums">
                {filtered.length} Dokumen
              </div>
            </div>
          </div>

          <form className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-5">
              <label htmlFor="keyword" className="mb-1 block text-xs font-semibold text-slate-600">
                Kata Kunci
              </label>
              <Input
                id="keyword"
                name="keyword"
                defaultValue={keyword}
                placeholder="Tanggal, bulan, atau pekan..."
                className="rounded-xl h-10"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="year" className="mb-1 block text-xs font-semibold text-slate-600">
                Tahun
              </label>
              <select
                id="year"
                name="year"
                defaultValue={year}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="">Semua</option>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="month" className="mb-1 block text-xs font-semibold text-slate-600">
                Bulan
              </label>
              <select
                id="month"
                name="month"
                defaultValue={month}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="">Semua bulan</option>
                {MONTH_NAMES.map((m, idx) => (
                  <option key={m} value={idx + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <Button
                type="submit"
                className="h-10 w-full rounded-xl bg-[#0e3824] hover:bg-[#144731] text-white gap-1.5 text-xs font-bold"
              >
                <Search size={14} />
                <span>Filter</span>
              </Button>
            </div>
          </form>

          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-2">
              <FileSearch className="h-10 w-10 text-slate-400 mx-auto" />
              <p className="text-sm font-bold text-slate-800">Tidak ada laporan ditemukan</p>
              <p className="text-xs text-slate-500">
                Coba ubah filter tahun atau bulan pencarian Anda.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((report) => {
                const masuk = report.transactions
                  .filter((t) => t.type === "pemasukan")
                  .reduce((s, t) => s + Number(t.amount), 0);
                const keluar = report.transactions
                  .filter((t) => t.type === "pengeluaran")
                  .reduce((s, t) => s + Number(t.amount), 0);
                const thumb = report.attachments.find((a) => a.fileType === "image");
                const formatted = new Date(report.reportDate).toLocaleDateString("id-ID", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                });

                return (
                  <Link
                    key={report.id}
                    href={`${basePath}/laporan/${report.id}`}
                    className="group rounded-2xl border border-slate-200 bg-white overflow-hidden hover:border-emerald-600/50 transition-all shadow-2xs flex flex-col"
                  >
                    <div className="aspect-[16/10] bg-slate-100 relative overflow-hidden">
                      {thumb ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={thumb.fileUrl}
                          alt={`Laporan ${formatted}`}
                          className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center text-slate-300">
                          <FileText size={30} />
                        </div>
                      )}
                      <span className="absolute top-2 left-2 rounded-md bg-[#0e3824]/90 px-2 py-0.5 text-[10px] font-bold text-white">
                        Pekan {report.weekOfMonth ?? 1}
                      </span>
                      <span className="absolute top-2 right-2 rounded-md bg-emerald-600/90 px-2 py-0.5 text-[10px] font-semibold text-white inline-flex items-center gap-1">
                        {report.transactions.length > 0 ? (
                          <>
                            <CheckCircle2 size={10} /> Terverifikasi
                          </>
                        ) : (
                          <>
                            <Clock size={10} /> Arsip
                          </>
                        )}
                      </span>
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1 text-[11px] text-slate-500">
                            <CalendarDays size={12} />
                            <span>
                              {MONTH_NAMES[report.month - 1]} {report.year}
                            </span>
                          </div>
                          <h2 className="text-sm font-bold text-slate-900 group-hover:text-emerald-800 mt-0.5">
                            {formatted}
                          </h2>
                        </div>
                        <ArrowRight size={15} className="text-slate-400 group-hover:text-emerald-800 shrink-0 mt-1" />
                      </div>
                      <div className="flex items-center gap-2 pt-2 border-t border-slate-100 text-[11px] font-bold tabular-nums">
                        <span className="text-emerald-800">+{formatRupiah(masuk)}</span>
                        <span className="text-slate-300">|</span>
                        <span className="text-rose-700">-{formatRupiah(keluar)}</span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          {entitlement.entitlements.showWatermark && (
            <footer className="pt-4 border-t border-slate-200 text-center text-xs text-slate-500">
              Dikelola dengan{" "}
              <Link href="/" className="font-bold text-emerald-800 hover:underline">
                Masjid Archive
              </Link>
            </footer>
          )}
        </div>
      </PageShell>
    </AppShell>
  );
}
