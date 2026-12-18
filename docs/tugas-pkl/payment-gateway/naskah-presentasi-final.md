# Naskah Presentasi Lengkap (Slide 01–12)
**Masjid Archive — Rencana Integrasi Payment Gateway Midtrans**

- **Presenter:** Reza Dwi Prasetya (Intern PKL)
- **Audiens:** Mentor PKL (POV *design review* & pertanggungjawaban keputusan teknis)
- **Total Durasi Bicara:** ±15 menit (ditambah Q&A ±10 menit)
- **Pola Tetap Setiap Slide:** `1. Pembuka & Konteks` → `2. Isi Utama (Urut Kotak/Baris)` → `3. Alasan Keputusan / Penekanan` → `4. Transisi`

---

## Slide 01 — Product Overview (±1 menit)

### 1. Pembuka & Identitas *(Header Slide)*
> "Selamat pagi/siang Pak/Bu. Saya **Reza Dwi Prasetya**, izin mempresentasikan hasil rancangan integrasi payment gateway **Midtrans** untuk aplikasi **Masjid Archive**—yang saat ini dipilotkan di DKM Masjid Al-Luqman Subang dan sudah live di `masjid-archive.vercel.app`."

### 2. Isi Utama per Kotak *(Urut 5 blok)*
- **Fungsi utama:** "Secara ringkas, fungsi utama aplikasi ini adalah mendigitalkan foto buku kas mingguan masjid—baik foto, PDF, maupun Excel—otomatis pakai AI tanpa ketik ulang, lalu hasilnya tampil di portal transparansi publik tanpa login."
- **Target pengguna:** "Untuk target penggunanya, saya pisahkan antara pengguna dan pembayar: jemaah serta staf DKM adalah penggunanya (jemaah gratis selamanya), sedangkan yang membayar adalah pengurus DKM atau yayasan lewat akun **ADMIN** dan **BENDAHARA**."
- **Yang dibayar:** "Yang dibayar berupa langganan **Paket Pro DKM** sebesar **Rp49.000/bulan** (30 hari) atau **Rp490.000/tahun** (365 hari, hemat 2 bulan)."
- **Momen pembayaran:** "Momen pembayarannya ada di menu `/langganan`, biasanya terpicu saat kuota AI gratis 4 dokumen/bulan habis, atau saat pengurus mau memakai fitur Pro seperti ekspor tahunan dan mutasi kas."
- **Setelah bayar:** "Setelah pembayaran berhasil, kuota AI naik dari **4 menjadi 50 dokumen/bulan**, ditambah kategori pengeluaran otomatis AI, pencatatan mutasi Kas Tunai ke Bank, dan ekspor tahunan PDF/Excel."

### 3. Alasan Keputusan *(Kotak Bawah)*
> "Alasan saya menetapkan harga ini: jika dibagi per pekan hanya sekitar **Rp12.000**—setara biaya cetak mading masjid—sehingga masuk akal untuk kas DKM, tapi tetap bernilai karena menghemat waktu rekap bendahara dan menjaga arsip."

### 4. Transisi ke Slide 2
> "Selanjutnya di **Slide 2**, saya petakan arsitektur aplikasi yang sudah ada sekarang untuk melihat bagian mana yang perlu ditambah atau diubah."

---

## Slide 02 — Existing Application Architecture (±1 menit)

### 1. Pembuka & Konteks Slide *(Header Slide)*
> "Di **Slide 2**, ini adalah stack yang **benar-benar sudah terpakai** di Masjid Archive beserta catatan penyesuaian untuk Midtrans."

### 2. Isi Utama per Baris Tabel *(Urut dari atas ke bawah)*
- **Frontend:** "Di Frontend saya pakai **Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4, dan shadcn/ui**. Penambahannya nanti memuat `snap.js` dengan Client Key di `/langganan`, modal kuota AI, dan banner pengingat."
- **Backend:** "Di Backend sudah ada **30 Next.js Route Handlers**. Saya akan tambah **7 API pembayaran** termasuk `/api/webhooks/midtrans`, dengan Server Key yang hanya disimpan di server."
- **Database:** "Di Database saya pakai **PostgreSQL (Vercel Postgres) dan Prisma 5.22**. Karena tabel `Transaction` sudah terpakai untuk kas masjid, tabel pembayaran saya pisah menjadi 3 tabel baru: `Subscription`, `BillingOrder`, dan `PaymentEvent`."
- **Authentication:** "Untuk Auth sudah jalan **NextAuth.js (Google OAuth, JWT)** lewat `proxy.ts` dan `lib/auth-guard.ts`. Nantinya `/langganan` saya kunci khusus ADMIN dan BENDAHARA, sementara webhook diverifikasi pakai signature **SHA-512**."
- **Hosting / Deployment:** "Hosting di **Vercel Production** dan **Supabase Storage**. Ini sudah mendukung HTTPS otomatis yang menjadi syarat webhook Midtrans, dan key Sandbox serta Production saya pisah."
- **API Architecture:** "Pola API-nya **REST JSON**. Pengecekan login dan hak akses paket saya taruh di server—kalau kuota habis langsung tolak **403**."
- **Notification Service:** "Untuk notifikasi, tahap awal (*Must*) saya pakai notifikasi dalam aplikasi lewat lonceng AppShell, banner, dan toast; sedangkan Email/WA masuk tahap berikutnya (*Could*)."

