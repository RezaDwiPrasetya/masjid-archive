import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isStaff } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { getWorkspaceEntitlement } from "@/lib/subscription";

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isStaff(session)) {
    return NextResponse.json(
      { error: "Forbidden: Hanya pengurus DKM yang dapat membatalkan perpanjangan langganan." },
      { status: 403 }
    );
  }

  try {
    const entitlement = await getWorkspaceEntitlement();
    if (
      entitlement.effectiveStatus !== "ACTIVE" &&
      entitlement.effectiveStatus !== "PAST_DUE"
    ) {
      return NextResponse.json(
        { error: "Tidak ada langganan Pro aktif yang dapat dibatalkan." },
        { status: 400 }
      );
    }

    const updated = await prisma.subscription.update({
      where: { id: entitlement.subscriptionId },
      data: {
        status: "CANCELLED",
        cancelAtPeriodEnd: true,
        cancelledAt: new Date(),
      },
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
