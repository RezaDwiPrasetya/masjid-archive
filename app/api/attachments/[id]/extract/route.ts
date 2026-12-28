import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { extractTransactionsFromFile } from "@/lib/extract-transactions";
import { parseTransactionsFromExcel } from "@/lib/parse-excel-transactions";
import { parseTransactionsFromPdf } from "@/lib/parse-pdf-transactions";
import {
  getWorkspaceEntitlement,
  reserveAiExtractionSlot,
  checkAiQuotaAtomic,
} from "@/lib/subscription";
import { requireWorkspaceStaff } from "@/lib/workspace-context";
import { suggestExpenseCategory, EXPENSE_CATEGORIES } from "@/lib/expense-categories";

// Beri batas waktu hingga 60 detik untuk Vercel Serverless Function (default Vercel hanya 10 detik)
export const maxDuration = 60;

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // 1. Validasi sesi & keanggotaan workspace aktif
  const session = await getServerSession(authOptions);
  const authRes = await requireWorkspaceStaff(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }
  const { workspaceId } = authRes.context;

  const { id } = await params;

  // 2. Ambil attachment milik workspace aktif dan validasi
  const attachment = await prisma.attachment.findFirst({
    where: { id, workspaceId },
    include: {
      report: {
        select: {
          reportDate: true,
        },
      },
    },
  });

  if (!attachment) {
    return NextResponse.json(
      { error: "Lampiran tidak ditemukan" },
      { status: 404 }
    );
  }

  if (
    attachment.fileType !== "image" &&
    attachment.fileType !== "pdf" &&
    attachment.fileType !== "excel"
  ) {
    return NextResponse.json(
      { error: "Ekstraksi atau impor data hanya didukung untuk lampiran Gambar, PDF, dan Excel." },
      { status: 400 }
    );
  }

  if (attachment.extractionStatus === "processing") {
    return NextResponse.json(
      { error: "Ekstraksi sedang berjalan untuk lampiran ini. Silakan tunggu." },
      { status: 409 }
    );
  }

  // Parse body opsional: { replaceVerified?: boolean }
  let replaceVerified = false;
  try {
    const text = await _request.text();
    if (text) {
      const json = JSON.parse(text);
      if (json && typeof json.replaceVerified === "boolean") {
        replaceVerified = json.replaceVerified;
      }
    }
  } catch {
    // Body kosong atau bukan JSON valid, gunakan default false
  }

  const previousStatus = attachment.extractionStatus;
  const entitlement = await getWorkspaceEntitlement(workspaceId);

  // 3. Kunci status processing dan reservasi kuota AI secara atomik (advisory lock)
  const reservation = await reserveAiExtractionSlot({
    workspaceId,
    attachmentId: id,
    requireAiQuota: attachment.fileType === "image",
  });

  if (!reservation.ok) {
    if (reservation.code === "NOT_FOUND") {
      return NextResponse.json({ error: reservation.message }, { status: 404 });
    }
    if (reservation.code === "ALREADY_PROCESSING") {
      return NextResponse.json({ error: reservation.message }, { status: 409 });
    }
    return NextResponse.json(
      { error: reservation.message, code: "AI_QUOTA_EXCEEDED" },
      { status: 403 }
    );
  }

  try {
    // 4. Ekstraksi atau impor data sesuai jenis file
    //    - Excel: parser deterministik dulu (0 token AI), fallback Gemini jika format acak
    //    - PDF: parser teks non-AI dulu (0 token AI), fallback Gemini jika PDF hasil scan/tulisan tangan
    //    - Image: langsung Gemini Vision-LLM
    let extractionResult;
    if (attachment.fileType === "excel") {
      extractionResult = await parseTransactionsFromExcel(attachment.fileUrl);
    } else if (attachment.fileType === "pdf") {
      const pdfDirectResult = await parseTransactionsFromPdf(
        attachment.fileUrl,
        attachment.report?.reportDate
      ).catch(() => null);

      if (pdfDirectResult) {
        extractionResult = pdfDirectResult;
      } else {
        const pdfAiQuota = await checkAiQuotaAtomic({
          workspaceId,
          attachmentId: id,
        });
        if (!pdfAiQuota.ok) {
          await prisma.attachment.update({
            where: { id },
            data: { extractionStatus: previousStatus },
          });
          return NextResponse.json(
            {
              error: pdfAiQuota.message,
              code: "AI_QUOTA_EXCEEDED",
            },
            { status: 403 }
          );
        }
        extractionResult = await extractTransactionsFromFile(
          attachment.fileUrl,
          attachment.fileType,
          attachment.report?.reportDate
        );
      }
    } else {
      extractionResult = await extractTransactionsFromFile(
        attachment.fileUrl,
        attachment.fileType,
        attachment.report?.reportDate
      );
    }

    const { transactions, initialBalance, finalBalance, rawResponse, modelName } =
      extractionResult;

    // 5. Simpan hasil secara atomik dalam satu transaksi DB:
    //    - Hapus Transaction lama dari attachment ini (jika replaceVerified = true, hapus semua termasuk verified; jika false, hanya hapus unverified)
    //    - Insert Transaction baru hasil ekstraksi
    //    - Update status & saldo Attachment menjadi "done"
    await prisma.$transaction([
      prisma.transaction.deleteMany({
        where: {
          workspaceId,
          attachmentId: id,
          // F-025: replaceVerified=true -> hapus semua (termasuk manual & verified)
          //        replaceVerified=false -> hapus HANYA draf AI (isVerified=false, isManual=false)
          ...(replaceVerified ? {} : { isVerified: false, isManual: false }),
        },
      }),
      prisma.transaction.createMany({
        data: transactions.map((txn) => {
          let resolvedCategory: string | null = null;
          if (
            txn.type === "pengeluaran" &&
            entitlement.entitlements.canAutoCategorize
          ) {
            const validCategory =
              txn.category &&
              EXPENSE_CATEGORIES.some((c) => c.value === txn.category)
                ? txn.category
                : null;
            resolvedCategory =
              validCategory ?? suggestExpenseCategory(txn.description);
          }

          return {
            workspaceId,
            attachmentId: id,
            reportId: attachment.reportId,
            type: txn.type,
            amount: txn.amount,
            description: txn.description,
            category: resolvedCategory,
            transactionDate: txn.transactionDate
              ? new Date(txn.transactionDate)
              : null,
            donorNameRaw:
              txn.type === "pemasukan" && txn.donorName
                ? txn.donorName.trim() || null
                : null,
            isVerified: false,
          };
        }),
      }),
      // Update metadata attachment (status, model, rawResponse, dll)
      prisma.attachment.update({
        where: { id },
        data: {
          extractionStatus: "done",
          extractionModel: modelName,
          extractionRawResponse: rawResponse as Prisma.InputJsonValue,
          extractionError: null,
          extractedAt: new Date(),
        },
      }),
      // Simpan saldo ke Report induk (bukan Attachment) —
      // saldo kas mingguan adalah properti laporan, bukan file individual.
      // Hanya update jika Gemini berhasil membaca setidaknya satu saldo.
      ...(initialBalance !== null || finalBalance !== null
        ? [
            prisma.report.update({
              where: { id: attachment.reportId },
              data: {
                initialBalance:
                  initialBalance !== null && initialBalance !== undefined
                    ? initialBalance
                    : undefined,
                finalBalance:
                  finalBalance !== null && finalBalance !== undefined
                    ? finalBalance
                    : undefined,
              },
            }),
          ]
        : []),
    ]);

    return NextResponse.json({
      data: {
        attachmentId: id,
        extractionStatus: "done",
        transactionsCreated: transactions.length,
        initialBalance,
        finalBalance,
      },
    });
  } catch (err) {
    // Bedakan antara error koneksi Gemini API (502) vs error parsing/isi foto
    // Keduanya dicatat sebagai "failed" di DB, tapi error koneksi dikembalikan
    // sebagai 502 ke client (request tidak diproses penuh oleh server kita)
    const isNetworkError =
      err instanceof TypeError && err.message.includes("fetch");

    const errorMessage =
      err instanceof Error ? err.message : "Terjadi kesalahan tidak diketahui";

    // Pesan ramah pengguna — berbeda dari pesan teknis di log
    const friendlyError = isNetworkError
      ? "Tidak bisa terhubung ke layanan AI. Periksa koneksi internet dan coba lagi."
      : "Ekstraksi gagal. Pastikan foto cukup jelas dan coba lagi.";

    console.error("[Extract] Error:", errorMessage);

    // Simpan pesan error teknis asli ke database agar mudah diaudit/dianalisis oleh admin
    await prisma.attachment.update({
      where: { id },
      data: {
        extractionStatus: "failed",
        extractionError: errorMessage,
        extractedAt: new Date(),
      },
    });

    // Koneksi Gemini sama sekali gagal → 502
    if (isNetworkError) {
      return NextResponse.json(
        { error: friendlyError, technicalDetails: errorMessage },
        { status: 502 }
      );
    }

    // Gagal parsing/isi foto/timeout → tetap 200 dengan extractionStatus: "failed"
    return NextResponse.json({
      data: {
        attachmentId: id,
        extractionStatus: "failed",
        extractionError: friendlyError,
        technicalDetails: errorMessage,
      },
    });
  }
}
