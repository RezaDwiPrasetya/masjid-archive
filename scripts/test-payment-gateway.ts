import "dotenv/config";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { prisma } from "../lib/prisma";
import {
  ENABLED_SYARIAH_PAYMENTS,
  computeMidtransSignature,
  verifyMidtransSignature,
  generateOrderId,
  getMidtransSnapApiUrl,
  getMidtransCoreApiUrl,
  getMidtransSnapScriptUrl,
} from "../lib/midtrans";
import {
  PLAN_CATALOG,
  GRACE_PERIOD_DAYS,
  isPaidPlanCode,
  getPlanDefinition,
  computeEffectiveSubscriptionState,
  calculateNextPeriodDates,
  getWorkspaceEntitlement,
} from "../lib/subscription";
import { tryDeterministicPdfParse } from "../lib/parse-pdf-transactions";
import { processMidtransNotification } from "../lib/billing-service";
import { POST as webhookPost } from "../app/api/webhooks/midtrans/route";

let passed = 0;

function syncTest(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  [PASS] ${name}`);
}

async function asyncTest(name: string, fn: () => Promise<void>) {
  await fn();
  passed++;
  console.log(`  [PASS] ${name}`);
}

async function main() {
  console.log("=================================================================");
  console.log("TEST SUITE: Midtrans Payment Gateway & SaaS Entitlement (V19)");
  console.log("=================================================================");

  // ── BAGIAN 1: UNIT TESTS HELPER MIDTRANS & SYARIAH FILTER ────────────────
  syncTest("1. ENABLED_SYARIAH_PAYMENTS aktifkan QRIS/VA/E-Wallet & nonaktifkan PayLater/CC", () => {
    const allowed = new Set<string>(ENABLED_SYARIAH_PAYMENTS);
    assert.ok(allowed.has("qris"));
    assert.ok(allowed.has("bca_va"));
    assert.ok(allowed.has("bsi_va"));
    assert.ok(allowed.has("gopay"));

    for (const forbidden of ["akulaku", "kredivo", "credit_card", "gopay_later", "spaylater"]) {
      assert.equal(allowed.has(forbidden), false, `${forbidden} harus dinonaktifkan`);
    }
  });

  syncTest("2. generateOrderId menghasilkan format MA-PRO-YYYYMMDD-XXXXXX unik", () => {
    const fixedDate = new Date("2026-12-18T02:00:00Z");
    const ids = new Set<string>();
    for (let i = 0; i < 50; i++) {
      const id = generateOrderId(fixedDate);
      assert.match(id, /^MA-PRO-20261218-[0-9A-F]{6}$/);
      ids.add(id);
    }
    assert.equal(ids.size, 50);
  });

  syncTest("3. verifyMidtransSignature valid, menolak tampering, & aman terhadap panjang berbeda", () => {
    const serverKey = "SB-Mid-server-TESTKEY123456";
    const orderId = "MA-PRO-20261218-ABCDEF";
    const statusCode = "200";
    const grossAmount = "49000.00";
    const sig = computeMidtransSignature({ orderId, statusCode, grossAmount, serverKey });

    assert.equal(sig.length, 128);
    assert.equal(verifyMidtransSignature({ orderId, statusCode, grossAmount, signatureKey: sig, serverKey }), true);
    assert.equal(verifyMidtransSignature({ orderId, statusCode, grossAmount, signatureKey: sig.toUpperCase(), serverKey }), true);
    assert.equal(verifyMidtransSignature({ orderId, statusCode, grossAmount: "1.00", signatureKey: sig, serverKey }), false);
    assert.equal(verifyMidtransSignature({ orderId: "MA-FAKE", statusCode, grossAmount, signatureKey: sig, serverKey }), false);
    assert.equal(verifyMidtransSignature({ orderId, statusCode, grossAmount, signatureKey: "short", serverKey }), false);
  });

  syncTest("4. Endpoint Sandbox vs Production mengikuti MIDTRANS_IS_PRODUCTION", () => {
    const prev = process.env.MIDTRANS_IS_PRODUCTION;
    process.env.MIDTRANS_IS_PRODUCTION = "false";
    assert.ok(getMidtransSnapApiUrl().includes("app.sandbox.midtrans.com"));
    assert.ok(getMidtransCoreApiUrl().includes("api.sandbox.midtrans.com"));
    assert.ok(getMidtransSnapScriptUrl().includes("app.sandbox.midtrans.com"));

    process.env.MIDTRANS_IS_PRODUCTION = "true";
    assert.ok(getMidtransSnapApiUrl().includes("app.midtrans.com"));
    assert.equal(getMidtransSnapApiUrl().includes("sandbox"), false);
    assert.ok(getMidtransCoreApiUrl().includes("api.midtrans.com"));
    assert.ok(getMidtransSnapScriptUrl().includes("app.midtrans.com"));
    process.env.MIDTRANS_IS_PRODUCTION = prev;
  });

  // ── BAGIAN 2: KATALOG REVISI MENTOR & SIKLUS LANGGANAN ───────────────────
  syncTest("5. PLAN_CATALOG sesuai revisi final (4x AI total & 50 MB Starter vs 50/bln & 10 GB Pro)", () => {
    assert.equal(PLAN_CATALOG.STARTER.price, 0);
    assert.equal(PLAN_CATALOG.STARTER.aiLimit, 4);
    assert.equal(PLAN_CATALOG.STARTER.aiLimitType, "TOTAL");
    assert.equal(PLAN_CATALOG.STARTER.storageLimitBytes, 50 * 1024 * 1024);

    assert.equal(PLAN_CATALOG.PRO_MONTHLY.price, 49000);
    assert.equal(PLAN_CATALOG.PRO_MONTHLY.durationDays, 30);
    assert.equal(PLAN_CATALOG.PRO_MONTHLY.aiLimit, 50);
    assert.equal(PLAN_CATALOG.PRO_MONTHLY.aiLimitType, "MONTHLY");
    assert.equal(PLAN_CATALOG.PRO_MONTHLY.storageLimitBytes, 10 * 1024 * 1024 * 1024);

    assert.equal(PLAN_CATALOG.PRO_YEARLY.price, 490000);
    assert.equal(PLAN_CATALOG.PRO_YEARLY.durationDays, 365);

    assert.equal(isPaidPlanCode("PRO_MONTHLY"), true);
    assert.equal(isPaidPlanCode("PRO_YEARLY"), true);
    assert.equal(isPaidPlanCode("STARTER"), false);
    assert.equal(getPlanDefinition("INVALID").code, "STARTER");
  });

  syncTest("6. computeEffectiveSubscriptionState memproses STARTER, ACTIVE, PAST_DUE, CANCELLED, EXPIRED, SUSPENDED", () => {
    const now = new Date("2026-12-18T10:00:00Z");
    const day = 86400000;

    assert.deepEqual(
      computeEffectiveSubscriptionState(
        { status: "STARTER", planCode: "STARTER", currentPeriodStart: null, currentPeriodEnd: null, gracePeriodEnd: null, cancelAtPeriodEnd: false },
        now
      ),
      { effectiveStatus: "STARTER", hasProAccess: false, needsDbSync: false }
    );

    assert.deepEqual(
      computeEffectiveSubscriptionState(
        { status: "ACTIVE", planCode: "PRO_MONTHLY", currentPeriodStart: new Date(now.getTime() - 10 * day), currentPeriodEnd: new Date(now.getTime() + 20 * day), gracePeriodEnd: new Date(now.getTime() + 27 * day), cancelAtPeriodEnd: false },
        now
      ),
      { effectiveStatus: "ACTIVE", hasProAccess: true, needsDbSync: false }
    );

    assert.deepEqual(
      computeEffectiveSubscriptionState(
        { status: "ACTIVE", planCode: "PRO_MONTHLY", currentPeriodStart: new Date(now.getTime() - 32 * day), currentPeriodEnd: new Date(now.getTime() - 2 * day), gracePeriodEnd: new Date(now.getTime() + 5 * day), cancelAtPeriodEnd: false },
        now
      ),
      { effectiveStatus: "PAST_DUE", hasProAccess: true, needsDbSync: true }
    );

    assert.deepEqual(
      computeEffectiveSubscriptionState(
        { status: "PAST_DUE", planCode: "PRO_MONTHLY", currentPeriodStart: new Date(now.getTime() - 38 * day), currentPeriodEnd: new Date(now.getTime() - 8 * day), gracePeriodEnd: new Date(now.getTime() - 1 * day), cancelAtPeriodEnd: false },
        now
      ),
      { effectiveStatus: "EXPIRED", hasProAccess: false, needsDbSync: true }
    );

    assert.deepEqual(
      computeEffectiveSubscriptionState(
        { status: "CANCELLED", planCode: "PRO_MONTHLY", currentPeriodStart: new Date(now.getTime() - 20 * day), currentPeriodEnd: new Date(now.getTime() + 10 * day), gracePeriodEnd: new Date(now.getTime() + 17 * day), cancelAtPeriodEnd: true },
        now
      ),
      { effectiveStatus: "CANCELLED", hasProAccess: true, needsDbSync: false }
    );

    assert.deepEqual(
      computeEffectiveSubscriptionState(
        { status: "CANCELLED", planCode: "PRO_MONTHLY", currentPeriodStart: new Date(now.getTime() - 31 * day), currentPeriodEnd: new Date(now.getTime() - 1 * day), gracePeriodEnd: new Date(now.getTime() + 6 * day), cancelAtPeriodEnd: true },
        now
      ),
      { effectiveStatus: "EXPIRED", hasProAccess: false, needsDbSync: true }
    );

    assert.deepEqual(
      computeEffectiveSubscriptionState(
        { status: "SUSPENDED", planCode: "PRO_MONTHLY", currentPeriodStart: new Date(now.getTime() - 5 * day), currentPeriodEnd: new Date(now.getTime() + 25 * day), gracePeriodEnd: new Date(now.getTime() + 32 * day), cancelAtPeriodEnd: false },
        now
      ),
      { effectiveStatus: "SUSPENDED", hasProAccess: false, needsDbSync: false }
    );
  });

  syncTest("7. calculateNextPeriodDates menambah durasi di akhir periode aktif tanpa hangus", () => {
    const now = new Date("2026-12-18T00:00:00Z");
    const day = 86400000;
    const fresh = calculateNextPeriodDates({ currentPeriodEnd: null, durationDays: 30, now });
    assert.equal(fresh.currentPeriodEnd.getTime(), now.getTime() + 30 * day);
    assert.equal(fresh.gracePeriodEnd.getTime(), now.getTime() + (30 + GRACE_PERIOD_DAYS) * day);

    const existingEnd = new Date(now.getTime() + 10 * day);
    const extended = calculateNextPeriodDates({ currentPeriodEnd: existingEnd, durationDays: 365, now });
    assert.equal(extended.currentPeriodStart.getTime(), existingEnd.getTime());
    assert.equal(extended.currentPeriodEnd.getTime(), existingEnd.getTime() + 365 * day);
  });

  // ── BAGIAN 3: PARSER PDF NON-AI HEMAT BIAYA ──────────────────────────────
  syncTest("8. tryDeterministicPdfParse memparsing PDF teks digital rapi dengan 0 token AI", () => {
    const digitalPdfText = `
      LAPORAN KAS MINGGUAN MASJID AL-LUQMAN
      Saldo Awal Kas Rp 5.250.000
      Pemasukan
      11/12/2026 Infaq Kotak Amal Jumat Rp 1.450.000
      11/12/2026 Donasi dari Bapak H. Ahmad Rp 500.000
      Pengeluaran
      12/12/2026 Bayar Tagihan Listrik PLN Rp 350.000
      Saldo Akhir Kas Rp 6.850.000
    `;
    const res = tryDeterministicPdfParse(digitalPdfText, new Date("2026-12-11"));
    assert.ok(res);
    assert.equal(res.modelName, "");
    assert.equal(res.initialBalance, 5250000);
    assert.equal(res.finalBalance, 6850000);
    assert.equal(res.transactions.length, 3);
    assert.equal(res.transactions[1].donorName, "Bapak H. Ahmad");
  });

  syncTest("9. tryDeterministicPdfParse mengembalikan null untuk PDF scan/kosong (fallback AI)", () => {
    assert.equal(tryDeterministicPdfParse(""), null);
    assert.equal(tryDeterministicPdfParse("Masjid Al-Luqman"), null);
  });

  // ── BAGIAN 4: VERIFIKASI PROTEKSI RUTE & ARSITEKTUR CODEBASE ──────────────
  syncTest("10. proxy.ts melindungi /langganan dan tidak memblokir /api/webhooks/midtrans", () => {
    const proxySrc = fs.readFileSync(path.join(process.cwd(), "proxy.ts"), "utf8");
    assert.ok(proxySrc.includes('"/langganan"'));
    assert.ok(proxySrc.includes('startsWith("/langganan")'));
    assert.equal(proxySrc.includes("/api/webhooks/midtrans"), false);
  });

  // ── BAGIAN 5: INTEGRATION TEST WEBHOOK, IDEMPOTENCY & DB ISOLATED ────────
  const user = await prisma.user.findFirst({ select: { id: true } });
  assert.ok(user, "Minimal 1 user harus ada di database");

  const payWsId = `__fixture_pay_ws_${Date.now()}`;
  const payWs = await prisma.workspace.create({
    data: {
      id: payWsId,
      slug: `fixture-pay-${Date.now()}`,
      name: "Fixture Payment Workspace",
      isDemo: true,
    },
  });
  const sub = await prisma.subscription.create({
    data: {
      workspaceId: payWs.id,
      workspaceKey: `test-suite-${Date.now()}`,
      planCode: "STARTER",
      status: "STARTER",
    },
  });
  const createdOrderIds: string[] = [];

  async function createTestOrder(orderId: string, grossAmount = 49000) {
    createdOrderIds.push(orderId);
    return prisma.billingOrder.create({
      data: {
        orderId,
        subscriptionId: sub.id,
        createdById: user!.id,
        planCode: "PRO_MONTHLY",
        durationDays: 30,
        grossAmount,
        currency: "IDR",
        status: "PENDING",
      },
    });
  }

  try {
    await asyncTest("11. Webhook signature palsu ditolak HTTP 403", async () => {
      const res = await webhookPost(
        new NextRequest("http://localhost:3000/api/webhooks/midtrans", {
          method: "POST",
          body: JSON.stringify({
            order_id: "MA-FAKE",
            status_code: "200",
            gross_amount: "49000.00",
            signature_key: "palsu",
            transaction_status: "settlement",
          }),
        })
      );
      assert.equal(res.status, 403);
    });

    await asyncTest("12. Webhook order_id tidak ditemukan ditolak HTTP 404", async () => {
      const oid = `MA-UNKNOWN-${Date.now()}`;
      const sig = computeMidtransSignature({ orderId: oid, statusCode: "200", grossAmount: "49000.00" });
      const res = await webhookPost(
        new NextRequest("http://localhost:3000/api/webhooks/midtrans", {
          method: "POST",
          body: JSON.stringify({ order_id: oid, status_code: "200", gross_amount: "49000.00", signature_key: sig, transaction_status: "settlement" }),
        })
      );
      assert.equal(res.status, 404);
    });

    await asyncTest("13. Webhook nominal tidak sesuai ditolak HTTP 400 & Pro tetap STARTER", async () => {
      const oid = `MA-MISMATCH-${Date.now()}`;
      await createTestOrder(oid, 49000);
      const sig = computeMidtransSignature({ orderId: oid, statusCode: "200", grossAmount: "1000.00" });
      const res = await webhookPost(
        new NextRequest("http://localhost:3000/api/webhooks/midtrans", {
          method: "POST",
          body: JSON.stringify({ order_id: oid, status_code: "200", gross_amount: "1000.00", signature_key: sig, transaction_status: "settlement" }),
        })
      );
      assert.equal(res.status, 400);
      const subRow = await prisma.subscription.findUnique({ where: { id: sub.id } });
      assert.equal(subRow?.status, "STARTER");
    });

    await asyncTest("14. Webhook settlement valid aktifkan Pro, batalkan PENDING lain & duplicate idempotent", async () => {
      const oid = `MA-SETTLE-${Date.now()}`;
      const stalePendingId = `MA-STALE-${Date.now()}`;
      await createTestOrder(oid, 49000);
      await createTestOrder(stalePendingId, 490000);
      const sig = computeMidtransSignature({ orderId: oid, statusCode: "200", grossAmount: "49000.00" });
      const payload = {
        order_id: oid,
        status_code: "200",
        gross_amount: "49000.00",
        signature_key: sig,
        transaction_id: "mt-txn-suite-1",
        transaction_status: "settlement",
        payment_type: "qris",
      };

      const res1 = await webhookPost(new NextRequest("http://localhost:3000/api/webhooks/midtrans", { method: "POST", body: JSON.stringify(payload) }));
      assert.equal(res1.status, 200);
      assert.equal((await res1.json()).outcome, "ACTIVATED");

      const sub1 = await prisma.subscription.findUnique({ where: { id: sub.id } });
      assert.equal(sub1?.status, "ACTIVE");
      const firstEnd = sub1!.currentPeriodEnd!.getTime();

      // Order PENDING lain milik subscription yang sama harus otomatis CANCELLED
      const staleRow = await prisma.billingOrder.findUnique({ where: { orderId: stalePendingId } });
      assert.equal(staleRow?.status, "CANCELLED");

      // Kirim ulang webhook identik -> idempotent
      const res2 = await webhookPost(new NextRequest("http://localhost:3000/api/webhooks/midtrans", { method: "POST", body: JSON.stringify(payload) }));
      assert.equal(res2.status, 200);
      assert.equal((await res2.json()).outcome, "ALREADY_PROCESSED");

      const sub2 = await prisma.subscription.findUnique({ where: { id: sub.id } });
      assert.equal(sub2!.currentPeriodEnd!.getTime(), firstEnd);

      // Uji full refund -> mencabut akses ke SUSPENDED
      const refund = await processMidtransNotification({
        payload: { order_id: oid, status_code: "200", gross_amount: "49000.00", transaction_status: "refund" },
        source: "WEBHOOK",
      });
      assert.equal(refund.outcome, "REFUNDED");
      assert.equal(refund.subscriptionStatus, "SUSPENDED");
    });

    await asyncTest("15. Status pending, deny, cancel & expire tercatat akurat tanpa mengaktifkan Pro", async () => {
      for (const [status, expectedOutcome, expectedOrder] of [
        ["pending", "PENDING", "PENDING"],
        ["deny", "FAILED", "FAILED"],
        ["cancel", "CANCELLED", "CANCELLED"],
        ["expire", "EXPIRED", "EXPIRED"],
      ] as const) {
        const oid = `MA-${status.toUpperCase()}-${Date.now()}`;
        await createTestOrder(oid, 49000);
        const res = await processMidtransNotification({
          payload: { order_id: oid, status_code: "201", gross_amount: "49000.00", transaction_status: status },
          source: "WEBHOOK",
        });
        assert.equal(res.outcome, expectedOutcome);
        assert.equal(res.orderStatus, expectedOrder);
      }
    });

    await asyncTest("16. PLAN_CATALOG memuat limit SaaS lengkap (seat, laporan/bln, arsip 3 bln, watermark)", async () => {
      assert.equal(PLAN_CATALOG.STARTER.maxMembers, 2);
      assert.equal(PLAN_CATALOG.STARTER.maxReportsPerMonth, 2);
      assert.equal(PLAN_CATALOG.STARTER.publicArchiveMonths, 3);
      assert.equal(PLAN_CATALOG.STARTER.showWatermark, true);

      assert.equal(PLAN_CATALOG.PRO_MONTHLY.maxMembers, 5);
      assert.equal(PLAN_CATALOG.PRO_MONTHLY.maxReportsPerMonth, null);
      assert.equal(PLAN_CATALOG.PRO_MONTHLY.publicArchiveMonths, null);
      assert.equal(PLAN_CATALOG.PRO_MONTHLY.showWatermark, false);

      assert.equal(PLAN_CATALOG.PRO_YEARLY.maxMembers, 5);
      assert.equal(PLAN_CATALOG.PRO_YEARLY.showWatermark, false);
    });

    await asyncTest("17. Isolasi billing lintas tenant: pelunasan Masjid A tidak mengaktifkan Masjid B", async () => {
      const wsB = await prisma.workspace.create({
        data: {
          slug: `fixture-pay-b-${Date.now()}`,
          name: "Fixture Pay Tenant B",
          isDemo: false,
        },
      });
      const subB = await prisma.subscription.create({
        data: {
          workspaceId: wsB.id,
          workspaceKey: `test-b-${Date.now()}`,
          planCode: "STARTER",
          status: "STARTER",
        },
      });
      try {
        const oid = `MA-ISO-${Date.now()}`;
        await createTestOrder(oid, 49000);
        const res = await processMidtransNotification({
          payload: { order_id: oid, status_code: "200", gross_amount: "49000.00", transaction_status: "settlement" },
          source: "WEBHOOK",
        });
        assert.equal(res.outcome, "ACTIVATED");

        const freshA = await prisma.subscription.findUnique({ where: { id: sub.id } });
        const freshB = await prisma.subscription.findUnique({ where: { id: subB.id } });
        assert.equal(freshA?.status, "ACTIVE");
        assert.equal(freshB?.status, "STARTER");
      } finally {
        await prisma.subscription.delete({ where: { id: subB.id } }).catch(() => {});
        await prisma.workspace.delete({ where: { id: wsB.id } }).catch(() => {});
      }
    });

    await asyncTest("18. demo-simulate diblokir HTTP 403 saat MIDTRANS_IS_PRODUCTION=true", async () => {
      const prevProd = process.env.MIDTRANS_IS_PRODUCTION;
      process.env.MIDTRANS_IS_PRODUCTION = "true";
      try {
        const { POST: demoSimPost } = await import("../app/api/subscription/demo-simulate/route");
        const res = await demoSimPost(
          new NextRequest("http://localhost:3000/api/subscription/demo-simulate", {
            method: "POST",
            body: JSON.stringify({ action: "ACTIVATE_PRO" }),
          })
        );
        assert.equal(res.status, 403);
      } finally {
        if (prevProd !== undefined) process.env.MIDTRANS_IS_PRODUCTION = prevProd;
        else delete process.env.MIDTRANS_IS_PRODUCTION;
      }
    });

    await asyncTest("19. Batas laporan/bulan (2/bln) & watermark flag Starter aktif di backend", async () => {
      const wsCap = await prisma.workspace.create({
        data: {
          slug: `fixture-cap-${Date.now()}`,
          name: "Fixture Cap Starter",
          isDemo: false,
        },
      });
      const now = new Date();
      const d1 = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 2));
      const d2 = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 9));
      try {
        await prisma.report.createMany({
          data: [
            {
              workspaceId: wsCap.id,
              reportDate: d1,
              year: d1.getUTCFullYear(),
              month: d1.getUTCMonth() + 1,
              weekOfMonth: 1,
              uploadedById: user!.id,
            },
            {
              workspaceId: wsCap.id,
              reportDate: d2,
              year: d2.getUTCFullYear(),
              month: d2.getUTCMonth() + 1,
              weekOfMonth: 2,
              uploadedById: user!.id,
            },
          ],
        });
        const ent = await getWorkspaceEntitlement(wsCap.id, now);
        assert.equal(ent.planCode, "STARTER");
        assert.equal(ent.planLimits.reportsThisMonth, 2);
        assert.equal(ent.planLimits.maxReportsPerMonth, 2);
        assert.equal(ent.entitlements.canCreateReport, false);
        assert.equal(ent.entitlements.showWatermark, true);
      } finally {
        await prisma.report.deleteMany({ where: { workspaceId: wsCap.id } });
        await prisma.subscription.deleteMany({ where: { workspaceId: wsCap.id } });
        await prisma.workspace.delete({ where: { id: wsCap.id } }).catch(() => {});
      }
    });

    await asyncTest("20. Ekspor JSON UU PDP & permintaan hapus workspace terisolasi per Owner", async () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const nextAuthNext = require("next-auth/next");
      const origGetSession = nextAuthNext.getServerSession;
      const wsPdp = await prisma.workspace.create({
        data: {
          slug: `fixture-pdp-${Date.now()}`,
          name: "Fixture PDP Workspace",
          isDemo: false,
        },
      });
      const ownerPdp = await prisma.user.create({
        data: {
          name: "Owner PDP",
          email: `pdp-owner-${Date.now()}@masjid-archive.local`,
          activeWorkspaceId: wsPdp.id,
        },
      });
      await prisma.workspaceMember.create({
        data: { workspaceId: wsPdp.id, userId: ownerPdp.id, role: "OWNER" },
      });
      nextAuthNext.getServerSession = async () => ({
        user: { id: ownerPdp.id, email: ownerPdp.email, name: ownerPdp.name, role: "OWNER" },
      });

      try {
        const { GET: exportGet } = await import("../app/api/workspaces/current/export/route");
        const { POST: deleteReqPost } = await import(
          "../app/api/workspaces/current/deletion-request/route"
        );

        const expRes = await exportGet();
        assert.equal(expRes.status, 200);
        const expJson = await expRes.json();
        assert.equal(expJson.workspace.id, wsPdp.id);
        assert.equal(expJson.reports.length, 0);

        const badDel = await deleteReqPost(
          new NextRequest("http://localhost:3000/api/workspaces/current/deletion-request", {
            method: "POST",
            body: JSON.stringify({ confirmationSlug: "salah-slug" }),
          })
        );
        assert.equal(badDel.status, 400);

        const okDel = await deleteReqPost(
          new NextRequest("http://localhost:3000/api/workspaces/current/deletion-request", {
            method: "POST",
            body: JSON.stringify({ confirmationSlug: wsPdp.slug, reason: "Pengujian UU PDP" }),
          })
        );
        assert.equal(okDel.status, 200);
        const okJson = await okDel.json();
        assert.equal(okJson.ok, true);
      } finally {
        nextAuthNext.getServerSession = origGetSession;
        await prisma.auditLog.deleteMany({ where: { workspaceId: wsPdp.id } });
        await prisma.workspaceMember.deleteMany({ where: { workspaceId: wsPdp.id } });
        await prisma.subscription.deleteMany({ where: { workspaceId: wsPdp.id } });
        await prisma.workspace.delete({ where: { id: wsPdp.id } });
        await prisma.user.delete({ where: { id: ownerPdp.id } });
      }
    });
  } finally {
    if (createdOrderIds.length > 0) {
      const orders = await prisma.billingOrder.findMany({
        where: { orderId: { in: createdOrderIds } },
        select: { id: true },
      });
      const oIds = orders.map((o) => o.id);
      if (oIds.length > 0) {
        await prisma.paymentEvent.deleteMany({ where: { billingOrderId: { in: oIds } } });
        await prisma.billingOrder.deleteMany({ where: { id: { in: oIds } } });
      }
    }
    await prisma.subscription.delete({ where: { id: sub.id } }).catch(() => {});
    await prisma.workspace.delete({ where: { id: payWs.id } }).catch(() => {});
    await prisma.$disconnect();
  }

  console.log(`\n=================================================================`);
  console.log(`HASIL: ${passed}/20 skenario Payment Gateway, Limits & UU PDP LULUS 100%!`);
  console.log(`=================================================================`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
