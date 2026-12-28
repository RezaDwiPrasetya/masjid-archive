"use client";

import { signIn, useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  HeartHandshake,
  KeyRound,
  Loader2,
  LogIn,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isStaff } from "@/lib/auth-guard";

function LoginContent() {
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl");
  const initialEmail = searchParams.get("email") || "";
  const initialMode = searchParams.get("mode") === "otp" ? "otp" : "google";
  const { data: session, status } = useSession();
  const router = useRouter();

  const [mode, setMode] = useState<"google" | "otp">(initialMode);
  const [email, setEmail] = useState(initialEmail);
  const [otpStep, setOtpStep] = useState<"request" | "verify">(
    initialEmail && initialMode === "otp" ? "request" : "request"
  );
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
    <main className="min-h-screen bg-[#f8faf6] flex flex-col items-center justify-center px-4 py-10 sm:py-16 font-sans">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <Link href="/" className="flex items-center gap-2.5 group">
            <Image
              src="/favicon.svg"
              alt="Logo Masjid Archive"
              width={44}
              height={44}
              priority
              className="h-11 w-11 shrink-0"
            />
            <div className="text-left">
              <div className="text-lg font-extrabold tracking-tight text-[#111a14] leading-tight">
                Masjid Archive
              </div>
              <div className="text-xs text-[#404c44]">
                Masuk Pengurus DKM
              </div>
            </div>
          </Link>
        </div>

        <div className="rounded-3xl border border-[#d0dbd2] bg-white p-7 sm:p-8 shadow-xs space-y-6">
          <div className="text-center space-y-2">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#edf2eb] text-[#0e3824] border border-[#d0dbd2]">
              <ShieldCheck className="h-7 w-7" />
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#111a14]">
              Masuk ke Ruang Pengurus
            </h1>
            <p className="text-xs sm:text-sm text-[#404c44] leading-relaxed">
              Pilih akun Google atau kode OTP lewat email. Sesi bertahan 30 hari agar Anda tidak perlu masuk ulang setiap Jumat.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#edf2eb] p-1 border border-[#d0dbd2]">
            <button
              type="button"
              onClick={() => {
                setMode("google");
                setFeedback(null);
              }}
              className={`h-9 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                mode === "google"
                  ? "bg-white text-[#0e3824] shadow-2xs"
                  : "text-[#404c44] hover:text-[#111a14]"
              }`}
            >
              Akun Google
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("otp");
                setFeedback(null);
              }}
              className={`h-9 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                mode === "otp"
                  ? "bg-white text-[#0e3824] shadow-2xs"
                  : "text-[#404c44] hover:text-[#111a14]"
              }`}
            >
              Email OTP
            </button>
          </div>

          {feedback && (
            <div
              className={`rounded-xl border p-3 text-xs flex items-start gap-2 ${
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

          {mode === "google" ? (
            <div className="space-y-4">
              <Button
                size="lg"
                className="w-full rounded-xl gap-2 font-bold text-sm bg-[#0e3824] hover:bg-[#1b4d36] text-white h-11 cursor-pointer"
                onClick={() => signIn("google", { callbackUrl: googleCallback })}
              >
                <LogIn className="h-4 w-4" />
                <span>Lanjutkan dengan Google</span>
              </Button>
              <p className="text-[11px] text-center text-[#404c44]">
                Tidak memakai Gmail? Pilih tab <strong>Email OTP</strong> di atas untuk masuk dengan alamat email apa saja.
              </p>
            </div>
          ) : otpStep === "request" ? (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="otp-email" className="text-xs font-semibold text-[#111a14] block">
                  Alamat email pengurus
                </label>
                <div className="relative">
                  <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#404c44]" />
                  <Input
                    id="otp-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="bendahara@masjid-anda.id"
                    className="pl-10 h-11 rounded-xl border-[#d0dbd2]"
                  />
                </div>
              </div>
              <Button
                type="submit"
                disabled={isSending}
                className="w-full h-11 rounded-xl bg-[#0e3824] hover:bg-[#1b4d36] text-white font-bold text-sm gap-2 cursor-pointer"
              >
                {isSending ? <Loader2 size={16} className="animate-spin" /> : <Mail size={16} />}
                <span>{isSending ? "Mengirim kode..." : "Kirim Kode OTP"}</span>
              </Button>
              <button
                type="button"
                onClick={() => {
                  if (email.trim()) setOtpStep("verify");
                }}
                className="w-full text-xs font-semibold text-[#0e3824] hover:underline cursor-pointer"
              >
                Sudah punya kode 6 digit? Masukkan di sini
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="otp-email-readonly" className="text-xs font-semibold text-[#111a14] block">
                  Email tujuan
                </label>
                <Input
                  id="otp-email-readonly"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-10 rounded-xl border-[#d0dbd2] bg-[#f8faf6]"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="otp-code" className="text-xs font-semibold text-[#111a14] block">
                  Kode OTP 6 digit
                </label>
                <div className="relative">
                  <KeyRound size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#404c44]" />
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
                    className="pl-10 h-11 rounded-xl border-[#d0dbd2] tracking-[0.25em] font-bold text-center tabular-nums"
                  />
                </div>
              </div>
              <Button
                type="submit"
                disabled={isVerifying || code.length !== 6}
                className="w-full h-11 rounded-xl bg-[#0e3824] hover:bg-[#1b4d36] text-white font-bold text-sm gap-2 cursor-pointer"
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
                className="w-full text-xs font-semibold text-[#404c44] hover:text-[#0e3824] cursor-pointer"
              >
                Kirim ulang atau ganti email
              </button>
            </form>
          )}

          <div className="pt-4 border-t border-[#edf2eb] space-y-2.5 text-center">
            <p className="text-xs text-[#404c44]">
              Belum mendaftarkan masjid Anda?{" "}
              <Link href="/daftar" className="font-bold text-[#0e3824] hover:underline">
                Daftar gratis di sini
              </Link>
            </p>
            <div className="flex items-center justify-center gap-2 text-[11px] text-[#404c44]">
              <HeartHandshake className="h-3.5 w-3.5 text-[#0e3824] shrink-0" />
              <span>Jemaah dapat membaca laporan masjid tanpa perlu masuk.</span>
            </div>
          </div>
        </div>

        <div className="text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#404c44] hover:text-[#0e3824]"
          >
            <ArrowLeft size={14} />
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
        <main className="min-h-screen bg-[#f8faf6] flex items-center justify-center text-sm text-[#404c44]">
          Memuat halaman masuk...
        </main>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
