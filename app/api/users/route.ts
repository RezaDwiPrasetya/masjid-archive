import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  requireWorkspaceAdmin,
  normalizeWorkspaceRole,
} from "@/lib/workspace-context";

/**
 * GET /api/users
 * Daftar anggota (WorkspaceMember) khusus workspace aktif (isolasi penuh per masjid).
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const authRes = await requireWorkspaceAdmin(session);
    if (!authRes.ok) {
      return NextResponse.json({ error: authRes.error }, { status: authRes.status });
    }
    const { workspaceId } = authRes.context;

    const members = await prisma.workspaceMember.findMany({
      where: { workspaceId },
      orderBy: [{ joinedAt: "asc" }],
      select: {
        role: true,
        joinedAt: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            image: true,
            _count: {
              select: {
                reports: { where: { workspaceId } },
                verifiedTransactions: { where: { workspaceId } },
              },
            },
          },
        },
      },
    });

    const users = members.map((m) => ({
      id: m.user.id,
      name: m.user.name,
      email: m.user.email,
      image: m.user.image,
      role: m.role,
      joinedAt: m.joinedAt,
      _count: m.user._count,
    }));

    return NextResponse.json(users);
  } catch (error) {
    console.error("[USERS_GET]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

/**
 * PATCH /api/users
 * Mengubah peran anggota WorkspaceMember di workspace aktif.
 * Jika role = null, keanggotaan dari workspace ini dicabut tanpa menghapus akun global user.
 */
export async function PATCH(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    const authRes = await requireWorkspaceAdmin(session);
    if (!authRes.ok) {
      return NextResponse.json({ error: authRes.error }, { status: authRes.status });
    }
    const { workspaceId, userId: actorId, role: actorRole } = authRes.context;

    const body = await req.json();
    const { userId, role } = body as { userId?: string; role?: string | null };

    if (!userId) {
      return NextResponse.json({ error: "User ID wajib diisi." }, { status: 400 });
    }

    const isRevoking = role === null;
    const normalizedNewRole = isRevoking ? null : normalizeWorkspaceRole(role);

    if (!isRevoking && !normalizedNewRole) {
      return NextResponse.json(
        { error: "Peran tidak valid. Gunakan OWNER, ADMIN, BENDAHARA, atau null." },
        { status: 400 }
      );
    }

    // Hanya OWNER yang boleh mengangkat atau mengubah sesama OWNER
    if (normalizedNewRole === "OWNER" && actorRole !== "OWNER") {
      return NextResponse.json(
        { error: "Forbidden: Hanya Owner yang dapat menetapkan peran Owner." },
        { status: 403 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const targetMember = await tx.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId, userId } },
      });

      if (!targetMember) {
        return { error: "Anggota tidak ditemukan pada workspace masjid ini.", status: 404 };
      }

      if (targetMember.role === "OWNER" && actorRole !== "OWNER") {
        return { error: "Forbidden: Hanya Owner yang dapat mengubah peran Owner.", status: 403 };
      }

      const isTargetAdminLike =
        targetMember.role === "OWNER" || targetMember.role === "ADMIN";
      const isNewAdminLike =
        normalizedNewRole === "OWNER" || normalizedNewRole === "ADMIN";

      if (isTargetAdminLike && !isNewAdminLike) {
        const adminCount = await tx.workspaceMember.count({
          where: { workspaceId, role: { in: ["OWNER", "ADMIN"] } },
        });
        if (adminCount <= 1) {
          return {
            error: "Tidak dapat mencabut hak akses Admin/Owner terakhir pada masjid ini.",
            status: 400,
          };
        }
      }

      if (targetMember.role === "OWNER" && normalizedNewRole !== "OWNER") {
        const ownerCount = await tx.workspaceMember.count({
          where: { workspaceId, role: "OWNER" },
        });
        if (ownerCount <= 1) {
          return {
            error: "Tidak dapat mencabut peran Owner terakhir pada masjid ini.",
            status: 400,
          };
        }
      }

      if (isRevoking) {
        await tx.workspaceMember.delete({
          where: { id: targetMember.id },
        });
        await tx.auditLog.create({
          data: {
            workspaceId,
            actorId,
            action: "MEMBER_REMOVED",
            entityType: "WorkspaceMember",
            entityId: targetMember.id,
            metadata: { targetUserId: userId, previousRole: targetMember.role },
          },
        });
        return { data: { id: userId, role: null, removed: true } };
      }

      const updatedMember = await tx.workspaceMember.update({
        where: { id: targetMember.id },
        data: { role: normalizedNewRole! },
      });

      await tx.auditLog.create({
        data: {
          workspaceId,
          actorId,
          action: "ROLE_CHANGED",
          entityType: "WorkspaceMember",
          entityId: updatedMember.id,
          metadata: {
            targetUserId: userId,
            previousRole: targetMember.role,
            newRole: normalizedNewRole,
          },
        },
      });

      return { data: { id: userId, role: updatedMember.role } };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(result.data);
  } catch (error) {
    console.error("[USER_PATCH]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

/**
 * DELETE /api/users
 * Menghapus keanggotaan user dari workspace aktif (bukan menghapus akun User global).
 */
export async function DELETE(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    const authRes = await requireWorkspaceAdmin(session);
    if (!authRes.ok) {
      return NextResponse.json({ error: authRes.error }, { status: authRes.status });
    }
    const { workspaceId, userId: actorId, role: actorRole } = authRes.context;

    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json({ error: "User ID wajib diisi." }, { status: 400 });
    }

    if (userId === actorId) {
      return NextResponse.json(
        { error: "Anda tidak dapat menghapus keanggotaan akun Anda sendiri." },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const targetMember = await tx.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId, userId } },
        include: {
          user: { select: { name: true, email: true } },
        },
      });

      if (!targetMember) {
        return { error: "Anggota tidak ditemukan pada workspace masjid ini.", status: 404 };
      }

      if (targetMember.role === "OWNER" && actorRole !== "OWNER") {
        return { error: "Forbidden: Hanya Owner yang dapat menghapus sesama Owner.", status: 403 };
      }

      if (targetMember.role === "OWNER") {
        const ownerCount = await tx.workspaceMember.count({
          where: { workspaceId, role: "OWNER" },
        });
        if (ownerCount <= 1) {
          return { error: "Tidak dapat menghapus Owner terakhir pada masjid ini.", status: 400 };
        }
      }

      await tx.workspaceMember.delete({ where: { id: targetMember.id } });
      await tx.auditLog.create({
        data: {
          workspaceId,
          actorId,
          action: "MEMBER_REMOVED",
          entityType: "WorkspaceMember",
          entityId: targetMember.id,
          metadata: { targetUserId: userId, previousRole: targetMember.role },
        },
      });

      return {
        data: {
          success: true,
          message: `Akses ${targetMember.user.name || targetMember.user.email || "pengguna"} pada workspace ini berhasil dicabut.`,
        },
      };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(result.data);
  } catch (error) {
    console.error("[USER_DELETE]", error);
    return NextResponse.json({ error: "Internal Error" }, { status: 500 });
  }
}