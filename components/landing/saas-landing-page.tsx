import Link from "next/link";
import Image from "next/image";
import {
  Camera,
  Check,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Lock,
  MessageCircle,
  Printer,
  ShieldCheck,
  Sparkles,
  XCircle,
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

const BEFORE_POINTS = [
  {
    title: "Mengetik ulang tiap Jumat",
    desc: "Bendahara memindahkan puluhan baris dari buku kas tulis tangan ke Excel atau pesan WhatsApp satu per satu.",
  },
  {
    title: "Foto tercecer di galeri HP",
    desc: "Saat jemaah bertanya laporan bulan lalu, foto lama sudah tertimbun ratusan pesan di grup WhatsApp.",
  },
  {
    title: "Rekap mading rawan selisih",
    desc: "Saldo tunai kotak Jumat dan saldo rekening bank sering dihitung terpisah sehingga rawan salah jumlah.",
  },
  {
    title: "Sulit dilacak saat ganti pengurus",
    desc: "Riwayat donatur dan bukti belanja hanya tersimpan di satu laptop atau buku fisik yang rentan hilang.",
  },
];

const AFTER_POINTS = [
  {
    title: "Foto buku kas terbaca otomatis",
    desc: "Unggah foto atau file Excel dari ponsel. Sistem menyiapkan draf angka dan kategori dalam hitungan detik.",
  },
  {
    title: "Satu tautan portal selalu rapi",
    desc: "Jemaah cukup membuka tautan resmi masjid untuk mengecek saldo, pemasukan, dan alokasi belanja kapan saja.",
  },
  {
    title: "PDF A4 berkop DKM siap tempel",
    desc: "Rekap kas mingguan maupun tahunan otomatis rapi beserta tanda tangan pengurus untuk papan mading.",
  },
  {
    title: "Arsip digital terpisah dan aman",
    desc: "Kas tunai dan bank terrekonsiliasi jelas, nama donatur dapat disamarkan, dan riwayat tetap utuh lintas periode.",
  },
];

const PROVEN_CAPABILITIES = [
  {
    icon: FileText,
    title: "Arsip mingguan beruntun",
    desc: "Setiap laporan pekan Jumat memiliki halaman detail lengkap beserta foto buku kas aslinya.",
  },
  {
    icon: Printer,
    title: "Ekspor PDF & Excel resmi",
    desc: "Dokumen siap cetak A4 dengan kop DKM dan rekap tahunan yang konsisten dengan saldo kas.",
  },
  {
    icon: Lock,
    title: "Kontrol verifikasi & privasi",
    desc: "Draf tidak tayang sebelum disetujui bendahara, serta opsi menyamarkan nama donatur di portal publik.",
  },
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
  const questionMessage = encodeURIComponent(
    "Assalamu'alaikum. Saya ingin bertanya mengenai penggunaan Masjid Archive untuk masjid kami."
  );

  return (
    <div className="min-h-screen bg-[#f8faf6] text-[#111a14] font-sans overflow-x-clip">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-[#f8faf6]/95 backdrop-blur-md border-b border-[#d0dbd2]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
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
            <a href="#perbandingan" className="hover:text-[#0e3824] transition-colors">
              Perbandingan
            </a>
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
        {/* Hero Section with subtle ledger-paper grid atmosphere */}
        <section className="relative overflow-hidden bg-[#f8faf6]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                "linear-gradient(to right, rgba(14, 56, 36, 0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(14, 56, 36, 0.045) 1px, transparent 1px)",
              backgroundSize: "40px 40px",
              maskImage:
                "radial-gradient(ellipse 85% 80% at 62% 40%, #000 35%, transparent 100%)",
              WebkitMaskImage:
                "radial-gradient(ellipse 85% 80% at 62% 40%, #000 35%, transparent 100%)",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 right-0 h-[440px] w-[620px] rounded-full opacity-60"
            style={{
              background:
                "radial-gradient(circle at center, rgba(194, 238, 208, 0.55) 0%, rgba(194, 238, 208, 0) 70%)",
            }}
          />

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 sm:pt-14 sm:pb-16 lg:pt-16 lg:pb-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-6 space-y-6">
                <h1 className="text-3xl sm:text-5xl lg:text-[3.4rem] font-extrabold tracking-tight text-[#111a14] leading-[1.09] max-w-[16ch]">
                  Foto Buku Kas, Laporan Jamaah Beres Tanpa Ketik Ulang
                </h1>
                <p className="text-base sm:text-lg text-[#404c44] leading-relaxed max-w-xl">
                  Ubah foto buku kas Jumat menjadi arsip digital rapi, PDF berkop resmi DKM, dan portal transparansi yang mudah dibuka jemaah lewat satu tautan WhatsApp.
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

                <div className="text-xs sm:text-[13px] text-[#404c44] flex flex-wrap items-center gap-x-5 gap-y-2 pt-1">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 size={15} className="text-[#0e3824] shrink-0" />
                    Gratis tanpa kartu kredit
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 size={15} className="text-[#0e3824] shrink-0" />
                    Login Google atau Email OTP
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 size={15} className="text-[#0e3824] shrink-0" />
                    Siap pakai kurang dari 5 menit
                  </span>
                </div>
              </div>

              {/* Product Vignette: Browser portal frame + output summary strip */}
              <div className="lg:col-span-6 space-y-3">
                <div className="rounded-3xl border border-[#d0dbd2] bg-white shadow-[0_18px_48px_rgba(14,56,36,0.12)] overflow-hidden">
                  {/* Minimal portal bar */}
                  <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-[#edf2eb] border-b border-[#d0dbd2]">
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#b8c6bb]" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#b8c6bb]" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#b8c6bb]" />
                    </div>
                    <div className="truncate rounded-lg bg-white border border-[#d0dbd2] px-3 py-1 text-[11px] font-medium text-[#404c44]">
                      masjid-archive.vercel.app/m/{demoSlug}
                    </div>
                    <Link
                      href={demoHref}
                      className="text-[11px] font-bold text-[#0e3824] hover:underline inline-flex items-center gap-1 shrink-0"
                    >
                      Buka
                      <ExternalLink size={11} />
                    </Link>
                  </div>

                  {/* Embedded Emerald Ledger Card */}
                  <div className="p-4 sm:p-5 bg-[#f8faf6] space-y-4">
                    <div className="rounded-2xl bg-[#0e3824] text-white p-5 sm:p-6 space-y-4">
                      <div className="flex items-start justify-between gap-2 pb-3.5 border-b border-white/15">
                        <div>
                          <div className="text-sm sm:text-base font-bold">
                            Masjid Al-Hikmah (Demo)
                          </div>
                          <div className="text-xs text-[#c2eed0]">
                            Laporan Kas Jumat Terverifikasi
                          </div>
                        </div>
                        <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-[#c2eed0] shrink-0">
                          Terbuka
                        </span>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                        <div className="space-y-0.5">
                          <div className="text-xs text-[#c2eed0]">
                            Saldo kas terkonsolidasi
                          </div>
                          <div className="text-3xl sm:text-4xl font-extrabold tabular-nums tracking-tight">
                            Rp 7.000.000
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5 sm:w-[240px]">
                          <div className="rounded-xl bg-[#1b4d36] px-3 py-2.5 border border-white/10">
                            <div className="text-[11px] text-[#c2eed0]">Kas fisik</div>
                            <div className="text-sm font-bold tabular-nums mt-0.5">
                              Rp 6.000.000
                            </div>
                          </div>
                          <div className="rounded-xl bg-[#1b4d36] px-3 py-2.5 border border-white/10">
                            <div className="text-[11px] text-[#c2eed0]">Kas bank</div>
                            <div className="text-sm font-bold tabular-nums mt-0.5">
                              Rp 1.000.000
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Recent verified rows */}
                    <div className="rounded-2xl bg-white border border-[#d0dbd2] divide-y divide-[#edf2eb] text-xs sm:text-[13px]">
                      <div className="flex items-center justify-between px-4 py-3 gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-[#111a14] truncate">
                            Infaq Kotak Jumat
                          </div>
                          <div className="text-[11px] text-[#404c44]">
                            Pemasukan terverifikasi bendahara
                          </div>
                        </div>
                        <span className="font-bold text-[#0e3824] tabular-nums shrink-0">
                          + Rp 1.500.000
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-4 py-3 gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-[#111a14] truncate">
                            Honor Imam &amp; Taklim
                          </div>
                          <div className="text-[11px] text-[#404c44]">
                            Pengeluaran operasional masjid
                          </div>
                        </div>
                        <span className="font-bold text-rose-700 tabular-nums shrink-0">
                          - Rp 1.150.000
                        </span>
                      </div>
                      <div className="px-4 py-2.5 flex items-center justify-between gap-2 bg-[#f8faf6] text-[11px] text-[#404c44]">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <ShieldCheck size={14} className="text-[#0e3824]" />
                          Disetujui bendahara sebelum tayang
                        </span>
                        <span className="hidden sm:inline font-semibold text-[#0e3824]">
                          Tautan publik aktif
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Companion Output Strip (zero overlap across mobile and desktop) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-white border border-[#d0dbd2] px-4 py-3 flex items-center gap-3">
                    <div className="h-9 w-9 rounded-xl bg-[#edf2eb] border border-[#d0dbd2] flex items-center justify-center text-[#0e3824] shrink-0">
                      <Printer size={17} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#111a14] truncate">
                        PDF A4 berkop DKM
                      </div>
                      <div className="text-[11px] text-[#404c44] truncate">
                        Siap cetak untuk papan mading
                      </div>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-white border border-[#d0dbd2] px-4 py-3 flex items-center gap-3">
                    <div className="h-9 w-9 rounded-xl bg-[#edf2eb] border border-[#d0dbd2] flex items-center justify-center text-[#0e3824] shrink-0">
                      <FileSpreadsheet size={17} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#111a14] truncate">
                        Rekap Excel rapi
                      </div>
                      <div className="text-[11px] text-[#404c44] truncate">
                        Konsisten dengan saldo kas
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Immediate Trust Strip (Deep Mosque Emerald full-width band) */}
        <section className="bg-[#0e3824] text-white border-y border-[#1b4d36]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-1">
              <div className="text-sm sm:text-base font-bold text-white">
                Sudah berjalan nyata di Masjid Al-Luqman, Subang
              </div>
              <p className="text-xs sm:text-sm text-[#c2eed0]">
                Arsip buku kas mingguan sejak 2024 tersimpan digital dan dapat diperiksa langsung oleh jemaah.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-6 sm:gap-8">
              <div>
                <div className="text-2xl sm:text-3xl font-extrabold tabular-nums leading-none">
                  {caseStudyStats.reports}
                </div>
                <div className="text-[11px] text-[#c2eed0] mt-1">Laporan mingguan</div>
              </div>
              <div className="h-9 w-px bg-white/15 hidden sm:block" aria-hidden="true" />
              <div>
                <div className="text-2xl sm:text-3xl font-extrabold tabular-nums leading-none">
                  {caseStudyStats.transactions}
                </div>
                <div className="text-[11px] text-[#c2eed0] mt-1">Transaksi sah</div>
              </div>
              <div className="h-9 w-px bg-white/15 hidden sm:block" aria-hidden="true" />
              <div>
                <div className="text-2xl sm:text-3xl font-extrabold tabular-nums leading-none">
                  {caseStudyStats.donors}
                </div>
                <div className="text-[11px] text-[#c2eed0] mt-1">Donatur tercatat</div>
              </div>
              <Link
                href={caseStudyHref}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-white text-[#0e3824] hover:bg-[#edf2eb] text-xs sm:text-sm font-bold transition-colors shrink-0"
              >
                <span>Buka Portal</span>
                <ExternalLink size={13} />
              </Link>
            </div>
          </div>
        </section>

        {/* Before vs After Comparison */}
        <section id="perbandingan" className="bg-white border-b border-[#d0dbd2] py-16 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111a14]">
                Mengurangi kerja ulang bendahara setiap pekan
              </h2>
              <p className="text-sm sm:text-base text-[#404c44]">
                Perbandingan singkat antara pencatatan manual di grup WhatsApp dengan alur kerja Masjid Archive.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
              {/* Before */}
              <div className="rounded-3xl border border-[#d0dbd2] bg-[#f8faf6] p-6 sm:p-8 space-y-5">
                <div className="pb-4 border-b border-[#d0dbd2]">
                  <h3 className="text-lg font-extrabold text-[#111a14]">
                    Cara lama di buku kas dan grup WA
                  </h3>
                  <p className="text-xs sm:text-sm text-[#404c44] mt-1">
                    Rutin memakan waktu setiap Jumat dan sulit ditelusuri saat dibutuhkan.
                  </p>
                </div>
                <ul className="space-y-4">
                  {BEFORE_POINTS.map((point) => (
                    <li key={point.title} className="flex items-start gap-3">
                      <XCircle size={18} className="text-rose-700 shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <div className="text-sm font-bold text-[#111a14]">{point.title}</div>
                        <p className="text-xs sm:text-sm text-[#404c44] leading-relaxed">
                          {point.desc}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              {/* After */}
              <div className="rounded-3xl border-2 border-[#0e3824] bg-white p-6 sm:p-8 space-y-5 shadow-[0_12px_32px_rgba(14,56,36,0.08)]">
                <div className="pb-4 border-b border-[#d0dbd2]">
                  <h3 className="text-lg font-extrabold text-[#0e3824]">
                    Sesudah memakai Masjid Archive
                  </h3>
                  <p className="text-xs sm:text-sm text-[#404c44] mt-1">
                    Bendahara fokus mengecek kebenaran angka, bukan mengetik ulang.
                  </p>
                </div>
                <ul className="space-y-4">
                  {AFTER_POINTS.map((point) => (
                    <li key={point.title} className="flex items-start gap-3">
                      <CheckCircle2 size={18} className="text-[#0e3824] shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <div className="text-sm font-bold text-[#111a14]">{point.title}</div>
                        <p className="text-xs sm:text-sm text-[#404c44] leading-relaxed">
                          {point.desc}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* 3-Step Sequence */}
        <section id="cara-kerja" className="bg-[#f8faf6] border-b border-[#d0dbd2] py-16 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111a14]">
                Alur kerja tiga langkah setiap Jumat
              </h2>
              <p className="text-sm sm:text-base text-[#404c44]">
                Dirancang mengikuti kebiasaan pengurus DKM yang sudah akrab dengan buku kas fisik, foto HP, dan grup WhatsApp jemaah.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-3 p-6 sm:p-7 rounded-2xl border border-[#d0dbd2] bg-white">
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

              <div className="space-y-3 p-6 sm:p-7 rounded-2xl border border-[#d0dbd2] bg-white">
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

              <div className="space-y-3 p-6 sm:p-7 rounded-2xl border border-[#d0dbd2] bg-white">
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
        <section id="harga" className="bg-white py-16 sm:py-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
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
              <div className="rounded-3xl border border-[#d0dbd2] bg-[#f8faf6] p-7 sm:p-9 flex flex-col justify-between gap-8">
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
              <div className="rounded-3xl bg-[#0e3824] text-white p-7 sm:p-9 flex flex-col justify-between gap-8 shadow-md">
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
          </div>
        </section>

        {/* Real Case Study */}
        <section id="studi-kasus" className="border-y border-[#d0dbd2] bg-[#edf2eb] py-16 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rounded-3xl bg-[#0e3824] text-white p-7 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              <div className="lg:col-span-6 space-y-5">
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                  Terbukti berjalan di Masjid Al-Luqman, Subang
                </h2>
                <p className="text-sm sm:text-base text-[#c2eed0] leading-relaxed max-w-xl">
                  Bukan sekadar contoh tampilan. Arsip buku kas fisik mingguan sejak 2024 kini tersimpan digital, terverifikasi, dan dapat dicek langsung oleh jemaah kapan saja.
                </p>

                <div className="grid grid-cols-3 gap-3 pt-1">
                  <div className="rounded-2xl bg-[#1b4d36] border border-white/10 p-4">
                    <div className="text-2xl sm:text-3xl font-extrabold tabular-nums">
                      {caseStudyStats.reports}
                    </div>
                    <div className="text-[11px] sm:text-xs text-[#c2eed0] mt-1">
                      Laporan mingguan
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#1b4d36] border border-white/10 p-4">
                    <div className="text-2xl sm:text-3xl font-extrabold tabular-nums">
                      {caseStudyStats.transactions}
                    </div>
                    <div className="text-[11px] sm:text-xs text-[#c2eed0] mt-1">
                      Transaksi sah
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#1b4d36] border border-white/10 p-4">
                    <div className="text-2xl sm:text-3xl font-extrabold tabular-nums">
                      {caseStudyStats.donors}
                    </div>
                    <div className="text-[11px] sm:text-xs text-[#c2eed0] mt-1">
                      Donatur tercatat
                    </div>
                  </div>
                </div>

                <div className="pt-1">
                  <Link
                    href={caseStudyHref}
                    className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-white hover:bg-[#edf2eb] text-[#0e3824] text-sm font-bold transition-colors"
                  >
                    <span>Lihat Portal Masjid Al-Luqman</span>
                    <ExternalLink size={14} />
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-6 space-y-3">
                {PROVEN_CAPABILITIES.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="rounded-2xl bg-[#1b4d36] border border-white/10 p-5 flex items-start gap-4"
                    >
                      <div className="h-10 w-10 rounded-xl bg-white/10 flex items-center justify-center text-[#c2eed0] shrink-0">
                        <Icon size={19} />
                      </div>
                      <div className="space-y-1">
                        <div className="text-sm sm:text-base font-bold text-white">
                          {item.title}
                        </div>
                        <p className="text-xs sm:text-sm text-[#c2eed0] leading-relaxed">
                          {item.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* FAQ (Balanced 2-column desktop layout) */}
        <section id="faq" className="bg-[#f8faf6] py-16 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-4 space-y-4">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111a14]">
                Pertanyaan yang sering diajukan
              </h2>
              <p className="text-sm text-[#404c44] leading-relaxed">
                Belum yakin soal cara pindah dari buku kas fisik atau pengaturan privasi donatur? Diskusikan langsung kebutuhan masjid Anda.
              </p>
              <a
                href={`https://wa.me/?text=${questionMessage}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-[#0e3824] bg-white hover:bg-[#edf2eb] text-[#0e3824] text-xs sm:text-sm font-bold transition-colors"
              >
                <MessageCircle size={15} />
                <span>Tanya Tim via WhatsApp</span>
              </a>
            </div>

            <div className="lg:col-span-8 divide-y divide-[#d0dbd2] border-y border-[#d0dbd2] bg-white rounded-2xl border-x px-5 sm:px-7">
              {FAQS.map((item) => (
                <details key={item.q} className="group py-4 sm:py-5">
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
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#d0dbd2] bg-white py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#404c44]">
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
