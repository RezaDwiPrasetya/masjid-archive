import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getWorkspaceEntitlement } from "@/lib/subscription";
import { requireWorkspaceAdmin } from "@/lib/workspace-context";

export async function POST() {
  const session = await getServerSession(authOptions);
  const authRes = await requireWorkspaceAdmin(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }
  const { workspaceId, userId } = authRes.context;

  try {
    const entitlement = await getWorkspaceEntitlement(workspaceId);
    if (
      entitlement.effectiveStatus !== "ACTIVE" &&
      entitlement.effectiveStatus !== "PAST_DUE"
    ) {
      return NextResponse.json(
        { error: "Tidak ada langganan Pro aktif yang dapat dibatalkan." },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const sub = await tx.subscription.update({
        where: { id: entitlement.subscriptionId },
        data: {
          status: "CANCELLED",
          cancelAtPeriodEnd: true,
          cancelledAt: new Date(),
        },
      });
      await tx.auditLog.create({
        data: {
          workspaceId,
          actorId: userId,
          action: "SUBSCRIPTION_CANCELLED",
          entityType: "Subscription",
          entityId: sub.id,
          metadata: { accessUntil: sub.currentPeriodEnd?.toISOString() ?? null },
        },
      });
      return sub;
    });

    return NextResponse.json({
      status: updated.status,
      cancelAtPeriodEnd: updated.cancelAtPeriodEnd,
      accessUntil: updated.currentPeriodEnd,
    });
  } catch (err) {
    console.error("POST /api/subscription/cancel error:", err);
    return NextResponse.json(
      { error: "Gagal membatalkan perpanjangan langganan." },
      { status: 500 }
    );
  }
}
