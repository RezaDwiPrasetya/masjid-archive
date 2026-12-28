import { NextRequest, NextResponse } from "next/server";
import { safeGetServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateWeeklyReportExcel } from "@/lib/export-excel";
import {
  resolveApiReadWorkspace,
  maskDonorNameIfPrivate,
  getPublicArchiveCutoffDate,
} from "@/lib/workspace-context";
import { getWorkspaceEntitlement } from "@/lib/subscription";
import { toExportProfile } from "@/lib/workspace-profile";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await safeGetServerSession();
  const wsRes = await resolveApiReadWorkspace(request, session);
  if (!wsRes.ok) {
    return NextResponse.json({ error: wsRes.error }, { status: wsRes.status });
  }
  const workspaceId = wsRes.workspace.id;
  const exposeDonorNames =
    wsRes.isStaffViewer || wsRes.workspace.showDonorNamesPublicly;
  const entitlement = await getWorkspaceEntitlement(workspaceId);
  const archiveCutoff = wsRes.isStaffViewer
    ? null
    : getPublicArchiveCutoffDate(entitlement.planLimits.publicArchiveMonths);

  const { id } = await params;

  const report = await prisma.report.findFirst({
    where: {
      id,
      workspaceId,
      ...(archiveCutoff ? { reportDate: { gte: archiveCutoff } } : {}),
    },
    include: {
      uploadedBy: {
        select: { name: true },
      },
      attachments: {
        include: {
          transactions: {
            where: { workspaceId, isVerified: true },
            include: {
              donor: { select: { name: true } },
            },
            orderBy: [
              { transactionDate: "asc" },
              { id: "asc" },
            ],
          },
        },
      },
    },
  });

  if (!report) {
    return NextResponse.json(
      { error: "Laporan kas tidak ditemukan" },
      { status: 404 }
    );
  }

  const verifiedTransactions = report.attachments.flatMap((att) =>
    att.transactions.map((tx) => ({
      transactionDate: tx.transactionDate,
      type: tx.type,
      amount: parseFloat(tx.amount.toString()),
      description: tx.description || "-",
      donorNameRaw: maskDonorNameIfPrivate(tx.donorNameRaw, exposeDonorNames),
      donorNameCanonical: maskDonorNameIfPrivate(
        tx.donor?.name ?? null,
        exposeDonorNames
      ),
    }))
  );

  const initialBalance = report.initialBalance
    ? parseFloat(report.initialBalance.toString())
    : 0;

  const totalIncome = verifiedTransactions
    .filter((t) => t.type === "pemasukan")
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpense = verifiedTransactions
    .filter((t) => t.type === "pengeluaran")
    .reduce((sum, t) => sum + t.amount, 0);

  const finalBalance =
    report.finalBalance !== null
      ? parseFloat(report.finalBalance.toString())
      : initialBalance + totalIncome - totalExpense;

  const excelBuffer = generateWeeklyReportExcel({
    reportDate: report.reportDate,
    uploadedByName: report.uploadedBy.name || "Pengurus DKM",
    initialBalance,
    totalIncome,
    totalExpense,
    finalBalance,
    workspaceProfile: toExportProfile(wsRes.workspace, {
      showWatermark: entitlement.entitlements.showWatermark,
    }),
    transactions: verifiedTransactions,
  });

  const dateStr = report.reportDate.toISOString().split("T")[0];
  const filename = `Kas-${wsRes.workspace.slug}-${dateStr}.xlsx`;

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
