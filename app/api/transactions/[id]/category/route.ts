import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { EXPENSE_CATEGORIES } from "@/lib/expense-categories";
import { requireWorkspaceStaff } from "@/lib/workspace-context";

/**
 * PATCH /api/transactions/:id/category
 * Mengubah kategori pengeluaran pada transaksi milik workspace aktif.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  const authRes = await requireWorkspaceStaff(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }
  const { workspaceId } = authRes.context;

  const { id } = await params;

  const transaction = await prisma.transaction.findFirst({
    where: { id, workspaceId },
    select: { id: true, type: true, isVerified: true, category: true },
  });

  if (!transaction) {
    return NextResponse.json(
      { error: "Transaksi tidak ditemukan" },
      { status: 404 }
    );
  }

  if (transaction.type !== "pengeluaran") {
    return NextResponse.json(
      {
        error:
          "Kategori hanya dapat diatur pada transaksi bertipe pengeluaran.",
      },
      { status: 400 }
    );
  }

  // Parse body
  let category: string | null = null;
  try {
    const body = await request.json();
    if (body && typeof body === "object" && "category" in body) {
      const raw = body.category;
      if (raw === null || raw === undefined || raw === "") {
        category = null;
      } else if (typeof raw === "string") {
        const validValues = EXPENSE_CATEGORIES.map((c) => c.value) as string[];
        if (!validValues.includes(raw)) {
          return NextResponse.json(
            { error: `Nilai kategori tidak valid: ${raw}` },
            { status: 400 }
          );
        }
        category = raw;
      }
    }
  } catch {
    return NextResponse.json(
      { error: "Body request tidak valid" },
      { status: 400 }
    );
  }

  const updated = await prisma.transaction.update({
    where: { id },
    data: { category },
    select: {
      id: true,
      type: true,
      amount: true,
      category: true,
      isVerified: true,
    },
  });

  return NextResponse.json({
    data: {
      id: updated.id,
      type: updated.type,
      amount: Number(updated.amount),
      category: updated.category,
      isVerified: updated.isVerified,
    },
  });
}
