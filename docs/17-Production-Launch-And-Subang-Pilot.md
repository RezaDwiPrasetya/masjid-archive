# Panduan Peluncuran Produksi & Validasi Lapangan Subang (M5)

Dokumen ini menjadi daftar periksa akhir untuk `SAAS-28` (kesiapan produksi) dan `SAAS-30` (validasi bisnis 10 sampai 20 masjid di Subang) sebagai pelengkap [16-SaaS-Renovation-Blueprint.md](./16-SaaS-Renovation-Blueprint.md).

---

## 1. Checklist Kesiapan Produksi (`SAAS-28`)

### A. Domain & Email Transaksional (Resend)
- [ ] Beli domain produksi (contoh hemat awal: `.my.id` atau `.web.id`, atau `.com`/`.id` untuk jangka panjang).
- [ ] Hubungkan domain ke proyek Vercel dan pastikan HTTPS aktif.
- [ ] Verifikasi domain (atau subdomain `mail.<domain>`) di dashboard Resend hingga status DNS **Verified**.
- [ ] Perbarui di Environment Variables Vercel:
  - `EMAIL_FROM=Masjid Archive <noreply@mail.<domain>>`
  - `NEXT_PUBLIC_APP_URL=https://<domain>`
  - `NEXTAUTH_URL=https://<domain>`
- [ ] Uji kirim Email OTP ke alamat email di luar akun Resend Anda sendiri.

### B. Gemini API (Paid Tier & Kontrol Biaya)
- [ ] Aktifkan billing / paid tier pada Google AI Studio atau Google Cloud untuk `GEMINI_API_KEY` produksi sebelum menerima pelanggan berbayar.
- [ ] Catatan tarif: pantau kenaikan tarif input Flash per 1 Januari 2027 dan evaluasi margin per masjid secara berkala.
- [ ] Pasang budget alert bulanan di Google Cloud Console (misalnya peringatan di Rp100.000 dan Rp250.000).
- [ ] Pastikan kuota AI tetap terlindungi oleh reservasi atomik (`pg_advisory_xact_lock`) di backend.

### C. Midtrans Production (Pembayaran Nyata)
- [ ] Selesaikan verifikasi KYC akun merchant Midtrans.
- [ ] Aktifkan kanal pembayaran non-utang yang dipakai (`QRIS`, `Virtual Account`, `E-Wallet`), nonaktifkan `Credit Card` dan `PayLater`.
- [ ] Di dashboard Midtrans MAP bagian **Settings > Configuration > Payment Notification URL**, daftarkan:
  `https://<domain>/api/webhooks/midtrans`
- [ ] Perbarui Environment Variables Vercel (Production):
  - `MIDTRANS_IS_PRODUCTION=true`
  - `MIDTRANS_MERCHANT_ID=<merchant_id_prod>`
  - `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY=<Mid-client-prod>`
  - `MIDTRANS_SERVER_KEY=<Mid-server-prod>`
  - `MIDTRANS_SIGNATURE_KEY=` (kosongkan kecuali berbeda dari Server Key)
- [ ] Pastikan endpoint `/api/subscription/demo-simulate` mengembalikan `403` dan panel simulasi tidak tampil di `/langganan`.
- [ ] Lakukan **1 transaksi pembayaran nyata** (disarankan QRIS) end-to-end hingga webhook masuk, status berubah menjadi `ACTIVE`, dan watermark di `/m/[slug]` otomatis hilang.

### D. Keamanan & Operasional Database
- [ ] Pastikan `OTP_PEPPER`, `NEXTAUTH_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, dan `DATABASE_URL` hanya berada di server (tanpa prefix `NEXT_PUBLIC_`).
- [ ] Aktifkan backup terjadwal di dashboard Prisma Postgres (via Vercel Storage).
- [ ] Verifikasi portal pilot **Masjid Al-Luqman** (`/m/masjid-al-luqman`) dan **Portal Demo** (`/m/masjid-demo`) berjalan mulus di perangkat HP dan desktop.
- [ ] Pastikan halaman legal `/legal/syarat` dan `/legal/privasi` dapat diakses publik tanpa login.

---

## 2. Panduan Validasi Lapangan 10 sampai 20 Masjid di Subang (`SAAS-30`)

### Tujuan & Target Awal
- Target kontak / demo langsung: **10 sampai 20 masjid** di sekitar Subang.
- Target konversi awal: **minimal 3 sampai 5 masjid berbayar** (paket `Pro Tahunan Rp490.000`, `Pro Bulanan Rp49.000`, atau layanan setup *Terima Beres* `Rp150.000 sampai Rp300.000`).
- **Jangan** membuka pengembangan fitur besar masa depan (Yayasan multi-unit, infaq online jamaah, WABA OTP, custom domain) sebelum gate pendapatan tercapai.

### Skrip Demo Singkat (5 Menit di HP)
1. Buka `/m/masjid-demo` dan `/m/masjid-al-luqman` di HP pengurus (tunjukkan bukti nyata, bukan janji).
2. Tunjukkan contoh foto buku kas Jumat berubah menjadi draf rapi dan PDF A4 siap tempel mading.
3. Ajak pengurus mencoba paket **Starter gratis** di `/daftar` atau tawarkan opsi **Terima Beres** jika bendahara sibuk.
4. Sorot harga **Pro Tahunan Rp490.000 (hemat 2 bulan)** dan pembayaran mudah lewat **QRIS**.

### Lembar Pencatatan Prospek & Feedback

| No | Nama Masjid | Area / Kec. | Nama Kontak DKM | Tanggal Demo | Status (`Kontak` / `Starter` / `Pro Bulanan` / `Pro Tahunan` / `Terima Beres` / `Tunda`) | Feedback Utama & Keberatan | Akurasi AI (1-5) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Masjid Al-Luqman | Subang | Founding Partner | 2026-12-28 | Founding Partner | Pilot aktif (69 laporan) | - |
| 2 | | | | | | | |
| 3 | | | | | | | |
| 4 | | | | | | | |
| 5 | | | | | | | |
| 6 | | | | | | | |
| 7 | | | | | | | |
| 8 | | | | | | | |
| 9 | | | | | | | |
| 10 | | | | | | | |

### Metrik Evaluasi Mingguan
- **Rasio Demo ke Starter**: berapa persen masjid yang benar-benar mengunggah minimal 1 foto kas.
- **Rasio Starter ke Berbayar**: alasan utama mau bayar atau menolak bayar.
- **Biaya Riil per Masjid**: total token Gemini + penyimpanan Supabase + transaksi Midtrans per bulan dibanding pendapatan `Rp49.000/bulan` atau `Rp490.000/tahun`.
