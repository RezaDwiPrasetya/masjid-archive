"use client";

import * as React from "react";
import Link from "next/link";
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  ImagePlus,
  Landmark,
  Loader2,
  Plus,
  QrCode,
  Save,
  ShieldCheck,
  Trash2,
  AlertTriangle,
  Download,
} from "lucide-react";
import { PageShell } from "@/components/page-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import type { WorkspaceBankAccount } from "@/lib/workspace-profile";

export interface WorkspaceSettingsData {
  id: string;
  slug: string;
  name: string;
  legalTitle: string | null;
  address: string | null;
  city: string | null;
  chairpersonName: string | null;
  logoUrl: string | null;
  bankAccounts: WorkspaceBankAccount[];
  qrisImageUrl: string | null;
  showDonorNamesPublicly: boolean;
  isPublicPortalEnabled: boolean;
  isDemo: boolean;
  status: string;
}

interface WorkspaceSettingsClientProps {
  initialWorkspace: WorkspaceSettingsData;
  hasProAccess: boolean;
  planCode: string;
  role: string;
}

function emptyBankAccount(): WorkspaceBankAccount {
  return {
    bankName: "",
    accountNumber: "",
    accountHolder: "",
    category: "",
    description: "",
  };
}

export function WorkspaceSettingsClient({
  initialWorkspace,
  hasProAccess,
  planCode,
  role,
}: WorkspaceSettingsClientProps) {
  const [name, setName] = React.useState(initialWorkspace.name);
  const [slug, setSlug] = React.useState(initialWorkspace.slug);
  const [legalTitle, setLegalTitle] = React.useState(initialWorkspace.legalTitle ?? "");
  const [address, setAddress] = React.useState(initialWorkspace.address ?? "");
  const [city, setCity] = React.useState(initialWorkspace.city ?? "");
  const [chairpersonName, setChairpersonName] = React.useState(
    initialWorkspace.chairpersonName ?? ""
  );
  const [bankAccounts, setBankAccounts] = React.useState<WorkspaceBankAccount[]>(
    initialWorkspace.bankAccounts.length > 0 ? initialWorkspace.bankAccounts : []
  );
  const [logoUrl, setLogoUrl] = React.useState<string | null>(initialWorkspace.logoUrl);
  const [qrisImageUrl, setQrisImageUrl] = React.useState<string | null>(
    initialWorkspace.qrisImageUrl
  );
  const [showDonorNamesPublicly, setShowDonorNamesPublicly] = React.useState(
    initialWorkspace.showDonorNamesPublicly
  );
  const [isPublicPortalEnabled, setIsPublicPortalEnabled] = React.useState(
    initialWorkspace.isPublicPortalEnabled
  );
  const [savedSlug, setSavedSlug] = React.useState(initialWorkspace.slug);

  const [isSaving, setIsSaving] = React.useState(false);
  const [uploadingKind, setUploadingKind] = React.useState<"logo" | "qris" | null>(null);
  const [copiedUrl, setCopiedUrl] = React.useState(false);
  const [confirmDeleteSlug, setConfirmDeleteSlug] = React.useState("");
  const [deleteReason, setDeleteReason] = React.useState("");
  const [isSubmittingDelete, setIsSubmittingDelete] = React.useState(false);
  const [deleteSubmitted, setDeleteSubmitted] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const portalPath = `/m/${savedSlug}`;

  const handleCopyPortalLink = async () => {
    const fullUrl =
      typeof window !== "undefined" ? `${window.location.origin}${portalPath}` : portalPath;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setFeedback({
        type: "error",
        message: "Gagal menyalin tautan otomatis. Silakan salin manual dari bilah alamat.",
      });
    }
  };

  const handleBankChange = (
    index: number,
    field: keyof WorkspaceBankAccount,
    value: string
  ) => {
    setBankAccounts((prev) =>
      prev.map((acc, i) => (i === index ? { ...acc, [field]: value } : acc))
    );
  };

  const handleAddBankAccount = () => {
    if (bankAccounts.length >= 5) return;
    setBankAccounts((prev) => [...prev, emptyBankAccount()]);
  };

  const handleRemoveBankAccount = (index: number) => {
    setBankAccounts((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUploadMedia = async (kind: "logo" | "qris", file: File | null) => {
    if (!file) return;
    setUploadingKind(kind);
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.append("kind", kind);
      formData.append("file", file);

      const res = await fetch("/api/workspaces/current/media", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: json.error || `Gagal mengunggah ${kind.toUpperCase()}.`,
        });
        return;
      }

      if (kind === "logo") {
        setLogoUrl(json.url);
      } else {
        setQrisImageUrl(json.url);
      }
      setFeedback({
        type: "success",
        message:
          kind === "logo"
            ? "Logo masjid berhasil diperbarui dan langsung tampil di profil."
            : "Gambar QRIS resmi berhasil diperbarui dan tampil di portal publik.",
      });
    } catch {
      setFeedback({
        type: "error",
        message: "Terjadi kesalahan jaringan saat mengunggah berkas.",
      });
    } finally {
      setUploadingKind(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setFeedback(null);

    const cleanedBanks = bankAccounts.filter(
      (b) => b.bankName.trim() && b.accountNumber.trim() && b.accountHolder.trim()
    );

    try {
      const payload: Record<string, unknown> = {
        name: name.trim(),
        slug: slug.trim().toLowerCase(),
        legalTitle: legalTitle.trim() || null,
        address: address.trim() || null,
        city: city.trim() || null,
        chairpersonName: chairpersonName.trim() || null,
        bankAccounts: cleanedBanks,
        isPublicPortalEnabled,
      };

      if (hasProAccess || showDonorNamesPublicly === initialWorkspace.showDonorNamesPublicly) {
        payload.showDonorNamesPublicly = showDonorNamesPublicly;
      }

      const res = await fetch("/api/workspaces/current", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();

      if (!res.ok) {
        setFeedback({
          type: "error",
          message: json.error || "Gagal menyimpan pengaturan masjid.",
        });
        return;
      }

      const updated = json.workspace as WorkspaceSettingsData;
      setName(updated.name);
      setSlug(updated.slug);
      setSavedSlug(updated.slug);
      setLegalTitle(updated.legalTitle ?? "");
      setAddress(updated.address ?? "");
      setCity(updated.city ?? "");
      setChairpersonName(updated.chairpersonName ?? "");
      setBankAccounts(updated.bankAccounts);
      setShowDonorNamesPublicly(updated.showDonorNamesPublicly);
      setIsPublicPortalEnabled(updated.isPublicPortalEnabled);

      setFeedback({
        type: "success",
        message: "Pengaturan masjid berhasil disimpan dan diterapkan ke portal serta ekspor.",
      });
    } catch {
      setFeedback({
        type: "error",
        message: "Tidak dapat terhubung ke server. Periksa koneksi Anda.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleRequestDeletion = async () => {
    setIsSubmittingDelete(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/workspaces/current/deletion-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirmationSlug: confirmDeleteSlug.trim().toLowerCase(),
          reason: deleteReason.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: json.error || "Gagal mengajukan permintaan penghapusan.",
        });
        return;
      }
      setDeleteSubmitted(json.requestId);
      setConfirmDeleteSlug("");
      setDeleteReason("");
      setFeedback({
        type: "success",
        message: json.message || "Permintaan penghapusan berhasil dicatat.",
      });
    } catch {
      setFeedback({
        type: "error",
        message: "Gangguan koneksi saat mengirim permintaan penghapusan.",
      });
    } finally {
      setIsSubmittingDelete(false);
    }
  };

  return (
    <PageShell>
      <div className="space-y-6 sm:space-y-8">
        {/* Hero Header Card */}
        <div className="rounded-3xl bg-[#0e3824] text-white p-6 sm:p-8 lg:p-9 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge className="bg-white/15 text-emerald-100 border border-white/20 text-[10px] font-bold uppercase tracking-wider">
                  {hasProAccess ? `PRO (${planCode})` : "STARTER"}
                </Badge>
                <Badge className="bg-emerald-500/20 text-emerald-200 border border-emerald-400/20 text-[10px] font-bold uppercase tracking-wider">
                  {role}
                </Badge>
                {initialWorkspace.isDemo && (
                  <Badge className="bg-amber-400/20 text-amber-100 border border-amber-300/30 text-[10px] font-bold uppercase tracking-wider">
                    Tenant Demo
                  </Badge>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                Pengaturan Masjid &amp; Portal Publik
              </h1>
              <p className="text-xs sm:text-sm text-emerald-100/80 max-w-2xl leading-relaxed">
                Atur identitas kop laporan PDF/Excel, rekening resmi infaq, kode QRIS, dan privasi nama donatur untuk portal transparansi jemaah.
              </p>
            </div>

            <div className="rounded-2xl bg-[#144731]/80 border border-emerald-400/20 p-4 space-y-2.5 shrink-0 min-w-[260px]">
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-emerald-200">
                <Globe size={14} />
                <span>Tautan Portal Publik</span>
              </div>
              <div className="text-sm font-mono font-semibold text-white truncate">
                {portalPath}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={handleCopyPortalLink}
                  className="h-8 text-xs rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 gap-1.5"
                >
                  {copiedUrl ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedUrl ? "Tersalin" : "Salin Link"}</span>
                </Button>
                <Link
                  href={portalPath}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl bg-white text-[#0e3824] hover:bg-emerald-50 text-xs font-bold transition-colors"
                >
                  <span>Buka Portal</span>
                  <ExternalLink size={12} />
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`rounded-2xl border p-4 text-sm flex items-start gap-3 ${
              feedback.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                : "bg-rose-50 border-rose-200 text-rose-900"
            }`}
          >
            {feedback.type === "success" ? (
              <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle size={18} className="text-rose-600 shrink-0 mt-0.5" />
            )}
            <span className="font-medium">{feedback.message}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-6">
          {/* 1. Identitas & Kop Laporan */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-2xs space-y-5">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center justify-center shrink-0">
                <Building2 size={18} />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Identitas Masjid &amp; Kop Dokumen
                </h2>
                <p className="text-xs text-slate-500">
                  Digunakan otomatis pada header PDF/Excel, halaman cetak A4, dan portal jemaah.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="ws-name" className="text-xs font-semibold text-slate-700">
                  Nama Masjid <span className="text-rose-600">*</span>
                </label>
                <Input
                  id="ws-name"
                  required
                  minLength={3}
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Masjid Al-Ikhlas"
                  className="rounded-xl h-10"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="ws-slug" className="text-xs font-semibold text-slate-700">
                  Alamat URL (Slug Portal) <span className="text-rose-600">*</span>
                </label>
                <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 overflow-hidden focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/20">
                  <span className="px-3 text-xs font-mono text-slate-500 border-r border-slate-200 bg-slate-100 h-10 flex items-center">
                    /m/
                  </span>
                  <input
                    id="ws-slug"
                    required
                    value={slug}
                    onChange={(e) =>
                      setSlug(
                        e.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9-]/g, "")
                          .slice(0, 50)
                      )
                    }
                    placeholder="masjid-al-ikhlas"
                    className="w-full h-10 px-3 text-sm font-mono bg-white text-slate-900 outline-none"
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  Huruf kecil, angka, dan tanda hubung tunggal. Mengubah slug akan mengganti alamat tautan lama.
                </p>
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <label htmlFor="ws-legal" className="text-xs font-semibold text-slate-700">
                  Judul Resmi Kop Surat DKM
                </label>
                <Input
                  id="ws-legal"
                  maxLength={140}
                  value={legalTitle}
                  onChange={(e) => setLegalTitle(e.target.value)}
                  placeholder="DEWAN KEMAKMURAN MASJID (DKM) AL-IKHLAS"
                  className="rounded-xl h-10"
                />
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <label htmlFor="ws-address" className="text-xs font-semibold text-slate-700">
                  Alamat Lengkap Masjid
                </label>
                <Input
                  id="ws-address"
                  maxLength={240}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Jl. Merdeka No. 12, Kec. Cibogo, Subang"
                  className="rounded-xl h-10"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="ws-city" className="text-xs font-semibold text-slate-700">
                  Kota / Kabupaten (untuk titik tanda tangan)
                </label>
                <Input
                  id="ws-city"
                  maxLength={80}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Subang"
                  className="rounded-xl h-10"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="ws-chair" className="text-xs font-semibold text-slate-700">
                  Nama Ketua DKM
                </label>
                <Input
                  id="ws-chair"
                  maxLength={100}
                  value={chairpersonName}
                  onChange={(e) => setChairpersonName(e.target.value)}
                  placeholder="H. Ahmad Fulan"
                  className="rounded-xl h-10"
                />
              </div>
            </div>
          </section>

          {/* 2. Logo & QRIS Resmi */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-2xs space-y-5">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center justify-center shrink-0">
                <QrCode size={18} />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Logo Masjid &amp; QRIS Resmi
                </h2>
                <p className="text-xs text-slate-500">
                  Unggah berkas JPG, PNG, atau WebP. Gambar langsung tersimpan di ruang penyimpanan masjid Anda.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Upload Logo */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex items-center gap-4">
                <div className="h-20 w-20 rounded-xl border border-slate-200 bg-white flex items-center justify-center overflow-hidden shrink-0">
                  {logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={logoUrl}
                      alt="Logo Masjid"
                      className="h-full w-full object-contain p-1"
                    />
                  ) : (
                    <Building2 size={28} className="text-slate-300" />
                  )}
                </div>
                <div className="space-y-2 min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900">Logo DKM / Masjid</p>
                  <p className="text-xs text-slate-500">
                    Format persegi disarankan (PNG atau WebP).
                  </p>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-400 text-xs font-semibold text-slate-700 cursor-pointer transition-colors">
                    {uploadingKind === "logo" ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <ImagePlus size={13} />
                    )}
                    <span>{uploadingKind === "logo" ? "Mengunggah..." : "Unggah Logo"}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      disabled={uploadingKind !== null}
                      onChange={(e) => {
                        const file = e.target.files?.[0] ?? null;
                        void handleUploadMedia("logo", file);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
              </div>

              {/* Upload QRIS */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex items-center gap-4">
                <div className="h-20 w-20 rounded-xl border border-slate-200 bg-white flex items-center justify-center overflow-hidden shrink-0">
                  {qrisImageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={qrisImageUrl}
                      alt="QRIS Masjid"
                      className="h-full w-full object-contain p-1"
                    />
                  ) : (
                    <QrCode size={28} className="text-slate-300" />
                  )}
                </div>
                <div className="space-y-2 min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900">Gambar QRIS Resmi</p>
                  <p className="text-xs text-slate-500">
                    Ditampilkan di bagian Salurkan Infaq portal publik.
                  </p>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-400 text-xs font-semibold text-slate-700 cursor-pointer transition-colors">
                    {uploadingKind === "qris" ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <ImagePlus size={13} />
                    )}
                    <span>{uploadingKind === "qris" ? "Mengunggah..." : "Unggah QRIS"}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      disabled={uploadingKind !== null}
                      onChange={(e) => {
                        const file = e.target.files?.[0] ?? null;
                        void handleUploadMedia("qris", file);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>
          </section>

          {/* 3. Rekening Bank Resmi */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-2xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center justify-center shrink-0">
                  <Landmark size={18} />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Rekening Bank Resmi (Maksimal 5)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Ditampilkan pada bagian Salurkan Infaq di portal publik masjid Anda.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={bankAccounts.length >= 5}
                onClick={handleAddBankAccount}
                className="h-8 rounded-xl text-xs gap-1.5"
              >
                <Plus size={14} />
                <span>Tambah Rekening</span>
              </Button>
            </div>

            {bankAccounts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
                Belum ada rekening bank ditambahkan. Klik <strong>Tambah Rekening</strong> untuk menampilkan nomor rekening resmi di portal jemaah.
              </div>
            ) : (
              <div className="space-y-4">
                {bankAccounts.map((acc, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-900 uppercase tracking-wider">
                        Rekening #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveBankAccount(idx)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-800 cursor-pointer"
                      >
                        <Trash2 size={13} />
                        <span>Hapus</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <Input
                        value={acc.bankName}
                        onChange={(e) => handleBankChange(idx, "bankName", e.target.value)}
                        placeholder="Nama Bank (mis. BSI)"
                        className="bg-white rounded-xl h-9 text-xs"
                      />
                      <Input
                        value={acc.accountNumber}
                        onChange={(e) => handleBankChange(idx, "accountNumber", e.target.value)}
                        placeholder="Nomor Rekening"
                        className="bg-white rounded-xl h-9 text-xs font-mono"
                      />
                      <Input
                        value={acc.accountHolder}
                        onChange={(e) => handleBankChange(idx, "accountHolder", e.target.value)}
                        placeholder="Atas Nama (DKM ...)"
                        className="bg-white rounded-xl h-9 text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        value={acc.category ?? ""}
                        onChange={(e) => handleBankChange(idx, "category", e.target.value)}
                        placeholder="Label peruntukan (opsional, mis. Operasional)"
                        className="bg-white rounded-xl h-9 text-xs"
                      />
                      <Input
                        value={acc.description ?? ""}
                        onChange={(e) => handleBankChange(idx, "description", e.target.value)}
                        placeholder="Keterangan singkat (opsional)"
                        className="bg-white rounded-xl h-9 text-xs"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 4. Privasi & Portal Publik */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center justify-center shrink-0">
                <ShieldCheck size={18} />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Privasi &amp; Visibilitas Portal Publik
                </h2>
                <p className="text-xs text-slate-500">
                  Kontrol keterbukaan halaman publik dan penyamaran nama donatur sesuai kebijakan DKM.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <label className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 p-4 cursor-pointer hover:bg-slate-50/70 transition-colors">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Globe size={15} className="text-emerald-700" />
                    <span>Aktifkan Portal Publik (/m/{slug || "..."})</span>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Jika dinonaktifkan, jemaah tidak dapat membuka portal publik dan tautan akan mengembalikan halaman tidak ditemukan (404).
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={isPublicPortalEnabled}
                  onChange={(e) => setIsPublicPortalEnabled(e.target.checked)}
                  className="mt-1 h-5 w-5 accent-[#0e3824] rounded cursor-pointer shrink-0"
                />
              </label>

              <div className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 p-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap text-sm font-bold text-slate-900">
                    {showDonorNamesPublicly ? (
                      <Eye size={15} className="text-emerald-700" />
                    ) : (
                      <EyeOff size={15} className="text-amber-700" />
                    )}
                    <span>Tampilkan Nama Donatur di Portal Publik</span>
                    {!hasProAccess && (
                      <Badge className="bg-amber-50 text-amber-800 border border-amber-200 text-[10px] gap-1">
                        <Crown size={10} />
                        Kustomisasi Pro
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Jika dimatikan, seluruh nama donatur pada portal publik dan API publik disamarkan menjadi <em>Hamba Allah</em>, sementara daftar nama lengkap tetap terlihat di dashboard pengurus.
                  </p>
                  {!hasProAccess && (
                    <Link
                      href="/langganan"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline pt-1"
                    >
                      <span>Tingkatkan ke Pro DKM untuk mengatur privasi nama donatur</span>
                      <ExternalLink size={11} />
                    </Link>
                  )}
                </div>
                <input
                  type="checkbox"
                  checked={showDonorNamesPublicly}
                  disabled={!hasProAccess}
                  onChange={(e) => setShowDonorNamesPublicly(e.target.checked)}
                  className="mt-1 h-5 w-5 accent-[#0e3824] rounded cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                />
              </div>
            </div>
          </section>

          {/* Bar Simpan */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:px-6 shadow-2xs">
            <p className="text-xs text-slate-500">
              Perubahan nama, alamat, dan kop surat langsung berlaku pada ekspor PDF, Excel, dan cetak A4 berikutnya.
            </p>
            <Button
              type="submit"
              disabled={isSaving}
              className="h-10 px-6 rounded-xl bg-[#0e3824] hover:bg-[#144731] text-white font-bold text-sm gap-2 shrink-0"
            >
              {isSaving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              <span>{isSaving ? "Menyimpan..." : "Simpan Pengaturan"}</span>
            </Button>
          </div>
        </form>

        {/* 5. Data & Kepatuhan Privasi (UU PDP) */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-2xs space-y-5">
          <div className="flex items-center justify-between gap-3 flex-wrap border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Ekspor Arsip &amp; Hak Privasi Data (UU PDP)
              </h2>
              <p className="text-xs text-slate-500">
                Unduh cadangan penuh data masjid dalam format JSON atau ajukan permintaan penghapusan workspace.
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-semibold">
              <Link href="/legal/syarat" className="text-[#0e3824] hover:underline">
                Syarat &amp; Ketentuan
              </Link>
              <Link href="/legal/privasi" className="text-[#0e3824] hover:underline">
                Kebijakan Privasi
              </Link>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-slate-900">Unduh Seluruh Arsip Data (JSON)</p>
              <p className="text-xs text-slate-500">
                Mencakup profil masjid, daftar pengurus, laporan, transaksi, donatur, dan mutasi kas internal.
              </p>
            </div>
            <a
              href="/api/workspaces/current/export"
              download
              className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-xl bg-white border border-slate-300 hover:bg-emerald-50 hover:border-emerald-400 text-xs font-bold text-slate-800 shrink-0 transition-colors"
            >
              <Download size={14} />
              <span>Unduh Arsip JSON</span>
            </a>
          </div>

          {role === "OWNER" && (
            <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4 space-y-3">
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-rose-900">Ajukan Penghapusan Masjid</p>
                <p className="text-xs text-rose-800/80">
                  Khusus Owner. Permintaan dicatat ke log audit terlebih dahulu agar data tidak terhapus tanpa verifikasi. Ketik <strong>{savedSlug}</strong> untuk konfirmasi.
                </p>
              </div>
              {deleteSubmitted ? (
                <div className="rounded-lg bg-white border border-rose-200 px-3 py-2 text-xs text-rose-900">
                  Permintaan penghapusan telah dicatat (ID: <strong>{deleteSubmitted}</strong>). Pengelola sistem akan menindaklanjuti setelah verifikasi.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <Input
                    value={confirmDeleteSlug}
                    onChange={(e) => setConfirmDeleteSlug(e.target.value)}
                    placeholder={`Ketik "${savedSlug}"`}
                    className="sm:col-span-4 h-9 rounded-xl bg-white text-xs border-rose-200"
                  />
                  <Input
                    value={deleteReason}
                    onChange={(e) => setDeleteReason(e.target.value)}
                    placeholder="Alasan singkat (opsional)"
                    className="sm:col-span-5 h-9 rounded-xl bg-white text-xs border-rose-200"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isSubmittingDelete || confirmDeleteSlug.trim().toLowerCase() !== savedSlug.toLowerCase()}
                    onClick={handleRequestDeletion}
                    className="sm:col-span-3 h-9 rounded-xl border-rose-300 text-rose-700 hover:bg-rose-100 text-xs font-bold gap-1.5 cursor-pointer"
                  >
                    {isSubmittingDelete ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                    <span>Ajukan Hapus</span>
                  </Button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </PageShell>
  );
}
