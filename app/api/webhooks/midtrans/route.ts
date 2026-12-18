import { NextRequest, NextResponse } from "next/server";
import { verifyMidtransSignature } from "@/lib/midtrans";
import {
  processMidtransNotification,
  type MidtransNotificationPayload,
} from "@/lib/billing-service";

export async function POST(request: NextRequest) {
  let payload: MidtransNotificationPayload | null = null;
  try {
    payload = (await request.json()) as MidtransNotificationPayload;
  } catch {
    return NextResponse.json({ error: "Payload JSON tidak valid." }, { status: 400 });
  }

  if (
    !payload?.order_id ||
    !payload?.status_code ||
    payload?.gross_amount === undefined ||
    !payload?.signature_key ||
    !payload?.transaction_status
  ) {
    return NextResponse.json(
      { error: "Field notifikasi Midtrans tidak lengkap." },
      { status: 400 }
    );
  }

  const isValidSignature = verifyMidtransSignature({
    orderId: String(payload.order_id),
    statusCode: String(payload.status_code),
    grossAmount: String(payload.gross_amount),
    signatureKey: String(payload.signature_key),
  });

  if (!isValidSignature) {
    console.warn("Webhook Midtrans ditolak: signature_key tidak valid", {
      orderId: payload.order_id,
    });
    return NextResponse.json(
      { error: "Invalid webhook signature" },
      { status: 403 }
    );
  }

  try {
    const result = await processMidtransNotification({
      payload,
      source: "WEBHOOK",
    });

    if (result.outcome === "ORDER_NOT_FOUND") {
      return NextResponse.json(
        { error: "Order ID tidak ditemukan" },
        { status: 404 }
      );
    }

    if (result.outcome === "AMOUNT_MISMATCH") {
      console.warn("Webhook Midtrans ditolak: nominal tidak sesuai", {
        orderId: payload.order_id,
        grossAmount: payload.gross_amount,
      });
      return NextResponse.json(
        { error: "Nominal transaksi tidak sesuai" },
        { status: 400 }
      );
    }

    return NextResponse.json({
      received: true,
      outcome: result.outcome,
      orderStatus: result.orderStatus,
    });
  } catch (err) {
    console.error("POST /api/webhooks/midtrans error:", err);
    return NextResponse.json(
      { error: "Gagal memproses notifikasi Midtrans" },
      { status: 500 }
    );
  }
}
