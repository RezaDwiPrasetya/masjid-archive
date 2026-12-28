import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  getPublicArchiveCutoffDate,
  maskDonorNameIfPrivate,
  resolvePublicWorkspace,
} from "@/lib/workspace-context";
import { getWorkspaceEntitlement } from "@/lib/subscription";
import { getTreasuryBaselineCashBalance } from "@/lib/treasury";
import {
  PublicMosquePortal,
  type PublicPortalExpenseItem,
} from "@/components/public-portal/public-mosque-portal";
import type { VerifiedDonation } from "@/components/public-portal/quick-infaq-search";
import type { SerializedReport } from "@/components/public-portal/archive-reports-list";

export const dynamic = "force-dynamic";

const MONTH_NAMES = [
  "",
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

const CATEGORY_STYLES: Record<
  string,
  { bg: string; bar: string; badgeLabel: string; name: string }
> = {
  operasional: {
    bg: "bg-blue-500/10 text-blue-700 border-blue-200",
    bar: "bg-blue-600",
    badgeLabel: "Operasional Rutin",
    name: "Operasional",
  },
  pembangunan: {
    bg: "bg-amber-500/10 text-amber-800 border-amber-200",
    bar: "bg-amber-600",
    badgeLabel: "Pembangunan & Sarana",
    name: "Pembangunan",
  },
  sosial: {
    bg: "bg-emerald-500/10 text-emerald-800 border-emerald-200",
    bar: "bg-emerald-600",
    badgeLabel: "Santunan & Dakwah",
    name: "Sosial & Dakwah",
  },
  honor: {
    bg: "bg-violet-500/10 text-violet-800 border-violet-200",
    bar: "bg-violet-600",
    badgeLabel: "Honor Petugas & Imam",
    name: "Honor Petugas",
  },
  konsumsi: {
    bg: "bg-rose-500/10 text-rose-800 border-rose-200",
    bar: "bg-rose-600",
    badgeLabel: "Konsumsi & Taklim",
    name: "Konsumsi",
  },
  administrasi: {
    bg: "bg-slate-500/10 text-slate-800 border-slate-200",
    bar: "bg-slate-600",
    badgeLabel: "Administrasi & ATK",
    name: "Administrasi",
  },
  lainnya: {
    bg: "bg-stone-500/10 text-stone-800 border-stone-200",
    bar: "bg-stone-600",
    badgeLabel: "Kebutuhan Lainnya",
    name: "Lainnya",
  },
};

const CATEGORY_DESCRIPTIONS: Record<string, string> = {
  operasional:
    "Pembayaran listrik PLN, air PDAM, kebersihan, perawatan sound system, dan operasional ibadah harian.",
  pembangunan:
    "Renovasi fisik sarana masjid, perbaikan tempat wudhu, pengecatan, dan pemeliharaan sarana ibadah.",
  sosial:
    "Santunan anak yatim piatu, bantuan dhuafa lingkungan masjid, dan program kepedulian sosial umat.",
  honor:
    "Honorarium marbot masjid, imam rawatib, khatib salat Jumat, muadzin, dan penceramah taklim.",
  konsumsi:
    "Penyediaan konsumsi buka puasa sunnah, konsumsi gotong royong, dan jamuan takmir pengajian.",
  administrasi:
    "Pengadaan kertas buletin Jumat, amplop tromol, ATK pembukuan kas, dan operasional kantor DKM.",
  lainnya: "Pengeluaran kas terverifikasi lainnya untuk perlengkapan darurat masjid.",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const workspace = await resolvePublicWorkspace(slug);
  if (!workspace) {
    return { title: "Portal Masjid Tidak Ditemukan | Masjid Archive" };
  }
  const cityLabel = workspace.city ? `, ${workspace.city}` : "";
  return {
    title: `Portal Transparansi Kas | ${workspace.name}`,
    description: `Laporan keuangan kas dan arsip digital transparan DKM ${workspace.name}${cityLabel}.`,
  };
}

export default async function PublicMosquePortalPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const workspace = await resolvePublicWorkspace(slug);
  if (!workspace) {
    notFound();
  }

  const entitlement = await getWorkspaceEntitlement(workspace.id);
  const archiveMonths = entitlement.planLimits.publicArchiveMonths;
  const cutoffDate = getPublicArchiveCutoffDate(archiveMonths);

  const [reports, verifiedTransactions, transfers, baselineCash, hiddenOlderReportsCount] =
    await Promise.all([
      prisma.report.findMany({
        where: {
          workspaceId: workspace.id,
          ...(cutoffDate ? { reportDate: { gte: cutoffDate } } : {}),
        },
        orderBy: { reportDate: "desc" },
        select: {
          id: true,
          reportDate: true,
          year: true,
          month: true,
          weekOfMonth: true,
          attachments: {
            select: { id: true, fileType: true, fileUrl: true },
          },
          transactions: {
            where: { workspaceId: workspace.id, isVerified: true },
            select: { type: true, amount: true, category: true },
          },
        },
      }),
      prisma.transaction.findMany({
        where: { workspaceId: workspace.id, isVerified: true },
        select: {
          id: true,
          type: true,
          amount: true,
          category: true,
          paymentMethod: true,
          description: true,
          transactionDate: true,
          donorNameRaw: true,
          donor: { select: { name: true } },
          reportId: true,
          report: { select: { reportDate: true } },
        },
        orderBy: { transactionDate: "desc" },
      }),
      prisma.treasuryTransfer.findMany({
        where: { workspaceId: workspace.id },
        select: { fromAccount: true, toAccount: true, amount: true },
      }),
      getTreasuryBaselineCashBalance(workspace.id),
      cutoffDate
        ? prisma.report.count({
            where: { workspaceId: workspace.id, reportDate: { lt: cutoffDate } },
          })
        : Promise.resolve(0),
    ]);

  let cashIn = 0;
  let cashOut = 0;
  let bankIn = 0;
  let bankOut = 0;

  for (const tx of verifiedTransactions) {
    const amount = Number(tx.amount);
    const isCash = (tx.paymentMethod ?? "TUNAI").toUpperCase() === "TUNAI";
    if (tx.type === "pemasukan") {
      if (isCash) cashIn += amount;
      else bankIn += amount;
    } else if (tx.type === "pengeluaran") {
      if (isCash) cashOut += amount;
      else bankOut += amount;
    }
  }

  let transfersBankToCash = 0;
  let transfersCashToBank = 0;
  for (const tr of transfers) {
    const amount = Number(tr.amount);
    if (tr.fromAccount === "BANK" && tr.toAccount === "TUNAI") {
      transfersBankToCash += amount;
    } else if (tr.fromAccount === "TUNAI" && tr.toAccount === "BANK") {
      transfersCashToBank += amount;
    }
  }

  const cashBalance =
    baselineCash + cashIn - cashOut + transfersBankToCash - transfersCashToBank;
  const bankBalance =
    bankIn - bankOut + transfersCashToBank - transfersBankToCash;
  const totalBalance = cashBalance + bankBalance;

  const latestReport = reports[0];
  const activeYear = latestReport ? latestReport.year : new Date().getUTCFullYear();
  const activeMonth = latestReport ? latestReport.month : new Date().getUTCMonth() + 1;

  const monthExpenses = verifiedTransactions.filter((t) => {
    if (t.type !== "pengeluaran") return false;
    const dateObj = t.transactionDate
      ? new Date(t.transactionDate)
      : t.report?.reportDate
      ? new Date(t.report.reportDate)
      : null;
    if (!dateObj) return false;
    return (
      dateObj.getUTCFullYear() === activeYear &&
      dateObj.getUTCMonth() + 1 === activeMonth
    );
  });

  const totalMonthExpense = monthExpenses.reduce((acc, t) => acc + Number(t.amount), 0);
  const categoryAggregates: Record<string, { total: number; count: number }> = {};
  for (const t of monthExpenses) {
    const cat = t.category || "lainnya";
    if (!categoryAggregates[cat]) categoryAggregates[cat] = { total: 0, count: 0 };
    categoryAggregates[cat].total += Number(t.amount);
    categoryAggregates[cat].count += 1;
  }

  const expenseBreakdown: PublicPortalExpenseItem[] = Object.entries(categoryAggregates)
    .map(([cat, data]) => {
      const percentage = totalMonthExpense > 0 ? (data.total / totalMonthExpense) * 100 : 0;
      const meta = CATEGORY_STYLES[cat] ?? {
        bg: "bg-slate-100 text-slate-700 border-slate-200",
        bar: "bg-emerald-700",
        badgeLabel: "Kebutuhan Kas",
        name: cat,
      };
      return {
        category: cat,
        label: meta.name,
        badgeLabel: meta.badgeLabel,
        bg: meta.bg,
        bar: meta.bar,
        totalAmount: data.total,
        percentage,
        transactionCount: data.count,
        description:
          CATEGORY_DESCRIPTIONS[cat] ??
          "Penyaluran kebutuhan operasional dan sarana ibadah DKM.",
      };
    })
    .sort((a, b) => b.totalAmount - a.totalAmount);

  const serializedReports: SerializedReport[] = reports.map((r) => ({
    id: r.id,
    reportDate: r.reportDate instanceof Date ? r.reportDate.toISOString() : String(r.reportDate),
    year: r.year,
    month: r.month,
    weekOfMonth: r.weekOfMonth,
    attachmentsCount: r.attachments.length,
    verifiedTxCount: r.transactions.length,
  }));

  const recentDonations: VerifiedDonation[] = verifiedTransactions
    .filter((t) => {
      if (t.type !== "pemasukan") return false;
      if (!cutoffDate) return true;
      const refDate = t.report?.reportDate ?? t.transactionDate;
      return refDate ? refDate >= cutoffDate : false;
    })
    .sort((a, b) => {
      const dateA = new Date(a.transactionDate ?? a.report?.reportDate ?? 0).getTime();
      const dateB = new Date(b.transactionDate ?? b.report?.reportDate ?? 0).getTime();
      return dateB - dateA;
    })
    .slice(0, 50)
    .map((t) => {
      const rawDate = t.transactionDate ?? t.report?.reportDate;
      const d = rawDate ? new Date(rawDate) : null;
      const dateStr = d
        ? d.toLocaleDateString("id-ID", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })
        : "Tercatat di kas";
      const rawDonorName = t.donor?.name || t.donorNameRaw || "Hamba Allah";
      return {
        id: t.id,
        donorName:
          maskDonorNameIfPrivate(rawDonorName, workspace.showDonorNamesPublicly) ??
          "Hamba Allah",
        amount: Number(t.amount),
        date: dateStr,
        category: t.category,
        reportId: t.reportId,
        description: workspace.showDonorNamesPublicly ? t.description : null,
      };
    });

  return (
    <PublicMosquePortal
      workspace={workspace}
      basePath={`/m/${workspace.slug}`}
      totalBalance={totalBalance}
      cashBalance={cashBalance}
      bankBalance={bankBalance}
      activeYear={activeYear}
      activeMonth={activeMonth}
      activeMonthName={MONTH_NAMES[activeMonth] ?? ""}
      expenseBreakdown={expenseBreakdown}
      recentDonations={recentDonations}
      serializedReports={serializedReports}
      totalReportsShown={reports.length}
      hiddenOlderReportsCount={hiddenOlderReportsCount}
      publicArchiveMonths={archiveMonths}
      showWatermark={entitlement.entitlements.showWatermark}
    />
  );
}
