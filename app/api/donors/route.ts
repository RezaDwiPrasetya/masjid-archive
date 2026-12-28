import { NextRequest, NextResponse } from "next/server";
import { safeGetServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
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
 * GET /api/donors
 * Daftar seluruh donatur beserta total kontribusi terverifikasi & agregat anonim.
 * Mendukung query param opsional: slug/workspaceSlug, year, month.
 */
export async function GET(request?: NextRequest) {
  try {
    const session = await safeGetServerSession();
    const searchParams = request ? request.nextUrl.searchParams : new URLSearchParams();

    let workspaceId: string;
    let showDonorNamesPublicly: boolean;
    let isStaffViewer = false;

    if (request) {
      const wsRes = await resolveApiReadWorkspace(request, session);
      if (!wsRes.ok) {
        return NextResponse.json({ error: wsRes.error }, { status: wsRes.status });
      }
      workspaceId = wsRes.workspace.id;
      showDonorNamesPublicly = wsRes.workspace.showDonorNamesPublicly;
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
      showDonorNamesPublicly = ws.showDonorNamesPublicly;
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

    const [donorsWithVerifiedTransactions, anonymousAgg, availableYears] =
      await Promise.all([
        prisma.donor.findMany({
          where: { workspaceId },
          select: {
            id: true,
            name: true,
            transactions: {
              where: {
                workspaceId,
                isVerified: true,
                type: "pemasukan",
                report: reportFilter,
              },
              select: {
                amount: true,
              },
            },
          },
        }),
        prisma.transaction.aggregate({
          where: {
            workspaceId,
            isVerified: true,
            type: "pemasukan",
            ...(isStaffViewer || showDonorNamesPublicly ? { donorId: null } : {}),
            report: reportFilter,
          },
          _sum: { amount: true },
          _count: { id: true },
        }),
        getAvailableYears(workspaceId),
      ]);

    const exposeNamedDonors = isStaffViewer || showDonorNamesPublicly;
    const donors = exposeNamedDonors
      ? donorsWithVerifiedTransactions
          .map((d) => {
            const total = d.transactions.reduce(
              (sum, t) => sum + Number(t.amount),
              0
            );
            return {
              id: d.id,
              name: d.name,
              totalContribution: total,
              donationCount: d.transactions.length,
            };
          })
          .filter((d) => d.donationCount > 0)
          .sort(
            (a, b) =>
              b.totalContribution - a.totalContribution ||
              a.name.localeCompare(b.name)
          )
      : [];

    const anonymous = {
      totalContribution: Number(anonymousAgg._sum.amount ?? 0),
      donationCount: anonymousAgg._count.id,
    };

    return NextResponse.json({
      success: true,
      data: {
        donors,
        anonymous,
        donorNamesHidden: !exposeNamedDonors,
        period: {
          year: period.year,
          month: period.month,
        },
        availableYears,
      },
    });
  } catch (error) {
    console.error("Error in GET /api/donors:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan internal server saat mengambil data donatur." },
      { status: 500 }
    );
  }
}
