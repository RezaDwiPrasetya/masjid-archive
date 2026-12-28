import Link from "next/link";
import {
  ArrowRight,
  Building2,
  ChevronRight,
  Clock,
  FileText,
  HeartHandshake,
  Receipt,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { PageShell } from "@/components/page-shell";
import { Badge } from "@/components/ui/badge";
import {
  QuickInfaqSearch,
  type VerifiedDonation,
} from "@/components/public-portal/quick-infaq-search";
import {
  ArchiveReportsList,
  type SerializedReport,
} from "@/components/public-portal/archive-reports-list";
import { OfficialBankAccounts } from "@/components/public-portal/official-bank-accounts";
import type { PublicWorkspaceProfile } from "@/lib/workspace-context";
import { parseBankAccounts } from "@/lib/workspace-profile";

export interface PublicPortalExpenseItem {
  category: string;
  label: string;
  badgeLabel: string;
  bg: string;
  bar: string;
  totalAmount: number;
  percentage: number;
  transactionCount: number;
  description: string;
}

interface PublicMosquePortalProps {
  workspace: PublicWorkspaceProfile;
  basePath: string;
  totalBalance: number;
  cashBalance: number;
  bankBalance: number;
  activeYear: number;
  activeMonth: number;
  activeMonthName: string;
  expenseBreakdown: PublicPortalExpenseItem[];
  recentDonations: VerifiedDonation[];
  serializedReports: SerializedReport[];
  totalReportsShown: number;
  hiddenOlderReportsCount: number;
  publicArchiveMonths: number | null;
  showWatermark: boolean;
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function PublicMosquePortal({
  workspace,
  basePath,
  totalBalance,
  cashBalance,
  bankBalance,
  activeYear,
  activeMonth,
  activeMonthName,
  expenseBreakdown,
  recentDonations,
  serializedReports,
  totalReportsShown,
  hiddenOlderReportsCount,
  publicArchiveMonths,
  showWatermark,
}: PublicMosquePortalProps) {
  const bankAccounts = parseBankAccounts(workspace.bankAccounts);

  return (
    <AppShell
      active="/"
      forcePublicMode
      publicBrand={{
        name: workspace.name,
        slug: workspace.slug,
        subtitle: workspace.city
          ? `${workspace.city} · Akuntabilitas Terbuka`
          : "Portal Transparansi Kas",
        isDemo: workspace.isDemo,
      }}
    >
      <PageShell>
        <div className="space-y-8 sm:space-y-10">
          {workspace.isDemo && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-amber-950 shadow-2xs">
              <div className="flex items-start sm:items-center gap-2">
                <Sparkles size={16} className="text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
                <span>
                  <strong>Mode Demo Interaktif:</strong> Seluruh angka dan nama pada portal{" "}
                  <strong>{workspace.name}</strong> adalah data simulasi untuk memperlihatkan pengalaman transparansi jemaah.
                </span>
              </div>
              <Link
                href="/"
                className="font-bold text-amber-900 underline hover:no-underline shrink-0"
              >
                Kembali ke Beranda
              </Link>
            </div>
          )}

          {/* Hero Card */}
          <div className="rounded-3xl bg-[#0e3824] text-white p-6 sm:p-8 lg:p-9 shadow-sm relative overflow-hidden">
            <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
              <div className="lg:col-span-7 space-y-2.5">
                <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-emerald-200/90 font-bold">
                  <ShieldCheck className="h-4 w-4 text-emerald-300" />
                  <span>Total Saldo Kas Terkonsolidasi (Fisik &amp; Bank)</span>
                </div>
                <div className="text-2xl sm:text-3xl lg:text-[36px] font-extrabold font-sans tracking-tight text-white tabular-nums leading-tight">
                  {formatRupiah(totalBalance)}
                </div>
                <p className="text-xs sm:text-sm text-emerald-100/80 max-w-xl leading-relaxed pt-0.5">
                  Dana titipan jemaah {workspace.name} yang dikelola secara amanah untuk kegiatan ibadah, pemeliharaan sarana, dan program sosial umat.
                </p>
              </div>

              <div className="lg:col-span-5 grid grid-cols-2 gap-3 pt-2 lg:pt-0">
                <div className="rounded-2xl border border-emerald-400/20 bg-[#144731]/80 backdrop-blur-sm p-4 space-y-1">
                  <span className="text-[11px] text-emerald-200 font-bold uppercase tracking-wider block truncate">
                    Kas Fisik (Brankas)
                  </span>
                  <span className="text-base sm:text-lg font-bold text-white tabular-nums block">
                    {formatRupiah(cashBalance)}
                  </span>
                  <span className="text-[11px] text-emerald-300/70 block truncate">
                    Tromol &amp; Kas Harian
                  </span>
                </div>

                <div className="rounded-2xl border border-emerald-400/20 bg-[#144731]/80 backdrop-blur-sm p-4 space-y-1">
                  <span className="text-[11px] text-emerald-200 font-bold uppercase tracking-wider block truncate">
                    Kas Bank &amp; QRIS
                  </span>
                  <span className="text-base sm:text-lg font-bold text-white tabular-nums block">
                    {formatRupiah(bankBalance)}
                  </span>
                  <span className="text-[11px] text-emerald-300/70 block truncate">
                    Rekening Resmi DKM
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Section 1: Distribusi Penyaluran Kas */}
          <section id="alokasi-belanja" className="scroll-mt-24 space-y-5 sm:space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-3.5">
              <div>
                <div className="flex items-center gap-2">
                  <Receipt className="h-5 w-5 text-emerald-800" />
                  <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
                    Distribusi Penyaluran Kas Umat
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  Transparansi penggunaan dana kas pada periode {activeMonthName} {activeYear} untuk kemakmuran ibadah {workspace.name}.
                </p>
              </div>
              <Link
                href={`${basePath}/pengeluaran`}
                className="text-xs text-emerald-800 hover:text-emerald-950 font-semibold hover:underline flex items-center gap-1 self-start sm:self-auto shrink-0"
              >
                <span>Buka Rincian Nota Belanja</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {expenseBreakdown.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-2xs">
                <p className="text-sm font-semibold text-slate-700">
                  Belum ada pengeluaran terverifikasi pada periode {activeMonthName} {activeYear}.
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Buka halaman pengeluaran untuk menelusuri catatan pembukuan sebelumnya.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {expenseBreakdown.map((item) => (
                  <div
                    key={item.category}
                    className="rounded-2xl border border-slate-200/90 bg-white hover:bg-slate-50/50 p-5 flex flex-col justify-between space-y-4 transition-all duration-150 shadow-2xs"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${item.bg}`}>
                          {item.badgeLabel}
                        </span>
                        <span className="text-xs font-bold text-slate-500 tabular-nums">
                          {item.percentage.toFixed(1)}%
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900">{item.label}</h3>
                      <p className="text-xs text-slate-500 leading-relaxed line-clamp-2">
                        {item.description}
                      </p>
                    </div>

                    <div className="space-y-2 pt-3 border-t border-slate-100">
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${item.bar}`}
                          style={{ width: `${Math.min(Math.max(item.percentage, 4), 100)}%` }}
                        />
                      </div>

                      <div className="flex items-end justify-between gap-2 pt-1">
                        <div>
                          <span className="text-[10px] text-slate-500 block uppercase tracking-wider font-semibold">
                            Total Penyaluran:
                          </span>
                          <span className="text-lg font-bold text-rose-700 tabular-nums">
                            {formatRupiah(item.totalAmount)}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500 font-medium pb-0.5">
                          {item.transactionCount} transaksi
                        </span>
                      </div>

                      <Link
                        href={`${basePath}/pengeluaran?year=${activeYear}&month=${activeMonth}`}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 hover:underline pt-1"
                      >
                        <span>Lihat Rincian Nota</span>
                        <ChevronRight size={12} />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Section 2: Cek Infaq */}
          <section id="cek-infaq" className="scroll-mt-24 space-y-5 sm:space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-3.5">
              <div>
                <div className="flex items-center gap-2">
                  <HeartHandshake className="h-5 w-5 text-emerald-800" />
                  <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
                    Cek Riwayat Infaq Anda
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  {workspace.showDonorNamesPublicly
                    ? "Pencarian mandiri untuk memastikan dana infaq yang Anda salurkan telah sah tercatat dalam pembukuan DKM."
                    : "Pengurus menyamarkan nama donatur menjadi Hamba Allah di portal publik untuk menjaga privasi. Riwayat nominal tetap terbuka."}
                </p>
              </div>
              <Link
                href={`${basePath}/donatur`}
                className="text-xs text-emerald-800 hover:text-emerald-950 font-semibold hover:underline flex items-center gap-1 self-start sm:self-auto shrink-0"
              >
                <span>Lihat Rekap Donatur</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <QuickInfaqSearch initialDonations={recentDonations} basePath={basePath} />
          </section>

          {/* Section 3: Rekening Resmi & QRIS */}
          <section id="rekening-resmi" className="scroll-mt-24 space-y-5 sm:space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-3.5">
              <div>
                <div className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-emerald-800" />
                  <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
                    Salurkan Infaq &amp; Sedekah Resmi
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  Salurkan amanah infaq Anda melalui kanal resmi atas nama{" "}
                  {workspace.legalTitle || `DKM ${workspace.name}`}.
                </p>
              </div>
            </div>

            <OfficialBankAccounts
              accounts={bankAccounts}
              mosqueName={workspace.name}
              legalTitle={workspace.legalTitle}
              qrisImageUrl={workspace.qrisImageUrl}
            />
          </section>

          {/* Section 4: Arsip Buku Kas */}
          <section id="arsip-laporan" className="scroll-mt-24 space-y-5 sm:space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-3.5">
              <div>
                <div className="flex items-center gap-2.5 mb-1 flex-wrap">
                  <FileText className="h-5 w-5 text-emerald-800" />
                  <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
                    Arsip Buku Kas Fisik &amp; Laporan Berkala
                  </h2>
                  <Badge
                    variant="secondary"
                    size="sm"
                    className="bg-slate-100 text-slate-700 border-slate-200"
                  >
                    {totalReportsShown} Laporan
                  </Badge>
                </div>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  Dokumentasi pindaian buku kas mingguan yang telah diunggah dan diverifikasi oleh pengurus DKM.
                </p>
              </div>
              <Link
                href={`${basePath}/cari`}
                className="text-xs text-emerald-800 hover:text-emerald-950 font-semibold hover:underline flex items-center gap-1 self-start sm:self-auto shrink-0"
              >
                <span>Buka Pencarian Arsip</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {publicArchiveMonths !== null && hiddenOlderReportsCount > 0 && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-950 flex items-start gap-2.5">
                <Clock size={16} className="text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Portal paket Starter menampilkan arsip publik{" "}
                  <strong>{publicArchiveMonths} bulan kalender terakhir</strong>. Terdapat{" "}
                  {hiddenOlderReportsCount} laporan lama yang tetap tersimpan aman di dashboard pengurus.
                </span>
              </div>
            )}

            <ArchiveReportsList reports={serializedReports} basePath={basePath} />
          </section>

          {/* Watermark Paket Starter */}
          {showWatermark && (
            <footer className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
              <span>
                Dikelola dengan{" "}
                <Link href="/" className="font-bold text-emerald-800 hover:underline">
                  Masjid Archive
                </Link>
              </span>
              <span>Transparansi kas digital untuk pengurus DKM</span>
            </footer>
          )}
        </div>
      </PageShell>
    </AppShell>
  );
}
