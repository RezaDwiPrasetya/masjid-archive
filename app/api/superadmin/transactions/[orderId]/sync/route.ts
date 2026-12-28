import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requirePlatformSuperAdmin } from "@/lib/super-admin";
import { getMidtransTransactionStatus } from "@/lib/midtrans";
import { processMidtransNotification } from "@/lib/billing-service";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ orderId: string }> }
) {
  const session = await getServerSession(authOptions);
  const authRes = await requirePlatformSuperAdmin(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }
  const { orderId } = await context.params;
  const { userId: actorId } = authRes.context;

  const order = await prisma.billingOrder.findUnique({
    where: { orderId },
    include: { subscription: { select: { workspaceId: true } } },
  });
  if (!order) {
    return NextResponse.json({ error: "Order tidak ditemukan." }, { status: 404 });
  }

  try {
    const midtransStatus = await getMidtransTransactionStatus(orderId);
    if (!midtransStatus) {
      return NextResponse.json({
        orderId,
        outcome: "NOT_SELECTED_YET",
        orderStatus: order.status,
        message: "Transaksi belum dipilih metodenya di Midtrans.",
      });
    }

    const result = await processMidtransNotification({
      payload: midtransStatus,
      source: "STATUS_SYNC",
    });

    await prisma.auditLog.create({
      data: {
        workspaceId: order.subscription.workspaceId,
        actorId,
        action: "SUPERADMIN_ORDER_SYNCED",
        entityType: "BillingOrder",
        entityId: order.id,
        metadata: { orderId, outcome: result.outcome, orderStatus: result.orderStatus },
      },
    });

    return NextResponse.json({ orderId, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal sinkronisasi Midtrans.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
