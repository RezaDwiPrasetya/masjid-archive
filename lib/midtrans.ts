import crypto from "crypto";

/**
 * Daftar metode pembayaran yang diizinkan pada Midtrans Snap untuk Masjid Archive.
 * Metode kredit berbunga & PayLater (Akulaku, Kredivo, GoPay Later, SPayLater, Credit Card)
 * sengaja dinonaktifkan agar sesuai dengan prinsip syariah pengelolaan kas DKM.
 */
export const ENABLED_SYARIAH_PAYMENTS = [
  "qris",
  "other_qris",
  "gopay",
  "shopeepay",
  "dana",
  "bca_va",
  "bni_va",
  "bri_va",
  "mandiri_va",
  "permata_va",
  "cimb_va",
  "danamon_va",
  "bsi_va",
] as const;

export function isMidtransProduction(): boolean {
  return process.env.MIDTRANS_IS_PRODUCTION === "true";
}

export function getMidtransSnapApiUrl(): string {
  return isMidtransProduction()
    ? "https://app.midtrans.com/snap/v1/transactions"
    : "https://app.sandbox.midtrans.com/snap/v1/transactions";
}

export function getMidtransCoreApiUrl(): string {
  return isMidtransProduction()
    ? "https://api.midtrans.com/v2"
    : "https://api.sandbox.midtrans.com/v2";
}

export function getMidtransSnapScriptUrl(): string {
  return isMidtransProduction()
    ? "https://app.midtrans.com/snap/snap.js"
    : "https://app.sandbox.midtrans.com/snap/snap.js";
}

export function getMidtransServerKey(): string {
  const key = process.env.MIDTRANS_SERVER_KEY?.trim();
  if (!key) {
    throw new Error("MIDTRANS_SERVER_KEY belum dikonfigurasi di environment server.");
  }
  return key;
}

export function getMidtransSignatureKey(): string {
  const key =
    process.env.MIDTRANS_SIGNATURE_KEY?.trim() ||
    process.env.MIDTRANS_SERVER_KEY?.trim();
  if (!key) {
    throw new Error("MIDTRANS_SIGNATURE_KEY / MIDTRANS_SERVER_KEY belum dikonfigurasi.");
  }
  return key;
}

export function buildMidtransBasicAuth(serverKey?: string): string {
  const key = serverKey ?? getMidtransServerKey();
  return `Basic ${Buffer.from(`${key}:`).toString("base64")}`;
}

/**
 * Membuat Order ID unik yang mudah dilacak per tanggal.
 * Format: MA-PRO-YYYYMMDD-<6HEX>
 */
export function generateOrderId(now = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `MA-PRO-${y}${m}${d}-${suffix}`;
}

/**
 * Memverifikasi keaslian HTTP Notification (Webhook) dari Midtrans menggunakan SHA-512:
 * SHA512(order_id + status_code + gross_amount + ServerKey)
 */
export function computeMidtransSignature({
  orderId,
  statusCode,
  grossAmount,
  serverKey,
}: {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  serverKey?: string;
}): string {
  const key = serverKey ?? getMidtransSignatureKey();
  return crypto
    .createHash("sha512")
    .update(`${orderId}${statusCode}${grossAmount}${key}`)
    .digest("hex");
}

export function verifyMidtransSignature({
  orderId,
  statusCode,
  grossAmount,
  signatureKey,
  serverKey,
}: {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  signatureKey: string;
  serverKey?: string;
}): boolean {
  if (!orderId || !statusCode || !grossAmount || !signatureKey) {
    return false;
  }

  const expected = computeMidtransSignature({
    orderId,
    statusCode,
    grossAmount,
    serverKey,
  });

  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(signatureKey.trim().toLowerCase(), "utf8");
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export interface CreateSnapTransactionInput {
  orderId: string;
  grossAmount: number;
  planCode: string;
  planName: string;
  customerName?: string | null;
  customerEmail?: string | null;
}

export interface CreateSnapTransactionResult {
  token: string;
  redirect_url: string;
}

/**
 * Memanggil Midtrans Snap API untuk membuat transaksi dan mendapatkan Snap Token.
 */
export async function createSnapTransaction(
  input: CreateSnapTransactionInput
): Promise<CreateSnapTransactionResult> {
  const auth = buildMidtransBasicAuth();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(getMidtransSnapApiUrl(), {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: auth,
      },
      body: JSON.stringify({
        transaction_details: {
          order_id: input.orderId,
          gross_amount: input.grossAmount,
        },
        item_details: [
          {
            id: input.planCode,
            price: input.grossAmount,
            quantity: 1,
            name: input.planName.slice(0, 50),
          },
        ],
        customer_details: {
          first_name: (input.customerName || "Pengurus DKM").slice(0, 50),
          email: input.customerEmail || undefined,
        },
        enabled_payments: [...ENABLED_SYARIAH_PAYMENTS],
      }),
      signal: controller.signal,
    });

    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.token) {
      const msg =
        data?.error_messages?.join(", ") ||
        `Midtrans Snap API error (HTTP ${response.status})`;
      throw new Error(msg);
    }

    return {
      token: String(data.token),
      redirect_url: String(data.redirect_url || ""),
    };
  } finally {
    clearTimeout(timeout);
  }
}

export interface MidtransStatusResponse {
  order_id: string;
  status_code: string;
  gross_amount: string;
  transaction_id?: string;
  transaction_status: string;
  fraud_status?: string;
  payment_type?: string;
  transaction_time?: string;
  settlement_time?: string;
  status_message?: string;
}

/**
 * Mengambil status transaksi langsung dari Midtrans Core API (fallback jika webhook terlambat).
 * Mengembalikan null jika Midtrans membalas 404 (user baru membuka popup Snap tetapi belum memilih metode bayar).
 */
export async function getMidtransTransactionStatus(
  orderId: string
): Promise<MidtransStatusResponse | null> {
  const auth = buildMidtransBasicAuth();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(
      `${getMidtransCoreApiUrl()}/${encodeURIComponent(orderId)}/status`,
      {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: auth,
        },
        signal: controller.signal,
      }
    );

    const data = (await response.json().catch(() => null)) as
      | (MidtransStatusResponse & { status_message?: string })
      | null;

    if (response.status === 404 || data?.status_code === "404") {
      return null;
    }

    if (!response.ok || !data?.transaction_status) {
      throw new Error(
        data?.status_message ||
          `Midtrans Core Status API error (HTTP ${response.status})`
      );
    }

    return data;
  } finally {
    clearTimeout(timeout);
  }
}
