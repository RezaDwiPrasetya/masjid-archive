import type {
  ExtractedTransaction,
  ExtractionResult,
} from "@/lib/extract-transactions";

const INDO_MONTHS: Record<string, string> = {
  januari: "01",
  jan: "01",
  februari: "02",
  feb: "02",
  maret: "03",
  mar: "03",
  april: "04",
  apr: "04",
  mei: "05",
  juni: "06",
  jun: "06",
  juli: "07",
  jul: "07",
  agustus: "08",
  agu: "08",
  ags: "08",
  september: "09",
  sep: "09",
  oktober: "10",
  okt: "10",
  november: "11",
  nov: "11",
  desember: "12",
  des: "12",
};

function parseRupiahAmount(raw: string): number {
  const cleaned = raw.replace(/,\d{1,2}$/, "").replace(/[^0-9]/g, "");
  const num = parseInt(cleaned, 10);
  return Number.isFinite(num) ? num : 0;
}

function extractDateFromLine(line: string): {
  date: string | null;
  strippedLine: string;
} {
  // YYYY-MM-DD
  const isoMatch = line.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (isoMatch) {
    return {
      date: isoMatch[0],
      strippedLine: line.replace(isoMatch[0], " ").trim(),
    };
  }

  // DD/MM/YYYY atau DD-MM-YYYY
  const dmyMatch = line.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/);
  if (dmyMatch) {
    const [, d, m, y] = dmyMatch;
    return {
      date: `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`,
      strippedLine: line.replace(dmyMatch[0], " ").trim(),
    };
  }

  // 28 Nov 2025 / 28 November 2025
  const indoMatch = line.match(/\b(\d{1,2})\s+([a-zA-Z]+)\s+(\d{4})\b/);
  if (indoMatch) {
    const [, d, mon, y] = indoMatch;
    const mm = INDO_MONTHS[mon.toLowerCase()];
    if (mm) {
      return {
        date: `${y}-${mm}-${d.padStart(2, "0")}`,
        strippedLine: line.replace(indoMatch[0], " ").trim(),
      };
    }
  }

  return { date: null, strippedLine: line };
}

