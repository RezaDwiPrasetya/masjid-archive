import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isStaff } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { getMidtransTransactionStatus } from "@/lib/midtrans";
import { processMidtransNotification } from "@/lib/billing-service";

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

  try {
    const midtransStatus = await getMidtransTransactionStatus(orderId);
    const result = await processMidtransNotification({
      payload: midtransStatus,
      source: "STATUS_SYNC",
    });

    if (result.outcome === "AMOUNT_MISMATCH") {
      return NextResponse.json(
        { error: "Nominal transaksi Midtrans tidak sesuai dengan order lokal." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      orderId,
      outcome: result.outcome,
      orderStatus: result.orderStatus,
      subscriptionStatus: result.subscriptionStatus,
    });
  } catch (err) {
    console.error("POST /api/payments/[orderId]/sync error:", err);
    return NextResponse.json(
      { error: "Gagal mengambil status terbaru dari Midtrans." },
      { status: 502 }
    );
  }
}
