import "dotenv/config";
import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";

export const DEFAULT_TENANT_SLUG = "masjid-al-luqman";
export const FOUNDING_PARTNER_DAYS = 365;
export const GRACE_PERIOD_DAYS = 7;

const AL_LUQMAN_BANK_ACCOUNTS = [
  {
    bankName: "Bank Syariah Indonesia (BSI)",
    accountNumber: "7123456789",
    accountHolder: "DKM MASJID AL-LUQMAN",
    category: "Kas Operasional & Kemakmuran",
    description:
      "Untuk operasional rutin, listrik/air, honor marbot & imam, dan kegiatan taklim.",
  },
  {
    bankName: "Bank Muamalat",
    accountNumber: "1230098765",
    accountHolder: "DKM MASJID AL-LUQMAN",
    category: "Kas Pembangunan & Sarana",
    description:
      "Khusus pembebasan lahan, renovasi fisik, pengadaan sarana & prasarana masjid.",
  },
];

async function countRows() {
  const [
    users,
    reports,
    attachments,
    transactions,
    donors,
    transfers,
    subscriptions,
    billingOrders,
    paymentEvents,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.report.count(),
    prisma.attachment.count(),
    prisma.transaction.count(),
    prisma.donor.count(),
    prisma.treasuryTransfer.count(),
    prisma.subscription.count(),
    prisma.billingOrder.count(),
    prisma.paymentEvent.count(),
  ]);
  return {
    users,
    reports,
    attachments,
    transactions,
    donors,
    transfers,
    subscriptions,
    billingOrders,
    paymentEvents,
  };
}

