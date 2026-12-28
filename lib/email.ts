export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface SendEmailResult {
  ok: boolean;
  delivered: boolean;
  id?: string;
  skippedReason?: string;
  error?: string;
}

const DEFAULT_EMAIL_FROM =
  process.env.EMAIL_FROM?.trim() || "Masjid Archive <noreply@masjid-archive.local>";

function getAppBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "") ||
    process.env.NEXTAUTH_URL?.trim().replace(/\/$/, "") ||
    "http://localhost:3000"
  );
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function wrapEmeraldEmail(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:24px;background-color:#f8faf6;font-family:'Outfit',Arial,sans-serif;color:#111a14;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #d0dbd2;border-radius:16px;overflow:hidden;">
    <tr>
      <td style="background:#0e3824;padding:24px 28px;color:#ffffff;">
        <div style="font-size:18px;font-weight:700;letter-spacing:-0.01em;">Masjid Archive</div>
        <div style="font-size:12px;color:#c2eed0;margin-top:4px;">Transparansi Kas &amp; Arsip Digital Masjid</div>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;line-height:1.6;font-size:14px;color:#111a14;">
        ${bodyHtml}
      </td>
    </tr>
    <tr>
      <td style="padding:16px 28px;background:#edf2eb;font-size:11px;color:#404c44;border-top:1px solid #d0dbd2;">
        Email ini dikirim otomatis oleh sistem Masjid Archive. Abaikan jika Anda tidak merasa melakukan permintaan ini.
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    if (process.env.NODE_ENV !== "production") {
      console.info(
        `[EMAIL_SKIPPED] RESEND_API_KEY belum diatur. Tujuan: ${input.to} | Subjek: ${input.subject}`
      );
    }
    return {
      ok: true,
      delivered: false,
      skippedReason: "RESEND_API_KEY_NOT_CONFIGURED",
    };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: DEFAULT_EMAIL_FROM,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      id?: string;
      message?: string;
    };

    if (!res.ok) {
      console.error("[EMAIL_SEND_ERROR]", res.status, data?.message || "Unknown");
      return {
        ok: false,
        delivered: false,
        error: data?.message || `Resend HTTP ${res.status}`,
      };
    }

    return { ok: true, delivered: true, id: data.id };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[EMAIL_SEND_EXCEPTION]", message);
    return { ok: false, delivered: false, error: message };
  }
}

export async function sendOtpEmail(params: {
  to: string;
  code: string;
  expiresMinutes?: number;
}): Promise<SendEmailResult> {
  const expiresMinutes = params.expiresMinutes ?? 10;
  const loginLink = `${getAppBaseUrl()}/login?email=${encodeURIComponent(params.to)}&mode=otp`;

  const html = wrapEmeraldEmail(
    "Kode Masuk Masjid Archive",
    `<h1 style="margin:0 0 12px;font-size:20px;color:#0e3824;">Kode Masuk Anda</h1>
    <p style="margin:0 0 16px;">Gunakan kode OTP 6 digit berikut untuk masuk ke dashboard pengurus Masjid Archive. Kode berlaku selama <strong>${expiresMinutes} menit</strong> dan hanya dapat dipakai satu kali.</p>
    <div style="margin:20px 0;padding:18px;border-radius:12px;background:#edf2eb;border:1px solid #d0dbd2;text-align:center;font-size:32px;font-weight:800;letter-spacing:0.28em;color:#0e3824;">
      ${escapeHtml(params.code)}
    </div>
    <p style="margin:0 0 18px;font-size:13px;color:#404c44;">Demi keamanan, kode tidak otomatis masuk saat tautan diklik. Buka halaman masuk lalu ketikkan kode di atas.</p>
    <a href="${escapeHtml(loginLink)}" style="display:inline-block;padding:12px 22px;background:#0e3824;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:700;font-size:13px;">Buka Halaman Masuk</a>`
  );

  const text = `Kode masuk Masjid Archive Anda: ${params.code}\nKode berlaku ${expiresMinutes} menit dan hanya dapat dipakai satu kali.\nBuka halaman masuk: ${loginLink}`;

  return sendEmail({
    to: params.to,
    subject: `${params.code} adalah kode masuk Masjid Archive Anda`,
    html,
    text,
  });
}

