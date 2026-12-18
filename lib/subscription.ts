import { prisma } from "@/lib/prisma";

export const DEFAULT_WORKSPACE_KEY = "default";
export const GRACE_PERIOD_DAYS = 7;

export type PlanCode = "STARTER" | "PRO_MONTHLY" | "PRO_YEARLY";
export type PaidPlanCode = "PRO_MONTHLY" | "PRO_YEARLY";
export type SubscriptionStatus =
  | "STARTER"
  | "ACTIVE"
  | "PAST_DUE"
  | "CANCELLED"
  | "EXPIRED"
  | "SUSPENDED";

export interface PlanDefinition {
  code: PlanCode;
  name: string;
  price: number;
  durationDays: number;
  aiLimit: number;
  aiLimitType: "TOTAL" | "MONTHLY";
  storageLimitBytes: number;
}

export const PLAN_CATALOG: Record<PlanCode, PlanDefinition> = {
  STARTER: {
    code: "STARTER",
    name: "Starter (Gratis)",
    price: 0,
    durationDays: 0,
    aiLimit: 4, // 4x percobaan AI total (khusus tulisan tangan & PDF scan)
    aiLimitType: "TOTAL",
    storageLimitBytes: 50 * 1024 * 1024, // 50 MB
  },
  PRO_MONTHLY: {
    code: "PRO_MONTHLY",
    name: "Paket Pro DKM — Bulanan",
    price: 49000,
    durationDays: 30,
    aiLimit: 50, // 50 dokumen AI / bulan
    aiLimitType: "MONTHLY",
    storageLimitBytes: 10 * 1024 * 1024 * 1024, // 10 GB
  },
  PRO_YEARLY: {
    code: "PRO_YEARLY",
    name: "Paket Pro DKM — Tahunan",
    price: 490000,
    durationDays: 365,
    aiLimit: 50, // 50 dokumen AI / bulan
    aiLimitType: "MONTHLY",
    storageLimitBytes: 10 * 1024 * 1024 * 1024, // 10 GB
  },
};

export function isPaidPlanCode(code: unknown): code is PaidPlanCode {
  return code === "PRO_MONTHLY" || code === "PRO_YEARLY";
}

export function getPlanDefinition(code: string | null | undefined): PlanDefinition {
  if (code === "PRO_MONTHLY") return PLAN_CATALOG.PRO_MONTHLY;
  if (code === "PRO_YEARLY") return PLAN_CATALOG.PRO_YEARLY;
  return PLAN_CATALOG.STARTER;
}

export interface SubscriptionSnapshot {
  status: string;
  planCode: string;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  gracePeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
}

/**
 * Menghitung status efektif langganan secara real-time berdasarkan waktu saat ini
 * tanpa bergantung pada cron job eksternal.
 */
export function computeEffectiveSubscriptionState(
  sub: SubscriptionSnapshot,
  now = new Date()
): {
  effectiveStatus: SubscriptionStatus;
  hasProAccess: boolean;
  needsDbSync: boolean;
} {
  const status = sub.status as SubscriptionStatus;

  if (status === "SUSPENDED") {
    return { effectiveStatus: "SUSPENDED", hasProAccess: false, needsDbSync: false };
  }
  if (status === "STARTER") {
    return { effectiveStatus: "STARTER", hasProAccess: false, needsDbSync: false };
  }
  if (status === "EXPIRED") {
    return { effectiveStatus: "EXPIRED", hasProAccess: false, needsDbSync: false };
  }

  // ACTIVE, CANCELLED, atau PAST_DUE
  const end = sub.currentPeriodEnd;
  const graceEnd =
    sub.gracePeriodEnd ??
    (end ? new Date(end.getTime() + GRACE_PERIOD_DAYS * 86400000) : null);

  if (status === "CANCELLED") {
    if (end && now > end) {
      return { effectiveStatus: "EXPIRED", hasProAccess: false, needsDbSync: true };
    }
    return { effectiveStatus: "CANCELLED", hasProAccess: true, needsDbSync: false };
  }

  if (status === "ACTIVE") {
    if (!end || now <= end) {
      return { effectiveStatus: "ACTIVE", hasProAccess: true, needsDbSync: false };
    }
    if (sub.cancelAtPeriodEnd) {
      return { effectiveStatus: "EXPIRED", hasProAccess: false, needsDbSync: true };
    }
    if (graceEnd && now <= graceEnd) {
      return { effectiveStatus: "PAST_DUE", hasProAccess: true, needsDbSync: true };
    }
    return { effectiveStatus: "EXPIRED", hasProAccess: false, needsDbSync: true };
  }

  if (status === "PAST_DUE") {
    if (graceEnd && now <= graceEnd) {
      return { effectiveStatus: "PAST_DUE", hasProAccess: true, needsDbSync: false };
    }
    return { effectiveStatus: "EXPIRED", hasProAccess: false, needsDbSync: true };
  }

  return { effectiveStatus: "STARTER", hasProAccess: false, needsDbSync: false };
}

