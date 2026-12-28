import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireWorkspaceStaff } from "@/lib/workspace-context";

/**
 * DELETE /api/treasury/transfers/:id
 * Menghapus catatan mutasi internal milik workspace aktif.
 */
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  const authRes = await requireWorkspaceStaff(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }
  const { workspaceId } = authRes.context;

  const { id } = await params;

  const existing = await prisma.treasuryTransfer.findFirst({
    where: { id, workspaceId },
  });

  if (!existing) {
    return NextResponse.json({ error: "Catatan mutasi internal tidak ditemukan" }, { status: 404 });
  }

  await prisma.treasuryTransfer.delete({
    where: { id },
  });

  return NextResponse.json({
    success: true,
    message: "Catatan mutasi internal kas berhasil dihapus.",
  });
}
