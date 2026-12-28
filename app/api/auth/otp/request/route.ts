import { NextRequest, NextResponse } from "next/server";
import { requestEmailOtp } from "@/lib/email-otp";

export async function POST(request: NextRequest) {
  let body: { email?: unknown } | null = null;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const email = typeof body?.email === "string" ? body.email : "";
  const result = await requestEmailOtp(email);

  if (!result.ok) {
    return NextResponse.json(
      {
        error: result.error,
        code: result.code,
        ...(result.retryAfterSeconds !== undefined
          ? { retryAfterSeconds: result.retryAfterSeconds }
          : {}),
      },
      { status: result.status }
    );
  }

  return NextResponse.json({
    ok: true,
    email: result.email,
    delivered: result.delivered,
    expiresMinutes: result.expiresMinutes,
    message: result.delivered
      ? "Kode OTP 6 digit telah dikirim ke email Anda."
      : "Kode OTP dibuat. Layanan email belum dikonfigurasi pada lingkungan ini.",
  });
}
