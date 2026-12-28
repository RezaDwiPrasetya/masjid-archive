import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireWorkspaceAdmin } from "@/lib/workspace-context";
import { getWorkspaceEntitlement } from "@/lib/subscription";
import { isValidEmail, normalizeEmail } from "@/lib/email-otp";
import {
  INVITE_EXPIRY_DAYS,
  buildInviteUrl,
  buildWhatsAppInviteUrl,
  generateInviteToken,
  hashInviteToken,
} from "@/lib/workspace-invites";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerSession(authOptions);
  const authRes = await requireWorkspaceAdmin(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }
  const { workspaceId } = authRes.context;

  const [invites, entitlement] = await Promise.all([
    prisma.workspaceInvite.findMany({
      where: {
        workspaceId,
        acceptedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        role: true,
        email: true,
        expiresAt: true,
        createdAt: true,
      },
    }),
    getWorkspaceEntitlement(workspaceId),
  ]);

  return NextResponse.json({
    invites,
    seatUsage: {
      used: entitlement.planLimits.memberCount,
      limit: entitlement.planLimits.maxMembers,
      canAddMember: entitlement.entitlements.canAddMember,
      planCode: entitlement.planCode,
    },
  });
}

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const authRes = await requireWorkspaceAdmin(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }
  const { workspaceId, workspaceName, userId } = authRes.context;

  let body: { role?: unknown; email?: unknown } | null = null;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const roleRaw = typeof body?.role === "string" ? body.role.trim().toUpperCase() : "BENDAHARA";
  if (roleRaw !== "ADMIN" && roleRaw !== "BENDAHARA") {
    return NextResponse.json(
      { error: "Peran undangan harus ADMIN atau BENDAHARA." },
      { status: 400 }
    );
  }

  const emailRaw = typeof body?.email === "string" ? body.email.trim() : "";
  const normalizedEmail = emailRaw ? normalizeEmail(emailRaw) : null;
  if (normalizedEmail && !isValidEmail(normalizedEmail)) {
    return NextResponse.json(
      { error: "Format email undangan tidak valid." },
      { status: 400 }
    );
  }

  const entitlement = await getWorkspaceEntitlement(workspaceId);
  if (!entitlement.entitlements.canAddMember) {
    return NextResponse.json(
      {
        error: `Kuota pengurus paket ${entitlement.planCode} sudah penuh (${entitlement.planLimits.memberCount}/${entitlement.planLimits.maxMembers}). Tingkatkan ke Pro DKM untuk hingga 5 pengurus.`,
        code: "MEMBER_LIMIT_EXCEEDED",
      },
      { status: 403 }
    );
  }

  const rawToken = generateInviteToken();
  const tokenHash = hashInviteToken(rawToken);
  const expiresAt = new Date(Date.now() + INVITE_EXPIRY_DAYS * 86400000);

  const invite = await prisma.$transaction(async (tx) => {
    const created = await tx.workspaceInvite.create({
      data: {
        workspaceId,
        tokenHash,
        role: roleRaw,
        email: normalizedEmail,
        expiresAt,
        createdById: userId,
      },
      select: {
        id: true,
        role: true,
        email: true,
        expiresAt: true,
        createdAt: true,
      },
    });

    await tx.auditLog.create({
      data: {
        workspaceId,
        actorId: userId,
        action: "INVITE_CREATED",
        entityType: "WorkspaceInvite",
        entityId: created.id,
        metadata: { role: roleRaw, email: normalizedEmail },
      },
    });

    return created;
  });

  const origin = request.headers.get("origin") || request.nextUrl.origin;
  const inviteUrl = buildInviteUrl(rawToken, origin);
  const whatsappUrl = buildWhatsAppInviteUrl({
    mosqueName: workspaceName,
    role: roleRaw,
    inviteUrl,
    inviterName: session?.user?.name,
  });

  return NextResponse.json(
    {
      invite,
      inviteUrl,
      whatsappUrl,
      seatUsage: {
        used: entitlement.planLimits.memberCount,
        limit: entitlement.planLimits.maxMembers,
      },
    },
    { status: 201 }
  );
}

export async function DELETE(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const authRes = await requireWorkspaceAdmin(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }
  const { workspaceId, userId } = authRes.context;

  const inviteId = new URL(request.url).searchParams.get("id")?.trim();
  if (!inviteId) {
    return NextResponse.json({ error: "Parameter id wajib diisi." }, { status: 400 });
  }

  const deleted = await prisma.workspaceInvite.deleteMany({
    where: { id: inviteId, workspaceId, acceptedAt: null },
  });

  if (deleted.count === 0) {
    return NextResponse.json(
      { error: "Undangan aktif tidak ditemukan." },
      { status: 404 }
    );
  }

  await prisma.auditLog.create({
    data: {
      workspaceId,
      actorId: userId,
      action: "INVITE_REVOKED",
      entityType: "WorkspaceInvite",
      entityId: inviteId,
    },
  });

  return NextResponse.json({ success: true });
}
