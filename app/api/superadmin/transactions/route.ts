import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requirePlatformSuperAdmin, sanitizeCsvCell } from "@/lib/super-admin";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const authRes = await requirePlatformSuperAdmin(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }

  const { searchParams } = new URL(request.url);
  const statusFilter = (searchParams.get("status") || "ALL").toUpperCase();
  const planFilter = (searchParams.get("plan") || "ALL").toUpperCase();
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const format = (searchParams.get("format") || "json").toLowerCase();

  const [orders, events] = await Promise.all([
    prisma.billingOrder.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        orderId: true,
        planCode: true,
        durationDays: true,
        grossAmount: true,
        currency: true,
        status: true,
        midtransStatus: true,
        paymentType: true,
        paidAt: true,
        appliedAt: true,
        createdAt: true,
        subscription: {
          select: {
            workspace: { select: { id: true, slug: true, name: true, isDemo: true } },
          },
        },
        createdBy: {
          select: { name: true, email: true },
        },
      },
    }),
    prisma.paymentEvent.findMany({
      orderBy: { processedAt: "desc" },
      take: 40,
      select: {
        id: true,
        eventKey: true,
        source: true,
        midtransStatus: true,
        rawPayload: true,
        processedAt: true,
        billingOrder: {
          select: {
            orderId: true,
            subscription: {
              select: { workspace: { select: { name: true, slug: true } } },
            },
          },
        },
      },
    }),
  ]);

  const filtered = orders.filter((o) => {
    if (statusFilter !== "ALL" && o.status !== statusFilter) return false;
    if (planFilter !== "ALL" && o.planCode !== planFilter) return false;
    if (q) {
      const ws = o.subscription.workspace;
      const hay = `${o.orderId} ${ws.name} ${ws.slug} ${o.createdBy.email || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (format === "csv") {
    const header = [
      "Order ID",
      "Masjid",
      "Slug",
      "Paket",
      "Nominal (IDR)",
      "Status",
      "Metode",
      "Pembuat",
      "Tanggal",
    ].join(",");
    const rows = filtered.map((o) =>
      [
        o.orderId,
        o.subscription.workspace.name,
        o.subscription.workspace.slug,
        o.planCode,
        o.grossAmount,
        o.status,
        o.paymentType || "",
        o.createdBy.email || o.createdBy.name || "",
        (o.paidAt || o.createdAt).toISOString(),
      ]
        .map(sanitizeCsvCell)
        .join(",")
    );
    return new NextResponse([header, ...rows].join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="superadmin-billing-orders.csv"',
      },
    });
  }

  return NextResponse.json({
    orders: filtered.map((o) => ({
      id: o.id,
      orderId: o.orderId,
      planCode: o.planCode,
      durationDays: o.durationDays,
      grossAmount: o.grossAmount,
      status: o.status,
      midtransStatus: o.midtransStatus,
      paymentType: o.paymentType,
      paidAt: o.paidAt,
      createdAt: o.createdAt,
      workspace: o.subscription.workspace,
      createdBy: o.createdBy,
    })),
    events,
  });
}