### 3. Alasan Keputusan *(Kotak Bawah)*
> "Dari pemetaan ini, bagian **Backend dan Database** yang paling terdampak, karena penentuan harga, Snap token, verifikasi webhook, dan cek hak akses harus dikontrol penuh di server agar tidak mengganggu **43 fitur kas** yang sudah berjalan."

### 4. Transisi ke Slide 3
> "Berikutnya di **Slide 3**, saya jelaskan alasan pemilihan **Payment Model**-nya."

---

## Slide 03 — Payment Model (±1 menit)

### 1. Pembuka & Konteks Slide *(Header Slide)*
> "Masuk ke **Slide 3, Payment Model**. Di sini saya memisahkan antara **model akses** dan **mekanisme penagihannya**, karena subscription tidak selalu harus pakai recurring otomatis."

### 2. Isi Utama per Bagian *(Urut 4 kotak perbandingan → 2 kotak detail paket)*
- **One-Time vs Subscription:** "Saya **tidak memilih One-Time** karena aplikasi punya biaya rutin bulanan untuk AI Gemini dan storage sekitar Rp7.500/bulan. Jadi saya pilih **Subscription** dengan masa aktif 30 hari atau 365 hari."
- **Recurring vs Manual Renewal:** "Untuk mekanisme penagihan, saya **tidak memilih Recurring** karena auto-debit Midtrans hanya mendukung Kartu Kredit dan GoPay serta butuh aktivasi khusus. Saya pilih **Manual Renewal**, jadi DKM perpanjang sendiri via Snap memakai QRIS, Transfer VA Bank, atau E-Wallet non-paylater."
- **Apa yang dibayar user?:** "Skemanya **Starter Rp0** gratis selamanya (4 AI/bulan) dan **Pro DKM Rp49.000/bulan** atau **Rp490.000/tahun**. Saya tidak buat trial terpisah karena Starter sudah gratis."
- **Apa yang didapat setelah bayar?:** "Setelah bayar, pengurus dapat 50 ekstraksi AI/bulan, kategori pengeluaran otomatis, mutasi Kas Tunai ↔ Bank, dan ekspor tahunan 12 bulan, sementara portal jemaah tetap gratis."

### 3. Alasan Keputusan *(Kotak Bawah)*
> "Alasan saya memilih kombinasi ini: di lapangan, pengurus DKM membayar memakai kas atau rekening masjid lewat QRIS dan VA Bank, bukan kartu kredit. Jadi Manual Renewal via Snap paling cocok, sesuai nilai syariah, dan konsisten dengan dokumen Market Sizing kemarin."

### 4. Transisi ke Slide 4
> "Setelah model pembayarannya jelas, di **Slide 4** saya bahas **User Conversion Flow**—kapan dan bagaimana user Starter diarahkan untuk upgrade."

---

## Slide 04 — User Conversion Flow (±1,5 menit)

### 1. Pembuka & Konteks Slide *(Header Slide)*
> "Masuk ke **Slide 4, User Conversion Flow**. Di sini saya merancang **3 situasi utama** bagaimana user dari paket gratis diarahkan ke paket berbayar, lengkap dengan trigger, tampilan, value, CTA, dan halaman tujuannya."

### 2. Isi Utama per Bagian *(Urut 3 situasi → kotak perbandingan)*
- **Situasi #1 · Kuota AI Habis (4/4):** "Situasi pertama, saat **kuota AI gratis habis**. Triggernya ketika bendahara klik **Ekstrak AI untuk dokumen ke-5** di bulan berjalan. Sistem menampilkan popup bahwa kuota Starter 4/4 sudah habis, dengan pesan value naik ke **50 AI/bulan** (~Rp12rb/pekan) tanpa ketik ulang. CTA-nya **'Upgrade ke Pro DKM'** yang mengarah ke `/langganan?source=ai-limit`."
- **Situasi #2 · Mencoba Fitur Pro:** "Situasi kedua, saat user **mencoba fitur Pro yang terkunci**, misalnya klik **Ekspor Tahunan** atau **Catat Mutasi Kas**. Tampilannya berupa popup info fitur Pro bergembok, menjelaskan manfaat laporan A4 12 bulan sekali klik dan pemisahan kas tunai vs bank. CTA-nya **'Aktifkan Paket Pro'** menuju `/langganan?source=pro-feature`."
- **Situasi #3 · Menu `/langganan` & Pengingat H-7:** "Di situasi ketiga, karena user **sudah berada di halaman `/langganan`**—baik dari sidebar maupun setelah klik banner H-7—di sana tampil kartu perbandingan Starter vs Pro beserta sisa kuota AI. Begitu mereka klik **'Pilih Pro'** atau **'Perpanjang Sekarang'**, tidak pindah halaman lagi, melainkan langsung tampil **ringkasan order** lalu memunculkan **Midtrans Snap Popup** di halaman yang sama."
- **Ringkasan Gratis vs Berbayar *(Kotak Perbandingan)*:** "Di bagian bawahnya saya rangkum batas yang jelas: **Starter Rp0** sudah cukup untuk portal publik gratis selamanya, arsip dasar, 4 ekstraksi AI/bulan, dan ekspor mingguan/bulanan. Sementara **Pro DKM** membuka 50 AI/bulan, kategori pengeluaran otomatis, mutasi Kas Tunai ↔ Bank, dan ekspor tahunan."