export async function sendPaymentReceiptEmail(params: {
  to: string;
  mosqueName: string;
  orderId: string;
  planName: string;
  amount: number;
  periodEnd: string;
}): Promise<SendEmailResult> {
  const formattedAmount = new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(params.amount);

  const html = wrapEmeraldEmail(
    "Bukti Pembayaran Langganan",
    `<h1 style="margin:0 0 12px;font-size:20px;color:#0e3824;">Pembayaran Diterima</h1>
    <p style="margin:0 0 16px;">Terima kasih. Langganan untuk <strong>${escapeHtml(params.mosqueName)}</strong> telah aktif.</p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="6" style="border:1px solid #d0dbd2;border-radius:10px;font-size:13px;background:#f8faf6;">
      <tr><td style="color:#404c44;">Nomor Tagihan</td><td style="text-align:right;font-weight:700;">${escapeHtml(params.orderId)}</td></tr>
      <tr><td style="color:#404c44;">Paket</td><td style="text-align:right;font-weight:700;">${escapeHtml(params.planName)}</td></tr>
      <tr><td style="color:#404c44;">Nominal</td><td style="text-align:right;font-weight:700;color:#0e3824;">${escapeHtml(formattedAmount)}</td></tr>
      <tr><td style="color:#404c44;">Aktif Hingga</td><td style="text-align:right;font-weight:700;">${escapeHtml(params.periodEnd)}</td></tr>
    </table>`
  );

  const text = `Pembayaran diterima untuk ${params.mosqueName}.\nOrder: ${params.orderId}\nPaket: ${params.planName}\nNominal: ${formattedAmount}\nAktif hingga: ${params.periodEnd}`;

  return sendEmail({
    to: params.to,
    subject: `Bukti Pembayaran ${params.orderId} (${params.mosqueName})`,
    html,
    text,
  });
}

export async function sendRenewalReminderEmail(params: {
  to: string;
  mosqueName: string;
  daysRemaining: number;
  status: "ACTIVE" | "PAST_DUE";
  billingUrl?: string;
}): Promise<SendEmailResult> {
  const billingUrl = params.billingUrl || `${getAppBaseUrl()}/langganan?source=renewal`;
  const heading =
    params.status === "PAST_DUE"
      ? "Masa Tenggang Langganan Pro"
      : `Paket Pro Berakhir dalam ${params.daysRemaining} Hari`;
  const detail =
    params.status === "PAST_DUE"
      ? `Masa aktif paket Pro DKM untuk ${params.mosqueName} sudah berakhir dan berada dalam masa tenggang 7 hari. Perpanjang sekarang agar kuota AI bulanan dan ekspor tahunan tetap berjalan.`
      : `Paket Pro DKM untuk ${params.mosqueName} akan berakhir dalam ${params.daysRemaining} hari. Anda dapat memperpanjang manual melalui QRIS atau transfer bank kapan saja.`;

  const html = wrapEmeraldEmail(
    heading,
    `<h1 style="margin:0 0 12px;font-size:20px;color:#0e3824;">${escapeHtml(heading)}</h1>
    <p style="margin:0 0 18px;">${escapeHtml(detail)}</p>
    <a href="${escapeHtml(billingUrl)}" style="display:inline-block;padding:12px 22px;background:#0e3824;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:700;font-size:13px;">Buka Halaman Langganan</a>`
  );

  return sendEmail({
    to: params.to,
    subject: `${heading} (${params.mosqueName})`,
    html,
    text: `${heading}\n${detail}\nPerpanjang di: ${billingUrl}`,
  });
}
