import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  Receipt,
  User,
  AlertCircle,
  FileText,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { PageShell } from "@/components/page-shell";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { getActiveOrDefaultWorkspace } from "@/lib/server-workspace";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { workspace } = await getActiveOrDefaultWorkspace();
  const donor = await prisma.donor.findFirst({
    where: { id, workspaceId: workspace.id },
    select: { name: true },
  });
  return {
    title: donor ? `Profil Donatur: ${donor.name}` : "Profil Donatur",
  };
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export default async function DonorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { workspace } = await getActiveOrDefaultWorkspace();

  // Query data donatur dan riwayat transaksi terverifikasi terisolasi per workspaceId
  const donor = await prisma.donor.findFirst({
    where: { id, workspaceId: workspace.id },
    include: {
      transactions: {
        where: {
          workspaceId: workspace.id,
          isVerified: true,
          type: "pemasukan",
        },
        include: {
          report: {
            select: {
              id: true,
              reportDate: true,
            },
          },
        },
        orderBy: [{ transactionDate: "desc" }, { id: "desc" }],
      },
    },
  });

  // Handle 404: Donatur tidak ditemukan
  if (!donor) {
    return (
      <AppShell active="/donatur">
        <PageShell>
          <div className="mx-auto max-w-xl py-12">
            <div className="rounded-2xl border border-error/20 bg-surface-container p-8 text-center shadow-xs">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-error/10 text-error">
                <AlertCircle size={32} />
              </div>
              <h1 className="text-2xl font-bold text-on-surface">
                Donatur Tidak Ditemukan
              </h1>
              <p className="mt-2 text-sm text-on-surface-variant">
                Data profil donatur dengan ID <code className="bg-surface-container-high px-1.5 py-0.5 rounded font-mono text-xs">{id}</code> tidak ditemukan di sistem atau belum memiliki transaksi terverifikasi.
              </p>
              <div className="mt-6">
                <Link href="/donatur">
                  <Button variant="default">
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Kembali ke Daftar Donatur
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </PageShell>
      </AppShell>
    );
  }

  const totalContribution = donor.transactions.reduce(
    (sum, t) => sum + Number(t.amount),
    0
  );

  const averagePerDonation =
    donor.transactions.length > 0
      ? totalContribution / donor.transactions.length
      : 0;

  return (
    <AppShell active="/donatur">
      <PageShell>
        <div className="space-y-6 sm:space-y-8">
          {/* HEADER ATAS DI KANVAS TERANG */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <Link
                href="/donatur"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors"
              >
                <ArrowLeft size={14} /> Kembali ke Daftar Donatur
              </Link>
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800">
                Donatur Terverifikasi
              </span>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0e3824] text-white shadow-xs">
                <User size={24} className="text-emerald-300" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight font-sans">
                  {donor.name}
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Profil donatur tercatat dalam buku kas DKM {workspace.name}
                </p>
              </div>
            </div>
          </div>

          {/* HERO CARD MELAYANG */}
          <div className="rounded-3xl bg-[#0e3824] text-white p-6 sm:p-8 lg:p-9 shadow-sm relative overflow-hidden">
            <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

            <div className="relative z-10 flex flex-wrap items-baseline gap-6 sm:gap-10">
              <div>
                <span className="text-xs text-emerald-200/90 font-bold uppercase tracking-wider block">Total Kontribusi Terverifikasi</span>
                <div className="text-2xl sm:text-3xl lg:text-[34px] font-extrabold text-white tabular-nums mt-1 leading-tight">
                  {formatRupiah(totalContribution)}
                </div>
              </div>

              <div className="border-l border-emerald-400/20 pl-6 sm:pl-8">
                <span className="text-xs text-emerald-200/90 font-bold uppercase tracking-wider block">Frekuensi Infaq</span>
                <div className="text-base sm:text-lg lg:text-xl font-bold text-white tabular-nums mt-1">
                  {donor.transactions.length} <span className="text-xs font-normal text-emerald-200/80">kali tercatat</span>
                </div>
              </div>

              <div className="border-l border-emerald-400/20 pl-6 sm:pl-8">
                <span className="text-xs text-emerald-200/90 font-bold uppercase tracking-wider block">Rata-rata per Infaq</span>
                <div className="text-base sm:text-lg lg:text-xl font-bold text-white tabular-nums mt-1">
                  {formatRupiah(averagePerDonation)}
                </div>
              </div>
            </div>
          </div>
          {/* Riwayat Transaksi - Format Buku Besar */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <Receipt className="h-4 w-4 text-emerald-800" />
                <h2 className="text-lg font-extrabold tracking-tight text-slate-900 font-sans">
                  Riwayat Infaq Terverifikasi ({donor.transactions.length})
                </h2>
              </div>
              <span className="text-xs text-slate-500 tabular-nums">
                Rata-rata: <strong className="text-slate-800 font-bold">{formatRupiah(averagePerDonation)}</strong> per infaq
              </span>
            </div>

            {donor.transactions.length === 0 ? (
              <div className="p-12 text-center text-slate-500 rounded-2xl border border-dashed border-slate-300 bg-white shadow-2xs">
                <p className="text-sm font-semibold text-slate-700">Belum ada riwayat transaksi terverifikasi untuk donatur ini.</p>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-2xs divide-y divide-slate-100">
                {donor.transactions.map((tx) => {
                  const txDate = tx.transactionDate ?? tx.report.reportDate;
                  const dateStr = new Date(txDate).toLocaleDateString("id-ID", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  });

                  return (
                    <div
                      key={tx.id}
                      className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-4 sm:p-5 gap-3 transition-colors hover:bg-slate-50/70"
                    >
                      <div className="flex items-start gap-3.5">
                        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-2xs">
                          <Receipt size={16} />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {tx.description || "Infaq Kas Masjid"}
                          </p>
                          <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1">
                            <Calendar size={12} className="text-slate-400" />
                            <span>{dateStr}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4 ml-11 sm:ml-0">
                        <span className="text-base sm:text-lg font-bold text-emerald-800 tabular-nums">
                          +{formatRupiah(Number(tx.amount))}
                        </span>

                        <Link
                          href={`/laporan/${tx.reportId}`}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-emerald-800 bg-white hover:bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl transition-colors shadow-2xs"
                        >
                          <FileText size={13} />
                          <span>Laporan</span>
                          <ExternalLink size={10} className="opacity-70" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </PageShell>
    </AppShell>
  );
}
