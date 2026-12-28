import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getWorkspaceEntitlement } from "@/lib/subscription";
import { requireWorkspaceStaff } from "@/lib/workspace-context";

/**
 * POST /api/treasury/transfers
 * Mencatat mutasi internal kas masjid terisolasi per workspaceId.
 */
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const authRes = await requireWorkspaceStaff(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }
  const { workspaceId, userId } = authRes.context;

  const entitlement = await getWorkspaceEntitlement(workspaceId);
  if (!entitlement.entitlements.canManageTreasury) {
    return NextResponse.json(
      {
        error: "Pencatatan mutasi kas Tunai ↔ Bank hanya tersedia pada Paket Pro DKM.",
        code: "PRO_FEATURE_REQUIRED",
      },
      { status: 403 }
    );
  }

  let body: {
    fromAccount?: string;
    toAccount?: string;
    amount?: number;
    transferDate?: string;
    description?: string;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body request harus berupa JSON valid." }, { status: 400 });
  }

  const from = body.fromAccount?.trim().toUpperCase();
  const to = body.toAccount?.trim().toUpperCase();

  if (from !== "TUNAI" && from !== "BANK") {
    return NextResponse.json(
      { error: "Akun asal (fromAccount) harus 'TUNAI' atau 'BANK'." },
      { status: 400 }
    );
  }

  if (to !== "TUNAI" && to !== "BANK") {
    return NextResponse.json(
      { error: "Akun tujuan (toAccount) harus 'TUNAI' atau 'BANK'." },
      { status: 400 }
    );
  }

  if (from === to) {
    return NextResponse.json(
      { error: "Akun asal dan akun tujuan tidak boleh sama." },
      { status: 400 }
    );
  }

  if (typeof body.amount !== "number" || !Number.isFinite(body.amount) || body.amount <= 0) {
    return NextResponse.json(
      { error: "Nominal mutasi harus berupa angka positif lebih dari 0." },
      { status: 400 }
    );
  }

  let parsedDate = new Date();
  if (body.transferDate) {
    const d = new Date(body.transferDate);
    if (!isNaN(d.getTime())) {
      parsedDate = d;
    }
  }

  const desc = body.description ? body.description.trim().slice(0, 500) : null;

  const transfer = await prisma.treasuryTransfer.create({
    data: {
      workspaceId,
      fromAccount: from,
      toAccount: to,
      amount: body.amount,
      transferDate: parsedDate,
      description: desc,
      createdById: userId,
    },
    select: {
      id: true,
      fromAccount: true,
      toAccount: true,
      amount: true,
      transferDate: true,
      description: true,
      createdAt: true,
      createdBy: {
        select: { id: true, name: true, role: true },
      },
    },
  });

  return NextResponse.json(
    {
      success: true,
      message: `Mutasi kas internal dari ${from} ke ${to} senilai Rp ${body.amount.toLocaleString("id-ID")} berhasil dicatat.`,
      data: {
        ...transfer,
        amount: Number(transfer.amount),
      },
    },
    { status: 201 }
  );
}
