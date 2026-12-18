import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isStaff } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";

export async function GET(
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
    select: {
      orderId: true,
      planCode: true,
      durationDays: true,
      grossAmount: true,
      currency: true,
      status: true,
      midtransStatus: true,
      paymentType: true,
      snapToken: true,
      snapRedirectUrl: true,
      paidAt: true,
      createdAt: true,
    },
  });

  if (!order) {
    return NextResponse.json(
      { error: "Order pembayaran tidak ditemukan." },
      { status: 404 }
    );
  }

  return NextResponse.json(order);
}
