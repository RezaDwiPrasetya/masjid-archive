import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolveUserActiveWorkspace } from "@/lib/workspace-context";

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { workspaceId?: unknown } | null = null;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const targetWorkspaceId =
    typeof body?.workspaceId === "string" ? body.workspaceId.trim() : "";
  if (!targetWorkspaceId) {
    return NextResponse.json({ error: "workspaceId wajib diisi." }, { status: 400 });
  }

  // Fail-closed: user wajib terdaftar sebagai anggota aktif workspace tujuan
  const targetCtx = await resolveUserActiveWorkspace(userId, targetWorkspaceId);
  if (!targetCtx) {
    return NextResponse.json(
      { error: "Forbidden: Anda tidak terdaftar sebagai pengurus di masjid tujuan." },
      { status: 403 }
    );
  }

  await prisma.user.update({
    where: { id: userId },
    data: { activeWorkspaceId: targetCtx.workspaceId },
  });

  return NextResponse.json({
    success: true,
    workspace: {
      id: targetCtx.workspaceId,
      slug: targetCtx.workspaceSlug,
      name: targetCtx.workspaceName,
      role: targetCtx.role,
    },
  });
}