function extractDonorName(description: string): string | null {
  const dariMatch = description.match(/\bdari\s+([A-Z][\w\s.'-]{2,40})/i);
  if (dariMatch) {
    return dariMatch[1].trim();
  }
  const titleMatch = description.match(
    /\b((?:Bpk\.?|Bapak|Ibu|Hj\.?|H\.?|Ust\.?|Ustadz|KH\.?|Toko|PT|CV)\s+[A-Z][\w\s.'-]{1,35})/
  );
  if (titleMatch) {
    return titleMatch[1].trim();
  }
  return null;
}

/**
 * Parser deterministik (non-AI, 0 token Gemini) untuk teks PDF digital yang rapi.
 * Mengembalikan null jika teks terlalu sedikit (PDF hasil scan/foto tulisan tangan)
 * atau formatnya tidak dapat dipastikan sebagai tabel transaksi kas.
 */
export function tryDeterministicPdfParse(
  rawText: string,
  reportDate?: Date | null
): ExtractionResult | null {
  const nonWhitespaceLen = rawText.replace(/\s+/g, "").length;
  if (nonWhitespaceLen < 40) {
    return null; // Kemungkinan besar PDF hasil scan / gambar tulisan tangan
  }

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  if (lines.length < 3) {
    return null;
  }

  let initialBalance: number | null = null;
  let finalBalance: number | null = null;
  let currentSection: "pemasukan" | "pengeluaran" | null = null;
  const transactions: ExtractedTransaction[] = [];

  const defaultDate = reportDate
    ? reportDate.toISOString().slice(0, 10)
    : null;

  for (const line of lines) {
    const lower = line.toLowerCase();

    // Deteksi header seksi
    if (/^(?:[a-z0-9.)\s]*)?(?:pemasukan|penerimaan|kas masuk|pendapatan)\b/i.test(lower) && !/\d{4,}/.test(lower)) {
      currentSection = "pemasukan";
      continue;
    }
    if (/^(?:[a-z0-9.)\s]*)?(?:pengeluaran|belanja|kas keluar|biaya)\b/i.test(lower) && !/\d{4,}/.test(lower)) {
      currentSection = "pengeluaran";
      continue;
    }

    // Cari semua kandidat nominal uang (>= 3 digit atau format ribuan bertitik) di baris
    const amountMatches = line.match(/(?:rp\.?\s*)?\d{1,3}(?:[.,]\d{3})+(?:,\d{1,2})?|(?:rp\.?\s*)\d{4,}/gi);
    const lastAmountRaw = amountMatches?.[amountMatches.length - 1];
    const amount = lastAmountRaw ? parseRupiahAmount(lastAmountRaw) : 0;

    // Deteksi baris Saldo Awal / Saldo Akhir
    if (/(?:saldo\s*awal|saldo\s*lalu|saldo\s*sebelumnya)/i.test(lower) && amount > 0) {
      initialBalance = amount;
      continue;
    }
    if (/(?:saldo\s*akhir|jumlah\s*saldo|total\s*saldo)/i.test(lower) && amount > 0) {
      finalBalance = amount;
      continue;
    }

    // Abaikan baris total/subtotal/rekapitulasi
    if (/^(?:total|jumlah|subtotal|rekap)/i.test(lower)) {
      continue;
    }

    if (amount < 100 || !lastAmountRaw) {
      continue;
    }

    // Tentukan tipe transaksi dari kata kunci atau seksi aktif
    let type: "pemasukan" | "pengeluaran" | null = currentSection;
    if (/\b(?:pemasukan|masuk|infaq|infak|sedekah|shodaqoh|donasi|wakaf|zakat|tromol|kotak amal)\b/i.test(lower)) {
      type = "pemasukan";
    } else if (/\b(?:pengeluaran|keluar|bayar|beli|pembelian|honor|listrik|air|pdam|token|kebersihan|marbot|khatib|imam|konsumsi|atk|perbaikan|servis)\b/i.test(lower)) {
      type = "pengeluaran";
    }

    if (!type) {
      continue;
    }

    const withoutAmount = line
      .slice(0, line.lastIndexOf(lastAmountRaw))
      .replace(/^[\d.)\-\s•]+/, "")
      .trim();

    const { date, strippedLine } = extractDateFromLine(withoutAmount);
    const description = strippedLine
      .replace(/\b(?:pemasukan|pengeluaran|masuk|keluar)\b\s*[:|-]?/gi, "")
      .replace(/\s+/g, " ")
      .trim();

    if (description.length < 2) {
      continue;
    }

    transactions.push({
      type,
      amount,
      description,
      transactionDate: date ?? defaultDate,
      donorName: type === "pemasukan" ? extractDonorName(description) : null,
      category: null,
    });
  }

  if (transactions.length === 0) {
    return null;
  }

  return {
    transactions,
    initialBalance,
    finalBalance,
    rawResponse: {
      method: "deterministic_pdf_text_parser",
      extractedTextLength: nonWhitespaceLen,
      parsedCount: transactions.length,
    },
    modelName: "", // Kosong = 0 token AI & tidak memotong kuota AI
  };
}

/**
 * Mengunduh PDF dari Supabase storage dan mencoba ekstraksi teks non-AI.
 * Jika PDF adalah hasil scan/foto tulisan tangan atau formatnya acak, mengembalikan null
 * agar caller meneruskannya ke Gemini Vision-LLM.
 */
export async function parseTransactionsFromPdf(
  fileUrl: string,
  reportDate?: Date | null
): Promise<ExtractionResult | null> {
  const res = await fetch(fileUrl);
  if (!res.ok) {
    throw new Error(`Gagal mengunduh file PDF dari storage (HTTP ${res.status})`);
  }

  const arrayBuffer = await res.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  // Import langsung modul inti pdf-parse agar terhindar dari bug test-runner index.js
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const pdfParse = require("pdf-parse/lib/pdf-parse.js") as (
    buf: Buffer
  ) => Promise<{ text: string; numpages: number }>;

  const parsed = await pdfParse(buffer);
  return tryDeterministicPdfParse(parsed?.text ?? "", reportDate);
}
