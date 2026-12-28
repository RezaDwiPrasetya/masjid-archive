import { NextRequest, NextResponse } from "next/server";
import { safeGetServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  resolveApiReadWorkspace,
  maskDonorNameIfPrivate,
  getPublicArchiveCutoffDate,
} from "@/lib/workspace-context";
import { getWorkspaceEntitlement } from "@/lib/subscription";

// GET /api/reports/:id/transactions
// Staf workspace terkait melihat semua transaksi; publik/non-anggota hanya verified + masking privasi
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await safeGetServerSession();
  const wsRes = await resolveApiReadWorkspace(request, session);
  if (!wsRes.ok) {
    return NextResponse.json({ error: wsRes.error }, { status: wsRes.status });
  }
  const { id } = await params;
  const workspaceId = wsRes.workspace.id;
  const staff = wsRes.isStaffViewer;
  const entitlement = await getWorkspaceEntitlement(workspaceId);
  const archiveCutoff = staff
    ? null
    : getPublicArchiveCutoffDate(entitlement.planLimits.publicArchiveMonths);

  const report = await prisma.report.findFirst({
    where: {
      id,
      workspaceId,
      ...(archiveCutoff ? { reportDate: { gte: archiveCutoff } } : {}),
    },
    select: { id: true },
  });
  if (!report) {
    return NextResponse.json(
      { error: "Laporan tidak ditemukan" },
      { status: 404 }
    );
  }

  const transactions = await prisma.transaction.findMany({
    where: {
      workspaceId,
      reportId: id,
      ...(staff ? {} : { isVerified: true }),
    },
    include: {
      verifiedBy: {
        select: { id: true, name: true, email: true },
      },
      donor: {
        select: { id: true, name: true },
      },
    },
    orderBy: [
      { isVerified: "asc" },
      { transactionDate: "asc" },
    ],
  });

  const exposeDonorNames = staff || wsRes.workspace.showDonorNamesPublicly;
  const data = exposeDonorNames
    ? transactions
    : transactions.map((tx) => ({
        ...tx,
        donorNameRaw: maskDonorNameIfPrivate(tx.donorNameRaw, false),
        donorId: null,
        donor: null,
      }));

  return NextResponse.json({ data });
}

