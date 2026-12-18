import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { calculateNextPeriodDates } from "@/lib/subscription";

export interface MidtransNotificationPayload {
  order_id: string;
  status_code?: string;
  gross_amount: string | number;
  signature_key?: string;
  transaction_id?: string;
  transaction_status: string;
  fraud_status?: string;
  payment_type?: string;
  transaction_time?: string;
  settlement_time?: string;
}

export type NotificationSource = "WEBHOOK" | "STATUS_SYNC" | "DEMO_SIMULATOR";

export interface ProcessNotificationResult {
  outcome:
    | "ACTIVATED"
    | "ALREADY_PROCESSED"
    | "PENDING"
    | "FAILED"
    | "CANCELLED"
    | "EXPIRED"
    | "REFUNDED"
    | "CHALLENGE"
    | "ORDER_NOT_FOUND"
    | "AMOUNT_MISMATCH";
  orderStatus?: string;
  subscriptionStatus?: string;
}

function mapMidtransToOrderStatus(
  txStatus: string,
  fraudStatus?: string
): {
  orderStatus: "PENDING" | "PAID" | "FAILED" | "CANCELLED" | "EXPIRED" | "REFUNDED";
  shouldActivatePro: boolean;
  shouldRevokeOnRefund: boolean;
} {
  const status = txStatus.toLowerCase();
  const fraud = (fraudStatus || "").toLowerCase();

  if (status === "settlement") {
    return { orderStatus: "PAID", shouldActivatePro: true, shouldRevokeOnRefund: false };
  }
  if (status === "capture") {
    if (fraud === "accept" || !fraud) {
      return { orderStatus: "PAID", shouldActivatePro: true, shouldRevokeOnRefund: false };
    }
    if (fraud === "challenge") {
      return { orderStatus: "PENDING", shouldActivatePro: false, shouldRevokeOnRefund: false };
    }
    return { orderStatus: "FAILED", shouldActivatePro: false, shouldRevokeOnRefund: false };
  }
  if (status === "pending") {
    return { orderStatus: "PENDING", shouldActivatePro: false, shouldRevokeOnRefund: false };
  }
  if (status === "deny") {
    return { orderStatus: "FAILED", shouldActivatePro: false, shouldRevokeOnRefund: false };
  }
  if (status === "cancel") {
    return { orderStatus: "CANCELLED", shouldActivatePro: false, shouldRevokeOnRefund: false };
  }
  if (status === "expire") {
    return { orderStatus: "EXPIRED", shouldActivatePro: false, shouldRevokeOnRefund: false };
  }
  if (status === "refund" || status === "partial_refund") {
    return {
      orderStatus: "REFUNDED",
      shouldActivatePro: false,
      shouldRevokeOnRefund: status === "refund",
    };
  }

  return { orderStatus: "PENDING", shouldActivatePro: false, shouldRevokeOnRefund: false };
}

/**
 * Memproses perubahan status transaksi Midtrans secara atomik dan idempotent.
 * Digunakan bersama oleh Webhook Midtrans dan endpoint fallback Status Sync.
 */
