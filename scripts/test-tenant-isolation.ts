import "dotenv/config";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import {
  maskDonorNameIfPrivate,
  getPublicArchiveCutoffDate,
  resolveUserActiveWorkspace,
  requireWorkspaceAdmin,
} from "../lib/workspace-context";
import {
  PLAN_CATALOG,
  getWorkspaceEntitlement,
  reserveAiExtractionSlot,
} from "../lib/subscription";
import { matchAndAssignDonor } from "../lib/donor-service";
import { getTreasuryBaselineCashBalance } from "../lib/treasury";
import { getYearlyReportAggregatedData } from "../lib/yearly-report";
import { buildSafeStoragePath } from "../lib/file-validation";
import { GET as getReports } from "../app/api/reports/route";
import { GET as getReportById } from "../app/api/reports/[id]/route";
import { GET as getReportTx } from "../app/api/reports/[id]/transactions/route";
import { GET as getDonors } from "../app/api/donors/route";
import { GET as getDonorById } from "../app/api/donors/[id]/route";
import { GET as getExpenses } from "../app/api/expenses/route";
import { GET as getExpenseTx } from "../app/api/expenses/transactions/route";
import { GET as getTreasury } from "../app/api/treasury/route";
import { GET as getTrend } from "../app/api/dashboard/trend/route";
import { GET as exportMonthlyPdf } from "../app/api/reports/export/monthly/pdf/route";
import { POST as demoSimulate } from "../app/api/subscription/demo-simulate/route";

let passed = 0;
let failed = 0;

