import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  normalizeWorkspaceSlug,
  validateWorkspaceSlug,
} from "@/lib/workspace-context";

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json(
      { error: "Silakan masuk terlebih dahulu sebelum mendaftarkan masjid." },
      { status: 401 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (name.length < 3 || name.length > 100) {
    return NextResponse.json(
      { error: "Nama masjid harus terdiri dari 3 hingga 100 karakter." },
      { status: 400 }
    );
  }

  const rawSlug =
    typeof body.slug === "string" && body.slug.trim()
      ? body.slug
      : normalizeWorkspaceSlug(name);

  const slugCheck = validateWorkspaceSlug(rawSlug);
  if (!slugCheck.ok) {
    return NextResponse.json(
      { error: slugCheck.error, code: "INVALID_SLUG" },
      { status: 400 }
    );
  }

  const existingSlug = await prisma.workspace.findUnique({
    where: { slug: slugCheck.slug },
    select: { id: true },
  });
  if (existingSlug) {
    return NextResponse.json(
      {
        error: `Alamat portal "${slugCheck.slug}" sudah dipakai masjid lain. Pilih nama lain.`,
        code: "SLUG_TAKEN",
      },
      { status: 409 }
    );
  }

  const city =
    typeof body.city === "string" && body.city.trim()
      ? body.city.trim().slice(0, 80)
      : null;
  const address =
    typeof body.address === "string" && body.address.trim()
      ? body.address.trim().slice(0, 240)
      : null;
  const chairpersonName =
    typeof body.chairpersonName === "string" && body.chairpersonName.trim()
      ? body.chairpersonName.trim().slice(0, 100)
      : null;

  try {
    const created = await prisma.$transaction(async (tx) => {
      const workspace = await tx.workspace.create({
        data: {
          slug: slugCheck.slug,
          name,
          legalTitle: `DEWAN KEMAKMURAN MASJID (DKM) ${name.toUpperCase()}`,
          city,
          address,
          chairpersonName,
          showDonorNamesPublicly: true,
          isPublicPortalEnabled: true,
          isDemo: false,
          status: "ACTIVE",
        },
      });

      await tx.workspaceMember.create({
        data: {
          workspaceId: workspace.id,
          userId,
          role: "OWNER",
        },
      });

      await tx.subscription.create({
        data: {
          workspaceId: workspace.id,
          workspaceKey: `ws-${workspace.id}`,
          planCode: "STARTER",
          status: "STARTER",
        },
      });

      await tx.user.update({
        where: { id: userId },
        data: { activeWorkspaceId: workspace.id },
      });

      await tx.auditLog.create({
        data: {
          workspaceId: workspace.id,
          actorId: userId,
          action: "WORKSPACE_CREATED",
          entityType: "Workspace",
          entityId: workspace.id,
          metadata: { slug: workspace.slug, planCode: "STARTER" },
        },
      });

      return workspace;
    });

    return NextResponse.json(
      {
        workspace: {
          id: created.id,
          slug: created.slug,
          name: created.name,
          portalPath: `/m/${created.slug}`,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === "P2002") {
      return NextResponse.json(
        { error: `Alamat portal "${slugCheck.slug}" sudah dipakai masjid lain.`, code: "SLUG_TAKEN" },
        { status: 409 }
      );
    }
    console.error("[WORKSPACES_POST]", err);
    return NextResponse.json(
      { error: "Gagal membuat workspace masjid. Silakan coba lagi." },
      { status: 500 }
    );
  }
}