### 3. Alasan Keputusan *(Kotak Bawah)*
> "Alasan saya mendesain alur konversi seperti ini: penawaran upgrade baru muncul **tepat di saat bendahara sudah merasakan manfaat AI**—yaitu di ekstraksi ke-5 atau saat butuh laporan tahunan—bukan langsung dihadang paywall sejak awal, supaya aplikasinya mudah dicoba dulu."

### 4. Transisi ke Slide 5
> "Dari 3 situasi konversi tadi, di **Slide 5** saya petakan secara spesifik semua **Payment Entry Points** di antarmuka aplikasi beserta lokasi komponen dan kondisi munculnya."

---

## Slide 05 — Payment Entry Points (±1 menit)

### 1. Pembuka & Konteks Slide *(Header Slide)*
> "Masuk ke **Slide 5, Payment Entry Points**. Di tabel ini saya memetakan secara detail **6 titik masuk pembayaran** di UI Masjid Archive—mulai dari lokasi komponennya, kapan muncul, sampai paket yang direkomendasikan dan halaman tujuannya."

### 2. Isi Utama per Baris Tabel *(Urut baris 1 sampai 6)*
1. **Halaman Paket (`/langganan`):** "Pertama, **Halaman Paket** di menu sidebar `/langganan`. Ini selalu muncul khusus untuk **ADMIN dan BENDAHARA** untuk memilih Pro Bulanan atau Tahunan, lalu langsung memicu **Snap Popup di `/langganan`**."
2. **Batas Kuota AI (`/laporan/[id]`):** "Kedua, **Batas Kuota AI** di panel ekstraksi `/laporan/[id]`. Muncul saat paket masih Starter dan kuota AI bulan ini sudah mencapai **4**. Saat klik Ekstrak AI lalu Upgrade, default-nya diarahkan ke Pro Bulanan lewat `/langganan?source=ai-limit`."
3. **Fitur Terkunci — Ekspor Tahunan (`/`):** "Ketiga, **tombol Ekspor Tahunan** di halaman utama (`/`). Saat staf Starter klik Unduh Tahunan, diarahkan ke `/langganan?source=yearly` dengan rekomendasi **Pro Tahunan** yang hemat 2 bulan."
4. **Fitur Terkunci — Mutasi Kas (`/keuangan`):** "Keempat, **tombol Catat Mutasi** di `/keuangan`. Jika diklik oleh user Starter, akan diarahkan ke `/langganan?source=treasury` untuk memilih Pro Bulanan atau Tahunan."
5. **Banner Pengingat (`AppShell` bagian atas):** "Kelima, **Banner Pengingat** di bagian atas area staf (`AppShell`). Ini hanya muncul saat sisa masa aktif Pro tinggal **7 hari atau masuk Masa Tenggang**, dan mengarah ke `/langganan?source=renewal` sesuai paket terakhir yang aktif."
6. **Badge Paket (`AppShell` kaki sidebar):** "Keenam, **Badge Paket** di kaki sidebar yang selalu tampil sebagai indikator status Starter atau Pro, dan bisa diklik kapan saja untuk menuju `/langganan`."

### 3. Alasan Keputusan *(Kotak Bawah)*
> "Sebagai **alasan keputusan**, dari 6 titik masuk ini saya memprioritaskan **Batas Kuota AI (4/4)** dan halaman **`/langganan`**, karena keduanya langsung bersentuhan dengan rutinitas utama bendahara setiap Jumat saat memfoto buku kas dan mengekstraknya dengan AI."

### 4. Transisi ke Slide 6
> "Setelah user masuk dari salah satu entry point tadi dan siap membayar, di **Slide 6** saya jelaskan alur **Checkout & Payment Flow** dari pilih paket sampai akses Pro aktif."

---

## Slide 06 — Checkout & Payment Flow (±1,5 menit)

### 1. Pembuka & Konteks Slide *(Header Slide)*
> "Masuk ke **Slide 6, Checkout & Payment Flow**. Di sini saya merancang alur pembayaran dari sisi user sampai status paket aktif dalam **5 tahap**, beserta mode Snap, filter metode pembayaran, dan penanganan kondisi pending atau gagal."

