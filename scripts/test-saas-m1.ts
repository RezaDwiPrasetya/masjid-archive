import "dotenv/config";
import assert from "node:assert/strict";
import { prisma } from "../lib/prisma";
import {
  normalizeWorkspaceSlug,
  validateWorkspaceSlug,
  normalizeWorkspaceRole,
  normalizePlatformRole,
  isWorkspaceOwnerRole,
  isWorkspaceAdminRole,
  isWorkspaceStaffRole,
  isPlatformSuperAdmin,
  resolvePublicWorkspace,
  resolveUserActiveWorkspace,
  requireWorkspaceMember,
  requireWorkspaceStaff,
  requireWorkspaceAdmin,
  requireWorkspaceOwner,
} from "../lib/workspace-context";
import {
  backfillDefaultTenant,
  DEFAULT_TENANT_SLUG,
} from "./backfill-default-tenant";
import {
  seedDemoTenant,
  DEMO_WORKSPACE_SLUG,
} from "./seed-demo-tenant";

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
  const wsAId = `__fixture_ws_a_${stamp}`;
  const wsBId = `__fixture_ws_b_${stamp}`;
  const wsHiddenId = `__fixture_ws_hidden_${stamp}`;
  const wsSuspendedId = `__fixture_ws_susp_${stamp}`;
  const wsDemoFixtureSlug = `fixture-demo-${stamp}`;
  const wsDemoFixtureKey = `fixture_demo_${stamp}`;
  const demoFixtureOwnerEmail = `fixture-owner-${stamp}@masjid-archive.local`;
  const demoFixtureBendaharaEmail = `fixture-bendahara-${stamp}@masjid-archive.local`;

  const createdUserIds: string[] = [];
  const createdWorkspaceIds: string[] = [];

  console.log("=================================================================");
  console.log("TEST SUITE M1: Multi-Tenant Schema, Backfill, Demo Seed & Context");
  console.log("=================================================================\n");

  console.log("[1] Pengujian Helper Murni (lib/workspace-context.ts):");

  await test("normalizeWorkspaceSlug merapikan spasi, kapital, simbol, dan strip ganda", () => {
    assert.equal(normalizeWorkspaceSlug("  Masjid Al-Luqman! "), "masjid-al-luqman");
    assert.equal(normalizeWorkspaceSlug("MASJID___BARU---2026"), "masjid-baru-2026");
  });

  await test("validateWorkspaceSlug menerima slug valid dan menolak format ilegal / reserved", () => {
    assert.equal(validateWorkspaceSlug("masjid-nurul-iman").ok, true);
    assert.equal(validateWorkspaceSlug("ab").ok, false);
    assert.equal(validateWorkspaceSlug("a".repeat(51)).ok, false);
    assert.equal(validateWorkspaceSlug("-masjid").ok, false);
    assert.equal(validateWorkspaceSlug("masjid-").ok, false);
    assert.equal(validateWorkspaceSlug("masjid--baru").ok, false);
    assert.equal(validateWorkspaceSlug("Masjid_Baru").ok, false);
    for (const reserved of ["api", "m", "login", "dashboard", "admin", "langganan", "pengaturan", "demo", "default"]) {
      assert.equal(validateWorkspaceSlug(reserved).ok, false, `Reserved slug "${reserved}" harus ditolak`);
    }
  });

  await test("normalizeWorkspaceRole & helper role bekerja akurat (case-insensitive)", () => {
    assert.equal(normalizeWorkspaceRole(" owner "), "OWNER");
    assert.equal(normalizeWorkspaceRole("admin"), "ADMIN");
    assert.equal(normalizeWorkspaceRole("Bendahara"), "BENDAHARA");
    assert.equal(normalizeWorkspaceRole("Bendahara 1"), null);
    assert.equal(normalizeWorkspaceRole(null), null);

    assert.equal(isWorkspaceOwnerRole("OWNER"), true);
    assert.equal(isWorkspaceOwnerRole("ADMIN"), false);
    assert.equal(isWorkspaceAdminRole("OWNER"), true);
    assert.equal(isWorkspaceAdminRole("ADMIN"), true);
    assert.equal(isWorkspaceAdminRole("BENDAHARA"), false);
    assert.equal(isWorkspaceStaffRole("BENDAHARA"), true);
    assert.equal(isWorkspaceStaffRole(null), false);
  });

  await test("normalizePlatformRole & isPlatformSuperAdmin membedakan platform role dari role masjid", () => {
    assert.equal(normalizePlatformRole("super_admin"), "SUPER_ADMIN");
    assert.equal(normalizePlatformRole("ADMIN"), null);
    assert.equal(isPlatformSuperAdmin({ user: { platformRole: "SUPER_ADMIN" } }), true);
    assert.equal(isPlatformSuperAdmin({ user: { role: "ADMIN", platformRole: null } }), false);
    assert.equal(isPlatformSuperAdmin(null), false);
  });

  try {
    console.log("\n[2] Pengujian Resolver & Guard Database (Fail-Closed Isolation):");

    const wsA = await prisma.workspace.create({
      data: {
        id: wsAId,
        slug: `fixture-a-${stamp}`,
        name: "Masjid Fixture A",
        status: "ACTIVE",
        isPublicPortalEnabled: true,
        showDonorNamesPublicly: true,
      },
    });
    const wsB = await prisma.workspace.create({
      data: {
        id: wsBId,
        slug: `fixture-b-${stamp}`,
        name: "Masjid Fixture B",
        status: "ACTIVE",
        isPublicPortalEnabled: true,
        showDonorNamesPublicly: false,
      },
    });
    const wsHidden = await prisma.workspace.create({
      data: {
        id: wsHiddenId,
        slug: `fixture-hidden-${stamp}`,
        name: "Masjid Fixture Hidden",
        status: "ACTIVE",
        isPublicPortalEnabled: false,
      },
    });
    const wsSuspended = await prisma.workspace.create({
      data: {
        id: wsSuspendedId,
        slug: `fixture-susp-${stamp}`,
        name: "Masjid Fixture Suspended",
        status: "SUSPENDED",
        isPublicPortalEnabled: true,
      },
    });
    createdWorkspaceIds.push(wsA.id, wsB.id, wsHidden.id, wsSuspended.id);

    const userOwner = await prisma.user.create({
      data: {
        name: "Fixture Owner A",
        email: `fixture-a-owner-${stamp}@test.local`,
        activeWorkspaceId: wsA.id,
        platformRole: "SUPER_ADMIN",
      },
    });
    const userAdmin = await prisma.user.create({
      data: {
        name: "Fixture Admin A",
        email: `fixture-a-admin-${stamp}@test.local`,
        activeWorkspaceId: wsB.id, // sengaja diarahkan ke B padahal bukan anggota B
      },
    });
    const userBendahara = await prisma.user.create({
      data: {
        name: "Fixture Bendahara A",
        email: `fixture-a-bend-${stamp}@test.local`,
      },
    });
    const userNoMember = await prisma.user.create({
      data: {
        name: "Fixture No Member",
        email: `fixture-none-${stamp}@test.local`,
      },
    });
    createdUserIds.push(userOwner.id, userAdmin.id, userBendahara.id, userNoMember.id);

    await prisma.workspaceMember.createMany({
      data: [
        { workspaceId: wsA.id, userId: userOwner.id, role: "OWNER" },
        { workspaceId: wsA.id, userId: userAdmin.id, role: "ADMIN" },
        { workspaceId: wsA.id, userId: userBendahara.id, role: "BENDAHARA" },
        { workspaceId: wsSuspended.id, userId: userNoMember.id, role: "OWNER" },
      ],
    });

    await test("resolvePublicWorkspace mengembalikan profil aktif & menolak hidden/suspended/missing", async () => {
      const found = await resolvePublicWorkspace(wsA.slug.toUpperCase());
      assert.ok(found);
      assert.equal(found.id, wsA.id);
      assert.equal(found.showDonorNamesPublicly, true);

      const foundB = await resolvePublicWorkspace(wsB.slug);
      assert.ok(foundB);
      assert.equal(foundB.showDonorNamesPublicly, false);

      assert.equal(await resolvePublicWorkspace(wsHidden.slug), null);
      assert.equal(await resolvePublicWorkspace(wsSuspended.slug), null);
      assert.equal(await resolvePublicWorkspace(`tidak-ada-${stamp}`), null);
      assert.equal(await resolvePublicWorkspace(""), null);
    });

    await test("resolveUserActiveWorkspace fallback aman & fail-closed untuk targetWorkspaceId lintas tenant", async () => {
      const ownerCtx = await resolveUserActiveWorkspace(userOwner.id);
      assert.ok(ownerCtx);
      assert.equal(ownerCtx.workspaceId, wsA.id);
      assert.equal(ownerCtx.platformRole, "SUPER_ADMIN");
      assert.equal(ownerCtx.role, "OWNER");

      // activeWorkspaceId stale/bukan anggota -> fallback ke keanggotaan aktif pertama (wsA)
      const adminCtx = await resolveUserActiveWorkspace(userAdmin.id);
      assert.ok(adminCtx);
      assert.equal(adminCtx.workspaceId, wsA.id);

      // targetWorkspaceId spesifik lintas tenant -> WAJIB null (fail-closed)
      const crossTenant = await resolveUserActiveWorkspace(userOwner.id, wsB.id);
      assert.equal(crossTenant, null);

      // Membership hanya pada workspace SUSPENDED -> null
      assert.equal(await resolveUserActiveWorkspace(userNoMember.id), null);
    });

    await test("requireWorkspace* menegakkan 401/403 untuk anon, non-member, dan hierarki OWNER/ADMIN/BENDAHARA", async () => {
      const anon = await requireWorkspaceStaff(null);
      assert.equal(anon.ok, false);
      if (!anon.ok) assert.equal(anon.status, 401);

      const noMember = await requireWorkspaceMember({ user: { id: userNoMember.id } });
      assert.equal(noMember.ok, false);
      if (!noMember.ok) assert.equal(noMember.status, 403);

      const bendStaff = await requireWorkspaceStaff({ user: { id: userBendahara.id } });
      assert.equal(bendStaff.ok, true);
      const bendAdmin = await requireWorkspaceAdmin({ user: { id: userBendahara.id } });
      assert.equal(bendAdmin.ok, false);
      if (!bendAdmin.ok) assert.equal(bendAdmin.status, 403);
      const bendOwner = await requireWorkspaceOwner({ user: { id: userBendahara.id } });
      assert.equal(bendOwner.ok, false);

      const admAdmin = await requireWorkspaceAdmin({ user: { id: userAdmin.id } });
      assert.equal(admAdmin.ok, true);
      const admOwner = await requireWorkspaceOwner({ user: { id: userAdmin.id } });
      assert.equal(admOwner.ok, false);

      const ownOwner = await requireWorkspaceOwner({ user: { id: userOwner.id } });
      assert.equal(ownOwner.ok, true);

      // Cross-tenant attempt oleh OWNER wsA ke wsB wajib 403
      const ownCross = await requireWorkspaceOwner({ user: { id: userOwner.id } }, wsB.id);
      assert.equal(ownCross.ok, false);
      if (!ownCross.ok) assert.equal(ownCross.status, 403);
    });

    console.log("\n[3] Pengujian Backfill Masjid Al-Luqman & Idempotency:");

    await test("Tenant Masjid Al-Luqman ter-backfill penuh, 0 NULL tersisa, dan PRO_YEARLY Founding Partner aktif", async () => {
      const alLuqman = await prisma.workspace.findUnique({
        where: { slug: DEFAULT_TENANT_SLUG },
        include: { subscription: true, members: true },
      });
      assert.ok(alLuqman, "Workspace Masjid Al-Luqman harus ada");
      assert.equal(alLuqman.isDemo, false);
      assert.equal(alLuqman.status, "ACTIVE");
      assert.ok(alLuqman.members.some((m) => m.role === "OWNER"), "Harus ada minimal 1 OWNER");
      assert.ok(alLuqman.members.some((m) => m.role === "BENDAHARA"), "Harus ada BENDAHARA");
      assert.ok(alLuqman.subscription, "Harus punya Subscription");
      assert.equal(alLuqman.subscription.planCode, "PRO_YEARLY");
      assert.equal(alLuqman.subscription.status, "ACTIVE");
      assert.ok(alLuqman.subscription.currentPeriodEnd);
      const daysLeft =
        (alLuqman.subscription.currentPeriodEnd.getTime() - Date.now()) / 86400000;
      assert.ok(daysLeft > 360 && daysLeft <= 366, `Sisa masa Founding Partner harus ~365 hari, aktual: ${daysLeft}`);

      const [nRep, nAtt, nTx, nDon, nTrf] = await Promise.all([
        prisma.$queryRaw<Array<{ c: number }>>`SELECT count(*)::int AS c FROM "Report" WHERE "workspaceId" IS NULL`,
        prisma.$queryRaw<Array<{ c: number }>>`SELECT count(*)::int AS c FROM "Attachment" WHERE "workspaceId" IS NULL`,
        prisma.$queryRaw<Array<{ c: number }>>`SELECT count(*)::int AS c FROM "Transaction" WHERE "workspaceId" IS NULL`,
        prisma.$queryRaw<Array<{ c: number }>>`SELECT count(*)::int AS c FROM "Donor" WHERE "workspaceId" IS NULL`,
        prisma.$queryRaw<Array<{ c: number }>>`SELECT count(*)::int AS c FROM "TreasuryTransfer" WHERE "workspaceId" IS NULL`,
      ]);
      assert.equal(
        (nRep[0]?.c ?? 0) +
          (nAtt[0]?.c ?? 0) +
          (nTx[0]?.c ?? 0) +
          (nDon[0]?.c ?? 0) +
          (nTrf[0]?.c ?? 0),
        0
      );

      // Uji paritas baseline M0 untuk Al-Luqman
      const [repCount, attCount, txCount, donorCount, trfCount] = await Promise.all([
        prisma.report.count({ where: { workspaceId: alLuqman.id } }),
        prisma.attachment.count({ where: { workspaceId: alLuqman.id } }),
        prisma.transaction.count({ where: { workspaceId: alLuqman.id } }),
        prisma.donor.count({ where: { workspaceId: alLuqman.id } }),
        prisma.treasuryTransfer.count({ where: { workspaceId: alLuqman.id } }),
      ]);
      assert.equal(repCount, 69);
      assert.equal(attCount, 69);
      assert.equal(txCount, 239);
      assert.equal(donorCount, 32);
      assert.equal(trfCount, 4);
    });

    await test("backfillDefaultTenant bersifat idempotent (tidak menggeser currentPeriodEnd / duplikat member)", async () => {
      const subBefore = await prisma.subscription.findFirst({
        where: { workspaceKey: "default" },
      });
      const rerun = await backfillDefaultTenant();
      assert.equal(rerun.membersCreated, 0);
      assert.equal(rerun.foundingGrantApplied, false);
      assert.equal(rerun.updatedRows.reports, 0);
      assert.equal(rerun.updatedRows.transactions, 0);
      assert.equal(
        rerun.subscription?.currentPeriodEnd?.toISOString(),
        subBefore?.currentPeriodEnd?.toISOString()
      );
    });

    console.log("\n[4] Pengujian Seed Tenant Demo (Shell Live + Financial Data Terisolasi):");

    await test("Shell masjid-demo tersedia tanpa mencemari data finansial live Al-Luqman", async () => {
      const demo = await prisma.workspace.findUnique({
        where: { slug: DEMO_WORKSPACE_SLUG },
        include: { subscription: true, members: true },
      });
      assert.ok(demo, "Workspace masjid-demo harus ada");
      assert.equal(demo.isDemo, true);
      assert.equal(demo.status, "ACTIVE");
      assert.ok(demo.subscription);
      assert.equal(demo.subscription.workspaceKey, "demo");
      assert.ok(demo.members.some((m) => m.role === "OWNER"));
      assert.ok(demo.members.some((m) => m.role === "BENDAHARA"));

      const demoTxCount = await prisma.transaction.count({ where: { workspaceId: demo.id } });
      assert.equal(demoTxCount, 0, "Pra-M2: tidak boleh ada transaksi demo di DB live");
    });

    await test("seedDemoTenant({ withFinancialData: true }) bekerja penuh di fixture terisolasi", async () => {
      const res = await seedDemoTenant({
        slug: wsDemoFixtureSlug,
        workspaceKey: wsDemoFixtureKey,
        ownerEmail: demoFixtureOwnerEmail,
        bendaharaEmail: demoFixtureBendaharaEmail,
        withFinancialData: true,
      });
      assert.equal(res.isDemo, true);
      assert.equal(res.financialSeeded.reports, 2);
      assert.equal(res.financialSeeded.transactions, 6);
      assert.equal(res.financialSeeded.transfers, 1);

      // Re-run harus idempotent (tidak menggandakan laporan)
      const rerun = await seedDemoTenant({
        slug: wsDemoFixtureSlug,
        workspaceKey: wsDemoFixtureKey,
        ownerEmail: demoFixtureOwnerEmail,
        bendaharaEmail: demoFixtureBendaharaEmail,
        withFinancialData: true,
      });
      assert.equal(rerun.workspaceId, res.workspaceId);
      const countReports = await prisma.report.count({ where: { workspaceId: res.workspaceId } });
      assert.equal(countReports, 2);
    });
  } finally {
    // Cleanup 100% seluruh fixture sementara
    const demoWs = await prisma.workspace.findUnique({ where: { slug: wsDemoFixtureSlug } });
    if (demoWs) {
      await prisma.transaction.deleteMany({ where: { workspaceId: demoWs.id } });
      await prisma.attachment.deleteMany({ where: { workspaceId: demoWs.id } });
      await prisma.report.deleteMany({ where: { workspaceId: demoWs.id } });
      await prisma.treasuryTransfer.deleteMany({ where: { workspaceId: demoWs.id } });
      await prisma.donor.deleteMany({ where: { workspaceId: demoWs.id } });
      await prisma.subscription.deleteMany({ where: { workspaceId: demoWs.id } });
      await prisma.workspaceMember.deleteMany({ where: { workspaceId: demoWs.id } });
      await prisma.workspace.delete({ where: { id: demoWs.id } });
    }
    await prisma.user.deleteMany({
      where: {
        email: { in: [demoFixtureOwnerEmail, demoFixtureBendaharaEmail] },
      },
    });

    if (createdWorkspaceIds.length > 0) {
      await prisma.workspaceMember.deleteMany({
        where: { workspaceId: { in: createdWorkspaceIds } },
      });
      await prisma.workspace.deleteMany({
        where: { id: { in: createdWorkspaceIds } },
      });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
  }

  console.log("\n=================================================================");
  console.log(`HASIL AKHIR M1: ${passed} Passed, ${failed} Failed`);
  console.log("=================================================================");

  if (failed > 0) {
    process.exitCode = 1;
  }
}

main()
  .catch((err) => {
    console.error("TEST_M1_FATAL:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
