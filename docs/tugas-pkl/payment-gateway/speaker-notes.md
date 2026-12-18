# Panduan Bicara Presentasi (10–15 Menit) & Latihan Q&A — Masjid Archive

> **Tujuan**: Membantu Reza mempresentasikan [Presentasi_Payment_Gateway_Masjid_Archive.pptx](file:///d:/projects/masjid-archive/docs/tugas-pkl/payment-gateway/Presentasi_Payment_Gateway_Masjid_Archive.pptx) dengan bahasa yang santai, natural, dan percaya diri di depan mentor (10–15 menit presentasi + 10 menit Q&A).

---

## 1. Kamus Istilah Singkat (Biar Tidak Kagok Saat Ditanya)

| Istilah di Slide | Arti Sederhananya |
|---|---|
| **Midtrans Snap (Popup)** | Jendela pembayaran siap pakai dari Midtrans yang muncul di atas halaman kita, jadi kita tidak perlu bikin form QRIS/VA sendiri. |
| **Snap Token** | Kode unik sementara dari Midtrans (diminta oleh server kita) supaya browser bisa membuka popup pembayaran untuk order tertentu. |
| **Webhook** | Pesan otomatis dari server Midtrans ke server kita untuk memberi tahu: *"Order ini sudah benar-benar lunas / gagal / kedaluwarsa."* |
| **Verifikasi SHA-512 (`signature_key`)** | Tanda tangan digital di setiap webhook. Server kita menghitung ulang pakai `Server Key` rahasia—kalau cocok berarti asli dari Midtrans, kalau beda berarti palsu dan langsung ditolak. |
| **Idempotency (Anti Proses Ganda)** | Aturan supaya kalau Midtrans mengirim notif "lunas" 2 kali, server kita cuma memproses 1 kali (masa aktif tidak jadi 60 hari dari 1x bayar). |
| **Manual Renewal** | Pengurus DKM memperpanjang paket secara manual via QRIS/VA saat mau habis (bukan auto-debit kartu kredit). |
| **Grace Period (`Past Due`)** | Masa tenggang **7 hari** setelah paket habis: fitur Pro masih bisa dipakai sementara sambil muncul banner pengingat, biar laporan hari Jumat tidak macet mendadak. |
| **Backend Entitlement Guard** | Pengecekan hak akses paket langsung di server (API), bukan cuma menyembunyikan tombol di tampilan browser. |

---

## 2. Naskah Bicara per Slide (Total ~12 Menit)

### Slide 1 — Product Overview (~1 menit)
> "Halo semuanya, saya Reza. Hari ini saya akan mempresentasikan rencana implementasi Payment Gateway Midtrans untuk aplikasi saya, **Masjid Archive**.
>
> Masjid Archive adalah aplikasi arsip dan transparansi kas mingguan masjid—saat ini sudah jalan sebagai pilot di DKM Masjid Al-Luqman, Subang. Bendahara tinggal foto buku kas tulisan tangan, AI membantu mengekstraknya otomatis, lalu setelah diverifikasi langsung tampil ke portal jemaah tanpa login.
>
> Untuk monetisasi, sesuai Market Sizing kemarin, portal jemaah **gratis selamanya**, sedangkan yang membayar adalah **pengurus DKM** untuk **Paket Pro DKM** seharga **Rp49.000/bulan** atau **Rp490.000/tahun**—setara sekitar Rp12 ribu per pekan, sama seperti biaya cetak mading fisik."

### Slide 2 — Existing Architecture (~1 menit)
> "Secara teknis, Masjid Archive dibangun pakai **Next.js 16 App Router**, **PostgreSQL + Prisma**, **NextAuth Google OAuth**, dan sudah live di **Vercel** yang otomatis HTTPS.
>
> Satu temuan penting saat saya analisis kode: di database kita **sudah ada tabel `Transaction`** yang dipakai untuk mencatat pemasukan dan pengeluaran kas masjid. Jadi untuk pembayaran Midtrans nanti, tabelnya wajib dipisah supaya tidak bentrok dengan data kas."

### Slide 3 — Payment Model (~1,5 menit)
> "Untuk model pembayarannya, saya memilih **Subscription dengan Manual Renewal** melalui Midtrans Snap—**bukan** One-Time dan **bukan** Auto-Debit Recurring.
>
> Alasannya ada dua: pertama, aplikasi punya biaya rutin bulanan untuk AI Gemini dan storage (~Rp7.500/masjid/bulan), jadi tidak cocok bayar sekali seumur hidup. Kedua, saya sudah cek dokumentasi resmi Midtrans: fitur auto-debit Subscription API hanya mendukung **Kartu Kredit dan GoPay Tokenization**. Padahal pengurus DKM masjid di Indonesia hampir tidak pernah pakai kartu kredit untuk kas masjid—mereka biasa bayar lewat **QRIS atau Transfer VA Bank**.
>
> Selain itu, kita **tidak pakai masa trial terpisah** karena Paket Starter sudah gratis selamanya dengan kuota 4 ekstraksi AI per bulan—pas untuk 4 hari Jumat pertama agar bendahara bisa langsung merasakan manfaatnya."

### Slide 4 — User Conversion Flow (~1 menit)
> "Bagaimana kita mendorong DKM dari gratis ke berbayar? Saya rancang 3 momen utama yang natural:
> 1. **Saat kuota AI gratis (4/4) habis**—misalnya di bulan yang punya 5 hari Jumat atau ada nota tambahan. Muncul popup penawaran naik ke 50 AI per bulan.
> 2. **Saat mencoba fitur Pro**—seperti cetak laporan tahunan 12 bulan atau catat mutasi kas tunai ke bank.
> 3. **Di halaman `/langganan` dan banner pengingat H-7** menjelang masa aktif habis.
>
> Intinya kita tawarkan upgrade tepat saat pengurus sudah merasakan manfaatnya, bukan menghalangi dari awal."

### Slide 5 — Payment Entry Points (~45 detik)
> "Di aplikasi ada 6 titik masuk menuju pembayaran: menu sidebar `/langganan`, popup batas kuota AI di halaman detail laporan, tombol ekspor tahunan, tombol mutasi kas di `/keuangan`, banner pengingat H-7 di bagian atas area staf, dan badge status paket di kaki sidebar.
>
> Prioritas utamanya adalah **batas kuota AI 4/4** dan **halaman `/langganan`**, karena itu yang paling sering ditemui bendahara tiap Jumat."

### Slide 6 — Checkout & Payment Flow (~1 menit)
> "Alur bayarnya 5 langkah: pengurus pilih paket di `/langganan`, cek ringkasan order, lalu klik bayar. Server kita membuat order dan meminta **Snap Token** ke Midtrans, lalu browser membuka **Midtrans Snap Popup**.
>
> Satu keputusan penting di sini: di akun Sandbox Midtrans default-nya aktif Akulaku, Kredivo, dan PayLater. Untuk Masjid Archive, metode kredit/paylater berbunga itu akan kita **matikan** lewat `enabled_payments`, jadi yang tampil hanya **QRIS, Transfer VA Bank, dan E-Wallet non-paylater** agar sesuai dengan nilai syariah DKM.
>
> Kalau masih pending atau popup ditutup, Pro belum aktif dan muncul tombol *Lanjutkan Bayar* serta *Cek Status*."

### Slide 7 — Subscription Lifecycle (~1,5 menit)
> "Untuk siklus hidup langganannya ada 6 status internal: **Starter** (default gratis), **Active** (Pro berjalan), **Past Due**, **Cancelled**, **Expired**, dan **Suspended**.
>
> Kalau masa Pro habis dan pengurus lupa bayar, saya kasih **Masa Tenggang (Grace Period) 7 hari** di status `Past Due`. Kenapa 7 hari? Supaya aman **1 siklus laporan Jumat**—operasional bendahara tidak langsung macet mendadak, sambil ada banner pengingat di atas.
>
> Kalau lewat 7 hari tetap belum bayar, baru turun ke `Expired` (kembali ke batas Starter 4 AI/bln). Yang paling penting: **semua data arsip lama 100% aman, tidak dihapus**, dan portal publik jemaah tetap bisa diakses gratis. Kalau ada pembatalan (`Cancelled`), akses Pro tetap jalan sampai akhir periode yang sudah dibayar. Kalau ada refund penuh lewat dashboard Midtrans, akses Pro langsung dicabut."

### Slide 8 — Technical Architecture (~1 menit)
> "Di arsitektur teknis, tanggung jawab dibagi tegas:
> - **Frontend** hanya memegang `Client Key` untuk membuka popup Snap dan menampilkan status.
> - **Backend** memegang `Server Key`, menentukan harga mutlak dari katalog server, membuat order, menerima webhook, dan mengecek hak akses paket di setiap endpoint Pro.
>
> Untuk cek masa habis/masa tenggang, server menghitungnya langsung setiap kali status paket dicek—jadi akurat detik itu juga tanpa perlu cron job berbayar."

### Slide 9 — API & Database Design (~1 menit)
> "Ada 7 endpoint API baru, intinya: buat checkout, lihat riwayat tagihan, lihat status paket, cek status manual ke Midtrans (kalau webhook telat), batal langganan, dan satu pintu khusus `/api/webhooks/midtrans` yang dilindungi tanda tangan SHA-512.
>
> Di database Prisma kita tambah 3 tabel baru yang terpisah dari tabel `Transaction` kas masjid:
> 1. **`Subscription`**: menyimpan status paket aktif masjid dan masa berlakunya. Ada kolom `workspaceKey` supaya nanti gampang dikembangkan jadi multi-masjid.
> 2. **`BillingOrder`**: menyimpan setiap transaksi Midtrans, lengkap dengan kolom `appliedAt` sebagai pengunci agar satu order tidak pernah menambah masa aktif dua kali.
> 3. **`PaymentEvent`**: mencatat seluruh log webhook masuk dengan `eventKey` unik untuk audit dan anti proses ganda."

### Slide 10 — Security & Error Handling (~1 menit)
> "Dari sisi keamanan, ada 6 pilar utama yang saya terapkan: `Server Key` hanya di server, cek tanda tangan digital **SHA-512** di setiap webhook, **anti proses ganda** pakai `eventKey` + `appliedAt`, harga 100% ditentukan server (bukan dari browser), status lunas hanya percaya dari webhook/cek status server, dan hanya akun `ADMIN`/`BENDAHARA` yang boleh melakukan pembayaran.
>
> Untuk error handling: webhook duplikat langsung dibalas `200 OK` tanpa tambah durasi; tanda tangan palsu ditolak `403`; nominal beda ditolak `400`; dan kalau webhook telat masuk, ada tombol **Cek Status** yang langsung menanyakan status ke API Midtrans."

### Slide 11 — Testing Strategy (~45 detik)
> "Semua pengujian dilakukan di **Midtrans Sandbox** akun `Masjid-Archive` memakai **Midtrans Payment Simulator** (QRIS & VA) dan webhook HTTPS lewat Vercel Preview.
>
> Total ada **14 skenario uji** (diringkas jadi 7 kelompok di slide): mulai dari bayar sukses, pending, gagal, kedaluwarsa, kirim webhook 2x, signature palsu, nominal beda, sampai cek batas kuota AI ke-5 dan RBAC. Saya juga akan tambahkan skrip tes otomatis `npm run test:payment` agar semua fitur lama (285+ tes) tetap aman tanpa regresi."

### Slide 12 — Task Breakdown & Timeline (~45 detik)
> "Terakhir, seluruh pekerjaan saya pecah menjadi **12 task kecil (`PAY-01` s/d `PAY-12`)**, masing-masing 2 sampai 6 jam (total 47 jam) yang akan dimasukkan ke GitHub Project `masjid-archive`.
>
> Target pengerjaannya **3 minggu** setelah rencana ini disetujui—Minggu 1 fokus database, API checkout & webhook; Minggu 2 fokus halaman `/langganan`, popup Snap & batas akses server; Minggu 3 fokus riwayat tagihan, 14 skenario testing Sandbox, dan deploy Vercel dengan target selesai **31 Desember 2026**.
>
> Sekian presentasi dari saya, terima kasih—silakan jika ada masukan atau pertanyaan!"

---

## 3. Simulasi 8 Pertanyaan Kritis Mentor (Persiapan Q&A 10 Menit)

**Q1: "Kenapa aplikasimu masih 1 masjid tapi kamu bikin fitur langganan SaaS?"**
> **Jawab**: *"Betul Pak/Bu, saat ini Masjid Archive memang pilot 1 masjid (DKM Al-Luqman), tapi di Market Sizing target bisnisnya adalah SaaS DKM. Jadi di fase ini saya membangun modul billing, webhook, dan pembatasan fiturnya secara penuh dulu di instansi pilot tanpa merombak total ke multi-tenant agar 43 fitur yang sudah live tidak rusak. Di tabel `Subscription` sudah saya siapkan kolom `workspaceKey`—jadi saat nanti ekspansi ke multi-masjid, tinggal diganti jadi `mosqueId`."*

**Q2: "Kenapa tidak pakai Midtrans Subscription API biar otomatis ketagih tiap bulan?"**
> **Jawab**: *"Saya sudah cek dokumentasi resmi Midtrans: Subscription API hanya mendukung Kartu Kredit dan GoPay Tokenization (dengan aktivasi tambahan). Pengurus DKM masjid umumnya membayar pakai QRIS atau Transfer VA dari rekening kas masjid, hampir tidak pernah pakai kartu kredit. Jadi Manual Renewal via Snap jauh lebih realistis, didukung pengingat H-7 dan masa tenggang 7 hari."*

**Q3: "Bagaimana kalau user nakal mengubah harga Rp49.000 jadi Rp1 di browser (Inspect Element)?"**
> **Jawab**: *"Tidak bisa, karena frontend **tidak pernah mengirim nominal harga**. Frontend cuma mengirim kode paket (`PRO_MONTHLY` atau `PRO_YEARLY`). Server yang menentukan harganya Rp49.000 / Rp490.000 dari katalog di backend. Selain itu, saat webhook balik dari Midtrans, server mencocokkan lagi `gross_amount` dengan yang tersimpan di database—kalau beda, langsung ditolak dan Pro tidak diaktifkan."*

**Q4: "Bagaimana kalau user sudah bayar di popup Snap, lalu langsung dapat callback `onSuccess` di browser—kenapa tidak langsung aktifkan Pro di situ saja?"**
> **Jawab**: *"Karena callback di browser bisa dimanipulasi lewat DevTools atau gagal jalan kalau sinyal putus/tab ditutup. Jadi `onSuccess` di browser cuma buat menampilkan tulisan 'Memverifikasi pembayaran...'. Satu-satunya yang boleh mengaktifkan Paket Pro adalah **Webhook Midtrans yang lolos cek SHA-512 di server**, atau lewat tombol **Cek Status** yang server kita tanyakan langsung ke API Midtrans."*

**Q5: "Bagaimana kalau Midtrans mengirim webhook 'settlement' dua kali karena jaringan lag? Apa masa aktifnya jadi 60 hari?"**
> **Jawab**: *"Tidak, karena kita pakai pengunci dua lapis (idempotency): pertama, tabel `PaymentEvent` punya `eventKey` unik (`orderId:status:code`); kedua, tabel `BillingOrder` punya kolom `appliedAt` yang di-update dalam satu transaksi database (`prisma.$transaction`) dengan syarat `appliedAt` masih kosong. Jadi webhook kedua otomatis diabaikan dan tetap dibalas `200 OK`."*

**Q6: "Kalau DKM berhenti bayar dan statusnya `Expired`, data laporan kas mereka hilang tidak?"**
> **Jawab**: *"Sama sekali tidak hilang. Semua data arsip kas, donatur, dan portal transparansi untuk jemaah tetap 100% aman dan bisa dilihat. Yang kembali ke batas Starter hanya kuota AI (kembali 4 dokumen/bulan) dan fitur Pro seperti ekspor tahunan atau catat mutasi kas."*

**Q7: "Kenapa menonaktifkan Akulaku, Kredivo, dan PayLater di Snap?"**
> **Jawab**: *"Karena target pelanggan kita adalah pengurus DKM masjid. Metode paylater/kredit berbunga kurang sesuai dengan nilai syariah pengelolaan kas masjid. Jadi lewat parameter `enabled_payments`, kita fokuskan ke QRIS, Transfer Virtual Account Bank, dan E-Wallet non-paylater."*

**Q8: "Gimana cara kamu menguji webhook Midtrans saat masih coding di laptop (localhost)?"**
> **Jawab**: *"Karena Midtrans butuh alamat HTTPS publik untuk mengirim webhook, saat development saya akan uji lewat **Vercel Preview Deployment** (yang otomatis dapat URL HTTPS setiap push branch) atau memakai tunnel seperti ngrok/cloudflared yang didaftarkan di Notification URL Sandbox."*
