import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requirePlatformSuperAdmin, sanitizeCsvCell } from "@/lib/super-admin";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const authRes = await requirePlatformSuperAdmin(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }

  const { searchParams } = new URL(request.url);
  const actionFilter = (searchParams.get("action") || "").trim();
  const format = (searchParams.get("format") || "json").toLowerCase();

  const [logs, deletionRequests, resolutions] = await Promise.all([
    prisma.auditLog.findMany({
      where: actionFilter ? { action: actionFilter } : undefined,
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        workspaceId: true,
        actorId: true,
        action: true,
        entityType: true,
        entityId: true,
        metadata: true,
        createdAt: true,
        workspace: { select: { name: true, slug: true } },
      },
    }),
    prisma.auditLog.findMany({
      where: { action: "WORKSPACE_DELETION_REQUESTED" },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        workspaceId: true,
        actorId: true,
        metadata: true,
        createdAt: true,
        workspace: { select: { name: true, slug: true, status: true } },
      },
    }),
    prisma.auditLog.findMany({
      where: { action: "WORKSPACE_DELETION_RESOLVED" },
      orderBy: { createdAt: "desc" },
      select: { id: true, actorId: true, metadata: true, createdAt: true },
    }),
  ]);

  if (format === "csv") {
    const header = ["Waktu", "Aksi", "Masjid", "Actor ID", "Entitas", "Entity ID", "Metadata"].join(
      ","
    );
    const rows = logs.map((l) =>
      [
        l.createdAt.toISOString(),
        l.action,
        l.workspace?.slug || "",
        l.actorId || "",
        l.entityType,
        l.entityId || "",
        l.metadata ? JSON.stringify(l.metadata) : "",
      ]
        .map(sanitizeCsvCell)
        .join(",")
    );
    return new NextResponse([header, ...rows].join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="superadmin-audit-logs.csv"',
      },
    });
  }

  const resolvedMap = new Map<
    string,
    { status: string; note: string | null; resolvedAt: Date; actorId: string | null }
  >();
  for (const r of resolutions) {
    const meta = r.metadata as { requestId?: string; status?: string; note?: string } | null;
    if (meta?.requestId && !resolvedMap.has(meta.requestId)) {
      resolvedMap.set(meta.requestId, {
        status: meta.status || "PROCESSED",
        note: meta.note || null,
        resolvedAt: r.createdAt,
        actorId: r.actorId,
      });
    }
  }

  const deletionQueue = deletionRequests.map((req) => {
    const resInfo = resolvedMap.get(req.id) ?? null;
    return {
      id: req.id,
      workspaceId: req.workspaceId,
      workspace: req.workspace,
      metadata: req.metadata,
      createdAt: req.createdAt,
      status: resInfo ? resInfo.status : "OPEN",
      resolutionNote: resInfo?.note ?? null,
      resolvedAt: resInfo?.resolvedAt ?? null,
    };
  });

  const actionTypes = Array.from(new Set(logs.map((l) => l.action))).sort();

  return NextResponse.json({
    deletionQueue,
    logs,
    actionTypes,
  });
}

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const authRes = await requirePlatformSuperAdmin(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }
  const { userId: actorId } = authRes.context;

  let body: { requestId?: unknown; status?: unknown; note?: unknown } | null = null;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const requestId = typeof body?.requestId === "string" ? body.requestId.trim() : "";
  const status = typeof body?.status === "string" ? body.status.toUpperCase() : "";
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 400) : "";

  if (!requestId || !["PROCESSED", "REJECTED"].includes(status)) {
    return NextResponse.json(
      { error: "requestId dan status ('PROCESSED' atau 'REJECTED') wajib diisi." },
      { status: 400 }
    );
  }

  const orig = await prisma.auditLog.findUnique({
    where: { id: requestId },
    select: { id: true, workspaceId: true, action: true },
  });
  if (!orig || orig.action !== "WORKSPACE_DELETION_REQUESTED") {
    return NextResponse.json({ error: "Permintaan hapus tidak ditemukan." }, { status: 404 });
  }

  await prisma.auditLog.create({
    data: {
      workspaceId: orig.workspaceId,
      actorId,
      action: "WORKSPACE_DELETION_RESOLVED",
      entityType: "AuditLog",
      entityId: orig.id,
      metadata: {
        requestId: orig.id,
        status,
        note: note || null,
      },
    },
  });

  return NextResponse.json({ success: true });
}
