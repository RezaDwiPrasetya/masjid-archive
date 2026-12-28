import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { supabase } from "@/lib/supabase";
import { getServerSession } from "next-auth";
import { authOptions, safeGetServerSession } from "@/lib/auth";
import { canDeleteReport } from "@/lib/auth-guard";
import {
  resolveApiReadWorkspace,
  requireWorkspaceStaff,
  isWorkspaceAdminRole,
  getPublicArchiveCutoffDate,
} from "@/lib/workspace-context";
import { getWorkspaceEntitlement } from "@/lib/subscription";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await safeGetServerSession();
  const wsRes = await resolveApiReadWorkspace(request, session);
  if (!wsRes.ok) {
    return NextResponse.json({ error: wsRes.error }, { status: wsRes.status });
  }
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
    select: {
      id: true,
      reportDate: true,
      year: true,
      month: true,
      weekOfMonth: true,
      uploadedAt: true,
      initialBalance: true,
      finalBalance: true,
      uploadedBy: {
        select: {
          name: true,
        },
      },
      attachments: {
        select: {
          id: true,
          fileUrl: true,
          fileType: true,
          originalFileName: true,
          fileSizeBytes: true,
          uploadedAt: true,
          ...(staff
            ? {
                extractionStatus: true,
                extractionModel: true,
                extractionError: true,
                extractedAt: true,
              }
            : {}),
        },
      },
    },
  });

  if (!report) {
    return NextResponse.json({ error: "Laporan tidak ditemukan" }, { status: 404 });
  }

  return NextResponse.json({ data: report });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  const authRes = await requireWorkspaceStaff(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }
  const { workspaceId, userId, role } = authRes.context;

  const { id } = await params;

  // Cari laporan milik workspace aktif beserta semua attachment-nya dan uploader
  const report = await prisma.report.findFirst({
    where: { id, workspaceId },
    select: {
      uploadedById: true,
      attachments: {
        select: { fileUrl: true },
      },
    },
  });

  if (!report) {
    return NextResponse.json({ error: "Laporan tidak ditemukan" }, { status: 404 });
  }

  // Cek apakah ada transaksi yang sudah diverifikasi pada laporan ini
  const verifiedTransactionsCount = await prisma.transaction.count({
    where: {
      workspaceId,
      reportId: id,
      isVerified: true,
    },
  });

  const scopedSession = session
    ? { ...session, user: { ...session.user, id: userId, role } }
    : null;
  const isAllowed = canDeleteReport({
    session: scopedSession,
    reportUploadedById: report.uploadedById,
    verifiedTransactionsCount,
  });

  if (!isAllowed) {
    if (!isWorkspaceAdminRole(role) && verifiedTransactionsCount > 0) {
      return NextResponse.json(
        { error: "Forbidden: Hanya Owner atau Admin yang dapat menghapus laporan yang memiliki transaksi terverifikasi" },
        { status: 403 }
      );
    }
    return NextResponse.json(
      { error: "Forbidden: Hanya Owner, Admin, atau Bendahara yang dapat menghapus laporan draf ini" },
      { status: 403 }
    );
  }

  // Cek apakah ada query param ?force=true
  const { searchParams } = new URL(request.url);
  const force = searchParams.get("force") === "true";

  if (verifiedTransactionsCount > 0 && !force) {
    return NextResponse.json(
      {
        error:
          "Laporan tidak dapat dihapus karena memiliki transaksi yang sudah diverifikasi.",
        hasVerifiedTransactions: true,
        verifiedCount: verifiedTransactionsCount,
      },
      { status: 409 }
    );
  }

  // Ekstrak storage path dari setiap fileUrl
  // Format URL Supabase: https://<project>.supabase.co/storage/v1/object/public/<bucket>/<path>
  const storagePaths = report.attachments
    .map((att) => {
      try {
        const url = new URL(att.fileUrl);
        // Ambil path setelah "/object/public/report-photos/"
        const marker = "/object/public/report-photos/";
        const idx = url.pathname.indexOf(marker);
        return idx !== -1 ? url.pathname.slice(idx + marker.length) : null;
      } catch {
        return null;
      }
    })
    .filter((p): p is string => p !== null);

  // Hapus file fisik dari Supabase Storage (best-effort — lanjut meski gagal parsial)
  if (storagePaths.length > 0) {
    const { error: storageError } = await supabase.storage
      .from("report-photos")
      .remove(storagePaths);
    if (storageError) {
      console.error("[Delete] Gagal hapus sebagian file dari Supabase:", storageError);
    } else {
      console.info(`[Delete] ${storagePaths.length} file dihapus dari Supabase.`);
    }
  }

  // Hapus data DB secara atomik: Transaksi dulu, Attachment, baru Report + catat AuditLog
  try {
    await prisma.$transaction([
      prisma.transaction.deleteMany({ where: { reportId: id, workspaceId } }),
      prisma.attachment.deleteMany({ where: { reportId: id, workspaceId } }),
      prisma.report.delete({ where: { id } }),
      prisma.auditLog.create({
        data: {
          workspaceId,
          actorId: userId,
          action: "REPORT_DELETED",
          entityType: "Report",
          entityId: id,
          metadata: { verifiedTransactionsCount, force },
        },
      }),
    ]);
  } catch (dbError) {
    console.error("[Delete] Gagal hapus data DB:", dbError);
    return NextResponse.json(
      { error: "Gagal menghapus laporan dari database. Silakan coba lagi." },
      { status: 500 }
    );
  }

  return NextResponse.json({ data: { success: true } });
}