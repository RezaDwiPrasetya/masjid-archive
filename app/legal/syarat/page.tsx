import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, FileText } from "lucide-react";

export const metadata = {
  title: "Syarat & Ketentuan | Masjid Archive",
  description: "Syarat dan ketentuan penggunaan platform SaaS Masjid Archive.",
};

export default function SyaratKetentuanPage() {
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
              <FileText size={15} />
              <span>Dokumen Legal</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Syarat &amp; Ketentuan Penggunaan
            </h1>
            <p className="text-xs text-[#c2eed0]/90">
              Terakhir diperbarui: 28 Desember 2026
            </p>
          </header>

          <div className="p-6 sm:p-8 space-y-6 text-sm leading-relaxed text-[#404c44]">
            <section className="space-y-2">
              <h2 className="text-base font-bold text-[#111a14]">1. Ruang Lingkup Layanan</h2>
              <p>
                Masjid Archive menyediakan perangkat lunak berbasis web (SaaS) untuk membantu pengurus Dewan Kemakmuran Masjid (DKM) mengarsipkan foto buku kas, mengekstrak draf transaksi dengan bantuan AI, memverifikasi laporan keuangan, dan menyajikan portal transparansi publik per masjid.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-[#111a14]">2. Tanggung Jawab Verifikasi Data</h2>
              <p>
                Hasil pembacaan AI bersifat draf bantu. Pengurus DKM (Owner, Admin, atau Bendahara) wajib memeriksa dan memverifikasi setiap nominal, tanggal, kategori, dan nama donatur sebelum mengonfirmasinya agar tayang ke jemaah. Masjid Archive tidak bertanggung jawab atas kekeliruan pembukuan yang sudah dikonfirmasi pengurus.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-[#111a14]">3. Paket Starter &amp; Pro DKM</h2>
              <ul className="list-disc pl-5 space-y-1">
                <li><strong>Starter (Rp0):</strong> maksimal 2 pengurus, 4 kali ekstraksi AI total, 50 MB storage, maksimal 2 laporan mingguan per bulan, arsip publik tampil 3 bulan kalender terakhir, dan watermark kecil Masjid Archive.</li>
                <li><strong>Pro DKM (Rp49.000/bulan atau Rp490.000/tahun):</strong> hingga 5 pengurus, 50 ekstraksi AI per bulan, 10 GB storage, laporan &amp; arsip publik tanpa batas, tanpa watermark, ekspor tahunan, mutasi kas tunai/bank, serta pengaturan privasi nama donatur.</li>
                <li>Laporan lama pada akun Starter tidak pernah dihapus otomatis oleh sistem; data tetap tersimpan aman di ruang kerja pengurus.</li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-[#111a14]">4. Pembayaran &amp; Perpanjangan</h2>
              <p>
                Pembayaran paket Pro diproses melalui Midtrans dengan pilihan kanal pembayaran non-utang (QRIS, Virtual Account, atau e-wallet). Sistem tidak melakukan penagihan otomatis (no auto-debit). Jika masa aktif berakhir, tersedia masa tenggang 7 hari sebelum akun kembali ke batas Starter.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-[#111a14]">5. Kepemilikan Data &amp; Penghapusan</h2>
              <p>
                Seluruh arsip laporan, transaksi, dan berkas pindaian yang diunggah tetap menjadi milik masing-masing masjid. Owner DKM dapat mengekspor arsip penuh dalam format JSON atau mengajukan permintaan penghapusan workspace kapan saja melalui halaman Pengaturan.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-[#111a14]">6. Kontak</h2>
              <p>
                Untuk pertanyaan layanan, dukungan teknis, atau pengaduan, hubungi pengelola Masjid Archive melalui alamat email resmi atau kanal WhatsApp layanan yang tertera pada halaman depan.
              </p>
            </section>

            <div className="pt-4 border-t border-[#edf2eb] text-xs flex flex-wrap gap-4">
              <Link href="/legal/privasi" className="font-semibold text-[#0e3824] hover:underline">
                Baca Kebijakan Privasi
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
