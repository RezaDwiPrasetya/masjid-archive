# 05. Testing Plan, Task Breakdown, Timeline & Risk Register

> **Fase**: Fase 4 (Step 4 — Plan)  
> **Tanggal**: 9 Desember 2026  
> **Status**: Draf Fase 4 (menunggu konfirmasi Gate 4)  
> **Memetakan ke**: Dokumen Section 13, 14, 15, 16 · **Slide 11 & 12**

---

## 1. Testing Plan (Section 13 · Slide 11)

### A. Test Environment & Test Data
- **Payment Provider Environment**: **Midtrans Sandbox** (Akun MAP: `Masjid-Archive`).
- **Simulator Pembayaran**: Midtrans Payment Simulator (`https://simulator.sandbox.midtrans.com/`) untuk menyimulasikan pembayaran **QRIS**, **Virtual Account (BCA/BNI/BRI/Mandiri)**, dan **GoPay** tanpa uang riil.
- **Webhook Testing**: Menggunakan **Vercel Preview Deployment** (HTTPS publik otomatis) atau tunnel (`ngrok`/`cloudflared`) yang didaftarkan di *Notification URL* MAP Sandbox.
- **Automated Test Suite**: Menambahkan skrip `scripts/test-payment-gateway.ts` (`npm run test:payment`) untuk menguji verifikasi SHA-512, *idempotency*, validasi nominal, RBAC, dan *entitlement guard* secara otomatis tanpa ketergantungan manual.
- **Test Data**:
  - Akun Staf DKM (`role: "ADMIN"` & `role: "BENDAHARA"`) dan akun Jemaah (`role: null`).
  - Paket uji: `PRO_MONTHLY` (`Rp49.000` / 30 hari) dan `PRO_YEARLY` (`Rp490.000` / 365 hari).

### B. 14 Skenario Pengujian Minimum (Sesuai Bagian 5.8 Panduan)

| No. | Skenario Uji | Cara Simulasi | Expected Result | Status |
|---|---|---|---|---|
| 1 | **Pembayaran berhasil (`settlement`)** | Checkout Pro Bulanan → bayar VA/QRIS di Midtrans Simulator | Webhook diterima `200`, `BillingOrder = PAID`, `Subscription = ACTIVE` (+30 hari), kuota AI naik ke `50/bln`. | Belum diuji |
| 2 | **Pembayaran `pending`** | Pilih VA di Snap lalu tutup tanpa membayar di Simulator | `BillingOrder = PENDING`, `Subscription` tetap `STARTER`, fitur Pro **belum aktif**. | Belum diuji |
| 3 | **Pembayaran gagal (`deny`)** | Simulasi transaksi ditolak via webhook Sandbox/unit test | `BillingOrder = FAILED`, UI tampilkan pesan gagal & tombol coba lagi, paket tetap `STARTER`. | Belum diuji |
| 4 | **Pembayaran kedaluwarsa (`expire`)** | Simulasi `expire` di Sandbox / expired order | `BillingOrder = EXPIRED`, user dapat membuat checkout baru dengan `order_id` baru. | Belum diuji |
| 5 | **Pembayaran dibatalkan (`cancel`) / tutup Snap** | Klik tutup popup Snap atau batal dari MAP | `BillingOrder = PENDING`/`CANCELLED`, akses Pro tidak aktif. | Belum diuji |
| 6 | **Webhook duplikat** | Kirim payload webhook `settlement` yang sama 2x ke `/api/webhooks/midtrans` | Request ke-2 ditangani idempotent (`200 OK`), `currentPeriodEnd` **tidak** bertambah 2x (tetap +30 hari). | Belum diuji |
| 7 | **Invalid webhook signature** | Kirim webhook dengan `signature_key` palsu | Endpoint menolak dengan HTTP `403 Forbidden`, DB tidak berubah. | Belum diuji |
| 8 | **Nominal tidak sesuai** | Kirim webhook valid format dengan `gross_amount` berbeda dari DB (mis. `1000.00`) | Endpoint menolak HTTP `400`, catat log anomali, **akses Pro tidak aktif**. | Belum diuji |
| 9 | **Order ID tidak ditemukan** | Kirim webhook dengan `order_id` acak yang tidak ada di DB | Endpoint menolak HTTP `404`, tidak ada data yang diubah. | Belum diuji |
| 10 | **User refresh halaman saat checkout/pending** | Refresh `/langganan` setelah bayar atau saat masih pending | UI membaca state konsisten dari `GET /api/subscription` & `GET /api/payments`. | Belum diuji |
| 11 | **Webhook terlambat (`delayed`)** | Bayar di Simulator namun tahan webhook → klik tombol *"Cek Status"* | `POST /api/payments/[orderId]/sync` mengambil status ke Midtrans Core API dan mengaktifkan Pro secara idempotent. | Belum diuji |
| 12 | **Perpanjangan manual (`Manual Renewal`)** | Saat status `ACTIVE` atau `PAST_DUE`, lakukan pembayaran Pro lagi | Durasi `+30` / `+365` hari ditambahkan setelah `currentPeriodEnd`, status menjadi `ACTIVE`. | Belum diuji |
| 13 | **Pembatalan langganan (`Cancel`)** | Klik *"Hentikan Perpanjangan"* saat `ACTIVE` | Status menjadi `CANCELLED`, `cancelAtPeriodEnd = true`, akses Pro tetap jalan hingga `currentPeriodEnd`. | Belum diuji |
| 14 | **Expired & Entitlement / RBAC Guard** | Set `gracePeriodEnd` ke masa lalu; coba akses AI ke-5 & fitur Pro; coba akses `/langganan` sebagai Jamaah (`null`) | Status otomatis `EXPIRED`; AI ke-5 & fitur Pro ditolak backend (`403`); Jamaah ditolak di `/langganan`; **arsip lama & portal publik tetap tampil 100%**. | Belum diuji |

