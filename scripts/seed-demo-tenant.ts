import "dotenv/config";
import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";

export const DEMO_WORKSPACE_SLUG = process.env.DEMO_WORKSPACE_SLUG || "masjid-demo";
export const DEMO_WORKSPACE_KEY = "demo";
export const DEMO_OWNER_EMAIL = "demo-owner@masjid-archive.local";
export const DEMO_BENDAHARA_EMAIL = "demo-bendahara@masjid-archive.local";

const DEMO_BANK_ACCOUNTS = [
  {
    bankName: "Bank Syariah Demo",
    accountNumber: "0000-1234-5678",
    accountHolder: "DKM MASJID AL-HIKMAH (DEMO)",
    category: "Kas Operasional & Kemakmuran",
    description: "Rekening simulasi untuk tampilan demo portal transparansi publik.",
  },
];

export interface SeedDemoOptions {
  slug?: string;
  workspaceKey?: string;
  ownerEmail?: string;
  bendaharaEmail?: string;
  withFinancialData?: boolean;
}

/**
 * Seed Tenant Demo fiktif (terpisah total dari Masjid Al-Luqman).
 * PENTING (Pra-M2): Secara default `withFinancialData = false` agar query global
 * single-tenant yang masih live di produksi TIDAK tercampur data fiktif.
 * Setelah M2 (isolasi query per workspaceId) selesai, jalankan dengan `--seed-financial-data`.
 */