### 2. Isi Utama per Bagian *(Urut 5 langkah → 3 kotak detail)*
- **Alur 5 Langkah Checkout:**
  1. **Pilih paket** — staf memilih Pro Bulanan atau Tahunan di `/langganan`.
  2. **Review order** — tampil ringkasan nama paket, durasi 30 atau 365 hari, dan total harga untuk dicek ulang.
  3. **Bayar via Snap** — begitu konfirmasi, backend membuat `BillingOrder` dan meminta **Snap Token** ke Midtrans, lalu popup Snap terbuka untuk pembayaran.
  4. **Webhook** — setelah user bayar, Midtrans mengirim notifikasi ke server kita dan server memverifikasinya.
  5. **Akses aktif** — baru setelah terverifikasi lunas di server, status order berubah **Lunas** dan **Paket Pro langsung aktif** dengan kuota 50 AI/bulan.
- **Mode Snap:** "Untuk **Mode Snap**, saya memakai **Popup (`window.snap.pay`)** supaya user tetap berada di `/langganan` tanpa keluar aplikasi, tapi tetap saya siapkan **link cadangan (redirect)** kalau seandainya popup terblokir di browser tertentu."
- **Metode pembayaran:** "Untuk **metode pembayaran**, saya hanya mengaktifkan **QRIS, Transfer VA Bank, dan E-Wallet non-paylater**. Metode cicilan/paylater seperti Akulaku, Kredivo, dan GoPay/SPayLater sengaja dimatikan agar sesuai dengan nilai syariah masjid."
- **Penanganan Pending, Tutup Popup & Gagal:** "Untuk kondisi **Pending**—termasuk jika user menutup popup Snap sebelum selesai bayar—status order tetap `PENDING` dan Pro **belum aktif**; di halaman `/langganan` muncul banner kuning dengan tombol **Lanjutkan Bayar** dan **Cek Status**. Sedangkan jika **Gagal atau Kedaluwarsa**, tampil pesan ramah dan tombol **Coba Lagi** untuk membuat order baru."

### 3. Alasan Keputusan *(Kotak Bawah)*
> "Alasan keputusan saya: mode Popup lebih mulus dipakai di HP maupun laptop. Dan yang paling penting dari sisi teknis, callback frontend atau redirect URL **tidak saya jadikan bukti pembayaran**—aplikasi hanya menganggap lunas berdasarkan **Webhook yang diverifikasi server** atau pengecekan status langsung ke API Midtrans."

### 4. Transisi ke Slide 7
> "Setelah pembayaran berhasil dan paket aktif, di **Slide 7** saya jelaskan **Subscription Lifecycle**—bagaimana status langganan berubah dari aktif, masa tenggang, dibatalkan, sampai kedaluwarsa."

---

## Slide 07 — Subscription Lifecycle (±1,5 menit)

### 1. Pembuka & Konteks Slide *(Header Slide)*
> "Masuk ke **Slide 7, Subscription Lifecycle**. Yang saya tampilkan di sini adalah **status bisnis internal langganan** di tabel `Subscription`—berbeda dengan status transaksi Midtrans—mulai dari awal pakai sampai perpanjangan, pembatalan, dan refund."

### 2. Isi Utama per Bagian *(Urut 6 status → 3 kotak aturan → jaminan data & refund)*
- **6 Status Langganan:**
  1. **Starter (No Trial)** — paket awal gratis selamanya dengan 4 AI/bulan dan portal publik.
  2. **Active** — paket Pro berjalan penuh dengan 50 AI/bulan, ekspor tahunan, dan mutasi kas.
  3. **Past Due (7 hari)** — jika jatuh tempo terlewat, sistem memberi **masa tenggang 7 hari** (1 pekan tambahan) di mana Pro tetap aktif sambil menampilkan banner pengingat perpanjangan.
  4. **Cancelled** — jika pengurus membatalkan langganan, fitur Pro tetap berjalan sampai akhir periode yang sudah dibayar, baru setelah itu masuk Expired.
  5. **Expired** — setelah masa tenggang habis, akses kembali ke Starter, namun seluruh arsip kas masjid tetap aman.
  6. **Suspended** — status khusus untuk membekukan akses Pro seketika jika terjadi refund penuh atau sengketa pembayaran.
- **Perpanjangan Manual:** "Untuk **perpanjangan**, karena saya tidak memakai auto-debit Midtrans yang mensyaratkan kartu kredit atau GoPay, DKM memperpanjang secara manual via Snap (QRIS/VA) dibantu banner pengingat **H-7**."
- **Gagal Bayar & Masa Tenggang:** "Kalau order gagal atau kedaluwarsa, pengurus bisa langsung membuat order baru via Snap. Dan jika memang telat bayar melewati jatuh tempo, **masa tenggang 7 hari** memberi ruang aman minimal **1 siklus rekap Jumat**."
- **Batal & Ganti Paket (Bulanan ↔ Tahunan):** "Kalau staf memilih batal, akses tetap jalan sampai akhir periode. Lalu jika ingin **ganti paket antara Bulanan dan Tahunan**, saya tidak memakai perhitungan prorata yang rumit—durasi paket baru langsung **ditambahkan di akhir masa aktif** yang tersisa."
- **Jaminan Data & Refund:** "Terakhir, soal **data dan refund**: saat status menjadi Expired, semua arsip kas dan portal publik jemaah tetap **100% aman dan bisa diakses**. Sementara jika ada refund penuh melalui dashboard Midtrans, sistem langsung mencabut akses Pro."

