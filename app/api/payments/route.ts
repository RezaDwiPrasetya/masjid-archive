import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireWorkspaceStaff } from "@/lib/workspace-context";

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const authRes = await requireWorkspaceStaff(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }
  const { workspaceId } = authRes.context;

  const rawLimit = Number(request.nextUrl.searchParams.get("limit") || "20");
  const limit =
    Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= 50
      ? rawLimit
      : 20;

  try {
    const orders = await prisma.billingOrder.findMany({
      where: {
        subscription: { workspaceId },
      },
      orderBy: { createdAt: "desc" },
      take: limit,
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
        createdBy: {
          select: { name: true, email: true },
        },
      },
    });

    return NextResponse.json({ items: orders });
  } catch (err) {
    console.error("GET /api/payments error:", err);
    return NextResponse.json(
      { error: "Gagal memuat riwayat pembayaran." },
      { status: 500 }
    );
  }
}
