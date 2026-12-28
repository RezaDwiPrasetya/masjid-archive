import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions, safeGetServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getWorkspaceEntitlement } from "@/lib/subscription";
import { hashInviteToken, isInviteUsable } from "@/lib/workspace-invites";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!token || token.length < 16) {
    return NextResponse.json({ error: "Tautan undangan tidak valid." }, { status: 404 });
  }

  const tokenHash = hashInviteToken(token);
  const invite = await prisma.workspaceInvite.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      role: true,
      email: true,
      expiresAt: true,
      acceptedAt: true,
      workspace: {
        select: { id: true, slug: true, name: true, city: true, status: true },
      },
    },
  });

  if (!invite) {
    return NextResponse.json({ error: "Undangan tidak ditemukan." }, { status: 404 });
  }

  const usable = isInviteUsable({
    expiresAt: invite.expiresAt,
    acceptedAt: invite.acceptedAt,
    workspaceStatus: invite.workspace.status,
  });

  const session = await safeGetServerSession();

  return NextResponse.json({
    invite: {
      role: invite.role,
      email: invite.email,
      expiresAt: invite.expiresAt,
      acceptedAt: invite.acceptedAt,
      usable: usable.ok,
      unavailableReason: usable.ok ? null : usable.reason,
      workspace: {
        name: invite.workspace.name,
        slug: invite.workspace.slug,
        city: invite.workspace.city,
      },
    },
    authenticated: Boolean(session?.user?.id),
  });
}

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json(
      { error: "Silakan masuk terlebih dahulu untuk menerima undangan." },
      { status: 401 }
    );
  }

  const { token } = await context.params;
  if (!token || token.length < 16) {
    return NextResponse.json({ error: "Tautan undangan tidak valid." }, { status: 404 });
  }

  const tokenHash = hashInviteToken(token);
  const invite = await prisma.workspaceInvite.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      workspaceId: true,
      role: true,
      email: true,
      expiresAt: true,
      acceptedAt: true,
      workspace: { select: { id: true, slug: true, name: true, status: true } },
    },
  });

  if (!invite) {
    return NextResponse.json({ error: "Undangan tidak ditemukan." }, { status: 404 });
  }

  const usable = isInviteUsable({
    expiresAt: invite.expiresAt,
    acceptedAt: invite.acceptedAt,
    workspaceStatus: invite.workspace.status,
  });
  if (!usable.ok) {
    return NextResponse.json(
      { error: usable.reason, code: usable.code },
      { status: 410 }
    );
  }

  if (invite.email) {
    const userEmail = session.user.email?.trim().toLowerCase() || "";
    if (userEmail !== invite.email.trim().toLowerCase()) {
      return NextResponse.json(
        {
          error: `Undangan ini ditujukan khusus untuk email ${invite.email}.`,
          code: "EMAIL_MISMATCH",
        },
        { status: 403 }
      );
    }
  }

  const existingMember = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: { workspaceId: invite.workspaceId, userId },
    },
    select: { id: true, role: true },
  });

  const entitlement = await getWorkspaceEntitlement(invite.workspaceId);
  if (!existingMember && !entitlement.entitlements.canAddMember) {
    return NextResponse.json(
      {
        error: `Kuota pengurus ${invite.workspace.name} sudah penuh (${entitlement.planLimits.memberCount}/${entitlement.planLimits.maxMembers}). Hubungi Admin DKM untuk meningkatkan paket.`,
        code: "MEMBER_LIMIT_EXCEEDED",
      },
      { status: 403 }
    );
  }

  const txResult = await prisma.$transaction(async (tx) => {
    // Kunci atomik satu kali pakai
    const claimed = await tx.workspaceInvite.updateMany({
      where: {
        id: invite.id,
        acceptedAt: null,
        expiresAt: { gt: new Date() },
      },
      data: {
        acceptedAt: new Date(),
        acceptedById: userId,
      },
    });

    if (claimed.count !== 1) {
      return {
        ok: false as const,
        status: 410,
        code: "INVITE_USED",
        error: "Tautan undangan sudah digunakan atau kedaluwarsa.",
      };
    }

    const member = existingMember
      ? existingMember
      : await tx.workspaceMember.create({
          data: {
            workspaceId: invite.workspaceId,
            userId,
            role: invite.role,
          },
          select: { id: true, role: true },
        });

    await tx.user.update({
      where: { id: userId },
      data: { activeWorkspaceId: invite.workspaceId },
    });

    await tx.auditLog.create({
      data: {
        workspaceId: invite.workspaceId,
        actorId: userId,
        action: "INVITE_ACCEPTED",
        entityType: "WorkspaceInvite",
        entityId: invite.id,
        metadata: { role: member.role, alreadyMember: Boolean(existingMember) },
      },
    });

    return {
      ok: true as const,
      role: member.role,
    };
  });

  if (!txResult.ok) {
    return NextResponse.json(
      { error: txResult.error, code: txResult.code },
      { status: txResult.status }
    );
  }

  return NextResponse.json({
    success: true,
    workspace: {
      id: invite.workspace.id,
      slug: invite.workspace.slug,
      name: invite.workspace.name,
      role: txResult.role,
    },
  });
}
