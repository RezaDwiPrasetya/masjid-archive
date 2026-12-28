import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export const metadata = {
  title: "Kebijakan Privasi | Masjid Archive",
  description:
    "Kebijakan privasi dan perlindungan data pribadi (UU PDP) pada platform Masjid Archive.",
};

export default function KebijakanPrivasiPage() {
  return (
    <main className="min-h-screen bg-[#f8faf6] text-[#111a14] font-sans py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <Image src="/favicon.svg" alt="Logo Masjid Archive" width={36} height={36} className="h-9 w-9" />
            <span className="text-base font-extrabold tracking-tight text-[#111a14]">
              Masjid<span className="text-[#0e3824]">Archive</span>
            </span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0e3824] hover:underline"
          >
            <ArrowLeft size={14} />
            <span>Kembali ke Beranda</span>
          </Link>
        </div>

        <article className="rounded-3xl border border-[#d0dbd2] bg-white overflow-hidden shadow-xs">
          <header className="bg-[#0e3824] text-white p-6 sm:p-8 space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#c2eed0]">
              <ShieldCheck size={15} />
              <span>Perlindungan Data Pribadi (UU PDP)</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Kebijakan Privasi
            </h1>
            <p className="text-xs text-[#c2eed0]/90">
              Terakhir diperbarui: 28 Desember 2026
            </p>
          </header>

          <div className="p-6 sm:p-8 space-y-6 text-sm leading-relaxed text-[#404c44]">
            <section className="space-y-2">
              <h2 className="text-base font-bold text-[#111a14]">1. Data yang Kami Proses</h2>
              <ul className="list-disc pl-5 space-y-1">
                <li><strong>Akun Pengurus:</strong> nama, alamat email, foto profil opsional, dan peran keanggotaan masjid.</li>
                <li><strong>Profil Masjid:</strong> nama masjid, alamat, kota, nama ketua DKM, logo, daftar rekening resmi, dan gambar QRIS.</li>
                <li><strong>Arsip Keuangan:</strong> foto/PDF/Excel buku kas, catatan transaksi, mutasi kas internal, serta nama donatur yang diinput atau diverifikasi pengurus.</li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-[#111a14]">2. Tujuan Pemrosesan &amp; Isolasi</h2>
              <p>
                Data digunakan semata-mata untuk mengoperasikan pencatatan kas, ekstraksi dokumen, pembuatan laporan PDF/Excel, autentikasi akun, pembayaran langganan, serta portal transparansi jemaah. Setiap masjid terisolasi ketat melalui kunci workspace sehingga data satu masjid tidak dapat diakses masjid lain.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-[#111a14]">3. Privasi Nama Donatur</h2>
              <p>
                Pengurus masjid pada paket Pro DKM dapat menyamarkan seluruh nama donatur pada portal publik dan API publik menjadi <em>Hamba Allah</em> melalui menu Pengaturan, sementara rincian nama tetap tersimpan privat di ruang kerja pengurus.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-[#111a14]">4. Pihak Ketiga Pendukung</h2>
              <p>
                Layanan kami memanfaatkan penyedia infrastruktur tepercaya hanya untuk fungsi inti: autentikasi Google OAuth, pengiriman email transaksi (Resend), penyimpanan berkas (Supabase Storage), pemrosesan pembayaran (Midtrans), serta pembacaan gambar buku kas (Google Gemini API). Kami tidak pernah menjual data pengguna atau donatur kepada pihak mana pun.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-[#111a14]">5. Keamanan &amp; Retensi</h2>
              <p>
                Kode OTP login disimpan dalam bentuk hash kriptografis (HMAC-SHA256) dengan masa berlaku 10 menit dan sekali pakai. Tautan undangan pengurus juga hanya disimpan dalam bentuk hash SHA-256. Data arsip disimpan selama akun masjid aktif dan tetap dapat diekspor oleh Owner DKM sebelum mengajukan penghapusan.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-[#111a14]">6. Hak Pengguna (Akses, Ekspor, Hapus)</h2>
              <p>
                Sesuai prinsip UU Pelindungan Data Pribadi (UU PDP), Owner DKM dapat:
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Mengunduh seluruh arsip data masjid dalam format JSON melalui halaman Pengaturan.</li>
                <li>Memperbarui profil dan pengaturan visibilitas data kapan saja.</li>
                <li>Mengajukan permintaan penghapusan workspace atau akun dari menu Pengaturan.</li>
              </ul>
            </section>

            <div className="pt-4 border-t border-[#edf2eb] text-xs flex flex-wrap gap-4">
              <Link href="/legal/syarat" className="font-semibold text-[#0e3824] hover:underline">
                Baca Syarat &amp; Ketentuan
              </Link>
              <Link href="/daftar" className="font-semibold text-[#0e3824] hover:underline">
                Daftarkan Masjid
              </Link>
            </div>
          </div>
        </article>
      </div>
    </main>
  );
}