### 3. Alasan Keputusan *(Kotak Bawah)*
> "Alasan keputusan saya: kombinasi **perpanjangan manual dan masa tenggang 7 hari** menjaga agar pencatatan kas Jumat bendahara tidak terhenti mendadak hanya karena telat perpanjang, dan adanya paket Starter gratis sudah menggantikan kebutuhan masa trial terpisah."

### 4. Transisi ke Slide 8
> "Setelah seluruh sisi bisnis dan lifecycle-nya selesai di Slide 7, mulai **Slide 8** saya masuk ke sisi teknis—dimulai dari **Technical Architecture** aliran data antara Frontend, Backend, Midtrans, dan Database."

---

## Slide 08 — Technical Architecture (±1,5 menit)

### 1. Pembuka & Konteks Slide *(Header Slide)*
> "Masuk ke **Slide 8, Technical Architecture**. Di sini saya memetakan alur teknis pembayaran ke dalam **5 blok utama** dari kiri ke kanan, diikuti daftar perubahan kode dan konfigurasi environment di bawahnya."

### 2. Isi Utama per Bagian *(Urut 5 kotak biru atas → 3 kotak tengah)*
- **5 Kotak Alur Utama *(Kiri ke kanan)*:**
  1. **Frontend:** "Di kotak pertama, **Frontend** di `/langganan` memuat `snap.js` memakai Client Key—tugasnya hanya menerima pilihan paket staf dan menampilkan popup Snap."
  2. **Backend API:** "Lanjut ke kotak kedua, **Backend API** memvalidasi user, menentukan harga langsung di server, membuat order, dan memegang **Server Key**."
  3. **Midtrans:** "Di kotak ketiga, server menghubungi **Midtrans Snap API** untuk mengambil Snap Token agar user bisa bayar—ditambah **Cek Status API** sebagai tombol cadangan."
  4. **Webhook:** "Di kotak keempat, setelah user bayar, Midtrans mengirim notifikasi ke **Webhook** kita, lalu server mengecek tanda tangan **SHA-512** dan validasi **anti-dobel**."
  5. **DB & Akses:** "Terakhir di kotak kelima, **DB & Akses** meng-update Prisma secara serentak—Order jadi Lunas dan Paket Pro aktif—sehingga pengecekan hak akses langsung membaca status terbaru dari database."
- **3 Kotak Perubahan & Environment *(Kiri ke kanan)*:**
  - **Perubahan frontend:** "Untuk **perubahan frontend**, saya menambahkan halaman `/langganan`, loader `snap.js`, popup kuota AI 4/4, badge dan banner pengingat di sidebar staf, serta proteksi rute di `proxy.ts`."
  - **Perubahan backend:** "Untuk **perubahan backend**, saya menambahkan helper Midtrans dan helper cek paket yang otomatis menghitung masa tenggang maupun expired, **7 endpoint API baru**, serta batas akses di ekstraksi AI, ekspor tahunan, dan mutasi kas."
  - **Konfigurasi environment:** "Untuk **konfigurasi environment**, mode **Sandbox** (uang simulasi) hanya untuk lokal dan Vercel Preview, sedangkan **Production** khusus di Vercel Live dengan URL webhook yang otomatis **HTTPS**."

### 3. Alasan Keputusan *(Kotak Oranye Bawah)*
> "Alasan keputusan saya: **Frontend hanya mengurus tampilan dan popup Snap**. Seluruh komponen sensitif—Server Key, penentuan harga, verifikasi webhook, dan cek hak akses—saya kunci di server agar tidak bisa dicurangi dari sisi browser."

### 4. Transisi ke Slide 9
> "Dari arsitektur umum ini, di **Slide 9** saya masuk ke rancangan detail **API & Database Design**—yaitu 7 endpoint API dan 3 tabel baru di Prisma."

---

## Slide 09 — API & Database Design (±1,5 menit)
*(Sudah disesuaikan dengan tabel 7 endpoint API penuh)*

### 1. Pembuka & Konteks Slide *(Header Slide)*
> "Masuk ke **Slide 9, API & Database Design**. Di bagian atas saya tampilkan lengkap **7 endpoint API baru**, lalu di bagian bawahnya struktur **3 tabel baru** di Prisma."

### 2. Isi Utama per Bagian *(Urut 7 baris tabel API → 3 kartu tabel database)*
- **Tabel 7 Endpoint API *(Urut baris 1 sampai 7)*:**
  1. **`GET /api/subscription`** *(Staf Login)* — "Untuk mengecek paket aktif, sisa kuota AI bulan ini, dan hak akses fitur Pro."
  2. **`POST /api/payments/checkout`** *(Staf Login)* — "Untuk membuat `BillingOrder` dengan `orderId` unik dan meminta **Snap Token** ke Midtrans."
  3. **`GET /api/payments`** *(Staf Login)* — "Untuk menampilkan daftar riwayat tagihan pembayaran DKM."
  4. **`GET /api/payments/[orderId]`** *(Staf Login)* — "Untuk melihat detail status terkini dari satu order tertentu."
  5. **`POST /api/payments/[orderId]/sync`** *(Staf Login)* — "Untuk cek status manual langsung ke Midtrans sebagai cadangan kalau webhook terlambat."
  6. **`POST /api/subscription/cancel`** *(Staf Login)* — "Untuk menghentikan perpanjangan paket lewat flag `cancelAtPeriodEnd`."
  7. **`POST /api/webhooks/midtrans`** *(Auth: SHA-512)* — "Satu-satunya endpoint publik, khusus menerima notifikasi Midtrans yang diverifikasi signature **SHA-512** lalu mengaktifkan Paket Pro."
