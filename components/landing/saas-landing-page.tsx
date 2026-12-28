import Link from "next/link";
import Image from "next/image";
import {
  Camera,
  Check,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  MessageCircle,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

interface SaasLandingPageProps {
  demoSlug: string;
  caseStudySlug: string;
  caseStudyStats: {
    reports: number;
    transactions: number;
    donors: number;
  };
  isAuthenticated: boolean;
}

const STARTER_FEATURES = [
  "Maksimal 2 pengurus (Owner + Bendahara)",
  "4 kali ekstraksi AI total untuk uji coba",
  "50 MB ruang penyimpanan dokumen",
  "Maksimal 2 laporan mingguan per bulan",
  "Arsip publik tampil 3 bulan kalender terakhir",
  "Watermark kecil Masjid Archive di portal",
];

const PRO_FEATURES = [
  "Hingga 5 pengurus dalam 1 masjid",
  "50 ekstraksi AI tulisan tangan setiap bulan",
  "10 GB ruang penyimpanan arsip jangka panjang",
  "Laporan mingguan & arsip publik tanpa batas",
  "Tanpa watermark, ekspor PDF/Excel tahunan",
  "Rekonsiliasi kas tunai vs bank & privasi donatur",
];

const FAQS = [
  {
    q: "Apakah pengurus yang tidak memakai Gmail tetap bisa login?",
    a: "Bisa. Selain tombol Google, pengurus bisa masuk memakai kode OTP 6 digit yang dikirim ke alamat email mana saja. Sesi bertahan 30 hari agar tidak perlu login ulang tiap Jumat.",
  },
  {
    q: "Apakah hasil pembacaan AI langsung tayang ke jemaah?",
    a: "Tidak. Setiap hasil ekstraksi AI masuk sebagai draf terlebih dahulu. Hanya transaksi yang sudah dicek dan disetujui bendahara yang muncul di portal publik dan laporan PDF.",
  },
  {
    q: "Jika memakai paket Starter gratis, apakah laporan lama akan dihapus?",
    a: "Tidak pernah dihapus. Portal publik Starter hanya menampilkan 3 bulan kalender terakhir, namun seluruh riwayat lama tetap tersimpan aman di database pengurus dan otomatis terbuka kembali saat naik ke Pro.",
  },
  {
    q: "Bagaimana cara pembayaran paket Pro DKM?",
    a: "Pembayaran diproses aman melalui Midtrans (QRIS, Virtual Account, atau e-wallet). Paket tahunan lebih hemat dua bulan dibanding bulanan, dan tidak ada penagihan otomatis diam-diam.",
  },
  {
    q: "Apakah data masjid kami tercampur dengan masjid lain?",
    a: "Tidak. Setiap masjid memiliki ruang data, tautan portal publik (/m/nama-masjid), rekening resmi, logo, kop laporan, dan pengaturan privasi donatur yang terpisah sepenuhnya.",
  },
];

export function SaasLandingPage({
  demoSlug,
  caseStudySlug,
  caseStudyStats,
  isAuthenticated,
}: SaasLandingPageProps) {
  const demoHref = `/m/${demoSlug}`;
  const caseStudyHref = `/m/${caseStudySlug}`;
  const terimaBeresMessage = encodeURIComponent(
    "Assalamu'alaikum. Saya tertarik layanan setup awal Terima Beres untuk Masjid Archive."
  );

  return (
    <div className="min-h-screen bg-[#f8faf6] text-[#111a14] font-sans">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-[#f8faf6]/95 backdrop-blur-md border-b border-[#d0dbd2]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <Image
              src="/favicon.svg"
              alt="Logo Masjid Archive"
              width={36}
              height={36}
              priority
              className="h-9 w-9"
            />
            <span className="text-base font-extrabold tracking-tight text-[#111a14]">
              Masjid<span className="text-[#0e3824]">Archive</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#404c44]">
            <a href="#cara-kerja" className="hover:text-[#0e3824] transition-colors">
              Cara Kerja
            </a>
            <a href="#harga" className="hover:text-[#0e3824] transition-colors">
              Harga
            </a>
            <a href="#studi-kasus" className="hover:text-[#0e3824] transition-colors">
              Studi Kasus
            </a>
            <a href="#faq" className="hover:text-[#0e3824] transition-colors">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href={isAuthenticated ? "/dashboard" : "/login"}
              className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-[#0e3824] hover:bg-[#edf2eb] transition-colors"
            >
              {isAuthenticated ? "Dashboard" : "Masuk"}
            </Link>
            <Link
              href="/daftar"
              className="px-4 py-2 rounded-xl bg-[#0e3824] hover:bg-[#1b4d36] text-white text-xs sm:text-sm font-bold transition-colors"
            >
              Coba Gratis
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-16 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#111a14] leading-[1.12] max-w-[18ch]">
                Foto Buku Kas, Laporan Jamaah Beres Tanpa Ketik Ulang
              </h1>
              <p className="text-base sm:text-lg text-[#404c44] leading-relaxed max-w-xl">
                Bantu bendahara masjid mengubah foto buku kas Jumat menjadi arsip digital rapi, PDF berkop DKM, dan portal transparansi yang mudah dibuka jemaah lewat satu tautan.
              </p>

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <Link
                  href="/daftar"
                  className="inline-flex items-center justify-center h-12 px-7 rounded-xl bg-[#0e3824] hover:bg-[#1b4d36] text-white font-bold text-sm sm:text-base transition-colors"
                >
                  Coba Gratis
                </Link>
                <Link
                  href={demoHref}
                  className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-xl border border-[#0e3824] bg-white hover:bg-[#edf2eb] text-[#0e3824] font-bold text-sm sm:text-base transition-colors"
                >
                  <Sparkles size={16} className="text-[#b8860b]" />
                  <span>Lihat Demo</span>
                </Link>
              </div>

              <p className="text-xs text-[#404c44] flex flex-wrap items-center gap-x-5 gap-y-2 pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={14} className="text-[#0e3824]" />
                  Gratis tanpa kartu kredit
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={14} className="text-[#0e3824]" />
                  Login Google atau Email OTP
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={14} className="text-[#0e3824]" />
                  Siap pakai kurang dari 5 menit
                </span>
              </p>
            </div>

            {/* Live Ledger Preview Card */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl bg-[#0e3824] text-white p-6 sm:p-7 shadow-lg space-y-5">
                <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/15">
                  <div>
                    <div className="text-sm font-bold">Masjid Al-Hikmah (Demo)</div>
                    <div className="text-xs text-[#c2eed0]">Laporan Kas Jumat Terverifikasi</div>
                  </div>
                  <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-[#c2eed0]">
                    Terbuka
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="text-xs text-[#c2eed0]">Saldo kas terkonsolidasi</div>
                  <div className="text-3xl font-extrabold tabular-nums tracking-tight">
                    Rp 7.000.000
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-[#1b4d36] p-3.5 border border-white/10">
                    <div className="text-[11px] text-[#c2eed0]">Kas fisik</div>
                    <div className="text-base font-bold tabular-nums mt-0.5">
                      Rp 6.000.000
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#1b4d36] p-3.5 border border-white/10">
                    <div className="text-[11px] text-[#c2eed0]">Kas bank</div>
                    <div className="text-base font-bold tabular-nums mt-0.5">
                      Rp 1.000.000
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl bg-white text-[#111a14] p-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">Infaq Kotak Jumat</span>
                    <span className="font-bold text-[#0e3824] tabular-nums">+ Rp 1.500.000</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">Honor Imam &amp; Taklim</span>
                    <span className="font-bold text-rose-700 tabular-nums">- Rp 1.150.000</span>
                  </div>
                  <div className="pt-2 border-t border-[#edf2eb] flex items-center justify-between text-[11px] text-[#404c44]">
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck size={13} className="text-[#0e3824]" />
                      Dikonfirmasi Bendahara
                    </span>
                    <Link
                      href={demoHref}
                      className="font-bold text-[#0e3824] hover:underline inline-flex items-center gap-1"
                    >
                      Buka
                      <ExternalLink size={11} />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3-Step Sequence */}
        <section id="cara-kerja" className="border-y border-[#d0dbd2] bg-white py-16 sm:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111a14]">
                Alur kerja tiga langkah setiap Jumat
              </h2>
              <p className="text-sm sm:text-base text-[#404c44]">
                Dirancang mengikuti kebiasaan pengurus DKM yang sudah akrab dengan buku kas fisik, foto HP, dan grup WhatsApp jemaah.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-3 p-6 rounded-2xl border border-[#d0dbd2] bg-[#f8faf6]">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#0e3824] text-white text-sm font-extrabold">
                    1
                  </span>
                  <Camera size={20} className="text-[#0e3824]" />
                </div>
                <h3 className="text-lg font-bold text-[#111a14]">Foto buku kas Jumat</h3>
                <p className="text-sm text-[#404c44] leading-relaxed">
                  Unggah foto tulisan tangan, PDF, atau file Excel langsung dari ponsel. Sistem membaca angka pemasukan dan pengeluaran secara otomatis.
                </p>
              </div>

              <div className="space-y-3 p-6 rounded-2xl border border-[#d0dbd2] bg-[#f8faf6]">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#0e3824] text-white text-sm font-extrabold">
                    2
                  </span>
                  <ShieldCheck size={20} className="text-[#0e3824]" />
                </div>
                <h3 className="text-lg font-bold text-[#111a14]">Periksa dan verifikasi draf</h3>
                <p className="text-sm text-[#404c44] leading-relaxed">
                  Bendahara mengecek draf hasil baca, memperbaiki baris bila perlu, dan menekan konfirmasi. Data belum tampil ke jemaah sebelum sah.
                </p>
              </div>

              <div className="space-y-3 p-6 rounded-2xl border border-[#d0dbd2] bg-[#f8faf6]">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#0e3824] text-white text-sm font-extrabold">
                    3
                  </span>
                  <FileSpreadsheet size={20} className="text-[#0e3824]" />
                </div>
                <h3 className="text-lg font-bold text-[#111a14]">Bagikan portal dan PDF mading</h3>
                <p className="text-sm text-[#404c44] leading-relaxed">
                  Kirim satu tautan portal publik ke grup WhatsApp jemaah atau unduh PDF A4 berkop resmi masjid untuk ditempel di papan pengumuman.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Pricing Section (Strictly 2 Tiers: Starter vs Pro DKM) */}
        <section id="harga" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-10">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111a14]">
              Harga sederhana tanpa biaya tersembunyi
            </h2>
            <p className="text-sm sm:text-base text-[#404c44]">
              Hanya dua pilihan paket. Mulai gratis untuk mencoba bersama pengurus, lalu naik ke Pro saat masjid siap memakai laporan penuh.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            {/* Tier 1: Starter */}
            <div className="rounded-3xl border border-[#d0dbd2] bg-white p-7 sm:p-8 flex flex-col justify-between gap-8">
              <div className="space-y-5">
                <div className="space-y-1">
                  <h3 className="text-xl font-extrabold text-[#111a14]">Starter</h3>
                  <p className="text-sm text-[#404c44]">
                    Untuk mencoba alur pencatatan bersama bendahara sebelum pindah penuh.
                  </p>
                </div>

                <div className="flex items-baseline gap-1.5">
                  <span className="text-4xl font-extrabold tracking-tight tabular-nums text-[#111a14]">
                    Rp0
                  </span>
                  <span className="text-sm text-[#404c44]">selamanya</span>
                </div>

                <ul className="space-y-3 text-sm text-[#111a14]">
                  {STARTER_FEATURES.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check size={16} className="text-[#0e3824] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href="/daftar"
                className="inline-flex items-center justify-center h-12 rounded-xl border border-[#0e3824] bg-white hover:bg-[#edf2eb] text-[#0e3824] font-bold text-sm transition-colors"
              >
                Mulai Gratis
              </Link>
            </div>

            {/* Tier 2: Pro DKM (Yearly Highlighted) */}
            <div className="rounded-3xl bg-[#0e3824] text-white p-7 sm:p-8 flex flex-col justify-between gap-8 shadow-md">
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h3 className="text-xl font-extrabold">Pro DKM</h3>
                    <p className="text-sm text-[#c2eed0]">
                      Untuk masjid aktif yang butuh arsip rapi tanpa batas dan laporan tahunan siap cetak.
                    </p>
                  </div>
                  <span className="rounded-full bg-[#b8860b] text-white px-3 py-1 text-[11px] font-bold shrink-0">
                    Hemat 2 bulan
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="flex items-baseline gap-1.5 flex-wrap">
                    <span className="text-4xl font-extrabold tracking-tight tabular-nums">
                      Rp490.000
                    </span>
                    <span className="text-sm text-[#c2eed0]">/tahun</span>
                  </div>
                  <p className="text-xs text-[#c2eed0]">
                    Atau Rp49.000/bulan. Disarankan bayar lewat QRIS agar lebih hemat biaya admin.
                  </p>
                </div>

                <ul className="space-y-3 text-sm text-white/95">
                  {PRO_FEATURES.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check size={16} className="text-[#c2eed0] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href="/daftar"
                className="inline-flex items-center justify-center h-12 rounded-xl bg-white hover:bg-[#edf2eb] text-[#0e3824] font-bold text-sm transition-colors"
              >
                Pilih Paket Pro
              </Link>
            </div>
          </div>

          {/* Terima Beres Setup Service */}
          <div className="rounded-2xl border border-[#d0dbd2] bg-[#edf2eb] p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-1.5 max-w-2xl">
              <h3 className="text-lg font-extrabold text-[#111a14]">
                Pengurus sibuk? Tersedia layanan setup awal Terima Beres
              </h3>
              <p className="text-sm text-[#404c44] leading-relaxed">
                Biaya satu kali Rp150.000 sampai Rp300.000. Kami bantu menyiapkan profil masjid, rekening resmi, QRIS, menginput arsip perdana, dan mendampingi bendahara sampai lancar.
              </p>
            </div>
            <a
              href={`https://wa.me/?text=${terimaBeresMessage}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-[#0e3824] hover:bg-[#1b4d36] text-white text-sm font-bold shrink-0 transition-colors"
            >
              <MessageCircle size={16} />
              <span>Tanya via WhatsApp</span>
            </a>
          </div>
        </section>

        {/* Real Case Study */}
        <section id="studi-kasus" className="border-y border-[#d0dbd2] bg-white py-16 sm:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111a14]">
                Terbukti berjalan di Masjid Al-Luqman, Subang
              </h2>
              <p className="text-sm sm:text-base text-[#404c44] leading-relaxed max-w-xl">
                Bukan sekadar prototipe. Arsip buku kas fisik mingguan sejak 2024 kini tersimpan digital, terverifikasi, dan dapat dicek langsung oleh jemaah kapan saja.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href={caseStudyHref}
                  className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-[#0e3824] hover:bg-[#1b4d36] text-white text-sm font-bold transition-colors"
                >
                  <span>Lihat Portal Masjid Al-Luqman</span>
                  <ExternalLink size={14} />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-[#d0dbd2] bg-[#f8faf6] p-4 sm:p-5">
                <div className="text-2xl sm:text-3xl font-extrabold text-[#0e3824] tabular-nums">
                  {caseStudyStats.reports}
                </div>
                <div className="text-xs text-[#404c44] mt-1">Laporan mingguan</div>
              </div>
              <div className="rounded-2xl border border-[#d0dbd2] bg-[#f8faf6] p-4 sm:p-5">
                <div className="text-2xl sm:text-3xl font-extrabold text-[#0e3824] tabular-nums">
                  {caseStudyStats.transactions}
                </div>
                <div className="text-xs text-[#404c44] mt-1">Transaksi sah</div>
              </div>
              <div className="rounded-2xl border border-[#d0dbd2] bg-[#f8faf6] p-4 sm:p-5">
                <div className="text-2xl sm:text-3xl font-extrabold text-[#0e3824] tabular-nums">
                  {caseStudyStats.donors}
                </div>
                <div className="text-xs text-[#404c44] mt-1">Donatur tercatat</div>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-8">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111a14]">
            Pertanyaan yang sering diajukan
          </h2>

          <div className="divide-y divide-[#d0dbd2] border-y border-[#d0dbd2]">
            {FAQS.map((item) => (
              <details key={item.q} className="group py-4">
                <summary className="flex items-center justify-between gap-4 cursor-pointer list-none font-bold text-sm sm:text-base text-[#111a14]">
                  <span>{item.q}</span>
                  <span className="text-[#0e3824] text-lg font-normal shrink-0 group-open:rotate-45 transition-transform">
                    +
                  </span>
                </summary>
                <p className="pt-2.5 text-sm text-[#404c44] leading-relaxed">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#d0dbd2] bg-white py-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#404c44]">
          <div className="flex items-center gap-2.5">
            <Image
              src="/favicon.svg"
              alt="Logo Masjid Archive"
              width={28}
              height={28}
              className="h-7 w-7"
            />
            <div>
              <div className="font-bold text-[#111a14]">Masjid Archive</div>
              <div>Platform transparansi kas &amp; arsip digital DKM</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 font-semibold">
            <Link href={demoHref} className="hover:text-[#0e3824]">
              Portal Demo
            </Link>
            <Link href={caseStudyHref} className="hover:text-[#0e3824]">
              Masjid Al-Luqman
            </Link>
            <Link href="/daftar" className="hover:text-[#0e3824]">
              Daftar Gratis
            </Link>
            <Link href="/login" className="hover:text-[#0e3824]">
              Masuk
            </Link>
            <Link href="/legal/syarat" className="hover:text-[#0e3824]">
              Syarat
            </Link>
            <Link href="/legal/privasi" className="hover:text-[#0e3824]">
              Privasi
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
