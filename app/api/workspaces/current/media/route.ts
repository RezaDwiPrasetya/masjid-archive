import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { supabase } from "@/lib/supabase";
import { requireWorkspaceAdmin } from "@/lib/workspace-context";
import { validateUploadFiles, buildSafeStoragePath } from "@/lib/file-validation";
import { getWorkspaceEntitlement } from "@/lib/subscription";

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const authRes = await requireWorkspaceAdmin(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }
  const { workspaceId, userId } = authRes.context;

  const formData = await request.formData();
  const kind = String(formData.get("kind") || "").trim().toLowerCase();
  const file = formData.get("file");

  if (kind !== "logo" && kind !== "qris") {
    return NextResponse.json(
      { error: "Parameter kind harus 'logo' atau 'qris'." },
      { status: 400 }
    );
  }
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Berkas gambar wajib dipilih." }, { status: 400 });
  }

  const validation = validateUploadFiles([file]);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: validation.status });
  }
  const validated = validation.validatedFiles[0];
  if (validated.fileType !== "image") {
    return NextResponse.json(
      { error: "Logo dan QRIS wajib berupa berkas gambar (JPG, PNG, atau WebP)." },
      { status: 400 }
    );
  }

  const entitlement = await getWorkspaceEntitlement(workspaceId);
  if (entitlement.storageQuota.usedBytes + file.size > entitlement.storageQuota.limitBytes) {
    return NextResponse.json(
      {
        error: "Kapasitas penyimpanan paket tidak mencukupi.",
        code: "STORAGE_LIMIT_EXCEEDED",
      },
      { status: 403 }
    );
  }

  const { storagePath } = buildSafeStoragePath(
    `workspaces/${workspaceId}/branding/${kind}`,
    file.name
  );
  const buffer = Buffer.from(await file.arrayBuffer());
  const { error: uploadError } = await supabase.storage
    .from("report-photos")
    .upload(storagePath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json(
      { error: "Gagal mengunggah gambar ke storage." },
      { status: 500 }
    );
  }

  const { data: urlData } = supabase.storage
    .from("report-photos")
    .getPublicUrl(storagePath);

  await prisma.$transaction([
    prisma.workspace.update({
      where: { id: workspaceId },
      data: kind === "logo" ? { logoUrl: urlData.publicUrl } : { qrisImageUrl: urlData.publicUrl },
    }),
    prisma.auditLog.create({
      data: {
        workspaceId,
        actorId: userId,
        action: "BRANDING_UPDATED",
        entityType: "Workspace",
        entityId: workspaceId,
        metadata: { kind, storagePath },
      },
    }),
  ]);

  return NextResponse.json({
    kind,
    url: urlData.publicUrl,
  });
}