- **3 Tabel Database Baru *(Kiri ke kanan)*:**
  - **`BillingOrder` (dipisah dari `Transaction` kas):** "Pertama, **`BillingOrder`** menyimpan `orderId` unik, nominal `grossAmount`, status, `snapToken`, `paymentType`, dan `appliedAt`. Tabel ini berelasi ke `User` lewat `createdById` supaya jelas staf mana yang checkout, dan berelasi ke `Subscription`."
  - **`Subscription` (status paket aktif):** "Kedua, **`Subscription`** menyimpan kondisi paket aktif: ada `workspaceKey` unik, `planCode`, status bisnis (`STARTER` sampai `EXPIRED`), `currentPeriodStart/End`, `gracePeriodEnd` untuk masa tenggang 7 hari, serta `cancelAtPeriodEnd`."
  - **`PaymentEvent` (catatan log & anti dobel):** "Ketiga, **`PaymentEvent`** sebagai jejak audit perubahan status dari `WEBHOOK` maupun `SYNC`, menyimpan `rawPayload` dan `processedAt`, serta `eventKey` unik (`orderId:status:code`) untuk mencegah proses ganda."

### 3. Alasan Keputusan *(Kotak Bawah)*
> "Alasan keputusan desain ini: tabel `Transaction` sudah terpakai untuk kas masjid sehingga saya pisah menjadi `BillingOrder`. Kolom `appliedAt` dan `eventKey` unik mencegah perpanjangan dobel, dan `workspaceKey` membuat skema ini siap dikembangkan untuk multi-masjid."

### 4. Transisi ke Slide 10
> "Karena di sini sudah menyinggung verifikasi SHA-512 dan pencegahan proses ganda, di **Slide 10** saya bahas lebih detail soal **Security & Error Handling**."

---

## Slide 10 — Security & Error Handling (±1,5 menit)

### 1. Pembuka & Konteks Slide *(Header Slide)*
> "Masuk ke **Slide 10, Security & Error Handling**. Dari 12 standar keamanan dan 12 skenario error yang saya tulis di dokumen teknis, di slide ini saya tampilkan **6 pilar keamanan utama** dan **5 penanganan error yang paling krusial**."

### 2. Isi Utama per Bagian *(Urut 6 pilar keamanan → 5 baris tabel skenario error)*
- **Daftar Keamanan Utama *(6 Pilar yang dicentang)*:**
  1. **Server Key di server:** "Pertama, **Server Key** hanya disimpan di `.env` atau Vercel Secret, tidak pernah masuk frontend atau repository."
  2. **Verifikasi SHA-512:** "Kedua, setiap webhook wajib diverifikasi tanda tangan digital **SHA-512**-nya dengan menghitung ulang `SHA512(order_id + status_code + gross_amount + ServerKey)`."
  3. **Anti proses ganda (Idempotency):** "Ketiga, pencegahan proses ganda dicek di dua lapis: `eventKey` unik di `PaymentEvent` dan kolom `appliedAt` di `BillingOrder`."
  4. **Harga mutlak dari server:** "Keempat, nominal harga ditentukan penuh oleh server berdasarkan `planCode`, tidak menerima angka harga dari browser."
  5. **Status lunas server-side:** "Kelima, status lunas hanya diakui dari webhook terverifikasi atau pengecekan status server ke Midtrans."
  6. **RBAC + HTTPS:** "Keenam, pembayaran hanya boleh diakses akun **ADMIN dan BENDAHARA**, dan seluruh jalur endpoint—termasuk webhook—dipastikan berjalan lewat **HTTPS**, yang di sini sudah otomatis terpenuhi oleh Vercel baik di Preview maupun Production."
- **Tabel 5 Skenario Error & Penanganannya *(Urut baris 1 sampai 5)*:**
  1. **Webhook duplikat (masuk 2x):** "Dicegat oleh `eventKey` dan `appliedAt`, server tetap membalas **`200 OK`** supaya Midtrans berhenti retry, tapi **tanpa menambah durasi** langganan lagi."
  2. **Tanda tangan tidak valid:** "Langsung ditolak **`403 Forbidden`**, dicatat di log keamanan, dan database tidak disentuh."
  3. **Nominal tidak sesuai:** "Kalau `gross_amount` dari webhook beda dengan `BillingOrder`, ditolak **`400`**, dicatat kejanggalannya, dan Paket Pro **tidak diaktifkan**."
  4. **User menutup popup Snap:** "Status order tetap **`PENDING`**, Pro belum aktif, dan user bisa lanjut bayar kapan saja selama belum kedaluwarsa."
  5. **Webhook terlambat masuk:** "Staf tinggal klik tombol **Cek Status** yang memanggil Midtrans Status API langsung dari server (jemput bola) untuk mengaktifkan Pro—dan jika webhook yang telat menyusul masuk belakangan, otomatis dicegat anti-dobel."

