# 07. Panduan Pengujian & Skenario Demo Mentor — Midtrans Payment Gateway

> **Aplikasi**: Masjid Archive (V19 — Midtrans Snap Sandbox)  
> **Tujuan**: Panduan langkah demi langkah untuk menguji dan mendemokan seluruh *Entry Point*, *Use Case* konversi, efisiensi AI/Storage, serta seluruh status transaksi & langganan di hadapan mentor.

---

## Persiapan Sebelum Mulai Demo

1. Jalankan server lokal (`npm run dev`) atau buka URL **Vercel Preview/Production**.
2. Pastikan sudah login sebagai pengurus DKM (`ADMIN` atau `BENDAHARA`).
3. Buka halaman `/langganan`, gulir ke bawah ke bagian **Mode Demo Sandbox**, lalu klik **"Reset ke Starter (0/4 AI)"**.
   - **Kondisi awal yang diharapkan**: Status paket `Starter (Gratis)`, meteran Kuota AI `0/4 total`, Storage `0.00 MB / 50.00 MB`.
4. Siapkan **Midtrans Payment Simulator** (`https://simulator.sandbox.midtrans.com/`) untuk menyimulasikan pembayaran QRIS / Virtual Account Sandbox, plus siapkan 3 contoh file uji: **Excel kas rapi (`.xlsx`)**, **PDF teks digital**, dan **foto buku kas tulisan tangan (`.jpg`/`.png`)**.

---

## Bagian 1 — Uji Semua Entry Point & Hak Akses (RBAC)

| No | Skenario Uji | Langkah Demo | Hasil yang Diharapkan |
|---|---|---|---|
| **EP-1** | Akses Jamaah (`null`) / Belum Login | Buka `/langganan` sebelum login atau pakai akun Jamaah (`role: null`). | `proxy.ts` mengalihkan ke `/login` (jika belum login) atau `/?error=forbidden` (jika Jamaah). Menu **Langganan** tidak tampil di portal publik. |
| **EP-2** | Menu Sidebar Staf | Login sebagai `ADMIN` / `BENDAHARA`, cek sidebar kiri. | Menu **"Langganan"** tampil di navigasi staf dan mengarah ke `/langganan`. |
| **EP-3** | Badge Paket di Popover Profil | Klik kartu profil di pojok kiri bawah sidebar. | Muncul menu **"Paket Langganan"** lengkap dengan badge status (`STARTER` atau `PRO`). |
| **EP-4** | Banner Pengingat (`PAST_DUE` / `H-7`) | Di `/langganan`, klik **"Simulasi Past Due (7 hr)"**, lalu buka `/dashboard` atau `/unggah`. | Di bagian atas halaman muncul banner kuning/oranye: *"Masa Aktif Pro Berakhir (Masa Tenggang 7 Hari)"* dengan tombol **"Perpanjang Paket Pro"** → `/langganan?source=renewal`. |

---

## Bagian 2 — Uji Efisiensi AI & 4 Use Case Konversi (Starter → Pro)

*(Pastikan status di-reset dulu ke **Starter `0/4`** sebelum urutan ini).*

| No | Skenario / Use Case | Langkah Demo | Hasil yang Diharapkan |
|---|---|---|---|
| **UC-1** | **Efisiensi AI: Excel & PDF Teks Digital (0 Token AI)** | 1. Unggah file **Excel rapi** & **PDF teks digital** di `/unggah`.<br>2. Buka `/laporan/[id]` lalu klik **"Ekstrak Data"**. | Data transaksi berhasil diekstrak cepat lewat parser non-AI (`modelName: ""`). Cek `/langganan`: meteran Kuota AI **tetap `0/4`** (tidak berkurang). |
| **UC-2** | **AI Tulisan Tangan & Trigger Kuota Habis (`4/4`)** | 1. Ekstrak 4 foto tulisan tangan / PDF scan (AI terpakai hingga **`4/4`**).<br>2. Pada lampiran ke-5 (foto/PDF scan), klik **"Ekstrak Data"**. | Ekstraksi ke-5 ditolak backend (`403 AI_QUOTA_EXCEEDED`). Muncul pesan batas kuota Starter habis + tombol **"Upgrade ke Pro DKM (50 AI/bln)"** → `/langganan?source=ai-limit`. |
| **UC-3** | **Trigger Fitur Pro: Ekspor Tahunan** | Saat status `STARTER`, buka `/laporan/cetak/tahunan?year=2026` lalu klik **"Cetak / Unduh PDF Resmi"**. | Backend menolak (`403 PRO_FEATURE_REQUIRED`). Muncul pesan error ramah beserta arahan upgrade ke `/langganan?source=yearly`. |
| **UC-4** | **Trigger Fitur Pro: Mutasi Kas Tunai ↔ Bank** | Saat status `STARTER`, buka `/keuangan`, klik **"Catat Mutasi Kas"**, isi nominal lalu simpan. | Backend menolak (`403 PRO_FEATURE_REQUIRED`). Muncul pesan bahwa mutasi Tunai ↔ Bank khusus Paket Pro menuju `/langganan?source=treasury`. |
| **UC-5** | **Trigger Batas Storage Starter (`50 MB`)** | Unggah berkas yang membuat total ukuran melebihi `50 MB` saat status `STARTER` (atau verifikasi via unit/API guard). | Backend menolak (`403 STORAGE_LIMIT_EXCEEDED`). Di `/unggah` muncul tombol **"Upgrade Storage ke 10 GB"** → `/langganan?source=storage-limit`. |

