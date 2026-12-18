import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isStaff } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import {
  PLAN_CATALOG,
  isPaidPlanCode,
  getWorkspaceEntitlement,
} from "@/lib/subscription";
import { createSnapTransaction, generateOrderId } from "@/lib/midtrans";

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isStaff(session)) {
    return NextResponse.json(
      { error: "Forbidden: Hanya pengurus DKM (Admin atau Bendahara) yang dapat melakukan pembayaran." },
      { status: 403 }
    );
  }

  let body: { planCode?: unknown } | null = null;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  if (!body || !isPaidPlanCode(body.planCode)) {
    return NextResponse.json(
      { error: "Kode paket tidak valid. Pilih PRO_MONTHLY atau PRO_YEARLY." },
      { status: 400 }
    );
  }

  const plan = PLAN_CATALOG[body.planCode];

  try {
    const entitlement = await getWorkspaceEntitlement();
    const orderId = generateOrderId();

    const order = await prisma.billingOrder.create({
      data: {
        orderId,
        subscriptionId: entitlement.subscriptionId,
        createdById: session.user.id,
        planCode: plan.code,
        durationDays: plan.durationDays,
        grossAmount: plan.price,
        currency: "IDR",
        status: "PENDING",
      },
    });

    try {
      const snap = await createSnapTransaction({
        orderId: order.orderId,
        grossAmount: plan.price,
        planCode: plan.code,
        planName: plan.name,
        customerName: session.user.name,
        customerEmail: session.user.email,
      });

      const updatedOrder = await prisma.billingOrder.update({
        where: { id: order.id },
        data: {
          snapToken: snap.token,
          snapRedirectUrl: snap.redirect_url,
          midtransStatus: "pending",
        },
      });

      return NextResponse.json(
        {
          orderId: updatedOrder.orderId,
          planCode: updatedOrder.planCode,
          grossAmount: updatedOrder.grossAmount,
          snapToken: updatedOrder.snapToken,
          redirectUrl: updatedOrder.snapRedirectUrl,
        },
        { status: 201 }
      );
    } catch (midtransErr) {
      await prisma.billingOrder.update({
        where: { id: order.id },
        data: { status: "FAILED", midtransStatus: "snap_create_failed" },
      });
      console.error("Midtrans Snap error:", midtransErr);
      return NextResponse.json(
        {
          error:
            "Layanan pembayaran Midtrans sedang tidak dapat dijangkau. Silakan coba lagi beberapa saat lagi.",
        },
        { status: 502 }
      );
    }
  } catch (err) {
    console.error("POST /api/payments/checkout error:", err);
    return NextResponse.json(
      { error: "Gagal membuat transaksi checkout." },
      { status: 500 }
    );
  }
}
