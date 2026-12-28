import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requirePlatformSuperAdmin } from "@/lib/super-admin";
import {
  GRACE_PERIOD_DAYS,
  computeEffectiveSubscriptionState,
  getWorkspaceEntitlement,
} from "@/lib/subscription";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  const authRes = await requirePlatformSuperAdmin(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }
  const { id } = await context.params;

  const workspace = await prisma.workspace.findUnique({
    where: { id },
    select: {
      id: true,
      slug: true,
      name: true,
      legalTitle: true,
      address: true,
      city: true,
      chairpersonName: true,
      isDemo: true,
      isPublicPortalEnabled: true,
      showDonorNamesPublicly: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      members: {
        orderBy: { joinedAt: "asc" },
        select: {
          id: true,
          role: true,
          joinedAt: true,
          user: {
            select: { id: true, name: true, email: true, emailVerified: true },
          },
        },
      },
      subscription: {
        select: {
          id: true,
          planCode: true,
          status: true,
          currentPeriodStart: true,
          currentPeriodEnd: true,
          gracePeriodEnd: true,
          cancelAtPeriodEnd: true,
          billingOrders: {
            orderBy: { createdAt: "desc" },
            take: 20,
            select: {
              orderId: true,
              planCode: true,
              grossAmount: true,
              status: true,
              paymentType: true,
              paidAt: true,
              createdAt: true,
            },
          },
        },
      },
      _count: {
        select: {
          reports: true,
          attachments: true,
          transactions: true,
          donors: true,
          treasuryTransfers: true,
        },
      },
    },
  });

  if (!workspace) {
    return NextResponse.json({ error: "Masjid tidak ditemukan." }, { status: 404 });
  }

  const [entitlement, auditLogs] = await Promise.all([
    getWorkspaceEntitlement(workspace.id),
    prisma.auditLog.findMany({
      where: { workspaceId: workspace.id },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        id: true,
        actorId: true,
        action: true,
        entityType: true,
        entityId: true,
        metadata: true,
        createdAt: true,
      },
    }),
  ]);

  const computed = workspace.subscription
    ? computeEffectiveSubscriptionState(workspace.subscription)
    : { effectiveStatus: "STARTER", hasProAccess: false, needsDbSync: false };

  // Privasi UU PDP: tidak mengirim daftar nama donatur maupun isi transaksi kas
  return NextResponse.json({
    workspace,
    entitlement,
    effectiveStatus: computed.effectiveStatus,
    auditLogs,
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  const authRes = await requirePlatformSuperAdmin(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }
  const { id } = await context.params;
  const { userId: actorId } = authRes.context;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 300) : "";
  if (reason.length < 3) {
    return NextResponse.json(
      { error: "Alasan tindakan wajib diisi (minimal 3 karakter) untuk log audit." },
      { status: 400 }
    );
  }

  const current = await prisma.workspace.findUnique({
    where: { id },
    include: { subscription: true },
  });
  if (!current) {
    return NextResponse.json({ error: "Masjid tidak ditemukan." }, { status: 404 });
  }

  const wsUpdates: {
    status?: string;
    isDemo?: boolean;
    isPublicPortalEnabled?: boolean;
  } = {};

  if (typeof body.status === "string") {
    const nextStatus = body.status.toUpperCase();
    if (!["ACTIVE", "SUSPENDED", "ARCHIVED"].includes(nextStatus)) {
      return NextResponse.json({ error: "Status workspace tidak valid." }, { status: 400 });
    }
    wsUpdates.status = nextStatus;
  }
  if (typeof body.isDemo === "boolean") {
    wsUpdates.isDemo = body.isDemo;
  }
  if (typeof body.isPublicPortalEnabled === "boolean") {
    wsUpdates.isPublicPortalEnabled = body.isPublicPortalEnabled;
  }

  const subAction =
    typeof body.subscriptionAction === "string"
      ? body.subscriptionAction.toUpperCase()
      : null;

  await prisma.$transaction(async (tx) => {
    if (Object.keys(wsUpdates).length > 0) {
      await tx.workspace.update({
        where: { id: current.id },
        data: wsUpdates,
      });
      await tx.auditLog.create({
        data: {
          workspaceId: current.id,
          actorId,
          action: "SUPERADMIN_WORKSPACE_UPDATED",
          entityType: "Workspace",
          entityId: current.id,
          metadata: {
            reason,
            before: {
              status: current.status,
              isDemo: current.isDemo,
              isPublicPortalEnabled: current.isPublicPortalEnabled,
            },
            after: wsUpdates,
          },
        },
      });
    }

    if (subAction) {
      const now = new Date();
      const day = 86400000;
      const subId = current.subscription?.id;
      if (!subId) {
        await tx.subscription.create({
          data: {
            workspaceId: current.id,
            workspaceKey: `ws-${current.id}`,
            planCode: "STARTER",
            status: "STARTER",
          },
        });
      }

      const targetWhere = { workspaceId: current.id };
      const existingEnd = current.subscription?.currentPeriodEnd;
      const baseStart =
        existingEnd && existingEnd.getTime() > now.getTime() ? existingEnd : now;

      let subData: Record<string, unknown> | null = null;
      if (subAction === "GRANT_PRO_YEARLY") {
        const end = new Date(baseStart.getTime() + 365 * day);
        subData = {
          planCode: "PRO_YEARLY",
          status: "ACTIVE",
          currentPeriodStart: now,
          currentPeriodEnd: end,
          gracePeriodEnd: new Date(end.getTime() + GRACE_PERIOD_DAYS * day),
          cancelAtPeriodEnd: false,
          cancelledAt: null,
        };
      } else if (subAction === "GRANT_PRO_MONTHLY") {
        const end = new Date(baseStart.getTime() + 30 * day);
        subData = {
          planCode: "PRO_MONTHLY",
          status: "ACTIVE",
          currentPeriodStart: now,
          currentPeriodEnd: end,
          gracePeriodEnd: new Date(end.getTime() + GRACE_PERIOD_DAYS * day),
          cancelAtPeriodEnd: false,
          cancelledAt: null,
        };
      } else if (subAction === "SET_STARTER") {
        subData = {
          planCode: "STARTER",
          status: "STARTER",
          currentPeriodStart: null,
          currentPeriodEnd: null,
          gracePeriodEnd: null,
          cancelAtPeriodEnd: false,
        };
      } else if (subAction === "SET_SUSPENDED") {
        subData = { status: "SUSPENDED" };
      } else if (subAction === "SET_PAST_DUE") {
        const end = new Date(now.getTime() - 2 * day);
        subData = {
          planCode: current.subscription?.planCode === "STARTER" ? "PRO_MONTHLY" : current.subscription?.planCode ?? "PRO_MONTHLY",
          status: "PAST_DUE",
          currentPeriodEnd: end,
          gracePeriodEnd: new Date(end.getTime() + GRACE_PERIOD_DAYS * day),
        };
      } else if (subAction === "SET_EXPIRED") {
        const end = new Date(now.getTime() - 10 * day);
        subData = {
          status: "EXPIRED",
          currentPeriodEnd: end,
          gracePeriodEnd: new Date(end.getTime() + GRACE_PERIOD_DAYS * day),
        };
      } else {
        throw new Error("INVALID_SUB_ACTION");
      }

      await tx.subscription.update({
        where: targetWhere,
        data: subData,
      });

      await tx.auditLog.create({
        data: {
          workspaceId: current.id,
          actorId,
          action: "SUPERADMIN_SUBSCRIPTION_OVERRIDDEN",
          entityType: "Subscription",
          entityId: current.subscription?.id ?? current.id,
          metadata: {
            reason,
            subscriptionAction: subAction,
            before: {
              planCode: current.subscription?.planCode ?? "STARTER",
              status: current.subscription?.status ?? "STARTER",
            },
          },
        },
      });
    }
  });

  const updated = await getWorkspaceEntitlement(current.id);
  return NextResponse.json({ success: true, entitlement: updated });
}
