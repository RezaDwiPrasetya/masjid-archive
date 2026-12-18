import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isStaff } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { isMidtransProduction } from "@/lib/midtrans";
import {
  DEFAULT_WORKSPACE_KEY,
  GRACE_PERIOD_DAYS,
  getWorkspaceEntitlement,
} from "@/lib/subscription";

type DemoAction =
  | "ACTIVATE_PRO"
  | "SET_PAST_DUE"
  | "SET_CANCELLED"
  | "SET_EXPIRED"
  | "SET_SUSPENDED"
  | "RESET_STARTER";

const VALID_ACTIONS = new Set<DemoAction>([
  "ACTIVATE_PRO",
  "SET_PAST_DUE",
  "SET_CANCELLED",
  "SET_EXPIRED",
  "SET_SUSPENDED",
  "RESET_STARTER",
]);

/**
 * POST /api/subscription/demo-simulate
 * Endpoint khusus Sandbox/Demo untuk mendemokan seluruh siklus status langganan
 * di hadapan mentor tanpa perlu menunggu 7-30 hari secara real-time.
 * Diblokir total pada environment Production.
 */
export async function POST(request: NextRequest) {
  if (isMidtransProduction()) {
    return NextResponse.json(
      { error: "Endpoint simulasi demo dinonaktifkan pada environment Production." },
      { status: 403 }
    );
  }

  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isStaff(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: { action?: unknown } | null = null;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const action = body?.action as DemoAction;
  if (!VALID_ACTIONS.has(action)) {
    return NextResponse.json(
      { error: "Aksi simulasi tidak valid." },
      { status: 400 }
    );
  }

  const entitlement = await getWorkspaceEntitlement();
  const now = new Date();
  const day = 86400000;

  if (action === "ACTIVATE_PRO") {
    await prisma.subscription.update({
      where: { id: entitlement.subscriptionId },
      data: {
        planCode: "PRO_MONTHLY",
        status: "ACTIVE",
        currentPeriodStart: now,
        currentPeriodEnd: new Date(now.getTime() + 30 * day),
        gracePeriodEnd: new Date(now.getTime() + (30 + GRACE_PERIOD_DAYS) * day),
        cancelAtPeriodEnd: false,
        cancelledAt: null,
      },
    });
  } else if (action === "SET_PAST_DUE") {
    const periodEnd = new Date(now.getTime() - 2 * day);
    await prisma.subscription.update({
      where: { id: entitlement.subscriptionId },
      data: {
        planCode: "PRO_MONTHLY",
        status: "PAST_DUE",
        currentPeriodStart: new Date(now.getTime() - 32 * day),
        currentPeriodEnd: periodEnd,
        gracePeriodEnd: new Date(periodEnd.getTime() + GRACE_PERIOD_DAYS * day),
        cancelAtPeriodEnd: false,
      },
    });
  } else if (action === "SET_CANCELLED") {
    const periodEnd = new Date(now.getTime() + 10 * day);
    await prisma.subscription.update({
      where: { id: entitlement.subscriptionId },
      data: {
        planCode: "PRO_MONTHLY",
        status: "CANCELLED",
        currentPeriodStart: new Date(now.getTime() - 20 * day),
        currentPeriodEnd: periodEnd,
        gracePeriodEnd: new Date(periodEnd.getTime() + GRACE_PERIOD_DAYS * day),
        cancelAtPeriodEnd: true,
        cancelledAt: now,
      },
    });
  } else if (action === "SET_EXPIRED") {
    const periodEnd = new Date(now.getTime() - 10 * day);
    await prisma.subscription.update({
      where: { id: entitlement.subscriptionId },
      data: {
        planCode: "PRO_MONTHLY",
        status: "EXPIRED",
        currentPeriodStart: new Date(now.getTime() - 40 * day),
        currentPeriodEnd: periodEnd,
        gracePeriodEnd: new Date(periodEnd.getTime() + GRACE_PERIOD_DAYS * day),
        cancelAtPeriodEnd: false,
      },
    });
  } else if (action === "SET_SUSPENDED") {
    await prisma.subscription.update({
      where: { id: entitlement.subscriptionId },
      data: {
        planCode: "PRO_MONTHLY",
        status: "SUSPENDED",
      },
    });
  } else if (action === "RESET_STARTER") {
    // Reset createdAt ke waktu sekarang agar kuota percobaan AI kembali 0/4 untuk demo
    await prisma.subscription.update({
      where: { workspaceKey: DEFAULT_WORKSPACE_KEY },
      data: {
        planCode: "STARTER",
        status: "STARTER",
        currentPeriodStart: null,
        currentPeriodEnd: null,
        gracePeriodEnd: null,
        cancelAtPeriodEnd: false,
        cancelledAt: null,
        createdAt: now,
      },
    });
  }

  const updated = await getWorkspaceEntitlement();
  return NextResponse.json({ simulated: action, entitlement: updated });
}
