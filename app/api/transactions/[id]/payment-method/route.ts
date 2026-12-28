import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getWorkspaceEntitlement } from "@/lib/subscription";
import { requireWorkspaceStaff } from "@/lib/workspace-context";

/**
 * PATCH /api/transactions/:id/payment-method
 * Mengubah kanal kas transaksi ("TUNAI" atau "BANK") milik workspace aktif.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  const authRes = await requireWorkspaceStaff(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }
  const { workspaceId } = authRes.context;

  const entitlement = await getWorkspaceEntitlement(workspaceId);
  if (!entitlement.entitlements.canManageTreasury) {
    return NextResponse.json(
      {
        error: "Pengubahan kanal kas Tunai ke/dari Bank hanya tersedia pada Paket Pro DKM.",
        code: "PRO_FEATURE_REQUIRED",
      },
      { status: 403 }
    );
  }

  const { id } = await params;

  const transaction = await prisma.transaction.findFirst({
    where: { id, workspaceId },
    select: { id: true, paymentMethod: true, isVerified: true, type: true, amount: true },
  });

  if (!transaction) {
    return NextResponse.json({ error: "Transaksi tidak ditemukan" }, { status: 404 });
  }

  let body: { paymentMethod?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format request body tidak valid (harus JSON)" }, { status: 400 });
  }

  const rawMethod = body.paymentMethod?.trim().toUpperCase();
  if (rawMethod !== "TUNAI" && rawMethod !== "BANK") {
    return NextResponse.json(
      { error: "Kanal kas tidak valid. Gunakan 'TUNAI' (kas fisik) atau 'BANK' (rekening/QRIS)." },
      { status: 400 }
    );
  }

  const updated = await prisma.transaction.update({
    where: { id },
    data: { paymentMethod: rawMethod },
    select: {
      id: true,
      paymentMethod: true,
      type: true,
      amount: true,
      description: true,
      transactionDate: true,
      isVerified: true,
    },
  });

  return NextResponse.json({
    success: true,
    message: `Kanal kas berhasil diubah ke ${rawMethod === "TUNAI" ? "Kas Fisik (Tunai)" : "Rekening Bank / QRIS"}.`,
    transaction: updated,
  });
}
