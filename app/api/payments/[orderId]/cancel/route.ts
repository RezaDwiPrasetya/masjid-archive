import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isStaff } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";

/**
 * POST /api/payments/[orderId]/cancel
 * Membatalkan order pembayaran yang masih PENDING (misal user tidak jadi bayar setelah buka Snap).
 */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isStaff(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { orderId } = await params;
  const order = await prisma.billingOrder.findUnique({
    where: { orderId },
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