async function test(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed += 1;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  [FAIL] ${name}`);
    console.error(`         ${err instanceof Error ? err.message : String(err)}`);
  }
}

async function main() {
  const stamp = Date.now();
  const slugA = `iso-a-${stamp}`;
  const slugB = `iso-b-${stamp}`;

  const createdWorkspaceIds: string[] = [];
  const createdUserIds: string[] = [];

  console.log("=================================================================");
  console.log("TEST SUITE M2: Multi-Tenant Isolation, Constraints & Atomic Locks");
  console.log("=================================================================\n");

  try {
    // Setup 2 tenant terpisah:
    // Masjid A: STARTER, showDonorNamesPublicly = true
    // Masjid B: PRO_MONTHLY, showDonorNamesPublicly = false
    const wsA = await prisma.workspace.create({
      data: {
        slug: slugA,
        name: "Masjid Isolasi A",
        legalTitle: "DKM MASJID ISOLASI A",
        city: "Subang",
        showDonorNamesPublicly: true,
        isPublicPortalEnabled: true,
      },
    });
    const wsB = await prisma.workspace.create({
      data: {
        slug: slugB,
        name: "Masjid Isolasi B",
        legalTitle: "DKM MASJID ISOLASI B",
        city: "Bandung",
        showDonorNamesPublicly: false,
        isPublicPortalEnabled: true,
      },
    });
    createdWorkspaceIds.push(wsA.id, wsB.id);

    const userA = await prisma.user.create({
      data: { name: "Owner A", email: `iso-a-${stamp}@test.local`, activeWorkspaceId: wsA.id },
    });
    const userB = await prisma.user.create({
      data: { name: "Owner B", email: `iso-b-${stamp}@test.local`, activeWorkspaceId: wsB.id },
    });
    const bendA = await prisma.user.create({
      data: { name: "Bendahara A", email: `iso-bend-a-${stamp}@test.local`, activeWorkspaceId: wsA.id },
    });
    createdUserIds.push(userA.id, userB.id, bendA.id);

    await prisma.workspaceMember.createMany({
      data: [
        { workspaceId: wsA.id, userId: userA.id, role: "OWNER" },
        { workspaceId: wsA.id, userId: bendA.id, role: "BENDAHARA" },
        { workspaceId: wsB.id, userId: userB.id, role: "OWNER" },
      ],
    });

    const now = new Date();
    const pastSubCreated = new Date(now.getTime() - 400 * 86400000);
    await prisma.subscription.createMany({
      data: [
        {
          workspaceId: wsA.id,
          workspaceKey: `iso_a_${stamp}`,
          planCode: "STARTER",
          status: "STARTER",
          createdAt: pastSubCreated,
        },
        {
          workspaceId: wsB.id,
          workspaceKey: `iso_b_${stamp}`,
          planCode: "PRO_MONTHLY",
          status: "ACTIVE",
          currentPeriodStart: now,
          currentPeriodEnd: new Date(now.getTime() + 30 * 86400000),
          gracePeriodEnd: new Date(now.getTime() + 37 * 86400000),
          createdAt: pastSubCreated,
        },
      ],
    });

    // Tanggal Jumat terkini (agar masuk jendela arsip publik 3 bulan Starter)
    const recentFriday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    while (recentFriday.getUTCDay() !== 5) {
      recentFriday.setUTCDate(recentFriday.getUTCDate() + 1);
    }
    const oldFriday = new Date(Date.UTC(now.getUTCFullYear() - 1, now.getUTCMonth(), 1));
    while (oldFriday.getUTCDay() !== 5) {
      oldFriday.setUTCDate(oldFriday.getUTCDate() + 1);
    }

    // 1. Uji unique constraint per workspaceId (SAAS-13)
    console.log("[1] Pengujian DB Constraints Per-Tenant (SAAS-13):");

    const repA = await prisma.report.create({
      data: {
        workspaceId: wsA.id,
        reportDate: recentFriday,
        year: recentFriday.getUTCFullYear(),
        month: recentFriday.getUTCMonth() + 1,
        weekOfMonth: 1,
        uploadedById: userA.id,
        initialBalance: 1000000,
        finalBalance: 1400000,
      },
    });
    const repAOld = await prisma.report.create({
      data: {
        workspaceId: wsA.id,
        reportDate: oldFriday,
        year: oldFriday.getUTCFullYear(),
        month: oldFriday.getUTCMonth() + 1,
        weekOfMonth: 1,
        uploadedById: userA.id,
        initialBalance: 500000,
        finalBalance: 600000,
      },
    });
    const repB = await prisma.report.create({
      data: {
        workspaceId: wsB.id,
        reportDate: recentFriday, // Tanggal Jumat SAMA dengan Masjid A!
        year: recentFriday.getUTCFullYear(),
        month: recentFriday.getUTCMonth() + 1,
        weekOfMonth: 1,
        uploadedById: userB.id,
        initialBalance: 2000000,
        finalBalance: 5000000,
      },
    });

    await test("Dua masjid berbeda boleh memakai reportDate Jumat yang sama", () => {
      assert.equal(repA.reportDate.toISOString(), repB.reportDate.toISOString());
    });

    await test("Duplikat reportDate di dalam masjid yang sama ditolak P2002", async () => {
      await assert.rejects(
        () =>
          prisma.report.create({
            data: {
              workspaceId: wsA.id,
              reportDate: recentFriday,
              year: recentFriday.getUTCFullYear(),
              month: recentFriday.getUTCMonth() + 1,
              weekOfMonth: 1,
              uploadedById: userA.id,
            },
          }),
        (err: unknown) => err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002"
      );
    });

    const sharedNormalized = `haji ahmad iso ${stamp}`;
    const donorA = await prisma.donor.create({
      data: {
        workspaceId: wsA.id,
        name: "Haji Ahmad",
        normalizedName: sharedNormalized,
      },
    });
    const donorB = await prisma.donor.create({
      data: {
        workspaceId: wsB.id,
        name: "Haji Ahmad",
        normalizedName: sharedNormalized,
      },
    });

    await test("Dua masjid berbeda boleh memiliki Donor.normalizedName yang sama", async () => {
      assert.notEqual(donorA.id, donorB.id);
      const matchedA = await matchAndAssignDonor(wsA.id, "pemasukan", `H. Haji Ahmad Iso ${stamp}`);
      const matchedB = await matchAndAssignDonor(wsB.id, "pemasukan", `H. Haji Ahmad Iso ${stamp}`);
      assert.equal(matchedA.donorId, donorA.id);
      assert.equal(matchedB.donorId, donorB.id);
    });

    await test("Duplikat Donor.normalizedName di dalam masjid yang sama ditolak P2002", async () => {
      await assert.rejects(
        () =>
          prisma.donor.create({
            data: {
              workspaceId: wsA.id,
              name: "Haji Ahmad Duplikat",
              normalizedName: sharedNormalized,
            },
          }),
        (err: unknown) => err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002"
      );
    });

    const attA = await prisma.attachment.create({
      data: {
        workspaceId: wsA.id,
        reportId: repA.id,
        fileUrl: `https://storage.example.com/workspaces/${wsA.id}/a.jpg`,
        fileType: "image",
        originalFileName: "a.jpg",
        fileSizeBytes: 100000,
      },
    });
    const attAOld = await prisma.attachment.create({
      data: {
        workspaceId: wsA.id,
        reportId: repAOld.id,
        fileUrl: `https://storage.example.com/workspaces/${wsA.id}/old.jpg`,
        fileType: "image",
        originalFileName: "old.jpg",
        fileSizeBytes: 50000,
      },
    });
    const attB = await prisma.attachment.create({
      data: {
        workspaceId: wsB.id,
        reportId: repB.id,
        fileUrl: `https://storage.example.com/workspaces/${wsB.id}/b.jpg`,
        fileType: "image",
        originalFileName: "b.jpg",
        fileSizeBytes: 5000000,
        extractionStatus: "done",
        extractionModel: "gemini-test",
        extractedAt: now,
      },
    });

    await prisma.transaction.createMany({
      data: [
        {
          workspaceId: wsA.id,
          attachmentId: attA.id,
          reportId: repA.id,
          type: "pemasukan",
          amount: 500000,
          description: "Infaq A",
          transactionDate: recentFriday,
          donorNameRaw: "Haji Ahmad",
          donorId: donorA.id,
          isVerified: true,
          paymentMethod: "TUNAI",
        },
        {
          workspaceId: wsA.id,
          attachmentId: attA.id,
          reportId: repA.id,
          type: "pengeluaran",
          amount: 100000,
          description: "Listrik A",
          transactionDate: recentFriday,
          category: "operasional",
          isVerified: true,
          paymentMethod: "TUNAI",
        },
        {
          workspaceId: wsA.id,
          attachmentId: attA.id,
          reportId: repA.id,
          type: "pengeluaran",
          amount: 999999,
          description: "Draf A Jangan Bocor",
          transactionDate: recentFriday,
          category: "lainnya",
          isVerified: false,
          paymentMethod: "TUNAI",
        },
        {
          workspaceId: wsA.id,
          attachmentId: attAOld.id,
          reportId: repAOld.id,
          type: "pemasukan",
          amount: 100000,
          description: "Arsip Lama A",
          transactionDate: oldFriday,
          isVerified: true,
          paymentMethod: "TUNAI",
        },
        {
          workspaceId: wsB.id,
          attachmentId: attB.id,
          reportId: repB.id,
          type: "pemasukan",
          amount: 3000000,
          description: "Infaq Besar B",
          transactionDate: recentFriday,
          donorNameRaw: "Haji Ahmad",
          donorId: donorB.id,
          isVerified: true,
          paymentMethod: "BANK",
        },
        {
          workspaceId: wsB.id,
          attachmentId: attB.id,
          reportId: repB.id,
          type: "pengeluaran",
          amount: 700000,
          description: "Renovasi B",
          transactionDate: recentFriday,
          category: "pembangunan",
          isVerified: true,
          paymentMethod: "BANK",
        },
      ],
    });

    await prisma.treasuryTransfer.create({
      data: {
        workspaceId: wsB.id,
        fromAccount: "BANK",
        toAccount: "TUNAI",
        amount: 250000,
        transferDate: recentFriday,
        description: "Tarik tunai B",
        createdById: userB.id,
      },
    });

    // 2. Pengujian API Publik & Privasi
    console.log("\n[2] Pengujian Isolasi API Publik, Privasi Donatur & Arsip Starter:");

    await test("Slug tidak ditemukan mengembalikan 404 (tanpa fallback ke Al-Luqman)", async () => {
      const res = await getReports(new NextRequest(`http://localhost/api/reports?slug=tidak-ada-${stamp}`));
      assert.equal(res.status, 404);
    });

    await test("GET /api/reports mengisolasi tenant & menyembunyikan arsip >3 bulan pada Starter", async () => {
      const res = await getReports(new NextRequest(`http://localhost/api/reports?slug=${slugA}`));
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.data.length, 1);
      assert.equal(body.data[0].id, repA.id);

      const oldRes = await getReportById(
        new NextRequest(`http://localhost/api/reports/${repAOld.id}?slug=${slugA}`),
        { params: Promise.resolve({ id: repAOld.id }) }
      );
      assert.equal(oldRes.status, 404, "Arsip >3 bln Starter harus tersembunyi untuk publik");
    });

    await test("Cross-tenant ID guessing pada report & donor mengembalikan 404", async () => {
      const crossRep = await getReportById(
        new NextRequest(`http://localhost/api/reports/${repB.id}?slug=${slugA}`),
        { params: Promise.resolve({ id: repB.id }) }
      );
      assert.equal(crossRep.status, 404);

      const crossTx = await getReportTx(
        new NextRequest(`http://localhost/api/reports/${repB.id}/transactions?slug=${slugA}`),
        { params: Promise.resolve({ id: repB.id }) }
      );
      assert.equal(crossTx.status, 404);

      const crossDonor = await getDonorById(
        new NextRequest(`http://localhost/api/donors/${donorB.id}?slug=${slugA}`),
        { params: Promise.resolve({ id: donorB.id }) }
      );
      assert.equal(crossDonor.status, 404);
    });

    await test("GET /api/expenses, /expenses/transactions, /treasury & /dashboard/trend terisolasi & bebas draf", async () => {
      const expRes = await getExpenses(new NextRequest(`http://localhost/api/expenses?slug=${slugA}`));
      const expJson = await expRes.json();
      assert.equal(expJson.data.totalAmount, 100000);
      assert.equal(expJson.data.transactionCount, 1);

      const expTxRes = await getExpenseTx(
        new NextRequest(`http://localhost/api/expenses/transactions?slug=${slugA}`)
      );
      const expTxJson = await expTxRes.json();
      assert.equal(expTxJson.data.total, 1);

      const trRes = await getTreasury(new NextRequest(`http://localhost/api/treasury?slug=${slugA}`));
      const trJson = await trRes.json();
      assert.equal(trJson.summary.cash.income, 600000); // 500.000 terkini + 100.000 arsip lama A (saldo kas tetap utuh, B tidak bocor)
      assert.equal(trJson.summary.bank.income, 0);
      assert.equal(trJson.recentTransfers.length, 0);

      const trendMonthly = await getTrend(
        new NextRequest(
          `http://localhost/api/dashboard/trend?slug=${slugA}&granularity=monthly&year=${recentFriday.getUTCFullYear()}`
        )
      );
      const trendJson = await trendMonthly.json();
      const targetPeriod = `${recentFriday.getUTCFullYear()}-${String(recentFriday.getUTCMonth() + 1).padStart(2, "0")}-01`;
      const pt = trendJson.data.points.find((p: { period: string }) => p.period === targetPeriod);
      assert.ok(pt);
      assert.equal(pt.pemasukan, 500000);
      assert.equal(pt.pengeluaran, 100000);
    });

    await test("showDonorNamesPublicly=false menyamarkan nama donatur di API publik", async () => {
      const donRes = await getDonors(new NextRequest(`http://localhost/api/donors?slug=${slugB}`));
      const donJson = await donRes.json();
      assert.equal(donJson.data.donorNamesHidden, true);
      assert.equal(donJson.data.donors.length, 0);
      assert.equal(donJson.data.anonymous.totalContribution, 3000000);

      const donByIdRes = await getDonorById(
        new NextRequest(`http://localhost/api/donors/${donorB.id}?slug=${slugB}`),
        { params: Promise.resolve({ id: donorB.id }) }
      );
      assert.equal(donByIdRes.status, 404);

      const txBRes = await getReportTx(
        new NextRequest(`http://localhost/api/reports/${repB.id}/transactions?slug=${slugB}`),
        { params: Promise.resolve({ id: repB.id }) }
      );
      const txBJson = await txBRes.json();
      const incomeB = txBJson.data.find((t: { type: string }) => t.type === "pemasukan");
      assert.equal(incomeB.donorNameRaw, "Hamba Allah");
      assert.equal(incomeB.donor, null);
    });

    await test("Export PDF bulanan menggunakan slug tenant di nama file", async () => {
      const pdfRes = await exportMonthlyPdf(
        new NextRequest(
          `http://localhost/api/reports/export/monthly/pdf?slug=${slugA}&year=${recentFriday.getUTCFullYear()}&month=${recentFriday.getUTCMonth() + 1}`
        )
      );
      assert.equal(pdfRes.status, 200);
      const disp = pdfRes.headers.get("content-disposition") || "";
      assert.ok(disp.includes(slugA), `Filename harus memuat slug "${slugA}", aktual: ${disp}`);
      assert.equal(disp.includes("Al-Luqman"), false);
    });

    // 3. Helper, Entitlement, RBAC, Storage, Concurrency & Demo Guard
    console.log("\n[3] Pengujian Entitlement Terisolasi, Helper & Concurrency Lock:");

    await test("Helper maskDonorNameIfPrivate, getPublicArchiveCutoffDate & storage prefix", () => {
      assert.equal(maskDonorNameIfPrivate("H. Budi", true), "H. Budi");
      assert.equal(maskDonorNameIfPrivate("H. Budi", false), "Hamba Allah");
      assert.equal(maskDonorNameIfPrivate(null, false), null);

      const cutoff = getPublicArchiveCutoffDate(3, new Date("2026-12-28T00:00:00Z"));
      assert.equal(cutoff?.toISOString(), "2026-10-01T00:00:00.000Z");
      assert.equal(getPublicArchiveCutoffDate(null), null);

      const { storagePath } = buildSafeStoragePath(`workspaces/${wsA.id}/reports/${repA.id}`, "buku kas.webp");
      assert.ok(storagePath.startsWith(`workspaces/${wsA.id}/reports/${repA.id}/`));
    });

    await test("getWorkspaceEntitlement mengisolasi kuota AI, storage, member, dan batas Starter vs Pro", async () => {
      const entA = await getWorkspaceEntitlement(wsA.id);
      const entB = await getWorkspaceEntitlement(wsB.id);

      assert.equal(entA.planCode, "STARTER");
      assert.equal(entA.aiQuota.used, 0);
      assert.equal(entA.storageQuota.usedBytes, 150000);
      assert.equal(entA.planLimits.maxMembers, PLAN_CATALOG.STARTER.maxMembers);
      assert.equal(entA.planLimits.memberCount, 2);
      assert.equal(entA.entitlements.canAddMember, false);
      assert.equal(entA.entitlements.canCreateReport, false); // sudah 2 laporan bulan ini
      assert.equal(entA.entitlements.showWatermark, true);

      assert.equal(entB.planCode, "PRO_MONTHLY");
      assert.equal(entB.aiQuota.used, 1);
      assert.equal(entB.storageQuota.usedBytes, 5000000);
      assert.equal(entB.planLimits.memberCount, 1);
      assert.equal(entB.entitlements.canAddMember, true);
      assert.equal(entB.entitlements.canCreateReport, true);
      assert.equal(entB.entitlements.showWatermark, false);
    });

    await test("getTreasuryBaselineCashBalance & getYearlyReportAggregatedData terisolasi penuh", async () => {
      const baselineA = await getTreasuryBaselineCashBalance(wsA.id);
      const baselineB = await getTreasuryBaselineCashBalance(wsB.id);
      assert.equal(baselineA, 900000); // 1.400.000 - (500.000 - 100.000 + 100.000)
      assert.equal(baselineB, 2700000); // 5.000.000 - (3.000.000 - 700.000), mengikuti kontrak existing notIn TRANSFER/QRIS

      const yearlyA = await getYearlyReportAggregatedData(wsA.id, recentFriday.getUTCFullYear());
      assert.equal(yearlyA.totalIncome, 500000);
      assert.equal(yearlyA.totalExpense, 100000);
    });

    await test("requireWorkspaceAdmin & resolveUserActiveWorkspace menolak akses Bendahara/lintas tenant", async () => {
      const bendAdm = await requireWorkspaceAdmin({ user: { id: bendA.id } });
      assert.equal(bendAdm.ok, false);
      if (!bendAdm.ok) assert.equal(bendAdm.status, 403);
      assert.equal(await resolveUserActiveWorkspace(userA.id, wsB.id), null);
    });

    await test("Concurrency test: 6 reserveAiExtractionSlot paralel pada Starter hanya meloloskan tepat 4", async () => {
      const parallelAtts = [];
      for (let i = 0; i < 6; i += 1) {
        const a = await prisma.attachment.create({
          data: {
            workspaceId: wsA.id,
            reportId: repA.id,
            fileUrl: `https://storage.example.com/workspaces/${wsA.id}/p-${i}.jpg`,
            fileType: "image",
            originalFileName: `p-${i}.jpg`,
            fileSizeBytes: 1000,
            extractionStatus: "not_extracted",
          },
        });
        parallelAtts.push(a);
      }

      const results = await Promise.all(
        parallelAtts.map((a) =>
          reserveAiExtractionSlot({
            workspaceId: wsA.id,
            attachmentId: a.id,
            requireAiQuota: true,
          })
        )
      );

      const okCount = results.filter((r) => r.ok).length;
      const quotaBlocked = results.filter((r) => !r.ok && r.code === "AI_QUOTA_EXCEEDED").length;
      assert.equal(okCount, 4, `Harus tepat 4 slot AI lolos, aktual: ${okCount}`);
      assert.equal(quotaBlocked, 2, `Harus tepat 2 slot ditolak AI_QUOTA_EXCEEDED, aktual: ${quotaBlocked}`);

      // Double-lock pada lampiran yang sedang processing harus ALREADY_PROCESSING
      const firstOkIdx = results.findIndex((r) => r.ok);
      const dup = await reserveAiExtractionSlot({
        workspaceId: wsA.id,
        attachmentId: parallelAtts[firstOkIdx].id,
        requireAiQuota: true,
      });
      assert.equal(dup.ok, false);
      if (!dup.ok) assert.equal(dup.code, "ALREADY_PROCESSING");

      // Cross-tenant attachmentId harus NOT_FOUND
      const cross = await reserveAiExtractionSlot({
        workspaceId: wsA.id,
        attachmentId: attB.id,
        requireAiQuota: true,
      });
      assert.equal(cross.ok, false);
      if (!cross.ok) assert.equal(cross.code, "NOT_FOUND");
    });

    await test("demo-simulate diblokir HTTP 403 saat MIDTRANS_IS_PRODUCTION=true", async () => {
      const prev = process.env.MIDTRANS_IS_PRODUCTION;
      process.env.MIDTRANS_IS_PRODUCTION = "true";
      try {
        const res = await demoSimulate(
          new NextRequest("http://localhost/api/subscription/demo-simulate", {
            method: "POST",
            body: JSON.stringify({ action: "ACTIVATE_PRO" }),
          })
        );
        assert.equal(res.status, 403);
      } finally {
        process.env.MIDTRANS_IS_PRODUCTION = prev;
      }
    });
  } finally {
    if (createdWorkspaceIds.length > 0) {
      await prisma.transaction.deleteMany({ where: { workspaceId: { in: createdWorkspaceIds } } });
      await prisma.attachment.deleteMany({ where: { workspaceId: { in: createdWorkspaceIds } } });
      await prisma.report.deleteMany({ where: { workspaceId: { in: createdWorkspaceIds } } });
      await prisma.treasuryTransfer.deleteMany({ where: { workspaceId: { in: createdWorkspaceIds } } });
      await prisma.donor.deleteMany({ where: { workspaceId: { in: createdWorkspaceIds } } });
      await prisma.paymentEvent.deleteMany({
        where: { billingOrder: { subscription: { workspaceId: { in: createdWorkspaceIds } } } },
      });
      await prisma.billingOrder.deleteMany({
        where: { subscription: { workspaceId: { in: createdWorkspaceIds } } },
      });
      await prisma.subscription.deleteMany({ where: { workspaceId: { in: createdWorkspaceIds } } });
      await prisma.workspaceMember.deleteMany({ where: { workspaceId: { in: createdWorkspaceIds } } });
      await prisma.auditLog.deleteMany({ where: { workspaceId: { in: createdWorkspaceIds } } });
      await prisma.workspace.deleteMany({ where: { id: { in: createdWorkspaceIds } } });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
  }

  console.log("\n=================================================================");
  console.log(`HASIL AKHIR M2 (TENANT ISOLATION): ${passed} Passed, ${failed} Failed`);
  console.log("=================================================================");
  if (failed > 0) process.exitCode = 1;
}

main()
  .catch((err) => {
    console.error("TEST_TENANT_FATAL:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
