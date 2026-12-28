import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  requireWorkspaceStaff,
  requireWorkspaceAdmin,
  validateWorkspaceSlug,
} from "@/lib/workspace-context";
import { getWorkspaceEntitlement } from "@/lib/subscription";
import { parseBankAccounts } from "@/lib/workspace-profile";
import { getUserWorkspacesForSwitcher } from "@/lib/server-workspace";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerSession(authOptions);
  const authRes = await requireWorkspaceStaff(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }
  const { workspaceId, userId, role } = authRes.context;

  const [workspace, workspaces, entitlement] = await Promise.all([
    prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: {
        id: true,
        slug: true,
        name: true,
        legalTitle: true,
        address: true,
        city: true,
        chairpersonName: true,
        logoUrl: true,
        bankAccounts: true,
        qrisImageUrl: true,
        showDonorNamesPublicly: true,
        isPublicPortalEnabled: true,
        isDemo: true,
        status: true,
      },
    }),
    getUserWorkspacesForSwitcher(userId),
    getWorkspaceEntitlement(workspaceId),
  ]);

  if (!workspace) {
    return NextResponse.json({ error: "Workspace tidak ditemukan." }, { status: 404 });
  }

  return NextResponse.json({
    workspace: {
      ...workspace,
      bankAccounts: parseBankAccounts(workspace.bankAccounts),
    },
    role,
    workspaces,
    hasProAccess: entitlement.hasProAccess,
    planCode: entitlement.planCode,
  });
}

export async function PATCH(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const authRes = await requireWorkspaceAdmin(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }
  const { workspaceId, userId } = authRes.context;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const current = await prisma.workspace.findUnique({
    where: { id: workspaceId },
  });
  if (!current) {
    return NextResponse.json({ error: "Workspace tidak ditemukan." }, { status: 404 });
  }

  const entitlement = await getWorkspaceEntitlement(workspaceId);
  const updates: Prisma.WorkspaceUpdateInput = {};

  if (typeof body.name === "string") {
    const name = body.name.trim();
    if (name.length < 3 || name.length > 100) {
      return NextResponse.json(
        { error: "Nama masjid harus antara 3 hingga 100 karakter." },
        { status: 400 }
      );
    }
    updates.name = name;
  }

  if (typeof body.slug === "string") {
    const slugCheck = validateWorkspaceSlug(body.slug);
    if (!slugCheck.ok) {
      return NextResponse.json({ error: slugCheck.error }, { status: 400 });
    }
    if (slugCheck.slug !== current.slug) {
      const taken = await prisma.workspace.findUnique({
        where: { slug: slugCheck.slug },
        select: { id: true },
      });
      if (taken) {
        return NextResponse.json(
          { error: `Slug "${slugCheck.slug}" sudah dipakai masjid lain.` },
          { status: 409 }
        );
      }
      updates.slug = slugCheck.slug;
    }
  }

  if (body.legalTitle !== undefined) {
    updates.legalTitle =
      typeof body.legalTitle === "string" && body.legalTitle.trim()
        ? body.legalTitle.trim().slice(0, 140)
        : null;
  }
  if (body.address !== undefined) {
    updates.address =
      typeof body.address === "string" && body.address.trim()
        ? body.address.trim().slice(0, 240)
        : null;
  }
  if (body.city !== undefined) {
    updates.city =
      typeof body.city === "string" && body.city.trim()
        ? body.city.trim().slice(0, 80)
        : null;
  }
  if (body.chairpersonName !== undefined) {
    updates.chairpersonName =
      typeof body.chairpersonName === "string" && body.chairpersonName.trim()
        ? body.chairpersonName.trim().slice(0, 100)
        : null;
  }

  if (body.bankAccounts !== undefined) {
    if (!Array.isArray(body.bankAccounts)) {
      return NextResponse.json(
        { error: "Format rekening bank harus berupa array." },
        { status: 400 }
      );
    }
    const parsed = parseBankAccounts(body.bankAccounts).slice(0, 5);
    updates.bankAccounts = parsed as unknown as Prisma.InputJsonValue;
  }

  if (typeof body.isPublicPortalEnabled === "boolean") {
    updates.isPublicPortalEnabled = body.isPublicPortalEnabled;
  }

  if (typeof body.showDonorNamesPublicly === "boolean") {
    if (
      body.showDonorNamesPublicly !== current.showDonorNamesPublicly &&
      !entitlement.hasProAccess
    ) {
      return NextResponse.json(
        {
          error:
            "Pengaturan sembunyikan nama donatur di portal publik tersedia pada Paket Pro DKM.",
          code: "PRO_FEATURE_REQUIRED",
        },
        { status: 403 }
      );
    }
    updates.showDonorNamesPublicly = body.showDonorNamesPublicly;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({
      workspace: {
        ...current,
        bankAccounts: parseBankAccounts(current.bankAccounts),
      },
      message: "Tidak ada perubahan.",
    });
  }

  const updated = await prisma.$transaction(async (tx) => {
    const ws = await tx.workspace.update({
      where: { id: workspaceId },
      data: updates,
      select: {
        id: true,
        slug: true,
        name: true,
        legalTitle: true,
        address: true,
        city: true,
        chairpersonName: true,
        logoUrl: true,
        bankAccounts: true,
        qrisImageUrl: true,
        showDonorNamesPublicly: true,
        isPublicPortalEnabled: true,
        isDemo: true,
        status: true,
      },
    });

    await tx.auditLog.create({
      data: {
        workspaceId,
        actorId: userId,
        action: "SETTING_UPDATED",
        entityType: "Workspace",
        entityId: workspaceId,
        metadata: { updatedFields: Object.keys(updates) },
      },
    });

    return ws;
  });

  return NextResponse.json({
    workspace: {
      ...updated,
      bankAccounts: parseBankAccounts(updated.bankAccounts),
    },
  });
}
