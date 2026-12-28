import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  computeIsPlatformSuperAdmin,
  isEmailInPlatformAdminAllowlist,
  requirePlatformSuperAdmin,
} from "@/lib/super-admin";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const authRes = await requirePlatformSuperAdmin(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const filter = (searchParams.get("filter") || "ALL").toUpperCase();

  const users = await prisma.user.findMany({
    orderBy: { email: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      platformRole: true,
      accounts: {
        select: { provider: true },
      },
      memberships: {
        select: {
          role: true,
          workspace: { select: { id: true, name: true, slug: true, isDemo: true } },
        },
      },
    },
  });

  const items = users
    .map((u) => {
      const hasGoogle = u.accounts.some((a) => a.provider === "google");
      const check = computeIsPlatformSuperAdmin({
        id: u.id,
        email: u.email,
        name: u.name,
        platformRole: u.platformRole,
        emailVerified: u.emailVerified,
        hasGoogleAccount: hasGoogle,
      });
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        emailVerified: Boolean(u.emailVerified),
        hasGoogle,
        platformRole: u.platformRole,
        isEffectiveSuperAdmin: check.isSuperAdmin,
        isEnvLocked: check.isEnvBootstrap,
        memberships: u.memberships,
      };
    })
    .filter((u) => {
      if (q) {
        const hay = `${u.name || ""} ${u.email || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filter === "SUPER_ADMIN" && !u.isEffectiveSuperAdmin) return false;
      if (filter === "MEMBER" && u.memberships.length === 0) return false;
      if (filter === "UNASSIGNED" && u.memberships.length > 0) return false;
      return true;
    });

  return NextResponse.json({
    users: items,
    currentAdminId: authRes.context.userId,
  });
}

export async function PATCH(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const authRes = await requirePlatformSuperAdmin(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }
  const { userId: actorId } = authRes.context;

  let body: { userId?: unknown; platformRole?: unknown } | null = null;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const targetUserId = typeof body?.userId === "string" ? body.userId.trim() : "";
  if (!targetUserId) {
    return NextResponse.json({ error: "userId wajib diisi." }, { status: 400 });
  }

  const nextRole =
    body?.platformRole === "SUPER_ADMIN"
      ? "SUPER_ADMIN"
      : body?.platformRole === null || body?.platformRole === ""
      ? null
      : undefined;

  if (nextRole === undefined) {
    return NextResponse.json(
      { error: "platformRole harus 'SUPER_ADMIN' atau null." },
      { status: 400 }
    );
  }

  if (targetUserId === actorId && nextRole === null) {
    return NextResponse.json(
      { error: "Anda tidak dapat mencabut hak SUPER_ADMIN milik Anda sendiri." },
      { status: 400 }
    );
  }

  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, email: true, platformRole: true },
  });
  if (!target) {
    return NextResponse.json({ error: "Pengguna tidak ditemukan." }, { status: 404 });
  }

  if (nextRole === null && isEmailInPlatformAdminAllowlist(target.email)) {
    return NextResponse.json(
      {
        error:
          "Pengguna ini terkunci sebagai Root melalui environment variable PLATFORM_ADMIN_EMAILS.",
      },
      { status: 400 }
    );
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: target.id },
      data: { platformRole: nextRole },
    }),
    prisma.auditLog.create({
      data: {
        actorId,
        action: "SUPERADMIN_PLATFORM_ROLE_CHANGED",
        entityType: "User",
        entityId: target.id,
        metadata: {
          targetEmail: target.email,
          before: target.platformRole,
          after: nextRole,
        },
      },
    }),
  ]);

  return NextResponse.json({ success: true, userId: target.id, platformRole: nextRole });
}
