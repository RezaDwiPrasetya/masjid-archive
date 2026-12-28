import { NextRequest, NextResponse } from "next/server";
import { safeGetServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  resolveApiReadWorkspace,
  getPublicArchiveCutoffDate,
} from "@/lib/workspace-context";
import { getWorkspaceEntitlement } from "@/lib/subscription";

export const dynamic = "force-dynamic";

// GET /api/donors/:id
// Riwayat transaksi terverifikasi milik satu donatur tertentu pada workspace aktif/slug
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await safeGetServerSession();
    const wsRes = await resolveApiReadWorkspace(request, session);
    if (!wsRes.ok) {
      return NextResponse.json({ error: wsRes.error }, { status: wsRes.status });
    }

    if (!wsRes.isStaffViewer && !wsRes.workspace.showDonorNamesPublicly) {
      return NextResponse.json(
        { error: "Donatur tidak ditemukan" },
        { status: 404 }
      );
    }

    const { id } = await params;
    const workspaceId = wsRes.workspace.id;
    const entitlement = await getWorkspaceEntitlement(workspaceId);
    const archiveCutoff = wsRes.isStaffViewer
      ? null
      : getPublicArchiveCutoffDate(entitlement.planLimits.publicArchiveMonths);

    const donor = await prisma.donor.findFirst({
      where: { id, workspaceId },
      include: {
        transactions: {
          where: {
            workspaceId,
            isVerified: true,
            type: "pemasukan",
            ...(archiveCutoff
              ? { report: { workspaceId, reportDate: { gte: archiveCutoff } } }
              : {}),
          },
          include: {
            report: {
              select: {
                reportDate: true,
              },
            },
          },
          orderBy: [
            { transactionDate: "desc" },
            { id: "desc" },
          ],
        },
      },
    });

    if (!donor) {
      return NextResponse.json(
        { error: "Donatur tidak ditemukan" },
        { status: 404 }
      );
    }

    const totalContribution = donor.transactions.reduce(
      (sum, t) => sum + Number(t.amount),
      0
    );

    const history = donor.transactions.map((t) => {
      const rawDate = t.transactionDate ?? t.report.reportDate;
      const formattedDate = rawDate
        ? rawDate.toISOString().split("T")[0]
        : null;

      return {
        transactionId: t.id,
        amount: Number(t.amount),
        transactionDate: formattedDate,
        reportId: t.reportId,
      };
    });

    return NextResponse.json({
      data: {
        donor: {
          id: donor.id,
          name: donor.name,
          totalContribution,
        },
        history,
      },
    });
  } catch (error) {
    console.error("Error in GET /api/donors/:id:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan internal server saat mengambil detail donatur." },
      { status: 500 }
    );
  }
}