---

## Bagian 3 — Uji Checkout Midtrans Snap & Semua Status Transaksi

| No | Status yang Diuji | Langkah Demo | Hasil yang Diharapkan |
|---|---|---|---|
| **ST-1** | **Metode Pembayaran Syariah (Snap)** | Di `/langganan`, klik **"Pilih Pro Bulanan"** (`Rp49.000`). Lihat daftar metode bayar di popup Midtrans Snap. | Popup Snap terbuka menampilkan **QRIS, Virtual Account Bank, & E-Wallet non-paylater**. Metode kredit berbunga/PayLater (Akulaku, Kredivo, Kartu Kredit) **tidak muncul**. |
| **ST-2** | **`PENDING` (Tutup Popup / Belum Bayar)** | Pilih metode Virtual Account (mis. BCA VA), catat nomor VA, lalu klik tombol **tutup (`X`)** pada popup Snap tanpa membayar. | Muncul banner kuning **"Pembayaran Menunggu Diselesaikan"** lengkap dengan tombol **"Lanjutkan Bayar"** & **"Cek Status"**. Status paket **tetap `Starter`**, fitur Pro **belum aktif**. |
| **ST-3** | **Pembayaran Berhasil → `ACTIVE` (Pro)** | 1. Salin nomor VA / QRIS dari order `PENDING` tadi.<br>2. Bayar di **Midtrans Payment Simulator** (`simulator.sandbox.midtrans.com`).<br>3. Kembali ke `/langganan`, tunggu webhook masuk atau klik **"Cek Status"**. | `BillingOrder` berubah jadi **`PAID`**, status paket langsung menjadi **`Pro DKM Aktif` (`ACTIVE`, +30 hari)**. Kuota AI naik ke **`50/bln`**, Storage ke **`10 GB`**, Ekspor Tahunan & Mutasi Kas langsung terbuka. |
| **ST-4** | **`FAILED` / `EXPIRED` (Gagal / Kedaluwarsa)** | Buat checkout baru, lalu simulasikan transaksi ditolak (`deny`) / kedaluwarsa (`expire`) di MAP Sandbox atau via webhook test (`npm run test:payment`). | `BillingOrder` berstatus `FAILED`/`EXPIRED`. Paket tidak berubah dan user bisa membuat order checkout baru dengan aman. |
| **ST-5** | **`CANCELLED` (Hentikan Perpanjangan)** | Saat status `ACTIVE`, klik **"Hentikan Perpanjangan"** di `/langganan` (atau klik **"Simulasi Cancelled"**). | Status berubah menjadi **`Perpanjangan Dihentikan` (`CANCELLED`)**. Akses Pro (50 AI, ekspor tahunan, mutasi kas) **tetap aktif hingga akhir periode**. |
| **ST-6** | **`PAST_DUE` (Masa Tenggang 7 Hari)** | Di panel Mode Demo Sandbox, klik **"Simulasi Past Due (7 hr)"**. | Status menjadi **`Masa Tenggang (Past Due)`**. Banner peringatan oranye muncul di seluruh halaman staf, tetapi **fitur Pro masih bisa dipakai** selama 7 hari agar laporan Jumat tidak macet. |
| **ST-7** | **`SUSPENDED` (Refund / Dibekukan)** | Di panel Mode Demo Sandbox, klik **"Simulasi Suspended"**. | Status menjadi **`Dibekukan (Suspended)`**. Fitur Pro (AI ke-5, Ekspor Tahunan, Mutasi Kas) langsung **terkunci kembali (`403`)**, namun **seluruh data arsip lama & portal publik jemaah tetap tampil 100%**. |
| **ST-8** | **`EXPIRED` (Masa Tenggang Berakhir)** | Di panel Mode Demo Sandbox, klik **"Simulasi Expired"**. | Status menjadi **`Kedaluwarsa (Kembali Starter)`**. Batas kembali ke Starter (4 AI & 50 MB), **data arsip tetap 100% aman**, dan bisa diaktifkan lagi kapan saja via checkout Pro. |

---

## Bagian 4 — Uji Keamanan & Anti-Regresi Otomatis (Terminal)

Untuk membuktikan hal-hal yang sulit diklik manual di browser (seperti manipulasi harga, signature palsu, dan webhook dikirim 2x), jalankan di terminal sebelum atau saat sesi tanya jawab mentor:

```bash
npm run test:payment
```

**Hasil yang Diharapkan (`15/15 PASS`)**:
1. Webhook dengan **`signature_key` palsu** ditolak **`403 Forbidden`**.
2. Webhook dengan **`order_id` tidak dikenal** ditolak **`404 Not Found`**.
3. Webhook dengan **nominal berbeda** dari DB (mis. `Rp1.000` untuk paket `Rp49.000`) ditolak **`400 Bad Request`** dan Pro **tidak** aktif.
4. **Duplicate webhook** (payload `settlement` dikirim 2 kali berturut-turut) ditangani *idempotent* (`200 OK`) — masa aktif tetap `+30 hari`, **tidak** bertambah menjadi 60 hari.
5. Seluruh transisi `pending`, `deny`, `cancel`, `expire`, dan `refund` (`SUSPENDED`) tercatat akurat di `BillingOrder` & `PaymentEvent`.
