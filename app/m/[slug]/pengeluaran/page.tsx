import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { resolvePublicWorkspace } from "@/lib/workspace-context";
import { EXPENSE_CATEGORIES } from "@/lib/expense-categories";
import { getAvailableYears } from "@/lib/period-filter";
import { AppShell } from "@/components/app-shell";
import {
  ExpensesClient,
  type ExpenseCategoryBreakdown,
} from "@/components/expenses-client";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const workspace = await resolvePublicWorkspace(slug);
  return {
    title: workspace
      ? `Rekap Pengeluaran | ${workspace.name}`
      : "Rekap Pengeluaran Tidak Ditemukan",
  };
}

export default async function PublicMosqueExpensesPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const workspace = await resolvePublicWorkspace(slug);
  if (!workspace) notFound();

  const whereVerifiedExpenses = {
    workspaceId: workspace.id,
    isVerified: true,
    type: "pengeluaran" as const,
  };

  const [availableYears, totalAgg, byCategory, transactionsRaw] = await Promise.all([
    getAvailableYears(workspace.id),
    prisma.transaction.aggregate({
      where: whereVerifiedExpenses,
      _sum: { amount: true },
      _count: { id: true },
    }),
    prisma.transaction.groupBy({
      by: ["category"],
      where: whereVerifiedExpenses,
      _sum: { amount: true },
      _count: { id: true },
      orderBy: { _sum: { amount: "desc" } },
    }),
    prisma.transaction.findMany({
      where: whereVerifiedExpenses,
      include: {
        report: {
          select: {
            id: true,
            reportDate: true,
            year: true,
            month: true,
            weekOfMonth: true,
          },
        },
      },
      orderBy: [{ transactionDate: "desc" }, { id: "desc" }],
    }),
  ]);

  const totalAmount = Number(totalAgg._sum.amount ?? 0);
  const transactionCount = totalAgg._count.id;

  const breakdown: ExpenseCategoryBreakdown[] = byCategory.map((row) => {
    const amount = Number(row._sum.amount ?? 0);
    const percentage = totalAmount > 0 ? (amount / totalAmount) * 100 : 0;
    const label = row.category
      ? (EXPENSE_CATEGORIES.find((c) => c.value === row.category)?.label ?? row.category)
      : "Tidak Dikategorikan";
    return {
      category: row.category,
      label,
      totalAmount: amount,
      transactionCount: row._count.id,
      percentage,
    };
  });

  const formattedTransactions = transactionsRaw.map((t) => {
    const rawDate = t.transactionDate ?? t.report.reportDate;
    return {
      id: t.id,
      amount: Number(t.amount),
      description: t.description,
      transactionDate: rawDate ? rawDate.toISOString().split("T")[0] : null,
      category: t.category,
      reportId: t.reportId,
      reportDate: t.report.reportDate.toISOString().split("T")[0],
      reportPeriod: `Pekan ${t.report.weekOfMonth}, ${t.report.month}/${t.report.year}`,
    };
  });

  return (
    <AppShell
      active="/pengeluaran"
      forcePublicMode
      publicBrand={{
        name: workspace.name,
        slug: workspace.slug,
        subtitle: workspace.city ? `${workspace.city} · Pengeluaran` : "Rekap Pengeluaran",
        isDemo: workspace.isDemo,
      }}
    >
      <ExpensesClient
        totalAmount={totalAmount}
        transactionCount={transactionCount}
        breakdown={breakdown}
        transactions={formattedTransactions}
        availableYears={availableYears}
        workspaceSlug={workspace.slug}
        basePath={`/m/${workspace.slug}`}
      />
    </AppShell>
  );
}
