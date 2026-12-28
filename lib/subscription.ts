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
  maxMembers: number;
  maxReportsPerMonth: number | null;
  publicArchiveMonths: number | null;
  showWatermark: boolean;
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
    maxMembers: 2,
    maxReportsPerMonth: 2,
    publicArchiveMonths: 3,
    showWatermark: true,
  },
  PRO_MONTHLY: {
    code: "PRO_MONTHLY",
    name: "Paket Pro DKM - Bulanan",
    price: 49000,
    durationDays: 30,
    aiLimit: 50, // 50 dokumen AI / bulan
    aiLimitType: "MONTHLY",
    storageLimitBytes: 10 * 1024 * 1024 * 1024, // 10 GB
    maxMembers: 5,
    maxReportsPerMonth: null,
    publicArchiveMonths: null,
    showWatermark: false,
  },
  PRO_YEARLY: {
    code: "PRO_YEARLY",
    name: "Paket Pro DKM - Tahunan",
    price: 490000,
    durationDays: 365,
    aiLimit: 50, // 50 dokumen AI / bulan
    aiLimitType: "MONTHLY",
    storageLimitBytes: 10 * 1024 * 1024 * 1024, // 10 GB
    maxMembers: 5,
    maxReportsPerMonth: null,
    publicArchiveMonths: null,
    showWatermark: false,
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
  workspaceId: string;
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
  planLimits: {
    maxMembers: number;
    memberCount: number;
    maxReportsPerMonth: number | null;
    reportsThisMonth: number;
    publicArchiveMonths: number | null;
    showWatermark: boolean;
  };
  entitlements: {
    canExtractAi: boolean;
    canUploadMore: boolean;
    canCreateReport: boolean;
    canAddMember: boolean;
    canAutoCategorize: boolean;
    canManageTreasury: boolean;
    canExportYearly: boolean;
    showWatermark: boolean;
  };
}

/**
 * Memastikan row Subscription untuk workspace tertentu tersedia lalu menghitung kuota AI,
 * kuota storage, batas anggota, dan batas laporan bulanan terisolasi penuh per workspaceId.
 */