/**
 * Menghitung periode aktif berikutnya ketika pembayaran Pro berhasil.
 * Jika masih ada sisa periode aktif di masa depan, durasi baru ditambahkan di akhir
 * currentPeriodEnd (tanpa hangus).
 */
export function calculateNextPeriodDates({
  currentPeriodEnd,
  durationDays,
  now = new Date(),
}: {
  currentPeriodEnd: Date | null;
  durationDays: number;
  now?: Date;
}): {
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  gracePeriodEnd: Date;
} {
  const baseStart =
    currentPeriodEnd && currentPeriodEnd > now ? currentPeriodEnd : now;
  const nextEnd = new Date(baseStart.getTime() + durationDays * 86400000);
  const nextGraceEnd = new Date(nextEnd.getTime() + GRACE_PERIOD_DAYS * 86400000);

  return {
    currentPeriodStart: currentPeriodEnd && currentPeriodEnd > now ? baseStart : now,
    currentPeriodEnd: nextEnd,
    gracePeriodEnd: nextGraceEnd,
  };
}

export interface WorkspaceEntitlement {
  subscriptionId: string;
  planCode: PlanCode;
  planName: string;
  effectiveStatus: SubscriptionStatus;
  hasProAccess: boolean;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  gracePeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  daysRemaining: number | null;
  aiQuota: {
    used: number;
    limit: number;
    remaining: number;
    limitType: "TOTAL" | "MONTHLY";
  };
  storageQuota: {
    usedBytes: number;
    limitBytes: number;
    remainingBytes: number;
  };
  entitlements: {
    canExtractAi: boolean;
    canUploadMore: boolean;
    canAutoCategorize: boolean;
    canManageTreasury: boolean;
    canExportYearly: boolean;
  };
}

/**
 * Memastikan row Subscription default tersedia lalu menghitung kuota AI (hanya yang
 * benar-benar memakai AI, bukan parser Excel/PDF deterministik) dan kuota storage.
 */
export async function getWorkspaceEntitlement(
  now = new Date()
): Promise<WorkspaceEntitlement> {
  let sub = await prisma.subscription.findUnique({
    where: { workspaceKey: DEFAULT_WORKSPACE_KEY },
  });

  if (!sub) {
    sub = await prisma.subscription.create({
      data: {
        workspaceKey: DEFAULT_WORKSPACE_KEY,
        planCode: "STARTER",
        status: "STARTER",
      },
    });
  }

  const computed = computeEffectiveSubscriptionState(sub, now);

  if (computed.needsDbSync) {
    sub = await prisma.subscription.update({
      where: { id: sub.id },
      data: { status: computed.effectiveStatus },
    });
  }

  const activePlan = computed.hasProAccess
    ? getPlanDefinition(sub.planCode)
    : PLAN_CATALOG.STARTER;

  // Hitung pemakaian AI nyata (extractionModel != "" berarti memakai Gemini AI;
  // parser Excel & PDF teks deterministik menyimpan extractionModel = "").
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const nextMonthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)
  );

  const [aiUsed, storageAgg] = await Promise.all([
    prisma.attachment.count({
      where: {
        extractionStatus: "done",
        extractionModel: { not: "" },
        extractedAt:
          activePlan.aiLimitType === "MONTHLY"
            ? { gte: monthStart, lt: nextMonthStart }
            : { gte: sub.createdAt },
      },
    }),
    prisma.attachment.aggregate({
      _sum: { fileSizeBytes: true },
      where:
        activePlan.code === "STARTER"
          ? { uploadedAt: { gte: sub.createdAt } }
          : undefined,
    }),
  ]);

  const storageUsedBytes = storageAgg._sum.fileSizeBytes ?? 0;
  const aiRemaining = Math.max(0, activePlan.aiLimit - aiUsed);
  const storageRemainingBytes = Math.max(
    0,
    activePlan.storageLimitBytes - storageUsedBytes
  );

  const daysRemaining =
    computed.hasProAccess && sub.currentPeriodEnd
      ? Math.ceil((sub.currentPeriodEnd.getTime() - now.getTime()) / 86400000)
      : null;

  return {
    subscriptionId: sub.id,
    planCode: activePlan.code,
    planName: activePlan.name,
    effectiveStatus: computed.effectiveStatus,
    hasProAccess: computed.hasProAccess,
    currentPeriodStart: sub.currentPeriodStart,
    currentPeriodEnd: sub.currentPeriodEnd,
    gracePeriodEnd: sub.gracePeriodEnd,
    cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
    daysRemaining,
    aiQuota: {
      used: aiUsed,
      limit: activePlan.aiLimit,
      remaining: aiRemaining,
      limitType: activePlan.aiLimitType,
    },
    storageQuota: {
      usedBytes: storageUsedBytes,
      limitBytes: activePlan.storageLimitBytes,
      remainingBytes: storageRemainingBytes,
    },
    entitlements: {
      canExtractAi: aiUsed < activePlan.aiLimit,
      canUploadMore: storageUsedBytes < activePlan.storageLimitBytes,
      canAutoCategorize: computed.hasProAccess,
      canManageTreasury: computed.hasProAccess,
      canExportYearly: computed.hasProAccess,
    },
  };
}
