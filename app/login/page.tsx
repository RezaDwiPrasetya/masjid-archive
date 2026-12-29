"use client";

import { signIn, useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Loader2,
  Mail,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isStaff } from "@/lib/auth-guard";

function GoogleColorIcon({ className = "h-[18px] w-[18px]" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function ShieldCheckBadgeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" aria-hidden="true">
      <path
        fill="#3b825d"
        d="M12 2L4 5.4v5.7c0 5.2 3.4 9.9 8 11.4 4.6-1.5 8-6.2 8-11.4V5.4L12 2z"
      />
      <path
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M8.7 12.2l2.2 2.2 4.6-4.6"
      />
    </svg>
  );
}

function LoginContent() {
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl");
  const initialEmail = searchParams.get("email") || "";
  const initialMode = searchParams.get("mode") === "otp" ? "otp" : "google";
  const { data: session, status } = useSession();
  const router = useRouter();

  const [mode, setMode] = useState<"google" | "otp">(initialMode);
  const [email, setEmail] = useState(initialEmail);
  const [otpStep, setOtpStep] = useState<"request" | "verify">("request");
  const [code, setCode] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const safeCallback =
    callbackUrl && callbackUrl.startsWith("/") && !callbackUrl.startsWith("/login")
      ? callbackUrl
      : null;

  useEffect(() => {
    if (status === "authenticated" && session) {
      if (safeCallback && safeCallback !== "/") {
        router.replace(safeCallback);
      } else if (isStaff(session)) {
        router.replace("/dashboard");
      } else {
        router.replace("/pending");
      }
    }
  }, [status, session, safeCallback, router]);

  const googleCallback =
    safeCallback && safeCallback !== "/"
      ? `/auth/post-login?callbackUrl=${encodeURIComponent(safeCallback)}`
      : "/auth/post-login";

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSending(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: json.error || "Gagal mengirim kode OTP. Periksa email Anda.",
        });
        return;
      }
      setOtpStep("verify");
      setFeedback({
        type: "success",
        message:
          json.message ||
          "Kode OTP 6 digit telah dikirim. Periksa kotak masuk atau folder spam email Anda.",
      });
    } catch {
      setFeedback({
        type: "error",
        message: "Gangguan koneksi saat mengirim kode OTP. Silakan coba lagi.",
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsVerifying(true);
    setFeedback(null);
    try {
      const res = await signIn("email-otp", {
        email: email.trim().toLowerCase(),
        code: code.trim(),
        redirect: false,
      });

      if (!res || res.error) {
        setFeedback({
          type: "error",
          message: res?.error || "Kode OTP tidak sesuai atau sudah kedaluwarsa.",
        });
        return;
      }

      window.location.href = googleCallback;
    } catch {
      setFeedback({
        type: "error",
        message: "Terjadi gangguan saat memverifikasi kode OTP.",
      });
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <main className="relative min-h-screen bg-[#f4f7f3] flex flex-col items-center justify-center px-4 py-10 font-sans overflow-hidden">
      {/* Latar pendaran lembut emerald di sekitar kartu */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            "radial-gradient(circle at 18% 18%, rgba(194, 238, 208, 0.35) 0%, transparent 45%), radial-gradient(circle at 85% 82%, rgba(194, 238, 208, 0.3) 0%, transparent 45%)",
        }}
      />

      <div className="relative w-full max-w-[420px] space-y-5">
        {/* Kartu utama dengan siluet kubah masjid halus di bagian atas */}
        <div className="relative drop-shadow-[0_14px_34px_rgba(14,56,36,0.08)]">
          {/* Mahkota kubah atas menyatu tanpa garis batas */}
          <svg
            viewBox="0 0 420 52"
            preserveAspectRatio="none"
            className="block w-full h-[46px] sm:h-[52px]"
            aria-hidden="true"
          >
            <path
              d="M 0.5 52 L 0.5 40 Q 0.5 14 26.5 14 L 128 14 C 156 14 166 10 182 4 C 194 0 202 0 210 0 C 218 0 226 0 238 4 C 254 10 264 14 292 14 L 393.5 14 Q 419.5 14 419.5 40 L 419.5 52 Z"
              fill="#fbfcfa"
            />
            <path
              d="M 0.5 52 L 0.5 40 Q 0.5 14 26.5 14 L 128 14 C 156 14 166 10 182 4 C 194 0 202 0 210 0 C 218 0 226 0 238 4 C 254 10 264 14 292 14 L 393.5 14 Q 419.5 14 419.5 40 L 419.5 52"
              fill="none"
              stroke="#dce4de"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {/* Badan kartu */}
          <div className="relative bg-[#fbfcfa] border-x border-b border-[#dce4de] rounded-b-[28px] px-7 sm:px-9 pb-8 pt-1 -mt-px overflow-hidden">
            {/* Aksen lengkung mihrab halus di belakang logo */}
            <svg
              viewBox="0 0 380 155"
              className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 w-[92%] max-w-[360px] h-auto"
              aria-hidden="true"
            >
              <path
                d="M 16 155 L 16 98 C 16 62 58 58 92 48 C 132 36 156 22 190 4 C 224 22 248 36 288 48 C 322 58 364 62 364 98 L 364 155"
                fill="none"
                stroke="#e8eee9"
                strokeWidth="1.25"
              />
            </svg>

            <div className="relative z-10 space-y-6">
              {/* Logo & Sapaan */}
              <div className="flex flex-col items-center text-center pt-1 space-y-4">
                <Link href="/" className="inline-block">
                  <Image
                    src="/favicon.svg"
                    alt="Logo Masjid Archive"
                    width={60}
                    height={60}
                    priority
                    className="h-[60px] w-[60px] rounded-[16px] shadow-[0_6px_18px_rgba(14,56,36,0.14)]"
                  />
                </Link>

                <div className="space-y-1">
                  <h1 className="text-[22px] sm:text-[24px] font-extrabold tracking-tight text-[#111a14] leading-snug">
                    Masuk ke <span className="text-[#0e3824]">MasjidArchive</span>
                  </h1>
                  <p className="text-sm text-[#4f5c54]">
                    Selamat datang kembali! <span aria-hidden="true">👋</span>
                  </p>
                </div>
              </div>

              {/* Tab Pill: Akun Google vs Email OTP */}
              <div className="grid grid-cols-2 items-center rounded-full bg-[#f0f3f1] border border-[#dfe6e1] p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setMode("google");
                    setFeedback(null);
                  }}
                  className={`h-10 rounded-full inline-flex items-center justify-center gap-2 text-[13px] transition-all cursor-pointer ${
                    mode === "google"
                      ? "bg-white text-[#0e3824] font-bold border border-[#1b5e3d] shadow-[0_1px_4px_rgba(14,56,36,0.08)]"
                      : "text-[#4f5c54] font-medium hover:text-[#111a14] border border-transparent"
                  }`}
                >
                  <GoogleColorIcon className="h-[17px] w-[17px]" />
                  <span>Akun Google</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("otp");
                    setFeedback(null);
                  }}
                  className={`h-10 rounded-full inline-flex items-center justify-center gap-2 text-[13px] transition-all cursor-pointer ${
                    mode === "otp"
                      ? "bg-white text-[#0e3824] font-bold border border-[#1b5e3d] shadow-[0_1px_4px_rgba(14,56,36,0.08)]"
                      : "text-[#4f5c54] font-medium hover:text-[#111a14] border border-transparent"
                  }`}
                >
                  <Mail size={16} className="shrink-0" />
                  <span>Email OTP</span>
                </button>
              </div>

              {feedback && (
                <div
                  className={`rounded-2xl border p-3 text-xs flex items-start gap-2 ${
                    feedback.type === "success"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                      : "bg-rose-50 border-rose-200 text-rose-900"
                  }`}
                >
                  {feedback.type === "success" ? (
                    <CheckCircle2 size={15} className="text-emerald-700 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle size={15} className="text-rose-700 shrink-0 mt-0.5" />
                  )}
                  <span>{feedback.message}</span>
                </div>
              )}

              {/* Area Aksi Utama */}
              {mode === "google" ? (
                <Button
                  size="lg"
                  className="w-full h-[52px] rounded-full gap-3 font-bold text-[15px] bg-[#0e3824] hover:bg-[#174830] text-white shadow-[0_6px_16px_rgba(14,56,36,0.18)] cursor-pointer"
                  onClick={() => signIn("google", { callbackUrl: googleCallback })}
                >
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white shadow-2xs shrink-0">
                    <GoogleColorIcon className="h-[16px] w-[16px]" />
                  </span>
                  <span>Lanjutkan dengan Google</span>
                </Button>
              ) : otpStep === "request" ? (
                <form onSubmit={handleRequestOtp} className="space-y-3.5">
                  <div className="space-y-1.5">
                    <label htmlFor="otp-email" className="text-xs font-semibold text-[#111a14] block">
                      Email
                    </label>
                    <div className="relative">
                      <Mail size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#647269]" />
                      <Input
                        id="otp-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama@email.com"
                        className="pl-11 h-11 rounded-full bg-white border-[#dce4de]"
                      />
                    </div>
                  </div>
                  <Button
                    type="submit"
                    disabled={isSending}
                    className="w-full h-[50px] rounded-full bg-[#0e3824] hover:bg-[#174830] text-white font-bold text-sm gap-2 shadow-[0_6px_16px_rgba(14,56,36,0.18)] cursor-pointer"
                  >
                    {isSending ? <Loader2 size={16} className="animate-spin" /> : <Mail size={16} />}
                    <span>{isSending ? "Mengirim..." : "Kirim Kode OTP"}</span>
                  </Button>
                  <button
                    type="button"
                    onClick={() => {
                      if (email.trim()) setOtpStep("verify");
                    }}
                    className="w-full text-xs font-semibold text-[#0e3824] hover:underline cursor-pointer"
                  >
                    Sudah punya kode?
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                  <div className="space-y-1.5">
                    <label htmlFor="otp-email-readonly" className="text-xs font-semibold text-[#111a14] block">
                      Email
                    </label>
                    <Input
                      id="otp-email-readonly"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="h-10 rounded-full border-[#dce4de] bg-[#f4f7f3] px-4"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="otp-code" className="text-xs font-semibold text-[#111a14] block">
                      Kode OTP
                    </label>
                    <div className="relative">
                      <KeyRound size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#647269]" />
                      <Input
                        id="otp-code"
                        type="text"
                        inputMode="numeric"
                        pattern="\d{6}"
                        maxLength={6}
                        required
                        value={code}
                        onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        placeholder="123456"
                        className="pl-11 h-11 rounded-full bg-white border-[#dce4de] tracking-[0.25em] font-bold text-center tabular-nums"
                      />
                    </div>
                  </div>
                  <Button
                    type="submit"
                    disabled={isVerifying || code.length !== 6}
                    className="w-full h-[50px] rounded-full bg-[#0e3824] hover:bg-[#174830] text-white font-bold text-sm gap-2 shadow-[0_6px_16px_rgba(14,56,36,0.18)] cursor-pointer"
                  >
                    {isVerifying ? <Loader2 size={16} className="animate-spin" /> : <KeyRound size={16} />}
                    <span>{isVerifying ? "Memverifikasi..." : "Verifikasi & Masuk"}</span>
                  </Button>
                  <button
                    type="button"
                    onClick={() => {
                      setOtpStep("request");
                      setCode("");
                    }}
                    className="w-full text-xs font-semibold text-[#4f5c54] hover:text-[#0e3824] cursor-pointer"
                  >
                    Kirim ulang atau ganti email
                  </button>
                </form>
              )}

              {/* Pemisah "atau" */}
              <div className="flex items-center gap-3 text-xs text-[#7c8980]">
                <span className="h-px flex-1 bg-[#e3e9e4]" />
                <span>atau</span>
                <span className="h-px flex-1 bg-[#e3e9e4]" />
              </div>

              {/* Ajakan Daftar */}
              <div className="rounded-2xl bg-[#f1f4f2] py-3.5 px-4 text-center text-[13.5px] text-[#4f5c54]">
                Belum punya akun?{" "}
                <Link
                  href="/daftar"
                  className="inline-flex items-center gap-1 font-bold text-[#0e3824] hover:underline"
                >
                  <span>Daftar gratis</span>
                  <ArrowRight size={14} />
                </Link>
              </div>

              {/* Lencana Keamanan */}
              <div className="flex items-center justify-center gap-2 text-[12.5px] text-[#5e6b62] pt-0.5">
                <ShieldCheckBadgeIcon />
                <span>Data Anda aman bersama kami</span>
              </div>
            </div>
          </div>
        </div>

        <div className="text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#647269] hover:text-[#0e3824] transition-colors"
          >
            <ArrowLeft size={13} />
            <span>Kembali ke beranda</span>
          </Link>
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#f4f7f3] flex items-center justify-center text-sm text-[#4f5c54]">
          Memuat halaman masuk...
        </main>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
