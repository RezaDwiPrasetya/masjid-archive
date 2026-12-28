import { NextRequest, NextResponse } from "next/server";
import { safeGetServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { EXPENSE_CATEGORIES } from "@/lib/expense-categories";
import {
  parsePeriodParams,
  buildReportRelationFilter,
  getAvailableYears,
} from "@/lib/period-filter";
import {
  resolveApiReadWorkspace,
  getPublicArchiveCutoffDate,
  DEFAULT_PUBLIC_WORKSPACE_SLUG,
  resolvePublicWorkspace,
} from "@/lib/workspace-context";
import { getWorkspaceEntitlement } from "@/lib/subscription";

export const dynamic = "force-dynamic";

/**
 * GET /api/expenses
 * Agregasi total pengeluaran per kategori terisolasi per workspace.
 */
export async function GET(request?: NextRequest) {
  try {
    const session = await safeGetServerSession();
    const searchParams = request ? request.nextUrl.searchParams : new URLSearchParams();

    let workspaceId: string;
    let isStaffViewer = false;
    if (request) {
      const wsRes = await resolveApiReadWorkspace(request, session);
      if (!wsRes.ok) {
        return NextResponse.json({ error: wsRes.error }, { status: wsRes.status });
      }
      workspaceId = wsRes.workspace.id;
      isStaffViewer = wsRes.isStaffViewer;
    } else {
      const ws = await resolvePublicWorkspace(DEFAULT_PUBLIC_WORKSPACE_SLUG);
      if (!ws) {
        return NextResponse.json(
          { error: "Portal masjid tidak ditemukan atau sedang tidak aktif." },
          { status: 404 }
        );
      }
      workspaceId = ws.id;
    }

    const entitlement = await getWorkspaceEntitlement(workspaceId);
    const archiveCutoff = isStaffViewer
      ? null
      : getPublicArchiveCutoffDate(entitlement.planLimits.publicArchiveMonths);

    const period = parsePeriodParams(searchParams);
    const baseReportFilter = buildReportRelationFilter(period);
    const reportFilter = {
      workspaceId,
      ...(baseReportFilter ?? {}),
      ...(archiveCutoff ? { reportDate: { gte: archiveCutoff } } : {}),
    };

    const whereBase = {
      workspaceId,
      isVerified: true,
      type: "pengeluaran" as const,
      report: reportFilter,
    };

    const [totalAgg, byCategory, availableYears] = await Promise.all([
      prisma.transaction.aggregate({
        where: whereBase,
        _sum: { amount: true },
        _count: { id: true },
      }),
      prisma.transaction.groupBy({
        by: ["category"],
        where: whereBase,
        _sum: { amount: true },
        _count: { id: true },
        orderBy: { _sum: { amount: "desc" } },
      }),
      getAvailableYears(workspaceId),
    ]);

    const totalAmount = Number(totalAgg._sum.amount ?? 0);

    // 4. Bangun response dengan label dari EXPENSE_CATEGORIES dan persentase
    const categoryBreakdown = byCategory.map((row) => {
      const amount = Number(row._sum.amount ?? 0);
      const percentage = totalAmount > 0 ? (amount / totalAmount) * 100 : 0;
      return {
        category: row.category,
        label: row.category
          ? (EXPENSE_CATEGORIES.find((c) => c.value === row.category)?.label ??
            row.category)
          : "Tidak Dikategorikan",
        totalAmount: amount,
        transactionCount: row._count.id,
        percentage,
      };
    });

    return NextResponse.json({
      success: true,
      data: {
        totalAmount,
        transactionCount: totalAgg._count.id,
        breakdown: categoryBreakdown,
        period: {
          year: period.year,
          month: period.month,
        },
        availableYears,
      },
    });
  } catch (error) {
    console.error("[Expenses API] Error:", error);
    return NextResponse.json(
      { error: "Gagal mengambil data ringkasan pengeluaran" },
      { status: 500 }
    );
  }
}
