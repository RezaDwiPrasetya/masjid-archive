"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { signIn } from "next-auth/react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  LogIn,
  Mail,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface InviteAcceptClientProps {
  token: string;
  authenticated: boolean;
  userEmail?: string | null;
  invite: {
    mosqueName: string;
    city: string | null;
    role: string;
    email: string | null;
    usable: boolean;
    unavailableReason: string | null;
  } | null;
}

export function InviteAcceptClient({
  token,
  authenticated,
  userEmail,
  invite,
}: InviteAcceptClientProps) {
  const [isAccepting, setIsAccepting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const callbackPath = `/undang/${encodeURIComponent(token)}`;
  const roleLabel = invite?.role === "ADMIN" ? "Admin DKM" : "Bendahara";

  const handleAccept = async () => {
    setIsAccepting(true);
    setError(null);
    try {
      const res = await fetch(`/api/workspaces/invites/${encodeURIComponent(token)}`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal menerima undangan.");
        return;
      }
      // Segarkan cookie JWT NextAuth via GET /api/auth/session agar role pengurus baru langsung terbaca proxy.ts
      try {
        await fetch("/api/auth/session", {
          cache: "no-store",
          credentials: "same-origin",
        });
      } catch {
        // Lanjutkan navigasi bila refresh sesi sementara gagal
      }
      window.location.href = "/dashboard";
    } catch {
      setError("Terjadi gangguan koneksi. Silakan coba lagi.");
    } finally {
      setIsAccepting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#f8faf6] flex flex-col items-center justify-center px-4 py-12 font-sans">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <Link href="/" className="flex items-center gap-2.5">
            <Image
              src="/favicon.svg"
              alt="Logo Masjid Archive"
              width={40}
              height={40}
              priority
              className="h-10 w-10"
            />
            <span className="text-lg font-extrabold tracking-tight text-[#111a14]">
              Masjid Archive
            </span>
          </Link>
        </div>

        <div className="rounded-3xl border border-[#d0dbd2] bg-white p-7 sm:p-8 shadow-xs space-y-5 text-center">
          {!invite ? (
            <>
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-700 border border-rose-200">
                <AlertCircle size={28} />
              </div>
              <h1 className="text-xl font-extrabold text-[#111a14]">
                Undangan Tidak Ditemukan
              </h1>
              <p className="text-sm text-[#404c44]">
                Tautan undangan tidak valid atau sudah dihapus oleh pengurus masjid.
              </p>
              <Link
                href="/"
                className="inline-flex items-center justify-center h-10 px-5 rounded-xl bg-[#0e3824] text-white text-sm font-bold"
              >
                Kembali ke Beranda
              </Link>
            </>
          ) : !invite.usable ? (
            <>
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-800 border border-amber-200">
                <AlertCircle size={28} />
              </div>
              <h1 className="text-xl font-extrabold text-[#111a14]">
                Undangan Tidak Dapat Dipakai
              </h1>
              <p className="text-sm text-[#404c44]">
                {invite.unavailableReason || "Tautan ini sudah tidak berlaku."}
              </p>
              <Link
                href="/"
                className="inline-flex items-center justify-center h-10 px-5 rounded-xl bg-[#0e3824] text-white text-sm font-bold"
              >
                Kembali ke Beranda
              </Link>
            </>
          ) : (
            <>
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#edf2eb] text-[#0e3824] border border-[#d0dbd2]">
                <UserPlus size={28} />
              </div>
              <div className="space-y-1.5">
                <h1 className="text-2xl font-extrabold tracking-tight text-[#111a14]">
                  Undangan Pengurus DKM
                </h1>
                <p className="text-sm text-[#404c44] leading-relaxed">
                  Anda diundang bergabung sebagai <strong>{roleLabel}</strong> di{" "}
                  <strong>{invite.mosqueName}</strong>
                  {invite.city ? ` (${invite.city})` : ""}.
                </p>
                {invite.email && (
                  <p className="text-xs text-[#404c44] bg-[#edf2eb] rounded-lg px-3 py-1.5 inline-block mt-1">
                    Khusus email: <strong>{invite.email}</strong>
                  </p>
                )}
              </div>

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 flex items-start gap-2 text-left">
                  <AlertCircle size={15} className="text-rose-700 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {!authenticated ? (
                <div className="space-y-3 pt-1">
                  <p className="text-xs text-[#404c44]">
                    Masuk terlebih dahulu untuk menerima undangan ini.
                  </p>
                  <Button
                    className="w-full h-11 rounded-xl bg-[#0e3824] hover:bg-[#1b4d36] text-white font-bold text-sm gap-2 cursor-pointer"
                    onClick={() => signIn("google", { callbackUrl: callbackPath })}
                  >
                    <LogIn size={16} />
                    <span>Masuk dengan Google</span>
                  </Button>
                  <Link
                    href={`/login?mode=otp&callbackUrl=${encodeURIComponent(callbackPath)}`}
                    className="w-full inline-flex items-center justify-center gap-2 h-11 rounded-xl border border-[#d0dbd2] bg-white hover:bg-[#edf2eb] text-[#111a14] font-semibold text-sm"
                  >
                    <Mail size={16} className="text-[#0e3824]" />
                    <span>Masuk dengan Email OTP</span>
                  </Link>
                </div>
              ) : (
                <div className="space-y-3 pt-1">
                  <div className="rounded-xl bg-[#f8faf6] border border-[#d0dbd2] p-3 text-xs text-[#404c44] flex items-center justify-center gap-2">
                    <ShieldCheck size={14} className="text-[#0e3824]" />
                    <span>Masuk sebagai {userEmail}</span>
                  </div>
                  <Button
                    disabled={isAccepting}
                    onClick={handleAccept}
                    className="w-full h-11 rounded-xl bg-[#0e3824] hover:bg-[#1b4d36] text-white font-bold text-sm gap-2 cursor-pointer"
                  >
                    {isAccepting ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <CheckCircle2 size={16} />
                    )}
                    <span>
                      {isAccepting ? "Memproses..." : `Gabung sebagai ${roleLabel}`}
                    </span>
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}
