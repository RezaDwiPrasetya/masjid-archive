import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireWorkspaceAdmin } from "@/lib/workspace-context";

/**
 * POST /api/payments/[orderId]/cancel
 * Membatalkan order pembayaran milik workspace aktif yang masih PENDING.
 */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
  const session = await getServerSession(authOptions);
  const authRes = await requireWorkspaceAdmin(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }
  const { workspaceId } = authRes.context;

  const { orderId } = await params;
  const order = await prisma.billingOrder.findFirst({
    where: {
      orderId,
      subscription: { workspaceId },
    },
  });

  if (!order) {
    return NextResponse.json(
      { error: "Order pembayaran tidak ditemukan." },
      { status: 404 }
    );
  }

  if (order.status !== "PENDING") {
    return NextResponse.json(
      { error: `Order berstatus ${order.status} tidak dapat dibatalkan.` },
      { status: 400 }
    );
  }

  const updated = await prisma.billingOrder.update({
    where: { id: order.id },
    data: {
      status: "CANCELLED",
      midtransStatus: "cancel",
    },
  });

  return NextResponse.json({
    orderId: updated.orderId,
    orderStatus: updated.status,
  });
}
