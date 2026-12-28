import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireWorkspaceAdmin } from "@/lib/workspace-context";

export const dynamic = "force-dynamic";

/**
 * GET /api/workspaces/current/export
 * Ekspor arsip JSON penuh milik workspace aktif (kepatuhan UU PDP).
 */
export async function GET() {
  const session = await getServerSession(authOptions);
  const authRes = await requireWorkspaceAdmin(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }
  const { workspaceId, workspaceSlug, userId } = authRes.context;

  const [
    workspace,
    members,
    reports,
    attachments,
    transactions,
    donors,
    treasuryTransfers,
    subscription,
  ] = await Promise.all([
    prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: {
        id: true,
        slug: true,
        name: true,
        legalTitle: true,
        address: true,
        city: true,
        chairpersonName: true,
        logoUrl: true,
        bankAccounts: true,
        qrisImageUrl: true,
        showDonorNamesPublicly: true,
        isPublicPortalEnabled: true,
        isDemo: true,
        status: true,
        createdAt: true,
      },
    }),
    prisma.workspaceMember.findMany({
      where: { workspaceId },
      select: {
        role: true,
        joinedAt: true,
        user: { select: { id: true, name: true, email: true } },
      },
    }),
    prisma.report.findMany({
      where: { workspaceId },
      orderBy: { reportDate: "asc" },
      select: {
        id: true,
        reportDate: true,
        year: true,
        month: true,
        weekOfMonth: true,
        initialBalance: true,
        finalBalance: true,
        uploadedAt: true,
      },
    }),
    prisma.attachment.findMany({
      where: { workspaceId },
      select: {
        id: true,
        reportId: true,
        fileUrl: true,
        fileType: true,
        originalFileName: true,
        fileSizeBytes: true,
        extractionStatus: true,
        uploadedAt: true,
      },
    }),
    prisma.transaction.findMany({
      where: { workspaceId },
      select: {
        id: true,
        reportId: true,
        attachmentId: true,
        type: true,
        amount: true,
        description: true,
        transactionDate: true,
        donorNameRaw: true,
        donorId: true,
        category: true,
        paymentMethod: true,
        isVerified: true,
        verifiedAt: true,
        isManual: true,
      },
    }),
    prisma.donor.findMany({
      where: { workspaceId },
      select: { id: true, name: true, normalizedName: true, contact: true },
    }),
    prisma.treasuryTransfer.findMany({
      where: { workspaceId },
      select: {
        id: true,
        fromAccount: true,
        toAccount: true,
        amount: true,
        transferDate: true,
        description: true,
        createdAt: true,
      },
    }),
    prisma.subscription.findUnique({
      where: { workspaceId },
      select: {
        planCode: true,
        status: true,
        currentPeriodStart: true,
        currentPeriodEnd: true,
        cancelAtPeriodEnd: true,
      },
    }),
  ]);

  await prisma.auditLog.create({
    data: {
      workspaceId,
      actorId: userId,
      action: "WORKSPACE_DATA_EXPORTED",
      entityType: "Workspace",
      entityId: workspaceId,
      metadata: {
        reports: reports.length,
        transactions: transactions.length,
        donors: donors.length,
      },
    },
  });

  const payload = {
    schemaVersion: "1.0",
    exportedAt: new Date().toISOString(),
    workspace,
    subscription,
    members,
    reports,
    attachments,
    donors,
    transactions,
    treasuryTransfers,
  };

  const safeSlug = workspaceSlug.replace(/[^a-z0-9-]/gi, "-");
  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="arsip-${safeSlug}-export.json"`,
    },
  });
}
