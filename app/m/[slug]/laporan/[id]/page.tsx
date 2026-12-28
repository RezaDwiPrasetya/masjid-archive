import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  ImageOff,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import {
  getPublicArchiveCutoffDate,
  maskDonorNameIfPrivate,
  resolvePublicWorkspace,
} from "@/lib/workspace-context";
import { getWorkspaceEntitlement } from "@/lib/subscription";
import { AppShell } from "@/components/app-shell";
import { PageShell } from "@/components/page-shell";
import { Button } from "@/components/ui/button";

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

function fmtRupiah(n: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(n);
}

function downloadUrl(fileUrl: string, fileName: string): string {
  return `${fileUrl}?download=${encodeURIComponent(fileName)}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const workspace = await resolvePublicWorkspace(slug);
  if (!workspace) return { title: "Laporan Tidak Ditemukan" };
  const report = await prisma.report.findFirst({
    where: { id, workspaceId: workspace.id },
    select: { weekOfMonth: true, month: true, year: true },
  });
  return {
    title: report
      ? `Laporan Pekan ${report.weekOfMonth} (${report.month}/${report.year}) | ${workspace.name}`
      : "Laporan Tidak Ditemukan",
  };
}

export default async function PublicMosqueReportDetailPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const workspace = await resolvePublicWorkspace(slug);
  if (!workspace) notFound();

  const entitlement = await getWorkspaceEntitlement(workspace.id);
  const cutoffDate = getPublicArchiveCutoffDate(
    entitlement.planLimits.publicArchiveMonths
  );

  const report = await prisma.report.findFirst({
    where: {
      id,
      workspaceId: workspace.id,
      ...(cutoffDate ? { reportDate: { gte: cutoffDate } } : {}),
    },
    select: {
      id: true,
      reportDate: true,
      year: true,
      month: true,
      weekOfMonth: true,
      initialBalance: true,
      finalBalance: true,
      attachments: {
        select: {
          id: true,
          fileUrl: true,
          fileType: true,
          originalFileName: true,
          fileSizeBytes: true,
        },
      },
      transactions: {
        where: { workspaceId: workspace.id, isVerified: true },
        orderBy: [{ transactionDate: "asc" }, { id: "asc" }],
        select: {
          id: true,
          type: true,
          amount: true,
          description: true,
          category: true,
          transactionDate: true,
          donorNameRaw: true,
          donor: { select: { name: true } },
        },
      },
    },
  });

  if (!report) notFound();

  const totalMasuk = report.transactions
    .filter((t) => t.type === "pemasukan")
    .reduce((s, t) => s + Number(t.amount), 0);
  const totalKeluar = report.transactions
    .filter((t) => t.type === "pengeluaran")
    .reduce((s, t) => s + Number(t.amount), 0);
  const netChange = totalMasuk - totalKeluar;
  const initialBalance = report.initialBalance ? Number(report.initialBalance) : null;
  const calculatedFinal = initialBalance !== null ? initialBalance + netChange : null;
  const finalBalance = report.finalBalance ? Number(report.finalBalance) : null;
  const heroValue = calculatedFinal ?? finalBalance ?? totalMasuk;

  const basePath = `/m/${workspace.slug}`;
  const exportQuery = `?slug=${encodeURIComponent(workspace.slug)}`;

  return (
    <AppShell
      active="/cari"
      forcePublicMode
      publicBrand={{
        name: workspace.name,
        slug: workspace.slug,
        subtitle: workspace.city ? `${workspace.city} · Detail Laporan` : "Detail Laporan",
        isDemo: workspace.isDemo,
      }}
    >
      <PageShell>
        <div className="space-y-6">
          <div className="rounded-3xl bg-[#0e3824] text-white p-6 sm:p-8 shadow-sm relative overflow-hidden">
            <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
            <div className="relative z-10 space-y-5">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <Link
                  href={`${basePath}#arsip-laporan`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-200 hover:text-white"
                >
                  <ArrowLeft size={14} /> Kembali ke Portal {workspace.name}
                </Link>
                <span className="rounded-full bg-white/10 border border-white/15 px-3 py-1 text-xs font-semibold text-emerald-200 inline-flex items-center gap-1">
                  <CheckCircle2 size={12} /> Terverifikasi DKM
                </span>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                    Laporan Kas Pekan {report.weekOfMonth ?? 1} (
                    {MONTH_NAMES[report.month - 1] ?? `Bulan ${report.month}`} {report.year})
                  </h1>
                  <p className="text-xs sm:text-sm text-emerald-100/80 mt-1">
                    {workspace.name} |{" "}
                    {new Date(report.reportDate).toLocaleDateString("id-ID", {
                      dateStyle: "full",
                    })}
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  <a href={`/api/reports/${report.id}/export/pdf${exportQuery}`} download>
                    <Button className="h-9 rounded-xl bg-white hover:bg-emerald-50 text-[#0e3824] text-xs font-bold gap-1.5">
                      <FileText size={14} /> Unduh PDF
                    </Button>
                  </a>
                  <a href={`/api/reports/${report.id}/export/excel${exportQuery}`} download>
                    <Button
                      variant="outline"
                      className="h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-semibold gap-1.5"
                    >
                      <FileSpreadsheet size={14} /> Unduh Excel
                    </Button>
                  </a>
                </div>
              </div>

              <div className="border-t border-white/10 pt-5 grid grid-cols-1 sm:grid-cols-3 gap-5">
                <div>
                  <span className="text-xs text-emerald-200 font-bold uppercase tracking-wider block">
                    {calculatedFinal !== null || finalBalance !== null
                      ? "Saldo Kas Akhir Pekan"
                      : "Total Pemasukan Pekan"}
                  </span>
                  <div className="text-2xl sm:text-3xl font-extrabold tabular-nums mt-1">
                    {fmtRupiah(heroValue)}
                  </div>
                </div>
                <div className="sm:border-l sm:border-emerald-400/20 sm:pl-5">
                  <span className="text-xs text-emerald-200 font-bold uppercase tracking-wider block">
                    Pemasukan
                  </span>
                  <div className="text-xl font-bold text-emerald-300 tabular-nums mt-1">
                    + {fmtRupiah(totalMasuk)}
                  </div>
                </div>
                <div className="sm:border-l sm:border-emerald-400/20 sm:pl-5">
                  <span className="text-xs text-emerald-200 font-bold uppercase tracking-wider block">
                    Pengeluaran
                  </span>
                  <div className="text-xl font-bold text-rose-300 tabular-nums mt-1">
                    - {fmtRupiah(totalKeluar)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Lampiran Dokumen */}
          <section className="space-y-4">
            <h2 className="text-lg font-extrabold text-slate-900">
              Lampiran Pindaian ({report.attachments.length})
            </h2>
            {report.attachments.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
                <ImageOff size={32} className="mx-auto mb-2" />
                <p className="text-sm">Belum ada lampiran untuk laporan ini.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {report.attachments.map((att) => (
                  <div
                    key={att.id}
                    className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs"
                  >
                    {att.fileType === "image" && (
                      <div className="bg-slate-900/5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={att.fileUrl}
                          alt={att.originalFileName}
                          className="max-h-[65vh] w-full object-contain"
                        />
                      </div>
                    )}
                    <div className="p-4 flex items-center justify-between gap-2 flex-wrap border-t border-slate-100">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {att.originalFileName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {(att.fileSizeBytes / 1024 / 1024).toFixed(2)} MB
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <a href={att.fileUrl} target="_blank" rel="noopener noreferrer">
                          <Button size="sm" variant="outline" className="h-8 rounded-xl text-xs gap-1.5">
                            <ExternalLink size={13} /> Buka
                          </Button>
                        </a>
                        <a href={downloadUrl(att.fileUrl, att.originalFileName)}>
                          <Button size="sm" variant="outline" className="h-8 rounded-xl text-xs gap-1.5">
                            <Download size={13} /> Unduh
                          </Button>
                        </a>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Rincian Transaksi Terverifikasi */}
          <section className="space-y-4">
            <h2 className="text-lg font-extrabold text-slate-900">
              Mutasi Kas Terverifikasi ({report.transactions.length})
            </h2>
            {report.transactions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                Belum ada transaksi terverifikasi pada laporan ini.
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden divide-y divide-slate-100 shadow-2xs">
                {report.transactions.map((tx) => {
                  const rawSource = tx.donor?.name || tx.donorNameRaw || null;
                  const sourceLabel =
                    tx.type === "pemasukan"
                      ? maskDonorNameIfPrivate(
                          rawSource,
                          workspace.showDonorNamesPublicly
                        ) || "Hamba Allah"
                      : tx.category || "Operasional";

                  return (
                    <div
                      key={tx.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/70"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-sm font-bold text-slate-900">
                          {tx.description || "Transaksi Kas"}
                        </p>
                        <p className="text-xs text-slate-500">
                          {tx.type === "pemasukan" ? "Dari:" : "Kategori:"}{" "}
                          <span className="font-medium text-slate-700">{sourceLabel}</span>
                        </p>
                      </div>
                      <span
                        className={`text-base font-bold tabular-nums shrink-0 ${
                          tx.type === "pemasukan" ? "text-emerald-800" : "text-rose-700"
                        }`}
                      >
                        {tx.type === "pemasukan" ? "+" : "-"} {fmtRupiah(Number(tx.amount))}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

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