*(Catatan: Skenario auto-debit recurring API dari daftar contoh mentor diganti dengan Skenario #12 Manual Renewal & Grace Period 7 hari sesuai keputusan model pembayaran Masjid Archive).*

### C. Acceptance Criteria Fase Testing
- 14/14 skenario lulus di environment Midtrans Sandbox.
- `npm run test:payment` lulus 100% tanpa error.
- Seluruh 7 test suite eksisting (`npm run test:all` — 285+ checks), `npx tsc --noEmit`, dan `npm run lint` tetap **0 error** (nol regresi).

---

## 2. Task Breakdown — 12 Task Terukur (Section 14 · Slide 12)

> Seluruh task dirancang berukuran **2–6 jam (≤ 1 hari kerja)** dan siap dimasukkan ke **GitHub Issues & GitHub Project** (`Backlog → Todo → In Progress → Review → Done`) setelah *plan* disetujui mentor.

### Tabel Ringkasan (untuk Slide 12)
| ID | Task | Komponen | Prioritas | Estimasi | Depends on |
|---|---|---|---|---|---|
| `PAY-01` | Setup Midtrans Sandbox credentials & `enabled_payments` | Backend | Must | 2 jam | – |
| `PAY-02` | Migrasi skema Prisma (`Subscription`, `BillingOrder`, `PaymentEvent`) | Database | Must | 3 jam | `PAY-01` |
| `PAY-03` | Katalog paket, `lib/midtrans.ts` & entitlement guard | Backend | Must | 4 jam | `PAY-02` |
| `PAY-04` | API `POST /api/payments/checkout` & `GET /api/subscription` | Backend | Must | 4 jam | `PAY-03` |
| `PAY-05` | Webhook `POST /api/webhooks/midtrans` (SHA-512 & idempotency) | Backend | Must | 5 jam | `PAY-04` |
| `PAY-06` | API fallback `sync` status & pembatalan `cancel` | Backend | Should | 3 jam | `PAY-05` |
| `PAY-07` | Pasang entitlement guard di AI Extract, Ekspor Tahunan & Treasury | Backend | Must | 4 jam | `PAY-03` |
| `PAY-08` | Halaman `/langganan`, Snap Popup (`snap.js`) & proteksi `proxy.ts` | Frontend | Must | 6 jam | `PAY-04` |
| `PAY-09` | Conversion triggers, entry points & banner pengingat `AppShell` | Frontend | Must | 5 jam | `PAY-07`, `PAY-08` |
| `PAY-10` | API & UI Riwayat Pembayaran / Invoice (`GET /api/payments`) | FE / BE | Should | 3 jam | `PAY-08` |
| `PAY-11` | Eksekusi 14 skenario Sandbox & automated test (`test:payment`) | QA | Must | 5 jam | `PAY-05`..`PAY-10` |
| `PAY-12` | Deploy Vercel, setup Notification URL MAP & verifikasi E2E | DevOps / QA | Must | 3 jam | `PAY-11` |

**Total Estimasi Effort**: **47 jam** (~2,5 – 3 minggu kerja PKL efektif).

### Spesifikasi Lengkap 9 Atribut per Task (Sesuai Bagian 6.2 Panduan)

1. **`PAY-01` — Setup Midtrans Sandbox Credentials & Environment Config**
   - **Description**: Menambahkan variabel `MIDTRANS_IS_PRODUCTION`, `MIDTRANS_MERCHANT_ID`, `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY`, dan `MIDTRANS_SERVER_KEY` ke `.env` lokal dan placeholder ke `.env.example`, serta memastikan konfigurasi channel pembayaran non-paylater di MAP Sandbox.
   - **Expected Outcome**: Kredensial Sandbox siap dipakai backend/frontend tanpa pernah masuk Git.
   - **Acceptance Criteria**: `.env.example` terbarui; `git status` bersih dari secret; koneksi uji ke Snap Sandbox berhasil.
   - **Component**: Backend · **Priority**: Must · **Effort**: 2 jam · **Dependencies**: –

2. **`PAY-02` — Migrasi Skema Database Prisma (`Subscription`, `BillingOrder`, `PaymentEvent`)**
   - **Description**: Menambahkan 3 model baru di `prisma/schema.prisma`, relasi ke `User`, menjalankan `prisma migrate dev`, dan membuat seed default `Subscription` (`workspaceKey: "default"`, `STARTER`).
   - **Expected Outcome**: Tabel pembayaran & langganan terbentuk tanpa konflik dengan tabel `Transaction` kas masjid.
   - **Acceptance Criteria**: Migrasi sukses di PostgreSQL; `prisma generate` bersih; seluruh query eksisting tetap berjalan normal.
   - **Component**: Database · **Priority**: Must · **Effort**: 3 jam · **Dependencies**: `PAY-01`

3. **`PAY-03` — Helper `lib/midtrans.ts` & `lib/subscription.ts` (Katalog & Entitlement Guard)**
   - **Description**: Membuat helper request Snap API (dengan `AbortController` 15s & daftar `enabled_payments` syariah), helper verifikasi signature SHA-512 (`timingSafeEqual`), konstanta `PLAN_CATALOG` (`49000`/`490000`), dan fungsi `getWorkspaceEntitlement()` beserta evaluasi `PAST_DUE` (7 hari) & `EXPIRED`.
   - **Expected Outcome**: Seluruh logika harga, Midtrans, dan hak akses terpusat di backend.
   - **Acceptance Criteria**: Unit check signature SHA-512 dan kalkulasi status `ACTIVE`/`PAST_DUE`/`EXPIRED` lulus 100%.
   - **Component**: Backend · **Priority**: Must · **Effort**: 4 jam · **Dependencies**: `PAY-02`

4. **`PAY-04` — API Checkout (`POST /api/payments/checkout`) & Subscription (`GET /api/subscription`)**
   - **Description**: Membangun endpoint pembuatan `BillingOrder` unik (`MA-PRO-...`) + permintaan Snap Token ke Midtrans, serta endpoint baca status paket & sisa kuota AI bulan berjalan.
   - **Expected Outcome**: Staf DKM dapat memulai checkout dan melihat status paket real-time.
   - **Acceptance Criteria**: Hanya `ADMIN`/`BENDAHARA` yang diizinkan (`401`/`403` untuk lainnya); nominal mutlak dari server; mengembalikan `snapToken` & `redirectUrl` valid.
   - **Component**: Backend · **Priority**: Must · **Effort**: 4 jam · **Dependencies**: `PAY-03`

5. **`PAY-05` — Webhook Handler (`POST /api/webhooks/midtrans`) dengan SHA-512 & Idempotency**
   - **Description**: Membangun endpoint penerima HTTP Notification Midtrans yang memverifikasi `signature_key`, mencocokkan `gross_amount`, mencatat `PaymentEvent` (`eventKey @unique`), dan mengaktifkan/memperpanjang `Subscription` secara atomik via `prisma.$transaction`.
   - **Expected Outcome**: Status order & akses Pro diperbarui otomatis, aman, dan anti-proses ganda.
   - **Acceptance Criteria**: Signature invalid ditolak `403`; nominal beda ditolak `400`; webhook duplikat membalas `200` tanpa menambah masa aktif 2x.
   - **Component**: Backend · **Priority**: Must · **Effort**: 5 jam · **Dependencies**: `PAY-04`

6. **`PAY-06` — API Fallback Status Sync & Pembatalan Langganan**
   - **Description**: Membangun `POST /api/payments/[orderId]/sync` (panggil Midtrans Core Status API) dan `POST /api/subscription/cancel` (`cancelAtPeriodEnd = true`).
   - **Expected Outcome**: Sistem tetap tahan terhadap webhook telat dan mendukung pembatalan sesuai siklus periode.
   - **Acceptance Criteria**: `sync` memakai handler idempotent yang sama dengan webhook; `cancel` mempertahankan akses Pro hingga `currentPeriodEnd`.
   - **Component**: Backend · **Priority**: Should · **Effort**: 3 jam · **Dependencies**: `PAY-05`

7. **`PAY-07` — Pasang Backend Entitlement Guard di Endpoint Fitur Pro**
   - **Description**: Memasang pemeriksaan `getWorkspaceEntitlement()` pada `app/api/attachments/[id]/extract/route.ts` (batas 4 vs 50 AI/bln + auto-kategorisasi), `yearly/pdf`, `yearly/excel`, dan `treasury/transfers` + `payment-method`.
   - **Expected Outcome**: Fitur Pro terlindungi penuh di sisi server, sedangkan portal publik tetap gratis 100%.
   - **Acceptance Criteria**: Request AI ke-5 pada paket `STARTER` ditolak HTTP `403` (`AI_QUOTA_EXCEEDED`); fitur Pro terbuka otomatis saat status `ACTIVE`/`PAST_DUE`.
   - **Component**: Backend · **Priority**: Must · **Effort**: 4 jam · **Dependencies**: `PAY-03`

8. **`PAY-08` — Halaman `/langganan`, Integrasi Snap Popup & Proteksi `proxy.ts`**
   - **Description**: Membuat halaman `/langganan` (tema *Deep Mosque Emerald*), kartu paket Starter vs Pro (Bulanan/Tahunan), meteran kuota AI, integrasi `snap.js` popup + fallback redirect, tampilan status pending/sukses/gagal, tombol *Cek Status*, dan proteksi rute di `proxy.ts`.
   - **Expected Outcome**: Pengurus DKM dapat melakukan checkout end-to-end dengan UX ramah mobile & desktop.
   - **Acceptance Criteria**: Jemaah dialihkan dari `/langganan`; Snap popup terbuka normal; status UI sinkron setelah refresh.
   - **Component**: Frontend · **Priority**: Must · **Effort**: 6 jam · **Dependencies**: `PAY-04`

9. **`PAY-09` — Conversion Triggers, Entry Points & Banner Pengingat di `AppShell`**
   - **Description**: Menambahkan menu **"Langganan"** & badge paket di sidebar staf `components/app-shell.tsx`, modal limit AI `4/4` di `/laporan/[id]`, indikator Pro di tombol ekspor tahunan & `/keuangan`, serta banner pengingat `H-7` / `PAST_DUE`.
   - **Expected Outcome**: Seluruh 6 entry point & 4 conversion trigger aktif secara natural di alur kerja bendahara.
   - **Acceptance Criteria**: Banner hanya tampil untuk staf (`isStaff`), tidak mengganggu tampilan portal publik jemaah.
   - **Component**: Frontend · **Priority**: Must · **Effort**: 5 jam · **Dependencies**: `PAY-07`, `PAY-08`

10. **`PAY-10` — Riwayat Pembayaran & Invoice (`GET /api/payments` + UI Tabel)**
    - **Description**: Menambahkan endpoint daftar order DKM & komponen tabel riwayat tagihan di `/langganan` (menampilkan tanggal, `orderId`, paket, nominal, metode bayar, dan status).
    - **Expected Outcome**: DKM memiliki catatan transparan atas seluruh pembayaran langganan untuk pertanggungjawaban kas.
    - **Acceptance Criteria**: Riwayat terurut terbaru ke terlama dan konsisten dengan data `BillingOrder`.
    - **Component**: Frontend / Backend · **Priority**: Should · **Effort**: 3 jam · **Dependencies**: `PAY-08`

11. **`PAY-11` — Eksekusi 14 Skenario Sandbox & Automated Test (`npm run test:payment`)**
    - **Description**: Menjalankan seluruh 14 skenario uji di Midtrans Sandbox Simulator dan membuat skrip pengujian otomatis `scripts/test-payment-gateway.ts`.
    - **Expected Outcome**: Terbukti aman terhadap error/duplikat/serangan dan bebas regresi.
    - **Acceptance Criteria**: 14/14 skenario lulus; `npm run test:payment` & `npm run test:all` lulus 100%; `tsc` & `lint` 0 error.
    - **Component**: QA · **Priority**: Must · **Effort**: 5 jam · **Dependencies**: `PAY-05`..`PAY-10`

12. **`PAY-12` — Deployment Vercel, Konfigurasi Notification URL MAP & Verifikasi E2E**
    - **Description**: Memasang env vars Midtrans di Vercel, mendaftarkan URL HTTPS `/api/webhooks/midtrans` di MAP Sandbox, dan menguji alur checkout → webhook → Pro aktif secara live.
    - **Expected Outcome**: Integrasi Midtrans berjalan penuh di environment deployment nyata.
    - **Acceptance Criteria**: Transaksi Sandbox live tercatat di Vercel Postgres via webhook HTTPS dan akses Pro aktif otomatis.
    - **Component**: DevOps / QA · **Priority**: Must · **Effort**: 3 jam · **Dependencies**: `PAY-11`

---

## 3. Timeline & Estimation (Section 15 · Slide 12)

*(Asumsi tahap development dimulai setelah presentasi & approval mentor pada **Jumat, 11 Desember 2026**)*:

| Periode | Fokus Aktivitas | Task ID | Target Output |
|---|---|---|---|
| **Minggu 1** *(14–18 Des 2026)* | Pondasi kredensial, migrasi Prisma, helper Midtrans/entitlement, API checkout, webhook SHA-512 & status sync | `PAY-01` s/d `PAY-06` | Backend pembayaran & webhook siap diuji via Postman/Sandbox |
| **Minggu 2** *(21–25 Des 2026)* | Backend entitlement guard, halaman `/langganan` + Snap Popup, proteksi `proxy.ts`, conversion triggers & banner `AppShell` | `PAY-07`, `PAY-08`, `PAY-09` | Alur Free → Paid → Pro berjalan end-to-end di aplikasi |
| **Minggu 3** *(28–31 Des 2026)* | Riwayat invoice, 14 skenario QA Sandbox, automated test `test:payment`, deploy Vercel & verifikasi live | `PAY-10`, `PAY-11`, `PAY-12` | Fitur siap demo & rilis Production-ready |

- **Target Selesai Implementasi**: **31 Desember 2026**
- **GitHub Project**: `https://github.com/RezaDwiPrasetya/masjid-archive` (Workflow: `Backlog → Todo → In Progress → Review → Done`)
- **Potential Blockers**:
  1. Keterlambatan aktivasi atau perbedaan daftar channel pembayaran antara Sandbox vs Production di MAP Midtrans.
  2. Pengujian webhook di localhost memerlukan tunnel (`ngrok`/`cloudflared`) atau push ke Vercel Preview.
  3. Risiko regresi terhadap 285+ automated checks eksisting saat memasang entitlement guard di endpoint AI/ekspor/treasury.

---

## 4. Risks & Mitigation Register (Section 16 · Slide 10)

| # | Kategori | Risiko | Dampak | Mitigasi |
|---|---|---|---|---|
| 1 | **Technical** | Webhook Midtrans gagal terkirim / terlambat saat gangguan jaringan | Pembayaran sudah lunas tapi status masjid masih `STARTER` | Menyediakan endpoint & tombol **"Cek Status"** (`POST /api/payments/[orderId]/sync`) yang menarik status langsung dari Midtrans Core API. |
| 2 | **Technical** | Duplicate webhook diterima lebih dari sekali | Masa aktif Pro bisa bertambah ganda (mis. 60 hari dari 1x bayar) | Terapkan **double-lock idempotency**: `PaymentEvent.eventKey @unique` + kondisi atomik `BillingOrder.appliedAt === null` dalam `prisma.$transaction`. |
| 3 | **Security** | `MIDTRANS_SERVER_KEY` bocor ke frontend atau repositori Git | Transaksi palsu / penyalahgunaan akun merchant | Hanya disimpan di server `.env` & Vercel Secret (tanpa `NEXT_PUBLIC_`), `.env` di-ignore Git, audit pre-commit. |
| 4 | **Security** | Webhook palsu (spoofing) atau manipulasi nominal di browser | Pengguna bisa mengaktifkan Paket Pro gratis / bayar Rp1 | Wajib verifikasi `SHA-512` signature (`timingSafeEqual`), nominal mutlak dari `PLAN_CATALOG` server, dan validasi `gross_amount` vs DB. |
| 5 | **Product** | Paket Pro habis mendadak saat Jumat & mengganggu operasional bendahara | Pengurus panik/kecewa karena tidak bisa ekstrak laporan Jumat | Menerapkan **Grace Period 7 hari (`PAST_DUE`)** + banner pengingat sejak `H-7` sehingga ada jeda 1 siklus penuh. |
| 6 | **Product** | DKM khawatir data arsip kas masjid hilang jika berhenti berlangganan | Hambatan psikologis untuk mendaftar/berlangganan | Menjamin secara arsitektur bahwa status `EXPIRED` **tidak pernah menghapus data** dan portal publik jemaah **gratis selamanya**. |
| 7 | **Product / Syariah** | Metode PayLater / kredit berbunga muncul di Snap | Kurang sesuai dengan nilai syariah pengurus DKM masjid | Membatasi `enabled_payments` hanya ke **QRIS, Virtual Account Bank, dan E-Wallet non-paylater**. |
| 8 | **Operational** | Bentrok skema DB atau regresi fitur kas eksisting saat implementasi | Fitur inti arsip/laporan/dashboard menjadi error | Memakai tabel terpisah (`Subscription`, `BillingOrder`, `PaymentEvent`) dan wajib lulus 100% `npm run test:all` + `test:payment` sebelum merge. |