### 3. Alasan Keputusan *(Kotak Bawah)*
> "Alasan keputusan saya: dua risiko paling berbahaya di payment gateway adalah **webhook palsu atau manipulasi harga**, serta **perpanjangan dobel**. Keduanya saya tutup dengan verifikasi SHA-512, penentuan harga di server, dan update database secara serentak (*atomic transaction*)."

### 4. Transisi ke Slide 11
> "Supaya seluruh mekanisme keamanan dan error handling ini benar-benar terbukti jalan sebelum rilis, di **Slide 11** saya siapkan **Testing Strategy**-nya di Midtrans Sandbox."

---

## Slide 11 — Testing Strategy (±1 menit)

### 1. Pembuka & Konteks Slide *(Header Slide)*
> "Masuk ke **Slide 11, Testing Strategy**. Sebelum nanti dirilis, saya merangkum rencana pengujian ke dalam **7 kelompok skenario utama** (dari total 14 skenario detail di dokumen) yang saat ini statusnya masih **Belum diuji** karena baru masuk tahap rancangan."

### 2. Isi Utama per Baris Tabel *(Urut skenario 1 sampai 7)*
1. **Pembayaran berhasil (QRIS / VA):** "Skenario 1, uji bayar berhasil—expected-nya webhook balas `200`, order Lunas, Pro aktif +30 atau +365 hari, dan kuota AI naik jadi 50."
2. **Pembayaran pending / kedaluwarsa:** "Skenario 2, uji pending dan kedaluwarsa—order tetap `PENDING` atau `EXPIRED`, Pro belum aktif, dan user bisa buat checkout baru."
3. **Gagal / batal / tutup Snap:** "Skenario 3, kalau pembayaran gagal atau user menutup popup Snap—status paket tetap Starter dan muncul pesan ramah."
4. **Webhook duplikat (dikirim 2x):** "Skenario 4, kirim webhook yang sama dua kali—anti proses ganda harus membalas `200 OK`, dan masa aktif tetap **+30 hari**, bukan jadi 60 hari."
5. **Signature palsu / nominal beda / order salah:** "Skenario 5, uji keamanan dengan signature palsu, nominal dimanipulasi, atau `orderId` tak dikenal—server wajib menolak `403`, `400`, atau `404` tanpa mengubah database."
6. **Refresh halaman & webhook telat:** "Skenario 6, saat user refresh halaman tampilannya tetap sinkron dengan database, dan kalau webhook telat, tombol **Cek Status** berhasil mengaktifkan Pro."
7. **Perpanjang manual, Batal, Expired & RBAC:** "Skenario 7, uji lifecycle dan hak akses—perpanjangan manual menambah +30 hari, status Batal tetap jalan sampai akhir periode, saat Expired ekstraksi AI ke-5 ditolak sementara arsip kas tetap aman, serta akun selain ADMIN/BENDAHARA ditolak (RBAC)."

### 3. Test Environment *(Kotak Bawah)*
> "Untuk **Test Environment**, saya memakai **Midtrans Sandbox** akun Masjid-Archive—dengan prefix key `SB-Mid-...` dan `MIDTRANS_IS_PRODUCTION=false` agar dipastikan tidak menyentuh credential Production. Simulasi bayar dan trigger webhook-nya memakai **Simulator Midtrans (QRIS/VA)** yang diarahkan ke **Vercel Preview HTTPS**, ditambah tes otomatis `npm run test:payment` untuk 14 skenario baru plus **285+ regression test** fitur kas yang sudah ada."

### 4. Transisi ke Slide 12
> "Terakhir di **Slide 12**, saya tampilkan **Task Breakdown & Timeline** pengerjaan implementasi dan pengujiannya."

---

## Slide 12 — Task Breakdown & Timeline (±1 menit)

### 1. Pembuka & Konteks Slide *(Header Slide)*
> "Terakhir di **Slide 12, Task Breakdown & Timeline**. Di sini saya memecah seluruh rancangan implementasi menjadi **12 task (`PAY-01` sampai `PAY-12`)** dengan total estimasi **47 jam kerja** yang saya kelompokkan ke dalam 4 blok pengerjaan selama 3 minggu."

