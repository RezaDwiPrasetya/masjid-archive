import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { supabase } from "@/lib/supabase";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { validateUploadFiles, buildSafeStoragePath } from "@/lib/file-validation";
import { getWorkspaceEntitlement } from "@/lib/subscription";
import { requireWorkspaceStaff } from "@/lib/workspace-context";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  const authRes = await requireWorkspaceStaff(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }
  const { workspaceId } = authRes.context;

  const { id } = await params;

  // Pastikan laporan eksis dan milik workspace aktif
  const report = await prisma.report.findFirst({
    where: { id, workspaceId },
  });

  if (!report) {
    return NextResponse.json({ error: "Laporan tidak ditemukan" }, { status: 404 });
  }

  const formData = await request.formData();
  const rawFiles = formData.getAll("files") as File[];

  const validation = validateUploadFiles(rawFiles);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: validation.status });
  }

  // Cek kuota storage paket per workspaceId
  const incomingBytes = validation.validatedFiles.reduce((acc, f) => acc + f.file.size, 0);
  const entitlement = await getWorkspaceEntitlement(workspaceId);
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

  // Gunakan ID laporan sebagai folder prefix agar rapi
  const folderId = id;
  const uploadedPaths: string[] = [];
  let uploadResults: Array<{ storagePath: string; publicUrl: string; file: File; fileType: string }>;

  try {
    uploadResults = await Promise.all(
      validation.validatedFiles.map(async (item) => {
        const { storagePath } = buildSafeStoragePath(
          `workspaces/${workspaceId}/reports/${folderId}`,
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
    console.error("[Upload Tambahan Error]:", uploadError);
    if (uploadedPaths.length > 0) {
      await supabase.storage.from("report-photos").remove(uploadedPaths);
    }
    return NextResponse.json(
      { error: "Gagal mengunggah lampiran ke storage." },
      { status: 500 }
    );
  }

  // Simpan ke database
  try {
    await prisma.attachment.createMany({
      data: uploadResults.map((result) => ({
        workspaceId,
        reportId:         id,
        fileUrl:          result.publicUrl,
        fileType:         result.fileType,
        originalFileName: result.file.name,
        fileSizeBytes:    result.file.size,
      })),
    });

    return NextResponse.json({ data: { success: true } }, { status: 201 });
  } catch (dbError) {
    console.error("[DB Attachment Error]:", dbError);
    if (uploadedPaths.length > 0) {
      await supabase.storage.from("report-photos").remove(uploadedPaths);
    }
    return NextResponse.json(
      { error: "Gagal menyimpan lampiran tambahan." },
      { status: 500 }
    );
  }
}