export async function seedDemoTenant(options: SeedDemoOptions = {}) {
  const slug = options.slug ?? DEMO_WORKSPACE_SLUG;
  const workspaceKey = options.workspaceKey ?? DEMO_WORKSPACE_KEY;
  const ownerEmail = options.ownerEmail ?? DEMO_OWNER_EMAIL;
  const bendaharaEmail = options.bendaharaEmail ?? DEMO_BENDAHARA_EMAIL;
  const withFinancialData = options.withFinancialData ?? false;

  const workspace = await prisma.workspace.upsert({
    where: { slug },
    update: {},
    create: {
      slug,
      name: "Masjid Al-Hikmah (Demo)",
      legalTitle: "DEWAN KEMAKMURAN MASJID (DKM) AL-HIKMAH (DEMO)",
      address: "Jl. Contoh Transparansi No. 10, Kec. Coblong, Bandung - Jawa Barat",
      city: "Bandung",
      chairpersonName: "H. Abdullah Demo",
      bankAccounts: DEMO_BANK_ACCOUNTS as unknown as Prisma.InputJsonValue,
      showDonorNamesPublicly: true,
      isPublicPortalEnabled: true,
      isDemo: true,
      status: "ACTIVE",
    },
  });

  // Role selaras dengan standar SaaS ("OWNER" / "BENDAHARA"), bukan role legacy
  const owner = await prisma.user.upsert({
    where: { email: ownerEmail },
    update: {},
    create: {
      name: "Pengurus Demo (Owner)",
      email: ownerEmail,
      role: null,
      activeWorkspaceId: workspace.id,
    },
  });

  const bendahara = await prisma.user.upsert({
    where: { email: bendaharaEmail },
    update: {},
    create: {
      name: "Bendahara Demo",
      email: bendaharaEmail,
      role: null,
      activeWorkspaceId: workspace.id,
    },
  });

  await prisma.workspaceMember.upsert({
    where: {
      workspaceId_userId: {
        workspaceId: workspace.id,
        userId: owner.id,
      },
    },
    update: {},
    create: {
      workspaceId: workspace.id,
      userId: owner.id,
      role: "OWNER",
    },
  });

  await prisma.workspaceMember.upsert({
    where: {
      workspaceId_userId: {
        workspaceId: workspace.id,
        userId: bendahara.id,
      },
    },
    update: {},
    create: {
      workspaceId: workspace.id,
      userId: bendahara.id,
      role: "BENDAHARA",
      invitedById: owner.id,
    },
  });

  const now = new Date();
  const subscription = await prisma.subscription.upsert({
    where: { workspaceId: workspace.id },
    update: {},
    create: {
      workspaceId: workspace.id,
      workspaceKey,
      planCode: "PRO_YEARLY",
      status: "ACTIVE",
      currentPeriodStart: now,
      currentPeriodEnd: new Date(now.getTime() + 365 * 86400000),
      gracePeriodEnd: new Date(now.getTime() + 372 * 86400000),
    },
  });

  let financialSeeded = {
    reports: 0,
    donors: 0,
    transactions: 0,
    transfers: 0,
  };

  if (withFinancialData) {
    // 2 Jumat simulasi yang tidak bentrok dengan arsip 2024–2026 Masjid Al-Luqman
    const demoFridays = [
      {
        reportDate: new Date("2022-01-07T00:00:00.000Z"),
        year: 2022,
        month: 1,
        weekOfMonth: 1,
        initialBalance: 5000000,
        finalBalance: 6150000,
      },
      {
        reportDate: new Date("2022-01-14T00:00:00.000Z"),
        year: 2022,
        month: 1,
        weekOfMonth: 2,
        initialBalance: 6150000,
        finalBalance: 7000000,
      },
    ];

    const donorSeeds = [
      {
        name: "Bapak Ahmad Demo",
        normalizedName: `ahmad demo ${slug}`,
      },
      {
        name: "Ibu Siti Rahma Demo",
        normalizedName: `siti rahma demo ${slug}`,
      },
    ];

    const donors = [];
    for (const d of donorSeeds) {
      const donor = await prisma.donor.upsert({
        where: {
          workspaceId_normalizedName: {
            workspaceId: workspace.id,
            normalizedName: d.normalizedName,
          },
        },
        update: {},
        create: {
          workspaceId: workspace.id,
          name: d.name,
          normalizedName: d.normalizedName,
        },
      });
      donors.push(donor);
    }
    financialSeeded.donors = donors.length;

    const existingReports = await prisma.report.count({
      where: { workspaceId: workspace.id },
    });

    if (existingReports === 0) {
      for (let i = 0; i < demoFridays.length; i += 1) {
        const f = demoFridays[i];
        const report = await prisma.report.create({
          data: {
            workspaceId: workspace.id,
            reportDate: f.reportDate,
            year: f.year,
            month: f.month,
            weekOfMonth: f.weekOfMonth,
            uploadedById: bendahara.id,
            initialBalance: f.initialBalance,
            finalBalance: f.finalBalance,
          },
        });

        const attachment = await prisma.attachment.create({
          data: {
            workspaceId: workspace.id,
            reportId: report.id,
            fileUrl: "https://placehold.co/800x600/png",
            fileType: "image",
            originalFileName: `demo-kas-${f.year}-${String(f.month).padStart(2, "0")}-w${f.weekOfMonth}.png`,
            fileSizeBytes: 150000,
            extractionStatus: "done",
            extractionModel: "",
            extractedAt: f.reportDate,
          },
        });

        const incomeDonor = donors[i % donors.length];
        await prisma.transaction.createMany({
          data: [
            {
              workspaceId: workspace.id,
              attachmentId: attachment.id,
              reportId: report.id,
              type: "pemasukan",
              amount: 1500000,
              description: "Infaq Jumat Simulasi (Kotak Amal)",
              transactionDate: f.reportDate,
              donorNameRaw: "Hamba Allah",
              donorId: null,
              isVerified: true,
              verifiedById: bendahara.id,
              verifiedAt: f.reportDate,
              paymentMethod: "TUNAI",
            },
            {
              workspaceId: workspace.id,
              attachmentId: attachment.id,
              reportId: report.id,
              type: "pemasukan",
              amount: 500000,
              description: `Infaq Rutin ${incomeDonor.name}`,
              transactionDate: f.reportDate,
              donorNameRaw: incomeDonor.name,
              donorId: incomeDonor.id,
              isVerified: true,
              verifiedById: bendahara.id,
              verifiedAt: f.reportDate,
              paymentMethod: i === 0 ? "TUNAI" : "BANK",
            },
            {
              workspaceId: workspace.id,
              attachmentId: attachment.id,
              reportId: report.id,
              type: "pengeluaran",
              amount: i === 0 ? 850000 : 1150000,
              description:
                i === 0
                  ? "Pembayaran Listrik & Kebersihan Masjid (Demo)"
                  : "Honor Imam & Konsumsi Taklim (Demo)",
              transactionDate: f.reportDate,
              category: i === 0 ? "operasional" : "honor",
              isVerified: true,
              verifiedById: bendahara.id,
              verifiedAt: f.reportDate,
              paymentMethod: "TUNAI",
            },
          ],
        });

        financialSeeded.reports += 1;
        financialSeeded.transactions += 3;
      }

      await prisma.treasuryTransfer.create({
        data: {
          workspaceId: workspace.id,
          fromAccount: "TUNAI",
          toAccount: "BANK",
          amount: 500000,
          transferDate: demoFridays[0].reportDate,
          description: "Setor kas Jumat ke rekening demo",
          createdById: bendahara.id,
        },
      });
      financialSeeded.transfers = 1;
    }
  }

  return {
    workspaceId: workspace.id,
    slug: workspace.slug,
    isDemo: workspace.isDemo,
    ownerId: owner.id,
    bendaharaId: bendahara.id,
    subscriptionId: subscription.id,
    withFinancialData,
    financialSeeded,
  };
}

const isDirectRun =
  typeof process !== "undefined" &&
  process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/seed-demo-tenant.ts");

if (isDirectRun) {
  const withFinancialData = process.argv.includes("--seed-financial-data");
  seedDemoTenant({ withFinancialData })
    .then((result) => {
      console.log(JSON.stringify({ status: "DEMO_SEED_OK", ...result }, null, 2));
    })
    .catch((err) => {
      console.error("DEMO_SEED_FAILED:", err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