export async function backfillDefaultTenant() {
  const beforeCounts = await countRows();
  const now = new Date();
  const dayMs = 86400000;

  // 1. Pastikan Workspace Tenant #1 (Masjid Al-Luqman) tersedia (idempotent)
  const workspace = await prisma.workspace.upsert({
    where: { slug: DEFAULT_TENANT_SLUG },
    update: {},
    create: {
      slug: DEFAULT_TENANT_SLUG,
      name: "Masjid Al-Luqman",
      legalTitle: "DEWAN KEMAKMURAN MASJID (DKM) AL-LUQMAN",
      address:
        "Jl. Mayjen Sutoyo, Kelurahan Soklat, Kecamatan Subang, Kabupaten Subang - Jawa Barat",
      city: "Subang",
      bankAccounts: AL_LUQMAN_BANK_ACCOUNTS as unknown as Prisma.InputJsonValue,
      showDonorNamesPublicly: true,
      isPublicPortalEnabled: true,
      isDemo: false,
      status: "ACTIVE",
    },
  });

  // 2. Migrasi user staf lama (ADMIN / BENDAHARA) ke WorkspaceMember
  const legacyStaff = await prisma.user.findMany({
    where: {
      role: { not: null },
    },
    orderBy: { id: "asc" },
    select: {
      id: true,
      role: true,
      activeWorkspaceId: true,
      _count: {
        select: { reports: true },
      },
    },
  });

  const admins = legacyStaff.filter(
    (u) => u.role?.trim().toUpperCase() === "ADMIN"
  );
  const existingOwner = await prisma.workspaceMember.findFirst({
    where: { workspaceId: workspace.id, role: "OWNER" },
  });

  // Pilih OWNER pertama: Admin dengan laporan terbanyak, atau Admin pertama berdasarkan urutan id
  const primaryOwnerId =
    existingOwner?.userId ??
    admins
      .slice()
      .sort((a, b) => b._count.reports - a._count.reports)[0]?.id ??
    null;

  let membersCreated = 0;
  let membersSkipped = 0;

  for (const user of legacyStaff) {
    const upperRole = user.role?.trim().toUpperCase();
    if (upperRole !== "ADMIN" && upperRole !== "BENDAHARA") {
      continue;
    }

    const targetRole =
      upperRole === "ADMIN" && user.id === primaryOwnerId
        ? "OWNER"
        : upperRole;

    const existingMember = await prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId: workspace.id,
          userId: user.id,
        },
      },
    });

    if (!existingMember) {
      await prisma.workspaceMember.create({
        data: {
          workspaceId: workspace.id,
          userId: user.id,
          role: targetRole,
        },
      });
      membersCreated += 1;
    } else {
      membersSkipped += 1;
    }

    if (!user.activeWorkspaceId) {
      await prisma.user.update({
        where: { id: user.id },
        data: { activeWorkspaceId: workspace.id },
      });
    }
  }

  // 3. Backfill kolom workspaceId yang masih NULL (aman dijalankan sebelum maupun sesudah Enforce NOT NULL)
  const [repCnt, attCnt, txCnt, donCnt, trfCnt, subCnt] = await Promise.all([
    prisma.$executeRaw`UPDATE "Report" SET "workspaceId" = ${workspace.id} WHERE "workspaceId" IS NULL`,
    prisma.$executeRaw`UPDATE "Attachment" SET "workspaceId" = ${workspace.id} WHERE "workspaceId" IS NULL`,
    prisma.$executeRaw`UPDATE "Transaction" SET "workspaceId" = ${workspace.id} WHERE "workspaceId" IS NULL`,
    prisma.$executeRaw`UPDATE "Donor" SET "workspaceId" = ${workspace.id} WHERE "workspaceId" IS NULL`,
    prisma.$executeRaw`UPDATE "TreasuryTransfer" SET "workspaceId" = ${workspace.id} WHERE "workspaceId" IS NULL`,
    prisma.$executeRaw`UPDATE "Subscription" SET "workspaceId" = ${workspace.id} WHERE "workspaceKey" = 'default' AND "workspaceId" IS NULL`,
  ]);
  const reportRes = { count: Number(repCnt) };
  const attachmentRes = { count: Number(attCnt) };
  const transactionRes = { count: Number(txCnt) };
  const donorRes = { count: Number(donCnt) };
  const transferRes = { count: Number(trfCnt) };
  const subscriptionRes = { count: Number(subCnt) };

  // Pastikan Subscription Tenant #1 tersedia & menjadi PRO_YEARLY Founding Partner (idempotent)
  let subscription = await prisma.subscription.findFirst({
    where: {
      OR: [{ workspaceId: workspace.id }, { workspaceKey: "default" }],
    },
  });

  if (!subscription) {
    subscription = await prisma.subscription.create({
      data: {
        workspaceId: workspace.id,
        workspaceKey: "default",
        planCode: "STARTER",
        status: "STARTER",
      },
    });
  } else if (subscription.workspaceId !== workspace.id) {
    subscription = await prisma.subscription.update({
      where: { id: subscription.id },
      data: { workspaceId: workspace.id },
    });
  }

  const existingGrantAudit = await prisma.auditLog.findFirst({
    where: {
      workspaceId: workspace.id,
      action: "FOUNDING_PARTNER_GRANTED",
      entityId: subscription.id,
    },
  });

  let foundingGrantApplied = false;
  if (!existingGrantAudit) {
    const previousState = {
      planCode: subscription.planCode,
      status: subscription.status,
      currentPeriodStart: subscription.currentPeriodStart,
      currentPeriodEnd: subscription.currentPeriodEnd,
    };
    const nextEnd = new Date(now.getTime() + FOUNDING_PARTNER_DAYS * dayMs);
    const nextGrace = new Date(nextEnd.getTime() + GRACE_PERIOD_DAYS * dayMs);

    await prisma.$transaction(async (tx) => {
      await tx.subscription.update({
        where: { id: subscription.id },
        data: {
          planCode: "PRO_YEARLY",
          status: "ACTIVE",
          currentPeriodStart: now,
          currentPeriodEnd: nextEnd,
          gracePeriodEnd: nextGrace,
          cancelAtPeriodEnd: false,
          cancelledAt: null,
        },
      });

      await tx.auditLog.create({
        data: {
          workspaceId: workspace.id,
          actorId: primaryOwnerId,
          action: "FOUNDING_PARTNER_GRANTED",
          entityType: "Subscription",
          entityId: subscription.id,
          metadata: {
            reason: "Tenant #1 Pilot Masjid Al-Luqman: Pro Tahunan 12 bulan gratis (SAAS-05)",
            previousState,
            newPlanCode: "PRO_YEARLY",
            newPeriodEnd: nextEnd.toISOString(),
          } as unknown as Prisma.InputJsonValue,
        },
      });
    });

    foundingGrantApplied = true;
  }

  // 4. Verifikasi paritas jumlah baris & tidak ada NULL tersisa
  const afterCounts = await countRows();
  const [
    nRep,
    nAtt,
    nTx,
    nDon,
    nTrf,
    nSub,
  ] = await Promise.all([
    prisma.$queryRaw<Array<{ c: number }>>`SELECT count(*)::int AS c FROM "Report" WHERE "workspaceId" IS NULL`,
    prisma.$queryRaw<Array<{ c: number }>>`SELECT count(*)::int AS c FROM "Attachment" WHERE "workspaceId" IS NULL`,
    prisma.$queryRaw<Array<{ c: number }>>`SELECT count(*)::int AS c FROM "Transaction" WHERE "workspaceId" IS NULL`,
    prisma.$queryRaw<Array<{ c: number }>>`SELECT count(*)::int AS c FROM "Donor" WHERE "workspaceId" IS NULL`,
    prisma.$queryRaw<Array<{ c: number }>>`SELECT count(*)::int AS c FROM "TreasuryTransfer" WHERE "workspaceId" IS NULL`,
    prisma.$queryRaw<Array<{ c: number }>>`SELECT count(*)::int AS c FROM "Subscription" WHERE "workspaceKey" = 'default' AND "workspaceId" IS NULL`,
  ]);
  const nullReports = nRep[0]?.c ?? 0;
  const nullAttachments = nAtt[0]?.c ?? 0;
  const nullTransactions = nTx[0]?.c ?? 0;
  const nullDonors = nDon[0]?.c ?? 0;
  const nullTransfers = nTrf[0]?.c ?? 0;
  const nullDefaultSub = nSub[0]?.c ?? 0;

  const parityKeys = Object.keys(beforeCounts) as Array<keyof typeof beforeCounts>;
  for (const key of parityKeys) {
    if (key === "subscriptions") {
      if (afterCounts.subscriptions < beforeCounts.subscriptions) {
        throw new Error(`Paritas gagal pada tabel ${key}`);
      }
      continue;
    }
    if (afterCounts[key] !== beforeCounts[key]) {
      throw new Error(
        `Paritas gagal pada tabel ${key}: sebelum=${beforeCounts[key]}, sesudah=${afterCounts[key]}`
      );
    }
  }

  const totalRemainingNulls =
    nullReports +
    nullAttachments +
    nullTransactions +
    nullDonors +
    nullTransfers +
    nullDefaultSub;

  if (totalRemainingNulls > 0) {
    throw new Error(
      `Masih ada ${totalRemainingNulls} baris dengan workspaceId NULL: ${JSON.stringify(
        {
          nullReports,
          nullAttachments,
          nullTransactions,
          nullDonors,
          nullTransfers,
          nullDefaultSub,
        }
      )}`
    );
  }

  const updatedSub = await prisma.subscription.findUnique({
    where: { id: subscription.id },
    select: {
      id: true,
      workspaceId: true,
      planCode: true,
      status: true,
      currentPeriodStart: true,
      currentPeriodEnd: true,
    },
  });

  if (reportRes.count + attachmentRes.count + transactionRes.count + donorRes.count + transferRes.count + subscriptionRes.count > 0 || membersCreated > 0 || foundingGrantApplied) {
    await prisma.auditLog.create({
      data: {
        workspaceId: workspace.id,
        actorId: primaryOwnerId,
        action: "TENANT_BACKFILL_COMPLETED",
        entityType: "Workspace",
        entityId: workspace.id,
        metadata: {
          membersCreated,
          membersSkipped,
          updatedRows: {
            reports: reportRes.count,
            attachments: attachmentRes.count,
            transactions: transactionRes.count,
            donors: donorRes.count,
            treasuryTransfers: transferRes.count,
            subscriptions: subscriptionRes.count,
          },
          foundingGrantApplied,
        } as unknown as Prisma.InputJsonValue,
      },
    });
  }

  return {
    workspaceId: workspace.id,
    slug: workspace.slug,
    membersCreated,
    membersSkipped,
    updatedRows: {
      reports: reportRes.count,
      attachments: attachmentRes.count,
      transactions: transactionRes.count,
      donors: donorRes.count,
      treasuryTransfers: transferRes.count,
      subscriptions: subscriptionRes.count,
    },
    remainingNulls: {
      nullReports,
      nullAttachments,
      nullTransactions,
      nullDonors,
      nullTransfers,
      nullDefaultSub,
    },
    foundingGrantApplied,
    subscription: updatedSub,
    afterCounts,
  };
}

const isDirectRun =
  typeof process !== "undefined" &&
  process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/backfill-default-tenant.ts");

if (isDirectRun) {
  backfillDefaultTenant()
    .then((result) => {
      console.log(JSON.stringify({ status: "BACKFILL_OK", ...result }, null, 2));
    })
    .catch((err) => {
      console.error("BACKFILL_FAILED:", err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
