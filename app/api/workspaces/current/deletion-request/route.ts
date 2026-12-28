import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireWorkspaceOwner } from "@/lib/workspace-context";

/**
 * POST /api/workspaces/current/deletion-request
 * Mengajukan permintaan penghapusan workspace (khusus Owner, konfirmasi slug wajib).
 * Mencatat audit log agar jejak keuangan tidak langsung hilang tanpa verifikasi manual.
 */
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const authRes = await requireWorkspaceOwner(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }
  const { workspaceId, workspaceSlug, workspaceName, userId } = authRes.context;

  let body: { confirmationSlug?: unknown; reason?: unknown } | null = null;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const typed =
    typeof body?.confirmationSlug === "string"
      ? body.confirmationSlug.trim().toLowerCase()
      : "";
  if (typed !== workspaceSlug.toLowerCase()) {
    return NextResponse.json(
      {
        error: `Konfirmasi tidak cocok. Ketik persis "${workspaceSlug}" untuk mengajukan penghapusan.`,
      },
      { status: 400 }
    );
  }

  const reason =
    typeof body?.reason === "string" && body.reason.trim()
      ? body.reason.trim().slice(0, 500)
      : null;

  const log = await prisma.auditLog.create({
    data: {
      workspaceId,
      actorId: userId,
      action: "WORKSPACE_DELETION_REQUESTED",
      entityType: "Workspace",
      entityId: workspaceId,
      metadata: {
        slug: workspaceSlug,
        name: workspaceName,
        reason,
        requestedByEmail: session?.user?.email ?? null,
      },
    },
    select: { id: true, createdAt: true },
  });

  return NextResponse.json({
    ok: true,
    requestId: log.id,
    requestedAt: log.createdAt,
    message:
      "Permintaan penghapusan workspace telah dicatat. Disarankan unduh arsip JSON terlebih dahulu sebelum proses penghapusan diverifikasi oleh pengelola sistem.",
  });
}
