import "dotenv/config";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { prisma } from "../lib/prisma";
import { authOptions } from "../lib/auth";
import { sendOtpEmail } from "../lib/email";
import {
  OTP_MAX_VERIFY_ATTEMPTS,
  hashOtpCode,
  otpIdentifierFor,
  requestEmailOtp,
  verifyEmailOtp,
} from "../lib/email-otp";
import { hashInviteToken } from "../lib/workspace-invites";

const RUN_TAG = `m4qa-${Date.now()}`;
const OTP_EMAIL = `${RUN_TAG}-otp@masjid-archive.local`;
const OWNER_EMAIL = `${RUN_TAG}-owner@masjid-archive.local`;
const STAFF2_EMAIL = `${RUN_TAG}-staff2@masjid-archive.local`;
const STAFF3_EMAIL = `${RUN_TAG}-staff3@masjid-archive.local`;
const WS_SLUG = `masjid-${RUN_TAG}`;

const results: Array<{ name: string; pass: boolean; detail: string }> = [];

async function test(name: string, fn: () => Promise<string> | string) {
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

let mockedSession: {
  user: { id: string; email: string; name: string; role?: string | null };
} | null = null;

function patchGetServerSession() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const nextAuthNext = require("next-auth/next");
  const original = nextAuthNext.getServerSession;
  nextAuthNext.getServerSession = async () => mockedSession;
  return () => {
    nextAuthNext.getServerSession = original;
  };
}

async function cleanupFixtures() {
  const users = await prisma.user.findMany({
    where: { email: { in: [OTP_EMAIL, OWNER_EMAIL, STAFF2_EMAIL, STAFF3_EMAIL] } },
    select: { id: true },
  });
  const userIds = users.map((u) => u.id);

  const workspaces = await prisma.workspace.findMany({
    where: { slug: WS_SLUG },
    select: { id: true },
  });
  const wsIds = workspaces.map((w) => w.id);

  await prisma.verificationToken.deleteMany({
    where: { identifier: otpIdentifierFor(OTP_EMAIL) },
  });
  await prisma.auditLog.deleteMany({
    where: {
      OR: [
        { entityId: OTP_EMAIL },
        ...(wsIds.length > 0 ? [{ workspaceId: { in: wsIds } }] : []),
        ...(userIds.length > 0 ? [{ actorId: { in: userIds } }] : []),
      ],
    },
  });

  if (wsIds.length > 0) {
    await prisma.workspaceInvite.deleteMany({ where: { workspaceId: { in: wsIds } } });
    await prisma.workspaceMember.deleteMany({ where: { workspaceId: { in: wsIds } } });
    await prisma.subscription.deleteMany({ where: { workspaceId: { in: wsIds } } });
    await prisma.workspace.deleteMany({ where: { id: { in: wsIds } } });
  }

  if (userIds.length > 0) {
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }
}

