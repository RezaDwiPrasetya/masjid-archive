import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requirePlatformSuperAdmin } from "@/lib/super-admin";
import { computeEffectiveSubscriptionState } from "@/lib/subscription";

export const dynamic = "force-dynamic";

function monthKey(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(key: string): string {
  const [y, m] = key.split("-");
  const names = [
    "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
    "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
  ];
  return `${names[Number(m) - 1] ?? m} ${y.slice(2)}`;
}

export async function GET() {
  const session = await getServerSession(authOptions);
  const authRes = await requirePlatformSuperAdmin(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }

  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

  const [
    workspaces,
    paidOrders,
    pendingOrdersCount,
    aiExtractionsThisMonth,
    storageAgg,
    deletionRequests,
    deletionResolutions,
    totalUsers,
    unassignedUsers,
  ] = await Promise.all([
    prisma.workspace.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        slug: true,
        name: true,
        isDemo: true,
        status: true,
        createdAt: true,
        subscription: {
          select: {
            planCode: true,
            status: true,
            currentPeriodStart: true,
            currentPeriodEnd: true,
            gracePeriodEnd: true,
            cancelAtPeriodEnd: true,
          },
        },
      },
    }),
    prisma.billingOrder.findMany({
      where: { status: "PAID" },
      select: {
        grossAmount: true,
        planCode: true,
        paymentType: true,
        paidAt: true,
        createdAt: true,
      },
    }),
    prisma.billingOrder.count({ where: { status: "PENDING" } }),
    prisma.attachment.count({
      where: {
        extractionStatus: "done",
        extractionModel: { not: "" },
        extractedAt: { gte: monthStart },
      },
    }),
    prisma.attachment.aggregate({
      _sum: { fileSizeBytes: true },
    }),
    prisma.auditLog.findMany({
      where: { action: "WORKSPACE_DELETION_REQUESTED" },
      select: { id: true, workspaceId: true, createdAt: true },
    }),
    prisma.auditLog.findMany({
      where: { action: "WORKSPACE_DELETION_RESOLVED" },
      select: { metadata: true },
    }),
    prisma.user.count(),
    prisma.user.count({ where: { memberships: { none: {} } } }),
  ]);

  const resolvedRequestIds = new Set(
    deletionResolutions
      .map((r) => {
        const meta = r.metadata as { requestId?: string } | null;
        return meta?.requestId;
      })
      .filter((id): id is string => Boolean(id))
  );
  const openDeletionRequests = deletionRequests.filter(
    (req) => !resolvedRequestIds.has(req.id)
  );

  let activeCount = 0;
  let suspendedCount = 0;
  let demoCount = 0;
  let starterCount = 0;
  let proMonthlyCount = 0;
  let proYearlyCount = 0;
  let pastDueCount = 0;

  const pastDueWorkspaces: Array<{ id: string; slug: string; name: string }> = [];

  for (const ws of workspaces) {
    if (ws.isDemo) demoCount += 1;
    if (ws.status === "ACTIVE") activeCount += 1;
    else if (ws.status === "SUSPENDED") suspendedCount += 1;

    const sub = ws.subscription;
    if (!sub) {
      starterCount += 1;
      continue;
    }

    const computed = computeEffectiveSubscriptionState(sub, now);
    if (computed.effectiveStatus === "PAST_DUE") {
      pastDueCount += 1;
      pastDueWorkspaces.push({ id: ws.id, slug: ws.slug, name: ws.name });
    }

    if (!computed.hasProAccess) {
      starterCount += 1;
    } else if (sub.planCode === "PRO_YEARLY") {
      proYearlyCount += 1;
    } else {
      proMonthlyCount += 1;
    }
  }

  const totalRevenuePaid = paidOrders.reduce((s, o) => s + o.grossAmount, 0);
  const estimatedMrr = proMonthlyCount * 49000 + Math.round((proYearlyCount * 490000) / 12);

  // Build last 6 UTC months series
  const months: string[] = [];
  for (let i = 5; i >= 0; i -= 1) {
    const dt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    months.push(monthKey(dt));
  }

  const workspaceByMonth = new Map<string, number>(months.map((m) => [m, 0]));
  for (const ws of workspaces) {
    const k = monthKey(ws.createdAt);
    if (workspaceByMonth.has(k)) {
      workspaceByMonth.set(k, (workspaceByMonth.get(k) ?? 0) + 1);
    }
  }

  const revenueByMonth = new Map<string, number>(months.map((m) => [m, 0]));
  const paymentMethodCounts = new Map<string, number>();

  for (const o of paidOrders) {
    const dt = o.paidAt ?? o.createdAt;
    const k = monthKey(dt);
    if (revenueByMonth.has(k)) {
      revenueByMonth.set(k, (revenueByMonth.get(k) ?? 0) + o.grossAmount);
    }
    const methodRaw = (o.paymentType || "lainnya").toLowerCase();
    const bucket = methodRaw.includes("qris")
      ? "QRIS"
      : methodRaw.includes("va") || methodRaw.includes("bank") || methodRaw.includes("echannel")
      ? "Virtual Account"
      : methodRaw.includes("gopay") || methodRaw.includes("shopee") || methodRaw.includes("dana")
      ? "E-Wallet"
      : "Lainnya";
    paymentMethodCounts.set(bucket, (paymentMethodCounts.get(bucket) ?? 0) + 1);
  }

  return NextResponse.json({
    kpis: {
      totalWorkspaces: workspaces.length,
      realWorkspaces: workspaces.length - demoCount,
      demoWorkspaces: demoCount,
      activeWorkspaces: activeCount,
      suspendedWorkspaces: suspendedCount,
      starterWorkspaces: starterCount,
      proWorkspaces: proMonthlyCount + proYearlyCount,
      proMonthlyWorkspaces: proMonthlyCount,
      proYearlyWorkspaces: proYearlyCount,
      pastDueWorkspaces: pastDueCount,
      totalRevenuePaid,
      estimatedMrr,
      pendingOrdersCount,
      aiExtractionsThisMonth,
      totalStorageBytes: Number(storageAgg._sum.fileSizeBytes ?? 0),
      openDeletionRequestsCount: openDeletionRequests.length,
      totalUsers,
      unassignedUsers,
    },
    charts: {
      workspaceGrowth: months.map((k) => ({
        month: monthLabel(k),
        count: workspaceByMonth.get(k) ?? 0,
      })),
      monthlyRevenue: months.map((k) => ({
        month: monthLabel(k),
        revenue: revenueByMonth.get(k) ?? 0,
      })),
      planDistribution: [
        { name: "Starter", value: starterCount },
        { name: "Pro Bulanan", value: proMonthlyCount },
        { name: "Pro Tahunan", value: proYearlyCount },
      ],
      paymentMethods: Array.from(paymentMethodCounts.entries()).map(([name, value]) => ({
        name,
        value,
      })),
    },
    alerts: {
      pastDueWorkspaces,
      pendingOrdersCount,
      openDeletionRequestsCount: openDeletionRequests.length,
      unassignedUsers,
    },
  });
}