### 2. Isi Utama per Bagian *(Urut Tabel Task → Timeline 3 Minggu → GitHub Project & Hambatan)*
- **Tabel 4 Kelompok Task *(Urut baris 1 sampai 4)*:**
  1. **`PAY-01..03` (DB/BE · Must · 9 jam):** "Fondasi awal—setup akun Midtrans Sandbox, migrasi 3 tabel Prisma baru, serta pembuatan helper Midtrans dan cek paket."
  2. **`PAY-04..06` (Backend · Must · 12 jam · Depends on `PAY-03`):** "Pembuatan API Checkout, endpoint Webhook dengan verifikasi SHA-512, API Cek Status manual, dan API Batal paket."
  3. **`PAY-07..09` (BE/FE · Must · 15 jam · Depends on `PAY-04`):** "Pemasangan batas akses di server (ekstrak AI, ekspor tahunan, mutasi), pembangunan halaman `/langganan` beserta Snap Popup, serta badge dan banner pengingat."
  4. **`PAY-10..12` (FE/QA · Must · 11 jam · Depends on `PAY-05..09`):** "Halaman riwayat tagihan, eksekusi 14 skenario tes Sandbox & QA, sampai deploy ke Vercel."
- **Timeline 3 Minggu & Target Selesai:**
  - **Minggu 1 (14–18 Desember):** Fokus backend inti (`PAY-01` s/d `PAY-06` — database, checkout, webhook SHA-512, dan cek status).
  - **Minggu 2 (21–25 Desember):** Fokus batas akses server dan frontend (`PAY-07` s/d `PAY-09` — `/langganan`, Snap, dan banner).
  - **Minggu 3 (28–31 Desember):** Penyelesaian riwayat tagihan, 14 tes Sandbox QA, dan deploy (`PAY-10` s/d `PAY-12`), dengan **target selesai 31 Desember 2026**.
- **GitHub Project & Hambatan Utama + Mitigasinya *(Baris Bawah)*:**
  > "Seluruh 12 task detailnya saya kelola di **GitHub Project** (`github.com/RezaDwiPrasetya/masjid-archive`) dengan alur papan dari **Backlog hingga Done**. Untuk **hambatan utamanya** ada dua: pertama, uji webhook HTTPS saat development lokal—mitigasinya saya gunakan **Vercel Preview HTTPS** atau tunnel (`ngrok`/`cloudflared`); kedua, sinkronisasi aktivasi channel pembayaran di dashboard MAP Midtrans agar metode non-paylater sesuai."

### 3. Penutup & Minta Feedback / Approval Mentor
> "Sekian paparan rencana integrasi payment gateway Midtrans untuk **Masjid Archive** dari saya. Sebelum saya mulai masuk ke tahap implementasi `PAY-01`, saya mohon **masukan, koreksi, dan approval** dari Pak/Bu mentor. Silakan jika ada pertanyaan atau bagian yang ingin didiskusikan lebih lanjut. Terima kasih."

---

## Ringkasan Cheat-Sheet Q&A (Bekal Tanya-Jawab Mentor)

| Topik | Jawaban Singkat & Tajam |
| :--- | :--- |
| **Kenapa 3 tabel DB?** | 1 masjid cukup punya 1 baris `Subscription` (status aktif saat ini), banyak `BillingOrder` (riwayat tagihan, dipisah dari `Transaction` kas masjid), dan banyak `PaymentEvent` (audit log & anti-dobel per notifikasi). |
| **Apa itu SHA-512 (`signature_key`)?** | Karena webhook publik (tanpa login Google), server kita menghitung ulang `SHA512(order_id + status_code + gross_amount + ServerKey)` lalu mencocokkannya dengan kiriman Midtrans. Tidak cocok → tolak `403`. |
| **Cara kerja Masa Tenggang 7 hari?** | Hari 1–30 `ACTIVE` (pengingat muncul H-7) → Hari 31–37 `PAST_DUE` (Pro masih aktif 1 siklus Jumat + banner) → Hari 38 `EXPIRED` (kembali ke Starter, arsip 100% aman). Bayar saat `ACTIVE` = +30 hari dari `currentPeriodEnd`; bayar saat `PAST_DUE`/`EXPIRED` = +30 hari dari waktu lunas. |
| **Contoh status `SUSPENDED`?** | Salah pilih paket (misal terlanjur bayar Tahunan lalu minta full refund di dashboard Midtrans) atau ada sengketa pembayaran (*dispute*). Beda dengan `CANCELLED`, `SUSPENDED` langsung mencabut akses Pro saat itu juga, namun arsip tetap aman. |
| **Maksud "dicurangi dari browser"?** | Lewat Inspect Element / Postman, user bisa mengubah harga dari Rp49.000 jadi Rp100 kalau harga dikirim dari frontend, memalsukan callback `onSuccess`, atau menembak API AI meski tombolnya di-disable. Karena itu harga, `ServerKey`, verifikasi lunas, dan cek kuota dikunci di server. |
| **Webhook terlambat masuk?** | User klik tombol **Cek Status** → memanggil `POST /api/payments/[orderId]/sync` → server jemput bola langsung ke Midtrans Status API untuk mengaktifkan Pro. Jika webhook telat menyusul masuk, dicegat anti-dobel (`eventKey` + `appliedAt`). |
| **Apa itu RBAC di Skenario 7?** | *Role-Based Access Control* — memastikan akun non-staf (`Guest`/Jemaah/belum login) yang mencoba buka `/langganan` atau menembak API checkout/cancel wajib ditolak `401`/`403`, hanya `ADMIN` & `BENDAHARA` yang diizinkan. |