async function main() {
  console.log("=== M4 Onboarding, Resend Email, OTP & Invite Verification ===");
  const restoreSession = patchGetServerSession();
  const { POST: createWorkspaceHandler } = await import("../app/api/workspaces/route");
  const {
    DELETE: deleteInviteHandler,
    GET: listInvitesHandler,
    POST: createInviteHandler,
  } = await import("../app/api/workspaces/invites/route");
  const {
    GET: previewInviteHandler,
    POST: acceptInviteHandler,
  } = await import("../app/api/workspaces/invites/[token]/route");
  const prevResendKey = process.env.RESEND_API_KEY;
  const origFetch = global.fetch;

  let ownerUserId = "";
  let staff2UserId = "";
  let staff3UserId = "";
  let createdWorkspaceId = "";

  try {
    await test("authOptions memakai sesi JWT 30 hari + Google & Email OTP", () => {
      assert.equal(authOptions.session?.strategy, "jwt");
      assert.equal(authOptions.session?.maxAge, 30 * 24 * 60 * 60);
      const ids = authOptions.providers.map(
        (p) => (p as { id: string; options?: { id?: string } }).options?.id || p.id
      );
      assert.ok(ids.includes("google"), "Google provider missing");
      assert.ok(ids.includes("email-otp"), "Email OTP provider missing");
      return `Providers: ${ids.join(", ")}, maxAge=${authOptions.session?.maxAge}s`;
    });

    await test("lib/email.ts fallback aman & payload Resend benar", async () => {
      delete process.env.RESEND_API_KEY;
      const skipRes = await sendOtpEmail({ to: OTP_EMAIL, code: "123456" });
      assert.equal(skipRes.ok, true);
      assert.equal(skipRes.delivered, false);
      assert.equal(skipRes.skippedReason, "RESEND_API_KEY_NOT_CONFIGURED");

      let capturedAuth = "";
      let capturedBody = "";
      process.env.RESEND_API_KEY = "re_test_mock_key";
      global.fetch = (async (_url, init) => {
        const hdrs = (init?.headers ?? {}) as Record<string, string>;
        capturedAuth = hdrs.Authorization || "";
        capturedBody = String(init?.body ?? "");
        return new Response(JSON.stringify({ id: "email_mock_1" }), { status: 200 });
      }) as typeof fetch;

      const sendRes = await sendOtpEmail({ to: OTP_EMAIL, code: "654321" });
      assert.equal(sendRes.ok, true);
      assert.equal(sendRes.delivered, true);
      assert.equal(capturedAuth, "Bearer re_test_mock_key");
      assert.ok(capturedBody.includes("654321"), "OTP code missing in email body");
      assert.ok(capturedBody.includes("#0e3824"), "Emerald branding missing in email");
      assert.ok(!capturedBody.includes("—"), "Em-dash found in email body");
      return "Skip dev aman dan payload Resend terverifikasi.";
    });

    delete process.env.RESEND_API_KEY;
    global.fetch = origFetch;

    await test("Email OTP: hash tersimpan, cooldown, lockout 5x, single-use, dan expiry", async () => {
      const badEmail = await requestEmailOtp("bukan-email", { skipEmailSend: true });
      assert.equal(badEmail.ok, false);
      assert.equal(badEmail.code, "INVALID_EMAIL");

      const firstCode = "482913";
      const req1 = await requestEmailOtp(OTP_EMAIL, {
        skipEmailSend: true,
        customCode: firstCode,
      });
      assert.equal(req1.ok, true);

      const stored = await prisma.verificationToken.findFirst({
        where: { identifier: otpIdentifierFor(OTP_EMAIL) },
      });
      assert.ok(stored, "OTP row must exist");
      assert.notEqual(stored.token, firstCode, "Raw OTP must never be stored");
      assert.equal(stored.token, hashOtpCode(OTP_EMAIL, firstCode));

      // Cooldown 60s
      const cooldown = await requestEmailOtp(OTP_EMAIL, { skipEmailSend: true });
      assert.equal(cooldown.ok, false);
      assert.equal(cooldown.code, "OTP_COOLDOWN");

      // 5 wrong attempts trigger lockout
      for (let i = 0; i < OTP_MAX_VERIFY_ATTEMPTS; i += 1) {
        const wrong = await verifyEmailOtp(OTP_EMAIL, "000000");
        assert.equal(wrong.ok, false);
        assert.equal(wrong.code, "OTP_INVALID");
      }
      const locked = await verifyEmailOtp(OTP_EMAIL, firstCode);
      assert.equal(locked.ok, false);
      assert.equal(locked.code, "OTP_TOO_MANY_ATTEMPTS");

      // Reset audit rows for clean fresh OTP test
      await prisma.auditLog.deleteMany({ where: { entityId: OTP_EMAIL } });
      const freshCode = "739104";
      const req2 = await requestEmailOtp(OTP_EMAIL, {
        skipEmailSend: true,
        customCode: freshCode,
      });
      assert.equal(req2.ok, true);

      const okRes = await verifyEmailOtp(OTP_EMAIL, freshCode);
      assert.equal(okRes.ok, true);
      assert.equal(okRes.user.email, OTP_EMAIL);

      // Single-use: second attempt fails
      const reuse = await verifyEmailOtp(OTP_EMAIL, freshCode);
      assert.equal(reuse.ok, false);
      assert.equal(reuse.code, "OTP_NOT_FOUND");

      // Expired OTP rejected
      await prisma.auditLog.deleteMany({ where: { entityId: OTP_EMAIL } });
      const expCode = "112233";
      await prisma.verificationToken.create({
        data: {
          identifier: otpIdentifierFor(OTP_EMAIL),
          token: hashOtpCode(OTP_EMAIL, expCode),
          expires: new Date(Date.now() - 1000),
        },
      });
      const expRes = await verifyEmailOtp(OTP_EMAIL, expCode);
      assert.equal(expRes.ok, false);
      assert.equal(expRes.code, "OTP_EXPIRED");

      return "Hash HMAC, cooldown 60s, lockout 5x, single-use, dan expiry lulus.";
    });

    // Create 3 fixture users
    const owner = await prisma.user.create({
      data: { name: "Owner M4 QA", email: OWNER_EMAIL, role: null },
    });
    const staff2 = await prisma.user.create({
      data: { name: "Bendahara M4 QA", email: STAFF2_EMAIL, role: null },
    });
    const staff3 = await prisma.user.create({
      data: { name: "Staff3 M4 QA", email: STAFF3_EMAIL, role: null },
    });
    ownerUserId = owner.id;
    staff2UserId = staff2.id;
    staff3UserId = staff3.id;

    await test("POST /api/workspaces: validasi slug, 401 anonim, 409 duplikat, auto OWNER + STARTER", async () => {
      mockedSession = null;
      const anonRes = await createWorkspaceHandler(
        new NextRequest("http://localhost:3000/api/workspaces", {
          method: "POST",
          body: JSON.stringify({ name: "Masjid Anon", slug: "masjid-anon-qa" }),
        })
      );
      assert.equal(anonRes.status, 401);

      mockedSession = { user: { id: ownerUserId, email: OWNER_EMAIL, name: "Owner M4 QA" } };

      for (const reserved of ["api", "admin", "m", "login", "daftar"]) {
        const badRes = await createWorkspaceHandler(
          new NextRequest("http://localhost:3000/api/workspaces", {
            method: "POST",
            body: JSON.stringify({ name: "Masjid Reserved", slug: reserved }),
          })
        );
        assert.equal(badRes.status, 400, `Reserved slug ${reserved} should return 400`);
      }

      const okRes = await createWorkspaceHandler(
        new NextRequest("http://localhost:3000/api/workspaces", {
          method: "POST",
          body: JSON.stringify({
            name: "Masjid M4 QA",
            slug: WS_SLUG,
            city: "Subang",
            address: "Jl. Pengujian No. 1",
          }),
        })
      );
      assert.equal(okRes.status, 201);
      const okJson = await okRes.json();
      createdWorkspaceId = okJson.workspace.id;
      assert.equal(okJson.workspace.portalPath, `/m/${WS_SLUG}`);

      const membership = await prisma.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId: createdWorkspaceId, userId: ownerUserId } },
      });
      assert.equal(membership?.role, "OWNER");

      const sub = await prisma.subscription.findUnique({
        where: { workspaceId: createdWorkspaceId },
      });
      assert.equal(sub?.planCode, "STARTER");

      const dupRes = await createWorkspaceHandler(
        new NextRequest("http://localhost:3000/api/workspaces", {
          method: "POST",
          body: JSON.stringify({ name: "Masjid Duplikat", slug: WS_SLUG }),
        })
      );
      assert.equal(dupRes.status, 409);

      return "Onboarding membuat OWNER + STARTER, menolak slug terlarang (400) dan duplikat (409).";
    });

    await test("Invite WA manual: hash token, accept single-use, email lock, revoke, dan batas seat Starter 2", async () => {
      mockedSession = {
        user: { id: ownerUserId, email: OWNER_EMAIL, name: "Owner M4 QA", role: "OWNER" },
      };

      const createRes = await createInviteHandler(
        new NextRequest("http://localhost:3000/api/workspaces/invites", {
          method: "POST",
          body: JSON.stringify({ role: "BENDAHARA" }),
        })
      );
      assert.equal(createRes.status, 201);
      const createJson = await createRes.json();
      assert.ok(createJson.whatsappUrl.startsWith("https://wa.me/?text="));
      const tokenMatch = String(createJson.inviteUrl).match(/\/undang\/([^?]+)/);
      assert.ok(tokenMatch?.[1], "Token missing from inviteUrl");
      const rawToken = decodeURIComponent(tokenMatch[1]);

      // DB stores hash, not raw token
      const dbInvite = await prisma.workspaceInvite.findUnique({
        where: { tokenHash: hashInviteToken(rawToken) },
      });
      assert.ok(dbInvite, "Hashed invite not found");

      // Preview works without auth
      mockedSession = null;
      const previewRes = await previewInviteHandler(
        new NextRequest(`http://localhost:3000/api/workspaces/invites/${rawToken}`),
        { params: Promise.resolve({ token: rawToken }) }
      );
      assert.equal(previewRes.status, 200);
      const previewJson = await previewRes.json();
      assert.equal(previewJson.invite.usable, true);
      assert.equal(previewJson.invite.workspace.name, "Masjid M4 QA");

      // Create email-locked invite & verify mismatch fails (while seat is 1/2)
      mockedSession = {
        user: { id: ownerUserId, email: OWNER_EMAIL, name: "Owner M4 QA", role: "OWNER" },
      };
      const lockedRes = await createInviteHandler(
        new NextRequest("http://localhost:3000/api/workspaces/invites", {
          method: "POST",
          body: JSON.stringify({ role: "ADMIN", email: STAFF3_EMAIL }),
        })
      );
      const lockedJson = await lockedRes.json();
      const lockedToken = decodeURIComponent(
        String(lockedJson.inviteUrl).match(/\/undang\/([^?]+)/)![1]
      );

      mockedSession = { user: { id: staff2UserId, email: STAFF2_EMAIL, name: "Staff2" } };
      const mismatchRes = await acceptInviteHandler(
        new NextRequest(`http://localhost:3000/api/workspaces/invites/${lockedToken}`, {
          method: "POST",
        }),
        { params: Promise.resolve({ token: lockedToken }) }
      );
      assert.equal(mismatchRes.status, 403);

      // Revoke locked invite
      mockedSession = {
        user: { id: ownerUserId, email: OWNER_EMAIL, name: "Owner M4 QA", role: "OWNER" },
      };
      const delRes = await deleteInviteHandler(
        new NextRequest(
          `http://localhost:3000/api/workspaces/invites?id=${lockedJson.invite.id}`,
          { method: "DELETE" }
        )
      );
      assert.equal(delRes.status, 200);

      // Staff2 accepts open invite (seat becomes 2/2)
      mockedSession = { user: { id: staff2UserId, email: STAFF2_EMAIL, name: "Staff2" } };
      const acceptRes = await acceptInviteHandler(
        new NextRequest(`http://localhost:3000/api/workspaces/invites/${rawToken}`, {
          method: "POST",
        }),
        { params: Promise.resolve({ token: rawToken }) }
      );
      assert.equal(acceptRes.status, 200);

      // Reuse rejected 410
      mockedSession = { user: { id: staff3UserId, email: STAFF3_EMAIL, name: "Staff3" } };
      const reuseRes = await acceptInviteHandler(
        new NextRequest(`http://localhost:3000/api/workspaces/invites/${rawToken}`, {
          method: "POST",
        }),
        { params: Promise.resolve({ token: rawToken }) }
      );
      assert.equal(reuseRes.status, 410);

      // Creating 3rd invite on Starter (2/2 full) blocked 403
      mockedSession = {
        user: { id: ownerUserId, email: OWNER_EMAIL, name: "Owner M4 QA", role: "OWNER" },
      };
      const listRes = await listInvitesHandler();
      const listJson = await listRes.json();
      assert.equal(listJson.seatUsage.used, 2);
      assert.equal(listJson.seatUsage.limit, 2);
      assert.equal(listJson.seatUsage.canAddMember, false);

      const overRes = await createInviteHandler(
        new NextRequest("http://localhost:3000/api/workspaces/invites", {
          method: "POST",
          body: JSON.stringify({ role: "BENDAHARA" }),
        })
      );
      assert.equal(overRes.status, 403);

      return "Invite hash, wa.me URL, email lock, revoke, single-use, dan seat cap 2/2 lulus.";
    });

    await test("Bebas strip ganda (em-dash / en-dash) pada file baru dan diubah M4", () => {
      const m4Files = [
        "lib/email.ts",
        "lib/email-otp.ts",
        "lib/auth.ts",
        "lib/workspace-invites.ts",
        "app/api/auth/otp/request/route.ts",
        "app/api/workspaces/route.ts",
        "app/api/workspaces/invites/route.ts",
        "app/api/workspaces/invites/[token]/route.ts",
        "app/login/page.tsx",
        "app/daftar/page.tsx",
        "components/onboarding-client.tsx",
        "app/undang/[token]/page.tsx",
        "components/invite-accept-client.tsx",
        "app/pending/pending-client.tsx",
        "app/pengguna/page.tsx",
        "components/landing/saas-landing-page.tsx",
        "app/page.tsx",
      ];
      const offending: string[] = [];
      for (const rel of m4Files) {
        const content = fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");
        if (content.includes("—") || content.includes("–")) {
          offending.push(rel);
        }
      }
      assert.equal(offending.length, 0, `Found em/en-dash in: ${offending.join(", ")}`);
      return `${m4Files.length} file M4 bebas strip ganda.`;
    });
  } finally {
    global.fetch = origFetch;
    if (prevResendKey !== undefined) {
      process.env.RESEND_API_KEY = prevResendKey;
    } else {
      delete process.env.RESEND_API_KEY;
    }
    restoreSession();
    await cleanupFixtures();
  }

  const passed = results.filter((r) => r.pass).length;
  const failed = results.filter((r) => !r.pass).length;
  console.log(`\nSUMMARY M4: ${passed}/${results.length} PASS, ${failed} FAIL`);
  if (failed > 0) process.exitCode = 1;
}

main()
  .catch((err) => {
    console.error("FATAL M4:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
