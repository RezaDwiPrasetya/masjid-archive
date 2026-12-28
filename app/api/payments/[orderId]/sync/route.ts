import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getMidtransTransactionStatus } from "@/lib/midtrans";
import { processMidtransNotification } from "@/lib/billing-service";
import { requireWorkspaceStaff } from "@/lib/workspace-context";

const SNAP_EXPIRY_MS = 24 * 60 * 60 * 1000; // 24 jam masa berlaku token Snap

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
  const session = await getServerSession(authOptions);
  const authRes = await requireWorkspaceStaff(session);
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

  try {
    const midtransStatus = await getMidtransTransactionStatus(orderId);

    // User menutup popup Snap sebelum memilih metode pembayaran di Midtrans
    if (!midtransStatus) {
      const isOlderThan24h = Date.now() - order.createdAt.getTime() > SNAP_EXPIRY_MS;
      if (order.status === "PENDING" && isOlderThan24h) {
        await prisma.billingOrder.update({
          where: { id: order.id },
          data: { status: "EXPIRED", midtransStatus: "expire" },
        });
        return NextResponse.json({
          orderId,
          outcome: "EXPIRED",
          orderStatus: "EXPIRED",
          message: "Order melewati batas waktu 24 jam tanpa metode bayar dan ditandai kedaluwarsa.",
        });
      }

      return NextResponse.json({
        orderId,
        outcome: "NOT_SELECTED_YET",
        orderStatus: order.status,
        message:
          "Metode pembayaran belum dipilih di popup Midtrans. Klik 'Lanjutkan Bayar' untuk memilih QRIS/VA, atau klik 'Batalkan' jika tidak jadi.",
      });
    }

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
