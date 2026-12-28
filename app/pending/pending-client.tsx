"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  ArrowRight,
  Building2,
  Clock,
  Link2,
  LogOut,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface PendingClientProps {
  user: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
}

function extractInviteToken(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/\/undang\/([A-Za-z0-9_-]+)/);
  if (match?.[1]) return match[1];
  if (/^[A-Za-z0-9_-]{16,}$/.test(trimmed)) return trimmed;
  return null;
}

export function PendingClient({ user }: PendingClientProps) {
  const router = useRouter();
  const [inviteInput, setInviteInput] = React.useState("");
  const [inviteError, setInviteError] = React.useState<string | null>(null);

  const handleOpenInvite = (e: React.FormEvent) => {
    e.preventDefault();
    const token = extractInviteToken(inviteInput);
    if (!token) {
      setInviteError(
        "Masukkan tautan undangan lengkap (mengandung /undang/...) atau kode token dari pengurus masjid Anda."
      );
      return;
    }
    setInviteError(null);
    router.push(`/undang/${encodeURIComponent(token)}`);
  };

  return (
    <main className="min-h-screen bg-[#f8faf6] flex flex-col items-center justify-center p-4 sm:p-6 md:p-8 font-sans">
      <div className="w-full max-w-xl mx-auto space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <Link href="/" className="flex items-center gap-3">
            <Image
              src="/favicon.svg"
              alt="Logo Masjid Archive"
              width={44}
              height={44}
              priority
              className="h-11 w-11 select-none"
            />
            <div className="text-left">
              <h1 className="text-lg font-extrabold text-[#111a14] tracking-tight leading-tight">
                Masjid Archive
              </h1>
              <p className="text-xs text-[#404c44]">
                Platform Transparansi &amp; Arsip Kas Masjid
              </p>
            </div>
          </Link>
        </div>

        <div className="rounded-3xl border border-[#d0dbd2] bg-white shadow-xs overflow-hidden">
          <div className="px-6 py-5 border-b border-[#edf2eb] bg-[#f8faf6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 flex items-center justify-center shrink-0">
                <Clock className="h-4.5 w-4.5" />
              </div>
              <div>
                <span className="text-[11px] text-[#404c44] block">Status akun</span>
                <span className="text-sm font-bold text-[#111a14]">
                  Belum tergabung di masjid mana pun
                </span>
              </div>
            </div>
            <Badge variant="warning" size="sm" className="self-start sm:self-auto font-semibold">
              Perlu Langkah Berikutnya
            </Badge>
          </div>

          <div className="px-6 py-5 border-b border-[#edf2eb] bg-white flex items-center gap-3.5">
            {user.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.image}
                alt={user.name ?? "Avatar"}
                className="h-11 w-11 rounded-full border border-[#d0dbd2] object-cover shrink-0"
              />
            ) : (
              <div className="h-11 w-11 rounded-full bg-[#edf2eb] border border-[#d0dbd2] text-[#0e3824] flex items-center justify-center font-bold text-base shrink-0">
                {user.name?.charAt(0) ?? "U"}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-bold text-[#111a14] truncate">
                {user.name || "Pengguna Masjid Archive"}
              </h2>
              <p className="text-xs text-[#404c44] truncate">
                {user.email || "Email tidak tersedia"}
              </p>
            </div>
          </div>

          <div className="p-6 space-y-5">
            <p className="text-sm text-[#404c44] leading-relaxed">
              Akun Anda berhasil masuk, namun belum terhubung ke ruang kerja DKM mana pun. Pilih salah satu langkah berikut untuk mulai menggunakan Masjid Archive.
            </p>

            {/* Pilihan 1: Daftarkan Masjid Sendiri */}
            <div className="rounded-2xl bg-[#0e3824] text-white p-5 space-y-3">
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <Building2 size={20} className="text-[#c2eed0]" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold">Daftarkan masjid Anda</h3>
                  <p className="text-xs text-[#c2eed0]/90 leading-relaxed">
                    Mulai gratis dengan paket Starter. Langsung dapatkan dashboard bendahara dan tautan portal transparansi jemaah.
                  </p>
                </div>
              </div>
              <Link href="/daftar" className="block">
                <Button className="w-full h-10 rounded-xl bg-white hover:bg-[#edf2eb] text-[#0e3824] font-bold text-sm gap-2 cursor-pointer">
                  <span>Buat Portal Masjid Gratis</span>
                  <ArrowRight size={15} />
                </Button>
              </Link>
            </div>

            {/* Pilihan 2: Masukkan Link Undangan */}
            <form
              onSubmit={handleOpenInvite}
              className="rounded-2xl border border-[#d0dbd2] bg-[#f8faf6] p-5 space-y-3"
            >
              <div className="flex items-start gap-2.5">
                <Link2 size={18} className="text-[#0e3824] shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-[#111a14]">
                    Punya tautan undangan dari pengurus?
                  </h3>
                  <p className="text-xs text-[#404c44] mt-0.5">
                    Tempel tautan WhatsApp dari Admin DKM Anda di bawah ini untuk langsung bergabung.
                  </p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  value={inviteInput}
                  onChange={(e) => setInviteInput(e.target.value)}
                  placeholder="https://.../undang/abc123..."
                  className="bg-white rounded-xl h-10 border-[#d0dbd2]"
                />
                <Button
                  type="submit"
                  variant="outline"
                  className="h-10 rounded-xl border-[#0e3824] text-[#0e3824] hover:bg-[#edf2eb] font-bold text-xs shrink-0 px-4 cursor-pointer"
                >
                  Buka Undangan
                </Button>
              </div>
              {inviteError && <p className="text-xs text-rose-700">{inviteError}</p>}
            </form>

            {/* Pilihan 3: Jelajahi Demo */}
            <Link
              href="/m/masjid-demo"
              className="flex items-center justify-between gap-3 rounded-xl border border-[#d0dbd2] bg-white hover:bg-[#edf2eb] px-4 py-3 text-xs font-semibold text-[#111a14] transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <Sparkles size={15} className="text-[#b8860b]" />
                <span>Lihat contoh portal transparansi masjid demo</span>
              </span>
              <ArrowRight size={14} className="text-[#0e3824]" />
            </Link>
          </div>

          <div className="px-6 py-4 bg-[#f8faf6] border-t border-[#edf2eb] flex flex-col sm:flex-row items-center justify-between gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => signOut({ callbackUrl: "/" })}
              className="w-full sm:w-auto text-[#404c44] hover:text-rose-700 rounded-xl border-[#d0dbd2] gap-1.5 font-semibold cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>Keluar dari Akun</span>
            </Button>
            <Link href="/" className="text-xs font-semibold text-[#0e3824] hover:underline">
              Kembali ke halaman depan
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