export async function getWorkspaceEntitlement(
  workspaceId: string,
  now = new Date()
): Promise<WorkspaceEntitlement> {
  if (!workspaceId) {
    throw new Error("workspaceId wajib diisi pada getWorkspaceEntitlement.");
  }

  let sub = await prisma.subscription.findUnique({
    where: { workspaceId },
  });

  if (!sub) {
    sub = await prisma.subscription.create({
      data: {
        workspaceId,
        workspaceKey: `ws_${workspaceId}`,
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

  // Hitung pemakaian AI nyata milik workspace ini saja (extractionModel != "").
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const nextMonthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)
  );

  const [aiUsed, storageAgg, memberCount, reportsThisMonth] = await Promise.all([
    prisma.attachment.count({
      where: {
        workspaceId,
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
          ? { workspaceId, uploadedAt: { gte: sub.createdAt } }
          : { workspaceId },
    }),
    prisma.workspaceMember.count({
      where: { workspaceId },
    }),
    prisma.report.count({
      where: {
        workspaceId,
        uploadedAt: { gte: monthStart, lt: nextMonthStart },
      },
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

  const canCreateReport =
    activePlan.maxReportsPerMonth === null ||
    reportsThisMonth < activePlan.maxReportsPerMonth;

  return {
    workspaceId,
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
    planLimits: {
      maxMembers: activePlan.maxMembers,
      memberCount,
      maxReportsPerMonth: activePlan.maxReportsPerMonth,
      reportsThisMonth,
      publicArchiveMonths: activePlan.publicArchiveMonths,
      showWatermark: activePlan.showWatermark,
    },
    entitlements: {
      canExtractAi: aiUsed < activePlan.aiLimit,
      canUploadMore: storageUsedBytes < activePlan.storageLimitBytes,
      canCreateReport,
      canAddMember: memberCount < activePlan.maxMembers,
      canAutoCategorize: computed.hasProAccess,
      canManageTreasury: computed.hasProAccess,
      canExportYearly: computed.hasProAccess,
      showWatermark: activePlan.showWatermark,
    },
  };
}

export type ReserveAiSlotResult =
  | { ok: true; usedBefore: number; limit: number }
  | { ok: false; code: "ALREADY_PROCESSING" | "AI_QUOTA_EXCEEDED" | "NOT_FOUND"; message: string };

/**
 * Mengunci status `processing` dan mereservasi kuota AI secara atomik per workspaceId
 * menggunakan PostgreSQL advisory transaction lock agar request paralel tidak dapat
 * melampaui kuota Starter (4x total) atau Pro (50x/bulan).
 */
export async function reserveAiExtractionSlot({
  workspaceId,
  attachmentId,
  requireAiQuota,
  now = new Date(),
}: {
  workspaceId: string;
  attachmentId: string;
  requireAiQuota: boolean;
  now?: Date;
}): Promise<ReserveAiSlotResult> {
  // Pastikan row subscription ada di luar advisory lock agar transaksi lock super singkat
  let sub = await prisma.subscription.findUnique({
    where: { workspaceId },
  });
  if (!sub) {
    sub = await prisma.subscription.upsert({
      where: { workspaceId },
      update: {},
      create: {
        workspaceId,
        workspaceKey: `ws_${workspaceId}`,
        planCode: "STARTER",
        status: "STARTER",
      },
    });
  }

  const computed = computeEffectiveSubscriptionState(sub, now);
  const activePlan = computed.hasProAccess
    ? getPlanDefinition(sub.planCode)
    : PLAN_CATALOG.STARTER;
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const nextMonthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)
  );
  const windowStart =
    activePlan.aiLimitType === "MONTHLY" ? monthStart : sub.createdAt;
  const windowEnd =
    activePlan.aiLimitType === "MONTHLY"
      ? nextMonthStart
      : new Date("2100-01-01T00:00:00.000Z");

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`ai_quota:${workspaceId}`}))`;

    const rows = await tx.$queryRaw<
      Array<{
        target_status: string | null;
        ai_done: number;
        ai_in_flight: number;
      }>
    >`
      SELECT
        (SELECT "extractionStatus" FROM "Attachment" WHERE "id" = ${attachmentId} AND "workspaceId" = ${workspaceId}) AS target_status,
        (SELECT count(*)::int FROM "Attachment"
          WHERE "workspaceId" = ${workspaceId}
            AND "extractionStatus" = 'done'
            AND "extractionModel" IS NOT NULL
            AND "extractionModel" <> ''
            AND "extractedAt" >= ${windowStart}
            AND "extractedAt" < ${windowEnd}) AS ai_done,
        (SELECT count(*)::int FROM "Attachment"
          WHERE "workspaceId" = ${workspaceId}
            AND "id" <> ${attachmentId}
            AND "extractionStatus" = 'processing'
            AND "fileType" = 'image') AS ai_in_flight
    `;

    const snapshot = rows[0];
    if (!snapshot || snapshot.target_status === null) {
      return {
        ok: false,
        code: "NOT_FOUND",
        message: "Lampiran tidak ditemukan.",
      };
    }

    if (snapshot.target_status === "processing") {
      return {
        ok: false,
        code: "ALREADY_PROCESSING",
        message: "Ekstraksi sedang berjalan untuk lampiran ini. Silakan tunggu.",
      };
    }

    const usedBefore = Number(snapshot.ai_done) + Number(snapshot.ai_in_flight);
    if (requireAiQuota && usedBefore >= activePlan.aiLimit) {
      return {
        ok: false,
        code: "AI_QUOTA_EXCEEDED",
        message:
          "Kuota ekstraksi AI paket Starter telah habis. Upgrade ke Paket Pro DKM untuk kuota 50 dokumen AI/bulan.",
      };
    }

    const claimed = await tx.attachment.updateMany({
      where: {
        id: attachmentId,
        workspaceId,
        extractionStatus: { not: "processing" },
      },
      data: { extractionStatus: "processing" },
    });

    if (claimed.count === 0) {
      return {
        ok: false,
        code: "ALREADY_PROCESSING",
        message: "Ekstraksi sedang berjalan untuk lampiran ini. Silakan tunggu.",
      };
    }

    return { ok: true, usedBefore, limit: activePlan.aiLimit };
  }, { maxWait: 15000, timeout: 30000 });
}

/**
 * Mengecek kuota AI secara atomik untuk fallback PDF scan yang sudah berstatus processing.
 */
export async function checkAiQuotaAtomic({
  workspaceId,
  attachmentId,
  now = new Date(),
}: {
  workspaceId: string;
  attachmentId: string;
  now?: Date;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`ai_quota:${workspaceId}`}))`;

    const sub = await tx.subscription.findUnique({ where: { workspaceId } });
    const activePlan = sub
      ? computeEffectiveSubscriptionState(sub, now).hasProAccess
        ? getPlanDefinition(sub.planCode)
        : PLAN_CATALOG.STARTER
      : PLAN_CATALOG.STARTER;

    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const nextMonthStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)
    );

    const [aiDone, aiInFlight] = await Promise.all([
      tx.attachment.count({
        where: {
          workspaceId,
          extractionStatus: "done",
          extractionModel: { not: "" },
          extractedAt:
            activePlan.aiLimitType === "MONTHLY"
              ? { gte: monthStart, lt: nextMonthStart }
              : { gte: sub?.createdAt ?? monthStart },
        },
      }),
      tx.attachment.count({
        where: {
          workspaceId,
          id: { not: attachmentId },
          extractionStatus: "processing",
          fileType: "image",
        },
      }),
    ]);

    if (aiDone + aiInFlight >= activePlan.aiLimit) {
      return {
        ok: false,
        message:
          "PDF ini terdeteksi sebagai hasil scan/tulisan tangan dan membutuhkan AI, namun kuota AI paket Starter telah habis. Upgrade ke Paket Pro DKM.",
      };
    }

    return { ok: true };
  }, { maxWait: 10000, timeout: 15000 });
}
