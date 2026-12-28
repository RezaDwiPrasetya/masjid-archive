import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { matchAndAssignDonor } from "@/lib/donor-service";
import { requireWorkspaceStaff } from "@/lib/workspace-context";

// POST /api/transactions/:id/confirm
// Mengonfirmasi satu baris transaksi milik workspace aktif sebagai data resmi (isVerified = true)
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  const authRes = await requireWorkspaceStaff(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }
  const { workspaceId, userId } = authRes.context;

  const { id } = await params;

  const transaction = await prisma.transaction.findFirst({
    where: { id, workspaceId },
    include: { verifiedBy: { select: { name: true } } },
  });

  if (!transaction) {
    return NextResponse.json(
      { error: "Transaksi tidak ditemukan" },
      { status: 404 }
    );
  }

  if (transaction.isVerified) {
    return NextResponse.json(
      { error: "Transaksi ini sudah dikonfirmasi sebelumnya." },
      { status: 409 }
    );
  }

  // Parse body opsional: { donorNameRaw?: string | null }
  let donorNameRawFromBody: string | null | undefined = undefined;
  try {
    const text = await request.text();
    if (text) {
      const json = JSON.parse(text);
      if (json && typeof json === "object" && "donorNameRaw" in json) {
        donorNameRawFromBody =
          typeof json.donorNameRaw === "string" ? json.donorNameRaw : null;
      }
    }
  } catch {
    // Body kosong atau bukan JSON valid, diabaikan
  }

  // Tentukan input nama mentah: gunakan dari body jika disediakan, atau fallback ke data transaksi
  const rawInput =
    donorNameRawFromBody !== undefined
      ? donorNameRawFromBody
      : transaction.donorNameRaw;

  // Jalankan logika pencocokan donatur terisolasi per workspaceId
  const { donorId, finalDonorNameRaw, matchingResult } =
    await matchAndAssignDonor(workspaceId, transaction.type, rawInput);

  const confirmed = await prisma.transaction.update({
    where: { id },
    data: {
      isVerified: true,
      verifiedById: userId,
      verifiedAt: new Date(),
      donorId,
      donorNameRaw: finalDonorNameRaw,
    },
    include: {
      verifiedBy: { select: { name: true } },
      donor: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json({
    data: {
      id: confirmed.id,
      isVerified: confirmed.isVerified,
      verifiedBy: confirmed.verifiedBy?.name ?? null,
      verifiedAt: confirmed.verifiedAt,
      donorId: confirmed.donorId,
      donorNameRaw: confirmed.donorNameRaw,
      donor: confirmed.donor
        ? { id: confirmed.donor.id, name: confirmed.donor.name }
        : null,
      matchingResult,
    },
  });
}
