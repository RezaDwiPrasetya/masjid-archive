import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requirePlatformSuperAdmin } from "@/lib/super-admin";
import { computeEffectiveSubscriptionState } from "@/lib/subscription";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const authRes = await requirePlatformSuperAdmin(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const statusFilter = (searchParams.get("status") || "ALL").toUpperCase();
  const planFilter = (searchParams.get("plan") || "ALL").toUpperCase();
  const demoFilter = (searchParams.get("demo") || "ALL").toUpperCase();

  const now = new Date();
  const [workspaces, storageByWs, deletionReqs, deletionRes] = await Promise.all([
    prisma.workspace.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        slug: true,
        name: true,
        city: true,
        isDemo: true,
        isPublicPortalEnabled: true,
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
        _count: {
          select: {
            members: true,
            reports: true,
            transactions: true,
            donors: true,
          },
        },
      },
    }),
    prisma.attachment.groupBy({
      by: ["workspaceId"],
      _sum: { fileSizeBytes: true },
    }),
    prisma.auditLog.findMany({
      where: { action: "WORKSPACE_DELETION_REQUESTED" },
      select: { id: true, workspaceId: true },
    }),
    prisma.auditLog.findMany({
      where: { action: "WORKSPACE_DELETION_RESOLVED" },
      select: { metadata: true },
    }),
  ]);

  const storageMap = new Map(
    storageByWs.map((r) => [r.workspaceId, Number(r._sum.fileSizeBytes ?? 0)])
  );
  const resolvedIds = new Set(
    deletionRes
      .map((r) => (r.metadata as { requestId?: string } | null)?.requestId)
      .filter((id): id is string => Boolean(id))
  );
  const openDeletionWsIds = new Set(
    deletionReqs
      .filter((r) => !resolvedIds.has(r.id) && r.workspaceId)
      .map((r) => r.workspaceId!)
  );

  const items = workspaces
    .map((ws) => {
      const sub = ws.subscription;
      const computed = sub
        ? computeEffectiveSubscriptionState(sub, now)
        : { effectiveStatus: "STARTER", hasProAccess: false, needsDbSync: false };
      const daysRemaining = sub?.currentPeriodEnd
        ? Math.max(0, Math.ceil((sub.currentPeriodEnd.getTime() - now.getTime()) / 86400000))
        : null;

      return {
        id: ws.id,
        slug: ws.slug,
        name: ws.name,
        city: ws.city,
        isDemo: ws.isDemo,
        isPublicPortalEnabled: ws.isPublicPortalEnabled,
        status: ws.status,
        createdAt: ws.createdAt,
        planCode: sub?.planCode ?? "STARTER",
        effectiveStatus: computed.effectiveStatus,
        hasProAccess: computed.hasProAccess,
        currentPeriodEnd: sub?.currentPeriodEnd ?? null,
        daysRemaining,
        storageBytes: storageMap.get(ws.id) ?? 0,
        hasPendingDeletion: openDeletionWsIds.has(ws.id),
        counts: ws._count,
      };
    })
    .filter((item) => {
      if (q) {
        const hay = `${item.name} ${item.slug} ${item.city || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (planFilter !== "ALL") {
        if (planFilter === "PRO" && !item.hasProAccess) return false;
        if (planFilter === "STARTER" && item.hasProAccess) return false;
        if (planFilter === "PRO_MONTHLY" && item.planCode !== "PRO_MONTHLY") return false;
        if (planFilter === "PRO_YEARLY" && item.planCode !== "PRO_YEARLY") return false;
        if (planFilter === "PAST_DUE" && item.effectiveStatus !== "PAST_DUE") return false;
      }
      if (demoFilter === "REAL" && item.isDemo) return false;
      if (demoFilter === "DEMO" && !item.isDemo) return false;
      return true;
    });

  return NextResponse.json({ items, total: items.length });
}
