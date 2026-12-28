"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { signIn } from "next-auth/react";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  LogIn,
  Mail,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface OnboardingClientProps {
  authenticated: boolean;
  userName?: string | null;
  userEmail?: string | null;
}

function slugifyName(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50);
}

export function OnboardingClient({
  authenticated,
  userName,
  userEmail,
}: OnboardingClientProps) {
  const [name, setName] = React.useState("");
  const [slug, setSlug] = React.useState("");
  const [slugEdited, setSlugEdited] = React.useState(false);
  const [city, setCity] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [chairpersonName, setChairpersonName] = React.useState(userName ?? "");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [created, setCreated] = React.useState<{
    name: string;
    slug: string;
    portalPath: string;
  } | null>(null);

  const handleNameChange = (value: string) => {
    setName(value);
    if (!slugEdited) {
      setSlug(slugifyName(value));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          slug: slug.trim().toLowerCase(),
          city: city.trim() || null,
          address: address.trim() || null,
          chairpersonName: chairpersonName.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal mendaftarkan masjid. Periksa kembali isian Anda.");
        return;
      }
      setCreated(json.workspace);
    } catch {
      setError("Terjadi gangguan koneksi. Silakan coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#f8faf6] flex flex-col items-center justify-center px-4 py-10 sm:py-16 font-sans">
      <div className="w-full max-w-xl space-y-6">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <Image
              src="/favicon.svg"
              alt="Logo Masjid Archive"
              width={40}
              height={40}
              priority
              className="h-10 w-10 shrink-0"
            />
            <div>
              <div className="text-base font-extrabold tracking-tight text-[#111a14] leading-tight">
                Masjid Archive
              </div>
              <div className="text-[11px] text-[#404c44]">
                Pendaftaran Masjid Baru
              </div>
            </div>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#404c44] hover:text-[#0e3824]"
          >
            <ArrowLeft size={14} />
            <span>Beranda</span>
          </Link>
        </div>

        {created ? (
          <div className="rounded-3xl bg-white border border-[#d0dbd2] p-7 sm:p-8 shadow-xs space-y-6 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#edf2eb] text-[#0e3824] border border-[#d0dbd2]">
              <CheckCircle2 size={32} />
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-extrabold tracking-tight text-[#111a14]">
                {created.name} Siap Digunakan
              </h1>
              <p className="text-sm text-[#404c44] leading-relaxed">
                Paket Starter aktif otomatis tanpa biaya. Anda kini tercatat sebagai Owner dan dapat langsung mengunggah foto buku kas Jumat pertama.
              </p>
            </div>
            <div className="rounded-2xl bg-[#f8faf6] border border-[#d0dbd2] p-4 text-left space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#404c44]">
                <Globe size={14} className="text-[#0e3824]" />
                <span>Alamat portal publik jemaah</span>
              </div>
              <div className="text-sm font-bold text-[#0e3824] break-all">
                {created.portalPath}
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button
                className="h-11 px-6 rounded-xl bg-[#0e3824] hover:bg-[#1b4d36] text-white font-bold text-sm cursor-pointer"
                onClick={() => {
                  window.location.href = "/dashboard";
                }}
              >
                Buka Dashboard Pengurus
              </Button>
              <Link
                href={created.portalPath}
                target="_blank"
                className="inline-flex items-center justify-center gap-1.5 h-11 px-5 rounded-xl border border-[#d0dbd2] bg-white hover:bg-[#edf2eb] text-sm font-semibold text-[#111a14]"
              >
                <span>Lihat Portal Publik</span>
                <ExternalLink size={14} />
              </Link>
            </div>
          </div>
        ) : !authenticated ? (
          <div className="rounded-3xl bg-white border border-[#d0dbd2] p-7 sm:p-8 shadow-xs space-y-6">
            <div className="rounded-2xl bg-[#0e3824] text-white p-6 space-y-2">
              <h1 className="text-2xl font-extrabold tracking-tight">
                Mulai Transparansi Kas dalam 5 Menit
              </h1>
              <p className="text-sm text-[#c2eed0] leading-relaxed">
                Masuk terlebih dahulu agar sistem dapat menetapkan akun Anda sebagai Owner masjid yang baru didaftarkan.
              </p>
            </div>

            <div className="space-y-3">
              <Button
                size="lg"
                className="w-full h-11 rounded-xl bg-[#0e3824] hover:bg-[#1b4d36] text-white font-bold text-sm gap-2 cursor-pointer"
                onClick={() => signIn("google", { callbackUrl: "/daftar" })}
              >
                <LogIn size={16} />
                <span>Daftar dengan Google</span>
              </Button>
              <Link
                href="/login?mode=otp&callbackUrl=/daftar"
                className="w-full inline-flex items-center justify-center gap-2 h-11 rounded-xl border border-[#d0dbd2] bg-white hover:bg-[#edf2eb] text-[#111a14] font-semibold text-sm transition-colors"
              >
                <Mail size={16} className="text-[#0e3824]" />
                <span>Daftar dengan Email OTP</span>
              </Link>
            </div>

            <p className="text-xs text-center text-[#404c44]">
              Paket Starter gratis tanpa kartu kredit: 2 pengurus, 4 kali ekstraksi AI, dan portal publik siap bagikan.
            </p>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="rounded-3xl bg-white border border-[#d0dbd2] p-7 sm:p-8 shadow-xs space-y-6"
          >
            <div className="rounded-2xl bg-[#0e3824] text-white p-5 sm:p-6 space-y-1.5">
              <div className="flex items-center gap-2 text-xs text-[#c2eed0] font-semibold">
                <Building2 size={15} />
                <span>Langkah Terakhir (Paket Starter Gratis)</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Daftarkan Profil Masjid Anda
              </h1>
              <p className="text-xs text-[#c2eed0]/90">
                Masuk sebagai {userEmail || userName}. Anda dapat mengubah detail kop surat dan rekening kapan saja di menu Pengaturan.
              </p>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 flex items-start gap-2">
                <AlertCircle size={15} className="text-rose-700 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="m-name" className="text-xs font-semibold text-[#111a14]">
                  Nama masjid <span className="text-rose-600">*</span>
                </label>
                <Input
                  id="m-name"
                  required
                  minLength={3}
                  maxLength={100}
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="Contoh: Masjid Al-Ikhlas"
                  className="h-11 rounded-xl border-[#d0dbd2]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="m-slug" className="text-xs font-semibold text-[#111a14]">
                  Alamat tautan portal publik <span className="text-rose-600">*</span>
                </label>
                <div className="flex items-center rounded-xl border border-[#d0dbd2] overflow-hidden focus-within:ring-2 focus-within:ring-[#0e3824]/20 focus-within:border-[#0e3824]">
                  <span className="h-11 px-3 bg-[#edf2eb] border-r border-[#d0dbd2] text-xs font-semibold text-[#404c44] flex items-center">
                    /m/
                  </span>
                  <input
                    id="m-slug"
                    required
                    value={slug}
                    onChange={(e) => {
                      setSlugEdited(true);
                      setSlug(
                        e.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9-]/g, "")
                          .slice(0, 50)
                      );
                    }}
                    placeholder="masjid-al-ikhlas"
                    className="w-full h-11 px-3 text-sm bg-white text-[#111a14] outline-none"
                  />
                </div>
                <p className="text-[11px] text-[#404c44]">
                  Gunakan huruf kecil, angka, dan tanda hubung tunggal. Tautan ini dibagikan ke jemaah.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="m-city" className="text-xs font-semibold text-[#111a14]">
                    Kota atau kabupaten
                  </label>
                  <Input
                    id="m-city"
                    maxLength={80}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Subang"
                    className="h-10 rounded-xl border-[#d0dbd2]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="m-chair" className="text-xs font-semibold text-[#111a14]">
                    Nama ketua DKM
                  </label>
                  <Input
                    id="m-chair"
                    maxLength={100}
                    value={chairpersonName}
                    onChange={(e) => setChairpersonName(e.target.value)}
                    placeholder="H. Ahmad Fulan"
                    className="h-10 rounded-xl border-[#d0dbd2]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="m-address" className="text-xs font-semibold text-[#111a14]">
                  Alamat singkat
                </label>
                <Input
                  id="m-address"
                  maxLength={240}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Jl. Merdeka No. 12, Kec. Cibogo"
                  className="h-10 rounded-xl border-[#d0dbd2]"
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-11 rounded-xl bg-[#0e3824] hover:bg-[#1b4d36] text-white font-bold text-sm gap-2 cursor-pointer"
            >
              {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <Building2 size={16} />}
              <span>{isSubmitting ? "Membuat workspace..." : "Buat Portal Masjid Gratis"}</span>
            </Button>
          </form>
        )}
      </div>
    </main>
  );
}
