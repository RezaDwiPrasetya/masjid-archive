import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { derivePeriod } from "@/lib/derive-period";
import { supabase } from "@/lib/supabase";
import { safeGetServerSession } from "@/lib/auth";
import { validateUploadFiles, buildSafeStoragePath } from "@/lib/file-validation";
import { getWorkspaceEntitlement } from "@/lib/subscription";
import {
  resolveApiReadWorkspace,
  requireWorkspaceStaff,
  getPublicArchiveCutoffDate,
} from "@/lib/workspace-context";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const year = Number(searchParams.get("year"));
  const month = Number(searchParams.get("month"));
  const keyword = searchParams.get("keyword")?.trim().toLowerCase() ?? "";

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

  const reports = await prisma.report.findMany({
    where: {
      workspaceId,
      ...(archiveCutoff ? { reportDate: { gte: archiveCutoff } } : {}),
      ...(Number.isInteger(year) && year > 0 ? { year } : {}),
      ...(Number.isInteger(month) && month > 0 ? { month } : {}),
    },
    orderBy: { reportDate: "desc" },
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

  const filteredReports = keyword
    ? reports.filter((report) => {
        const date = new Date(report.reportDate).toLocaleDateString("id-ID");
        return (
          date.toLowerCase().includes(keyword) ||
          (report.uploadedBy.name?.toLowerCase().includes(keyword) ?? false)
        );
      })
    : reports;

  return NextResponse.json({ data: filteredReports });
}

export async function POST(request: NextRequest) {
  const session = await safeGetServerSession();
  const authRes = await requireWorkspaceStaff(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }
  const { userId: uploadedById, workspaceId } = authRes.context;

  // ── #032 — Validasi server-side: ekstrak field ────────────────────────────
  const formData = await request.formData();
  const rawFiles = formData.getAll("files") as File[];
  const reportDateRaw = formData.get("reportDate") as string | null;

  // Guard: field wajib
  if (rawFiles.length === 0 || !reportDateRaw) {
    return NextResponse.json(
      { error: "Minimal satu file dan tanggal laporan wajib diisi." },
      { status: 400 }
    );
  }

  // Validasi berkas menggunakan helper bersama
  const validation = validateUploadFiles(rawFiles);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: validation.status });
  }

  // Cek kuota storage & batas laporan bulanan paket per workspaceId
  const incomingBytes = validation.validatedFiles.reduce((acc, f) => acc + f.file.size, 0);
  const entitlement = await getWorkspaceEntitlement(workspaceId);
  if (!entitlement.entitlements.canCreateReport) {
    return NextResponse.json(
      {
        error:
          "Batas laporan bulanan paket Starter (2 laporan/bulan) telah tercapai. Upgrade ke Paket Pro DKM untuk unggah tanpa batas.",
        code: "REPORT_LIMIT_EXCEEDED",
      },
      { status: 403 }
    );
  }
  if (entitlement.storageQuota.usedBytes + incomingBytes > entitlement.storageQuota.limitBytes) {
    return NextResponse.json(
      {
        error:
          "Kapasitas penyimpanan paket Starter (50 MB) telah penuh. Upgrade ke Paket Pro DKM untuk kapasitas 10 GB.",
        code: "STORAGE_LIMIT_EXCEEDED",
      },
      { status: 403 }
    );
  }

  // ── #032 — Validasi tanggal & cek duplikat (SEBELUM upload apapun) ────────
  const reportDate = new Date(reportDateRaw);
  if (isNaN(reportDate.getTime())) {
    return NextResponse.json({ error: "Tanggal laporan tidak valid." }, { status: 400 });
  }
  if (reportDate.getUTCDay() !== 5) {
    return NextResponse.json(
      { error: "Tanggal laporan harus hari Jumat." },
      { status: 400 }
    );
  }

  const existingReport = await prisma.report.findFirst({
    where: { workspaceId, reportDate },
  });
  if (existingReport) {
    return NextResponse.json(
      { error: "Laporan untuk tanggal tersebut sudah tersimpan." },
      { status: 409 }
    );
  }

  // ── Pre-generate reportId untuk struktur folder Supabase (#027) ───────────
  // reportId di-generate manual agar bisa dipakai sebagai folder path
  // sebelum record Report dibuat di DB (Prisma pakai cuid(), kita pakai UUID di sini
  // hanya untuk folder path — reportId yang sesungguhnya tetap dari Prisma).
  // Solusi lebih bersih: upload ke folder sementara lalu pindah, tapi untuk
  // menghindari kompleksitas, kita pakai UUID sebagai "session" folder upload.
  const uploadSessionId = randomUUID();

  // ── #033 — Upload paralel ke Supabase via Promise.all ─────────────────────
  // Track semua path yang berhasil diupload untuk keperluan cleanup (#034)
  const uploadedPaths: string[] = [];

  let uploadResults: Array<{ storagePath: string; publicUrl: string; file: File; fileType: string }>;

  try {
    uploadResults = await Promise.all(
      validation.validatedFiles.map(async (item) => {
        const { storagePath } = buildSafeStoragePath(
          `workspaces/${workspaceId}/reports/${uploadSessionId}`,
          item.file.name
        );

        const buffer = Buffer.from(await item.file.arrayBuffer());
        const { error: uploadError } = await supabase.storage
          .from("report-photos")
          .upload(storagePath, buffer, {
            contentType: item.file.type,
            upsert: false,
          });

        if (uploadError) throw uploadError;

        // Track path agar bisa dihapus jika ada yang gagal setelahnya
        uploadedPaths.push(storagePath);

        const { data: publicUrlData } = supabase.storage
          .from("report-photos")
          .getPublicUrl(storagePath);

        return {
          storagePath,
          publicUrl: publicUrlData.publicUrl,
          file: item.file,
          fileType: item.fileType,
        };
      })
    );
  } catch (uploadError) {
    // ── #034 — Cleanup: hapus file yang sudah terlanjur terupload ─────────
    console.error("[Upload Error] Sebagian file gagal diupload:", uploadError);
    if (uploadedPaths.length > 0) {
      await supabase.storage.from("report-photos").remove(uploadedPaths);
      console.info(`[Cleanup] ${uploadedPaths.length} file yatim dihapus dari Supabase.`);
    }
    return NextResponse.json(
      { error: "Gagal mengunggah file ke storage. Silakan coba lagi." },
      { status: 500 }
    );
  }

  // ── #033 — Simpan atomik ke DB via prisma.$transaction ────────────────────
  try {
    const { year, month, weekOfMonth } = derivePeriod(reportDate);

    const report = await prisma.$transaction(async (tx) => {
      // Insert Report dengan workspaceId terisolasi
      const newReport = await tx.report.create({
        data: { workspaceId, reportDate, year, month, weekOfMonth, uploadedById },
      });

      // Insert semua Attachment sekaligus (createMany tidak perlu loop)
      await tx.attachment.createMany({
        data: uploadResults.map((result) => ({
          workspaceId,
          reportId:         newReport.id,
          fileUrl:          result.publicUrl,
          fileType:         result.fileType,
          originalFileName: result.file.name,
          fileSizeBytes:    result.file.size,
        })),
      });

      return newReport;
    });

    return NextResponse.json(
      {
        data: {
          id:          report.id,
          reportDate:  report.reportDate,
          year:        report.year,
          month:       report.month,
          weekOfMonth: report.weekOfMonth,
          attachments: uploadResults.map((r) => ({
            fileName: r.file.name,
            status:   "uploaded",
          })),
        },
      },
      { status: 201 }
    );
  } catch (dbError) {
    // ── #034 — Cleanup kritis: $transaction rollback otomatis di sisi DB,
    //          tapi Supabase storage TIDAK ikut rollback — harus hapus manual.
    console.error("[DB Transaction Error] Rollback DB, hapus file yatim:", dbError);
    if (uploadedPaths.length > 0) {
      await supabase.storage.from("report-photos").remove(uploadedPaths);
      console.info(`[Cleanup] ${uploadedPaths.length} file yatim dihapus setelah DB gagal.`);
    }
    return NextResponse.json(
      { error: "Gagal menyimpan lampiran. Silakan coba lagi." },
      { status: 500 }
    );
  }
}