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

  const SNAP_REUSE_WINDOW_MS = 23 * 60 * 60 * 1000; // 23 jam (aman sebelum expiry Snap 24 jam)

  try {
    const entitlement = await getWorkspaceEntitlement();
    const now = new Date();

    // Cek order PENDING yang masih ada agar tidak menumpuk ganda
    const existingPending = await prisma.billingOrder.findMany({
      where: {
        subscriptionId: entitlement.subscriptionId,
        status: "PENDING",
      },
      orderBy: { createdAt: "desc" },
    });

    const reusable = existingPending.find(
      (o) =>
        o.planCode === plan.code &&
        Boolean(o.snapToken) &&
        now.getTime() - o.createdAt.getTime() < SNAP_REUSE_WINDOW_MS
    );

    if (reusable) {
      // Bersihkan order PENDING lain jika ada sisa ganda sebelumnya
      const otherIds = existingPending
        .filter((o) => o.id !== reusable.id)
        .map((o) => o.id);
      if (otherIds.length > 0) {
        await prisma.billingOrder.updateMany({
          where: { id: { in: otherIds } },
          data: { status: "CANCELLED", midtransStatus: "superseded" },
        });
      }

      return NextResponse.json(
        {
          orderId: reusable.orderId,
          planCode: reusable.planCode,
          grossAmount: reusable.grossAmount,
          snapToken: reusable.snapToken,
          redirectUrl: reusable.snapRedirectUrl,
          reused: true,
        },
        { status: 200 }
      );
    }

    // Jika ganti paket atau order lama tidak bisa dipakai ulang, batalkan PENDING lama
    if (existingPending.length > 0) {
      await prisma.billingOrder.updateMany({
        where: {
          id: { in: existingPending.map((o) => o.id) },
          status: "PENDING",
        },
        data: { status: "CANCELLED", midtransStatus: "superseded" },
      });
    }

    const orderId = generateOrderId(now);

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
