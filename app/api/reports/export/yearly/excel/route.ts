import { NextRequest, NextResponse } from "next/server";
import { safeGetServerSession } from "@/lib/auth";
import { generateYearlyReportExcel } from "@/lib/export-excel";
import { getYearlyReportAggregatedData } from "@/lib/yearly-report";
import { getWorkspaceEntitlement } from "@/lib/subscription";
import { toExportProfile } from "@/lib/workspace-profile";
import {
  resolveApiReadWorkspace,
  maskDonorNameIfPrivate,
} from "@/lib/workspace-context";

export async function GET(request: NextRequest) {
  const session = await safeGetServerSession();
  const wsRes = await resolveApiReadWorkspace(request, session);
  if (!wsRes.ok) {
    return NextResponse.json({ error: wsRes.error }, { status: wsRes.status });
  }
  const workspaceId = wsRes.workspace.id;
  const exposeDonorNames =
    wsRes.isStaffViewer || wsRes.workspace.showDonorNamesPublicly;

  const entitlement = await getWorkspaceEntitlement(workspaceId);
  if (!entitlement.entitlements.canExportYearly) {
    return NextResponse.json(
      {
        error: "Ekspor laporan tahunan 12 bulan hanya tersedia pada Paket Pro DKM.",
        code: "PRO_FEATURE_REQUIRED",
      },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const now = new Date();
  const year = parseInt(searchParams.get("year") || String(now.getFullYear()), 10);

  if (isNaN(year) || year < 2000 || year > 2100) {
    return NextResponse.json(
      { error: "Tahun tidak valid" },
      { status: 400 }
    );
  }

  const yearlyData = await getYearlyReportAggregatedData(workspaceId, year);
  const safeYearlyData = exposeDonorNames
    ? yearlyData
    : {
        ...yearlyData,
        transactions: yearlyData.transactions.map((t) => ({
          ...t,
          donorNameRaw: maskDonorNameIfPrivate(t.donorNameRaw, false),
          donorNameCanonical: maskDonorNameIfPrivate(
            t.donorNameCanonical,
            false
          ),
        })),
      };
  const excelBuffer = generateYearlyReportExcel({
    ...safeYearlyData,
    workspaceProfile: toExportProfile(wsRes.workspace, {
      showWatermark: entitlement.entitlements.showWatermark,
    }),
  });

  const filename = `Rekap-Kas-Tahunan-${wsRes.workspace.slug}-${year}.xlsx`;

  return new NextResponse(excelBuffer as unknown as BodyInit, {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store, max-age=0",
    },
  });
}
