import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireWorkspaceStaff } from "@/lib/workspace-context";

export async function GET(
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
