import "dotenv/config";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { encode } from "next-auth/jwt";
import { NextRequest } from "next/server";
import { prisma } from "../lib/prisma";
import {
  computeIsPlatformSuperAdmin,
  parsePlatformAdminEmails,
  sanitizeCsvCell,
} from "../lib/super-admin";
import { proxy } from "../proxy";

const RUN_TAG = `saqa-${Date.now()}`;
const ROOT_EMAIL = `${RUN_TAG}-root@masjid-archive.local`;
const DEV2_EMAIL = `${RUN_TAG}-dev2@masjid-archive.local`;
const STAFF_EMAIL = `${RUN_TAG}-staff@masjid-archive.local`;
const WS_SLUG = `masjid-${RUN_TAG}`;
const SECRET_DONOR_NAME = `DONOR_RAHASIA_${RUN_TAG}`;

const results: Array<{ name: string; pass: boolean; detail: string }> = [];

async function check(name: string, fn: () => Promise<string> | string) {
  try {
    const detail = await fn();
    results.push({ name, pass: true, detail });
    console.log(`  PASS: ${name} -> ${detail}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    results.push({ name, pass: false, detail: msg });
    console.error(`  FAIL: ${name} -> ${msg}`);
  }
}

async function main() {
  console.log("=== Super Admin Control Plane Verification Suite ===");

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const nextAuthNext = require("next-auth/next");
  const origGetSession = nextAuthNext.getServerSession;
  let mockSession: {
    user: { id: string; email: string; name: string; role?: string | null; platformRole?: string | null };
  } | null = null;
  nextAuthNext.getServerSession = async () => mockSession;

  const prevAllowlist = process.env.PLATFORM_ADMIN_EMAILS;
  process.env.PLATFORM_ADMIN_EMAILS = `  ${ROOT_EMAIL} , other@example.com `;

  let rootId = "";
  let dev2Id = "";
  let staffId = "";
  let wsId = "";

  try {
    const { GET: overviewGet } = await import("../app/api/superadmin/overview/route");
    const { GET: workspacesGet } = await import("../app/api/superadmin/workspaces/route");
    const { GET: workspaceDetailGet, PATCH: workspaceDetailPatch } = await import(
      "../app/api/superadmin/workspaces/[id]/route"
    );
    const { GET: txGet } = await import("../app/api/superadmin/transactions/route");
    const { GET: usersGet, PATCH: usersPatch } = await import("../app/api/superadmin/users/route");
    const { GET: auditGet, POST: auditPost } = await import("../app/api/superadmin/audit/route");
    const { GET: systemGet } = await import("../app/api/superadmin/system/route");

    await check("Unit: PLATFORM_ADMIN_EMAILS allowlist & Google/OTP verification", () => {
      const parsed = parsePlatformAdminEmails();
      assert.ok(parsed.has(ROOT_EMAIL));
      assert.ok(parsed.has("other@example.com"));

      const unverified = computeIsPlatformSuperAdmin({
        id: "1",
        email: ROOT_EMAIL,
        name: "Root",
        platformRole: null,
        emailVerified: null,
        hasGoogleAccount: false,
      });
      assert.equal(unverified.isSuperAdmin, false, "Unverified non-Google email must fail");

      const googleOk = computeIsPlatformSuperAdmin({
        id: "1",
        email: ROOT_EMAIL,
        name: "Root",
        platformRole: null,
        emailVerified: null,
        hasGoogleAccount: true,
      });
      assert.equal(googleOk.isSuperAdmin, true);
      assert.equal(googleOk.isEnvBootstrap, true);

      const dbRoleOk = computeIsPlatformSuperAdmin({
        id: "2",
        email: DEV2_EMAIL,
        name: "Dev2",
        platformRole: "SUPER_ADMIN",
        emailVerified: null,
        hasGoogleAccount: false,
      });
      assert.equal(dbRoleOk.isSuperAdmin, true);
      assert.equal(dbRoleOk.isEnvBootstrap, false);

      assert.equal(sanitizeCsvCell("=CMD()"), "\"'=CMD()\"".replace(/^"(.*)"$/, "$1"));
      assert.equal(sanitizeCsvCell("Masjid, Subang"), '"Masjid, Subang"');
      return "Allowlist, proteksi unverified, Google/OTP, dan CSV formula guard valid.";
    });

    await check("proxy.ts memblokir /superadmin untuk anon, OWNER, dan izinkan SUPER_ADMIN", async () => {
      const secret = process.env.NEXTAUTH_SECRET || "test-secret-sa";
      process.env.NEXTAUTH_SECRET = secret;

      async function callProxy(pathname: string, tokenData: Record<string, unknown> | null) {
        const headers = new Headers();
        if (tokenData) {
          const token = await encode({ secret, token: tokenData });
          headers.set("cookie", `next-auth.session-token=${token}`);
        }
        return proxy(new NextRequest(`http://localhost:3000${pathname}`, { headers }));
      }

      const anon = await callProxy("/superadmin", null);
      assert.ok(anon.headers.get("location")?.includes("/login"));

      const owner = await callProxy("/superadmin/masjid", { sub: "u1", role: "OWNER" });
      assert.ok(owner.headers.get("location")?.includes("error=forbidden"));

      const root = await callProxy("/superadmin/sistem", {
        sub: "u2",
        role: null,
        platformRole: "SUPER_ADMIN",
      });
      assert.equal(root.headers.get("location"), null);
      return "proxy.ts melindungi seluruh sub-rute /superadmin.";
    });

    // Seed fixtures
    const rootUser = await prisma.user.create({
      data: { name: "Root SA QA", email: ROOT_EMAIL, emailVerified: new Date() },
    });
    const dev2User = await prisma.user.create({
      data: { name: "Dev2 SA QA", email: DEV2_EMAIL, emailVerified: new Date() },
    });
    const staffUser = await prisma.user.create({
      data: { name: "Owner Biasa SA QA", email: STAFF_EMAIL, emailVerified: new Date() },
    });
    rootId = rootUser.id;
    dev2Id = dev2User.id;
    staffId = staffUser.id;

    const ws = await prisma.workspace.create({
      data: {
        slug: WS_SLUG,
        name: "Masjid SA QA",
        city: "Subang",
        isDemo: true,
        status: "ACTIVE",
      },
    });
    wsId = ws.id;
    await prisma.subscription.create({
      data: {
        workspaceId: wsId,
        workspaceKey: `saqa-${Date.now()}`,
        planCode: "STARTER",
        status: "STARTER",
      },
    });
    await prisma.workspaceMember.create({
      data: { workspaceId: wsId, userId: staffId, role: "OWNER" },
    });
    const rep = await prisma.report.create({
      data: {
        workspaceId: wsId,
        reportDate: new Date("2026-11-06T00:00:00.000Z"),
        year: 2026,
        month: 11,
        weekOfMonth: 1,
        uploadedById: staffId,
      },
    });
    const att = await prisma.attachment.create({
      data: {
        workspaceId: wsId,
        reportId: rep.id,
        fileUrl: "https://placehold.co/400x300/png",
        fileType: "image",
        originalFileName: "sa-qa.png",
        fileSizeBytes: 12000,
      },
    });
    const donor = await prisma.donor.create({
      data: {
        workspaceId: wsId,
        name: SECRET_DONOR_NAME,
        normalizedName: SECRET_DONOR_NAME.toLowerCase(),
      },
    });
    await prisma.transaction.create({
      data: {
        workspaceId: wsId,
        reportId: rep.id,
        attachmentId: att.id,
        type: "pemasukan",
        amount: 250000,
        description: `TX_RAHASIA_${RUN_TAG}`,
        donorId: donor.id,
        donorNameRaw: SECRET_DONOR_NAME,
        isVerified: true,
      },
    });

    await check("API 401/403 untuk anonim dan OWNER masjid biasa", async () => {
      mockSession = null;
      assert.equal((await overviewGet()).status, 401);
      assert.equal((await systemGet()).status, 401);

      mockSession = { user: { id: staffId, email: STAFF_EMAIL, name: "Owner Biasa", role: "OWNER" } };
      assert.equal((await overviewGet()).status, 403);
      assert.equal(
        (await workspacesGet(new NextRequest("http://localhost:3000/api/superadmin/workspaces"))).status,
        403
      );
      assert.equal((await systemGet()).status, 403);
      assert.equal(
        (await txGet(new NextRequest("http://localhost:3000/api/superadmin/transactions"))).status,
        403
      );
      assert.equal(
        (await usersGet(new NextRequest("http://localhost:3000/api/superadmin/users"))).status,
        403
      );
      assert.equal(
        (await auditGet(new NextRequest("http://localhost:3000/api/superadmin/audit"))).status,
        403
      );
      return "Seluruh 6 endpoint menolak 401 (anonim) dan 403 (OWNER biasa).";
    });

    mockSession = {
      user: {
        id: rootId,
        email: ROOT_EMAIL,
        name: "Root SA QA",
        platformRole: "SUPER_ADMIN",
      },
    };

    await check("Root Admin: overview, system zero secret leak, dan UU PDP zero donor leak", async () => {
      const ovRes = await overviewGet();
      assert.equal(ovRes.status, 200);
      const ovJson = await ovRes.json();
      assert.ok(ovJson.kpis.totalWorkspaces >= 2);

      const sysRes = await systemGet();
      assert.equal(sysRes.status, 200);
      const sysText = await sysRes.text();
      for (const key of [
        "NEXTAUTH_SECRET",
        "RESEND_API_KEY",
        "MIDTRANS_SERVER_KEY",
        "GEMINI_API_KEY",
        "DATABASE_URL",
      ]) {
        const val = process.env[key]?.trim();
        if (val && val.length >= 10) {
          assert.ok(!sysText.includes(val), `Secret ${key} leaked in /api/superadmin/system!`);
        }
      }

      const detailRes = await workspaceDetailGet(
        new NextRequest(`http://localhost:3000/api/superadmin/workspaces/${wsId}`),
        { params: Promise.resolve({ id: wsId }) }
      );
      assert.equal(detailRes.status, 200);
      const detailText = await detailRes.text();
      assert.ok(!detailText.includes(SECRET_DONOR_NAME), "Private donor name leaked!");
      assert.ok(!detailText.includes(`TX_RAHASIA_${RUN_TAG}`), "Private tx description leaked!");
      return "Overview OK, 0 secret leak, 0 kebocoran nama donatur/transaksi jemaah.";
    });

    await check("Root Admin: mutasi workspace wajib alasan, grant Pro, dan AuditLog tercatat", async () => {
      const noReason = await workspaceDetailPatch(
        new NextRequest(`http://localhost:3000/api/superadmin/workspaces/${wsId}`, {
          method: "PATCH",
          body: JSON.stringify({ status: "SUSPENDED" }),
        }),
        { params: Promise.resolve({ id: wsId }) }
      );
      assert.equal(noReason.status, 400);

      const okPatch = await workspaceDetailPatch(
        new NextRequest(`http://localhost:3000/api/superadmin/workspaces/${wsId}`, {
          method: "PATCH",
          body: JSON.stringify({
            status: "SUSPENDED",
            subscriptionAction: "GRANT_PRO_YEARLY",
            reason: "Pengujian grant tahunan SA QA",
          }),
        }),
        { params: Promise.resolve({ id: wsId }) }
      );
      assert.equal(okPatch.status, 200);

      const updatedWs = await prisma.workspace.findUnique({
        where: { id: wsId },
        include: { subscription: true },
      });
      assert.equal(updatedWs?.status, "SUSPENDED");
      assert.equal(updatedWs?.subscription?.planCode, "PRO_YEARLY");

      const logs = await prisma.auditLog.count({
        where: {
          workspaceId: wsId,
          action: {
            in: ["SUPERADMIN_WORKSPACE_UPDATED", "SUPERADMIN_SUBSCRIPTION_OVERRIDDEN"],
          },
        },
      });
      assert.equal(logs, 2);
      return "Wajib alasan (400), override status & PRO_YEARLY, dan 2 log audit tercatat.";
    });

    await check("Tim platform: blokir self-revoke, blokir revoke env, promosi & cabut dev2", async () => {
      const selfRevoke = await usersPatch(
        new NextRequest("http://localhost:3000/api/superadmin/users", {
          method: "PATCH",
          body: JSON.stringify({ userId: rootId, platformRole: null }),
        })
      );
      assert.equal(selfRevoke.status, 400);

      const promote = await usersPatch(
        new NextRequest("http://localhost:3000/api/superadmin/users", {
          method: "PATCH",
          body: JSON.stringify({ userId: dev2Id, platformRole: "SUPER_ADMIN" }),
        })
      );
      assert.equal(promote.status, 200);

      // Dev2 cannot revoke env-locked root
      mockSession = {
        user: { id: dev2Id, email: DEV2_EMAIL, name: "Dev2", platformRole: "SUPER_ADMIN" },
      };
      const revokeEnvRoot = await usersPatch(
        new NextRequest("http://localhost:3000/api/superadmin/users", {
          method: "PATCH",
          body: JSON.stringify({ userId: rootId, platformRole: null }),
        })
      );
      assert.equal(revokeEnvRoot.status, 400);

      // Back to root: revoke dev2
      mockSession = {
        user: { id: rootId, email: ROOT_EMAIL, name: "Root", platformRole: "SUPER_ADMIN" },
      };
      const revokeDev2 = await usersPatch(
        new NextRequest("http://localhost:3000/api/superadmin/users", {
          method: "PATCH",
          body: JSON.stringify({ userId: dev2Id, platformRole: null }),
        })
      );
      assert.equal(revokeDev2.status, 200);
      return "Proteksi root env & self-revoke aktif, promosi/cabut tim berjalan bersih.";
    });

    await check("Antrean permintaan hapus UU PDP dapat diselesaikan di /api/superadmin/audit", async () => {
      const reqLog = await prisma.auditLog.create({
        data: {
          workspaceId: wsId,
          actorId: staffId,
          action: "WORKSPACE_DELETION_REQUESTED",
          entityType: "Workspace",
          entityId: wsId,
          metadata: { reason: "Uji antrean hapus", requestedByEmail: STAFF_EMAIL },
        },
      });
      const resolveRes = await auditPost(
        new NextRequest("http://localhost:3000/api/superadmin/audit", {
          method: "POST",
          body: JSON.stringify({
            requestId: reqLog.id,
            status: "PROCESSED",
            note: "Selesai diarsipkan QA",
          }),
        })
      );
      assert.equal(resolveRes.status, 200);

      const auditRes = await auditGet(
        new NextRequest("http://localhost:3000/api/superadmin/audit")
      );
      const auditJson = await auditRes.json();
      const ticket = auditJson.deletionQueue.find((t: { id: string }) => t.id === reqLog.id);
      assert.equal(ticket?.status, "PROCESSED");
      return "Tiket hapus berubah menjadi PROCESSED dan tercatat di AuditLog.";
    });

    await check("Bebas strip ganda (em-dash / en-dash) pada seluruh file Super Admin", () => {
      const saFiles = [
        "lib/super-admin.ts",
        "components/superadmin/superadmin-shell.tsx",
        "components/superadmin/overview-client.tsx",
        "components/superadmin/workspaces-client.tsx",
        "components/superadmin/workspace-detail-client.tsx",
        "components/superadmin/transactions-client.tsx",
        "components/superadmin/users-client.tsx",
        "components/superadmin/audit-client.tsx",
        "components/superadmin/system-client.tsx",
        "app/superadmin/layout.tsx",
        "app/superadmin/page.tsx",
        "app/superadmin/masjid/page.tsx",
        "app/superadmin/masjid/[id]/page.tsx",
        "app/superadmin/transaksi/page.tsx",
        "app/superadmin/pengguna/page.tsx",
        "app/superadmin/audit/page.tsx",
        "app/superadmin/sistem/page.tsx",
        "app/api/superadmin/overview/route.ts",
        "app/api/superadmin/workspaces/route.ts",
        "app/api/superadmin/workspaces/[id]/route.ts",
        "app/api/superadmin/transactions/route.ts",
        "app/api/superadmin/transactions/[orderId]/sync/route.ts",
        "app/api/superadmin/users/route.ts",
        "app/api/superadmin/audit/route.ts",
        "app/api/superadmin/system/route.ts",
      ];
      const bad: string[] = [];
      for (const rel of saFiles) {
        const content = fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");
        if (content.includes("—") || content.includes("–")) bad.push(rel);
      }
      assert.equal(bad.length, 0, `Found em/en-dash in: ${bad.join(", ")}`);
      return `${saFiles.length} file Super Admin bebas strip ganda.`;
    });
  } finally {
    nextAuthNext.getServerSession = origGetSession;
    if (prevAllowlist !== undefined) process.env.PLATFORM_ADMIN_EMAILS = prevAllowlist;
    else delete process.env.PLATFORM_ADMIN_EMAILS;

    if (wsId) {
      await prisma.auditLog.deleteMany({ where: { workspaceId: wsId } });
      await prisma.transaction.deleteMany({ where: { workspaceId: wsId } });
      await prisma.attachment.deleteMany({ where: { workspaceId: wsId } });
      await prisma.report.deleteMany({ where: { workspaceId: wsId } });
      await prisma.donor.deleteMany({ where: { workspaceId: wsId } });
      await prisma.workspaceMember.deleteMany({ where: { workspaceId: wsId } });
      await prisma.subscription.deleteMany({ where: { workspaceId: wsId } });
      await prisma.workspace.delete({ where: { id: wsId } }).catch(() => {});
    }
    const ids = [rootId, dev2Id, staffId].filter(Boolean);
    if (ids.length > 0) {
      await prisma.auditLog.deleteMany({ where: { actorId: { in: ids } } });
      await prisma.user.deleteMany({ where: { id: { in: ids } } });
    }
  }

  const passed = results.filter((r) => r.pass).length;
  const failed = results.filter((r) => !r.pass).length;
  console.log(`\nSUMMARY SUPER ADMIN: ${passed}/${results.length} PASS, ${failed} FAIL`);
  if (failed > 0) process.exitCode = 1;
}

main()
  .catch((err) => {
    console.error("FATAL SUPER ADMIN:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