export async function processMidtransNotification({
  payload,
  source,
  now = new Date(),
}: {
  payload: MidtransNotificationPayload;
  source: NotificationSource;
  now?: Date;
}): Promise<ProcessNotificationResult> {
  const orderId = payload.order_id;
  const order = await prisma.billingOrder.findUnique({
    where: { orderId },
    include: { subscription: true },
  });

  if (!order) {
    return { outcome: "ORDER_NOT_FOUND" };
  }

  const receivedAmount = Math.round(Number(payload.gross_amount));
  if (!Number.isFinite(receivedAmount) || receivedAmount !== order.grossAmount) {
    return { outcome: "AMOUNT_MISMATCH" };
  }

  const statusCode = String(payload.status_code || "200");
  const txStatus = String(payload.transaction_status || "pending").toLowerCase();
  const eventKey = `${orderId}:${txStatus}:${statusCode}`;
  const mapped = mapMidtransToOrderStatus(txStatus, payload.fraud_status);

  return await prisma.$transaction(async (tx) => {
    // 1. Catat PaymentEvent secara idempotent (jika eventKey sudah ada, abaikan duplikat)
    const existingEvent = await tx.paymentEvent.findUnique({
      where: { eventKey },
    });

    if (!existingEvent) {
      await tx.paymentEvent.create({
        data: {
          eventKey,
          billingOrderId: order.id,
          source,
          midtransStatus: txStatus,
          rawPayload: payload as unknown as Prisma.InputJsonValue,
        },
      });
    }

    // 2. Double-lock idempotency: jika order sudah pernah menerapkan Pro (appliedAt != null)
    //    dan bukan event refund, langsung hentikan agar durasi tidak bertambah 2x.
    if (order.appliedAt && mapped.shouldActivatePro) {
      return {
        outcome: "ALREADY_PROCESSED",
        orderStatus: order.status,
        subscriptionStatus: order.subscription.status,
      };
    }

    // 3. Jika pembayaran valid & lunas, kunci appliedAt secara atomik
    if (mapped.shouldActivatePro) {
      const claimResult = await tx.billingOrder.updateMany({
        where: { id: order.id, appliedAt: null },
        data: {
          status: "PAID",
          midtransTxnId: payload.transaction_id || order.midtransTxnId,
          midtransStatus: txStatus,
          fraudStatus: payload.fraud_status || order.fraudStatus,
          paymentType: payload.payment_type || order.paymentType,
          paidAt: payload.settlement_time ? new Date(payload.settlement_time) : now,
          appliedAt: now,
        },
      });

      if (claimResult.count === 0) {
        return {
          outcome: "ALREADY_PROCESSED",
          orderStatus: "PAID",
          subscriptionStatus: order.subscription.status,
        };
      }

      const nextDates = calculateNextPeriodDates({
        currentPeriodEnd: order.subscription.currentPeriodEnd,
        durationDays: order.durationDays,
        now,
      });

      const updatedSub = await tx.subscription.update({
        where: { id: order.subscriptionId },
        data: {
          planCode: order.planCode,
          status: "ACTIVE",
          currentPeriodStart: nextDates.currentPeriodStart,
          currentPeriodEnd: nextDates.currentPeriodEnd,
          gracePeriodEnd: nextDates.gracePeriodEnd,
          cancelAtPeriodEnd: false,
          cancelledAt: null,
        },
      });

      // Tutup otomatis order PENDING lain milik workspace ini agar banner menunggu bayar hilang bersih
      await tx.billingOrder.updateMany({
        where: {
          subscriptionId: order.subscriptionId,
          id: { not: order.id },
          status: "PENDING",
        },
        data: {
          status: "CANCELLED",
          midtransStatus: "superseded_by_paid_order",
        },
      });

      return {
        outcome: "ACTIVATED",
        orderStatus: "PAID",
        subscriptionStatus: updatedSub.status,
      };
    }

    // 4. Jika full refund, tandai REFUNDED dan cabut akses Pro ke SUSPENDED
    if (mapped.shouldRevokeOnRefund) {
      await tx.billingOrder.update({
        where: { id: order.id },
        data: {
          status: "REFUNDED",
          midtransTxnId: payload.transaction_id || order.midtransTxnId,
          midtransStatus: txStatus,
          paymentType: payload.payment_type || order.paymentType,
        },
      });

      const updatedSub = await tx.subscription.update({
        where: { id: order.subscriptionId },
        data: { status: "SUSPENDED" },
      });

      return {
        outcome: "REFUNDED",
        orderStatus: "REFUNDED",
        subscriptionStatus: updatedSub.status,
      };
    }

    // 5. Status non-lunas lainnya (pending / failed / cancelled / expired)
    //    Jangan menimpa order yang sudah PAID
    if (order.status !== "PAID") {
      await tx.billingOrder.update({
        where: { id: order.id },
        data: {
          status: mapped.orderStatus,
          midtransTxnId: payload.transaction_id || order.midtransTxnId,
          midtransStatus: txStatus,
          fraudStatus: payload.fraud_status || order.fraudStatus,
          paymentType: payload.payment_type || order.paymentType,
        },
      });
    }

    const outcomeMap: Record<string, ProcessNotificationResult["outcome"]> = {
      PENDING: txStatus === "capture" ? "CHALLENGE" : "PENDING",
      FAILED: "FAILED",
      CANCELLED: "CANCELLED",
      EXPIRED: "EXPIRED",
      REFUNDED: "REFUNDED",
    };

    return {
      outcome: outcomeMap[mapped.orderStatus] || "PENDING",
      orderStatus: order.status === "PAID" ? "PAID" : mapped.orderStatus,
      subscriptionStatus: order.subscription.status,
    };
  });
}
