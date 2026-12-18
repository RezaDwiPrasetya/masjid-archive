# Midtrans Payment Gateway Implementation Plan — Masjid Archive

> **Program**: Software Engineering Internship (PKL)  
> **Intern**: Reza Dwi Prasetya  
> **Produk**: Masjid Archive (`https://masjid-archive.vercel.app/` · `github.com/RezaDwiPrasetya/masjid-archive`)  
> **Payment Provider**: Midtrans (Pendekatan: **Midtrans Snap — Popup**)  
> **Tanggal Penyusunan**: 9 Desember 2026 (Revisi Implementasi: 18 Desember 2026)  
> **Status**: Terimplementasi di Sandbox (V19) — Siap Demo & QA Mentor

---

## Section 1 — Product Overview

### 1.1 Identitas & Deskripsi Produk
- **Nama Produk**: **Masjid Archive**
- **Tipe Produk**: Aplikasi Web & Progressive Web App (PWA) Manajemen Keuangan, Arsip, dan Transparansi Kas Masjid (Pilot 1 Masjid: **DKM Masjid Al-Luqman**, Kel. Soklat, Kec. Subang; dirancang menuju model SaaS DKM).
- **Deskripsi**: Aplikasi yang mendigitalkan laporan pembukuan kas mingguan masjid (dari foto buku kas tulisan tangan, PDF, atau Excel) menggunakan **AI Vision-LLM (Gemini)** tanpa mengubah kebiasaan bendahara menulis di buku fisik, diverifikasi melalui panel tinjau, lalu disajikan otomatis sebagai portal transparansi publik bebas login bagi jemaah.
- **Target Pengguna vs Pihak Pembayar**:
  - **Pengguna**: Bendahara & Admin DKM (pengelola operasional) serta Jemaah/Donatur (pembaca portal publik — **gratis selamanya**).
  - **Pihak Pembayar**: Pengurus DKM / Yayasan Masjid (melalui akun `ADMIN` atau `BENDAHARA` dari pos biaya operasional/administrasi kas masjid).

### 1.2 Arsitektur Aplikasi Eksisting
| Komponen | Teknologi Aktual | Catatan untuk Integrasi Midtrans |
|---|---|---|
| **Frontend** | Next.js `16.3.4` App Router, React `19.2.8`, TypeScript `5`, Tailwind CSS `4`, shadcn/ui, Recharts | Memuat script `snap.js` (dengan `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY`) di halaman baru `/langganan` serta menampilkan modal/banner upgrade di area staf. |
| **Backend** | Next.js Route Handlers (`app/api/**/route.ts`, 30 endpoint eksisting) | Menambah 7 endpoint REST baru (`/api/subscription*`, `/api/payments*`, `/api/webhooks/midtrans`). `MIDTRANS_SERVER_KEY` hanya dipakai di server. |
| **Database** | PostgreSQL (Vercel Postgres) + Prisma ORM `5.22.0` | Model `Transaction` sudah dipakai untuk kas masjid; tabel Midtrans dipisahkan menjadi `Subscription`, `BillingOrder`, dan `PaymentEvent`. |
| **Authentication & RBAC** | NextAuth.js `4.24.15` (Google OAuth, JWT), `lib/auth-guard.ts` (`isAdmin`, `isStaff`), proteksi rute di `proxy.ts` (Next.js 16) | `/langganan` dilindungi di `proxy.ts` khusus `ADMIN` & `BENDAHARA`. `/api/webhooks/midtrans` berada di luar `proxy.ts` dan diamankan via SHA-512 signature. |
| **Hosting & Storage** | Vercel Production (HTTPS otomatis) + Supabase Storage (WebP/PDF/Excel) | HTTPS otomatis memenuhi syarat production webhook Midtrans; kredensial dikelola di Vercel Environment Variables. |
| **API Architecture** | REST API JSON (`GET`, `POST`, `PATCH`, `DELETE`) | Konsisten menggunakan validasi sesi server dan status code HTTP standar (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `502`). |
| **Notification Service** | In-app notification (`AppShell` notification bell, toast, banner) | Tahap 1 menggunakan notifikasi in-app; email/WhatsApp ditandai sebagai pengembangan lanjutan (*Could*). |

---

## Section 2 — Payment Model

### 2.1 Keputusan Model Pembayaran
- **Model Terpilih**: **Freemium SaaS Subscription dengan Manual Renewal melalui Midtrans Snap**.
- **Paket & Tarif** *(sinkron dengan dokumen Market Sizing Slide 12–13 & Revisi Mentor 18 Des 2026)*:
  - **Paket Starter (`Rp0 / selamanya`)**: Portal transparansi publik bebas login, arsip kas mingguan dasar, **4x percobaan AI Vision-LLM total** (khusus foto tulisan tangan & PDF scan), impor **Excel & PDF teks digital tanpa potong kuota AI**, kapasitas storage **50 MB**, ekspor mingguan & bulanan.
  - **Paket Pro DKM**:
    - **Pro Bulanan**: **`Rp49.000 / 30 hari`**
    - **Pro Tahunan**: **`Rp490.000 / 365 hari`** *(diskon 16,67% / hemat 2 bulan)*
- **Yang Diperoleh Setelah Pembayaran**:
  1. Kuota ekstraksi AI Vision-LLM menjadi **50 dokumen / bulan** + kapasitas storage naik dari **50 MB → 10 GB**.
  2. **Auto-Kategorisasi Pengeluaran AI** untuk 7 pos belanja baku (`operasional`, `honor`, `sosial`, `pembangunan`, `konsumsi`, `administrasi`, `lainnya`).
  3. **Manajemen Mutasi Kas Tunai ↔ Bank/QRIS** penuh di `/keuangan`.
  4. **Ekspor & Cetak Laporan Tahunan (PDF A4 & Excel 12 bulan)** untuk rapat pertanggungjawaban DKM.

### 2.2 Alasan Pemilihan Model
1. **Mengapa Subscription (bukan One-Time)?** Aplikasi memiliki biaya variabel bulanan (API AI Gemini & storage WebP ~Rp7.500/masjid/bulan) sehingga pemasukan berkala diperlukan agar layanan berkelanjutan.
2. **Mengapa Manual Renewal (bukan Auto-Debit Recurring)?** Berdasarkan dokumentasi resmi Midtrans `POST /v1/subscriptions` (diverifikasi 9 Des 2026), fitur auto-debit hanya mendukung **Credit Card** dan **GoPay Tokenization** dengan aktivasi tambahan. Pengurus DKM masjid di Indonesia hampir tidak pernah memakai kartu kredit untuk kas masjid—mereka membayar via **QRIS** atau **Transfer Virtual Account Bank**.
3. **Mengapa Tanpa Trial Terpisah & Non-PayLater?** Paket Starter sudah gratis selamanya (4x AI/bln, pas untuk 4 Jumat pertama) sehingga tidak butuh trial berbatas waktu. Selain itu, metode kredit berbunga/paylater (`Akulaku`, `Kredivo`, `GoPay Later`, `SPayLater`) **dinonaktifkan** melalui `enabled_payments` demi menjaga kesesuaian nilai syariah DKM.

---

## Section 3 — User Conversion Flow (Free to Paid)

### 3.1 Perbandingan Free (`Starter`) vs Paid (`Pro DKM`)
| Fitur | Starter (`Rp0`) | Pro DKM (`Rp49.000/bln`) |
|---|---|---|
| Portal Transparansi Publik (Jemaah) | Gratis selamanya | Gratis selamanya |
| Unggah Arsip & Verifikasi Manual | Ya | Ya |
| Impor Excel & PDF Teks Digital (Parser Non-AI) | **Gratis tanpa batas kuota AI** | **Gratis tanpa batas kuota AI** |
| Kuota Ekstraksi AI (Tulisan Tangan / PDF Scan) | **Maks. 4x percobaan total** | **Hingga 50 / bulan** |
| Kapasitas Storage Arsip | **Maks. 50 MB** | **Hingga 10 GB** |
| Auto-Kategorisasi Pengeluaran AI | Manual | **Otomatis (7 kategori)** |
| Pencatatan Mutasi Kas Tunai ↔ Bank | Read-only (lihat saldo) | **Penuh (catat & ubah kanal)** |
| Ekspor Laporan Tahunan (12 Bulan PDF/Excel) | Terkunci | **Penuh** |

### 3.2 Empat Situasi Conversion Trigger
1. **Situasi #1 — Kuota AI Bulanan Habis (`4/4`) *(Trigger Utama)***
   - **Trigger**: Bendahara klik **"Ekstrak AI"** pada dokumen ke-5 di bulan berjalan (bulan 5 Jumat, nota tambahan, atau ekstraksi ulang).
   - **Tampilan**: Modal *"Kuota AI Starter Bulan Ini Habis (4/4)"* dengan tabel perbandingan singkat.
   - **Value Proposition**: *"Naikkan kuota ke 50 ekstraksi AI/bulan hanya Rp49.000/bln (~Rp12rb/pekan) agar rekap kas Jumat tetap otomatis tanpa ketik ulang."*
   - **CTA**: `"Upgrade ke Pro DKM"` → `/langganan?source=ai-limit&plan=PRO_MONTHLY`.
2. **Situasi #2 — Mencoba Ekspor Laporan Tahunan (12 Bulan)**
   - **Trigger**: Staf memilih mode **Tahunan** di Beranda lalu klik **"Cetak / Unduh Laporan Tahunan"** saat status `STARTER`.
   - **Tampilan**: Modal preview bergembok menampilkan manfaat buletin A4 & Excel 12 bulan.
   - **Value Proposition**: *"Susun laporan pertanggungjawaban kas tahunan resmi 12 bulan dalam 1 klik untuk rapat DKM."*
   - **CTA**: `"Aktifkan Pro untuk Ekspor Tahunan"` → `/langganan?source=yearly-export&plan=PRO_YEARLY`.
3. **Situasi #3 — Mencoba Mencatat Mutasi Kas Tunai ↔ Bank**
   - **Trigger**: Bendahara klik **"Catat Mutasi Kas"** di `/keuangan` saat status `STARTER`.
   - **Tampilan**: Modal *Feature Restriction* pemisahan kas brankas vs rekening bank.
   - **Value Proposition**: *"Pisahkan kas fisik tromol dan saldo rekening bank secara akurat dan transparan."*
   - **CTA**: `"Buka Fitur Perbendaharaan Pro"` → `/langganan?source=treasury&plan=PRO_MONTHLY`.
4. **Situasi #4 — Halaman `/langganan` & Pengingat `H-7` / `Past Due`**
   - **Trigger**: Staf membuka menu **Langganan** atau melihat banner pengingat sisa masa aktif ≤ 7 hari / masuk Grace Period.
   - **Tampilan**: Kartu paket Starter vs Pro (badge *"Hemat 2 Bulan"* di Tahunan) + meteran kuota AI.
   - **Value Proposition**: *"Jaga kelancaran arsip digital & kepercayaan jemaah tanpa gangguan tiap Jumat."*
   - **CTA**: `"Pilih Paket Pro"` / `"Perpanjang Sekarang"` → Checkout Snap di `/langganan`.

---

## Section 4 — Payment Entry Points

| Entry Point | Lokasi di Aplikasi | Kondisi Muncul | User Action | Paket Ditawarkan | Halaman Tujuan |
|---|---|---|---|---|---|
| **Pricing & Billing Page** | Sidebar staf **"Langganan"** (`/langganan`) | Selalu tampil untuk `ADMIN` & `BENDAHARA` | Pilih Bulanan/Tahunan & klik bayar | Pro Bulanan (`Rp49rb`) & Tahunan (`Rp490rb`) | Checkout Snap Popup di `/langganan` |
| **Usage Limit Prompt** | Panel Ekstraksi AI di `/laporan/[id]` | `STARTER` & pemakaian AI bulan ini `>= 4` | Klik `"Ekstrak AI"` → klik CTA modal | Pro Bulanan (default) / Tahunan | `/langganan?source=ai-limit` |
| **Feature Restriction (Export)** | Toolbar Ekspor Tahunan di Beranda (`/`) | `STARTER` & staf klik ekspor Tahunan | Klik `"Unduh Tahunan"` → klik CTA | Pro Tahunan (rekomendasi) / Bulanan | `/langganan?source=yearly-export` |
| **Feature Restriction (Treasury)** | Tombol **"Catat Mutasi Kas"** di `/keuangan` | `STARTER` & staf klik catat mutasi | Klik `"Catat Mutasi"` → klik CTA | Pro Bulanan / Tahunan | `/langganan?source=treasury` |
| **Renewal Banner** | Header banner area staf (`AppShell`) | Sisa masa Pro `<= 7 hari` atau `PAST_DUE` | Klik `"Perpanjang Paket Pro"` | Paket terakhir (Bulanan / Tahunan) | `/langganan?source=renewal` |
| **Sidebar Status Badge** | Footer sidebar staf (`AppShell`) | Selalu tampil untuk staf (`Starter`/`Pro`) | Klik badge paket | Ringkasan paket aktif & upgrade | `/langganan` |

---

## Section 5 — Checkout & Payment Flow

### 5.1 Alur Checkout End-to-End
1. **Pilih Paket**: Staf (`ADMIN`/`BENDAHARA`) memilih **Pro Bulanan (`Rp49.000`)** atau **Pro Tahunan (`Rp490.000`)** di `/langganan`.
2. **Review Order**: Menampilkan nama paket, durasi (`30` / `365 hari`), total harga, dan informasi metode bayar (QRIS / VA Bank / E-Wallet non-paylater, tanpa auto-debit).
3. **Request Snap Token**: Frontend memanggil `POST /api/payments/checkout` hanya dengan `{ planCode }`. Backend menentukan harga dari `PLAN_CATALOG`, menyimpan `BillingOrder` (`PENDING`), dan memanggil Midtrans Snap API untuk mendapatkan `snapToken` & `redirectUrl`.
4. **Midtrans Snap Popup**: Frontend memanggil `window.snap.pay(snapToken)` (dengan fallback `redirectUrl` jika `snap.js` terblokir).
5. **Konfirmasi Pembayaran (Webhook)**: Setelah staf membayar via QRIS/VA/E-Wallet, Midtrans mengirim HTTP Notification ke `POST /api/webhooks/midtrans`. Backend memverifikasi `signature_key` SHA-512, nominal, dan idempotency, lalu mengaktifkan `Subscription = ACTIVE`.
6. **Feedback UI**: Frontend me-refresh `GET /api/subscription` dan menampilkan status **"Paket Pro Aktif"** (kuota AI langsung `50/bln`).

### 5.2 Penanganan Status Pending & Gagal
- **Pending / Popup Ditutup**: Menampilkan banner kuning *"Menunggu Pembayaran"*, tombol **"Lanjutkan Pembayaran"** (membuka ulang Snap jika belum expire), dan tombol **"Cek Status"** (`POST /api/payments/[orderId]/sync`). Akses Pro **belum aktif**.
- **Failed / Cancel / Expire**: Menampilkan pesan ramah *"Pembayaran tidak berhasil / kedaluwarsa. Paket tidak berubah."* + tombol **"Coba Bayar Lagi"** (membuat `order_id` baru).

---

## Section 6 — Subscription Lifecycle

### 6.1 Diagram Siklus Hidup Langganan
```mermaid
stateDiagram-v2
    [*] --> STARTER: Default Masjid (Rp0)
    STARTER --> ACTIVE: Bayar Pro Lunas (Webhook settlement)
    ACTIVE --> ACTIVE: Manual Renewal (+30 / +365 hari di akhir periode)
    ACTIVE --> CANCELLED: Staf hentikan perpanjangan (akses tetap jalan s/d akhir periode)
    ACTIVE --> PAST_DUE: Lewat currentPeriodEnd belum bayar (Grace Period 7 hari)
    PAST_DUE --> ACTIVE: Bayar Perpanjangan Lunas dalam 7 hari
    PAST_DUE --> EXPIRED: Lewat 7 hari Grace Period tetap belum bayar
    CANCELLED --> EXPIRED: Mencapai currentPeriodEnd
    CANCELLED --> ACTIVE: Reaktivasi / Bayar Perpanjangan
    EXPIRED --> ACTIVE: Reaktivasi (Bayar Pro Lagi via Snap)
    ACTIVE --> SUSPENDED: Full Refund / Dispute disetujui Admin
    SUSPENDED --> STARTER: Pemulihan ke paket dasar
```

### 6.2 Aturan Status Internal & Failure Handling
- **`STARTER`**: Default gratis selamanya (4 AI/bln), tanpa trial terpisah.
- **`ACTIVE`**: Akses Pro penuh sampai `currentPeriodEnd`.
- **`PAST_DUE` (Grace Period 7 Hari)**: Jika melewati `currentPeriodEnd` belum bayar, akses Pro tetap aktif sementara selama **7 hari** (1 siklus laporan Jumat) sambil menampilkan banner pengingat agar operasional bendahara tidak macet mendadak.
- **`CANCELLED`**: Staf klik *"Hentikan Perpanjangan"* → `cancelAtPeriodEnd = true`. Akses Pro tetap aktif hingga `currentPeriodEnd`, lalu turun ke `EXPIRED`.
- **`EXPIRED`**: Melewati Grace Period 7 hari / akhir periode batal → kembali ke batas `STARTER` (4 AI/bln, fitur Pro terkunci). **Seluruh data arsip lama 100% aman** dan dapat diaktifkan kembali kapan saja (*Reactivation*).
- **Perubahan Paket (Bulanan ↔ Tahunan)**: Tanpa perhitungan prorata; durasi paket baru (`+30` atau `+365 hari`) ditambahkan langsung setelah `currentPeriodEnd` berjalan sehingga sisa hari tidak hangus.
- **Refund & Dispute**: Pengajuan manual ke Admin → eksekusi melalui Midtrans MAP → dicatat di `BillingOrder` (`REFUNDED`) & `PaymentEvent` → untuk *full refund*, akses Pro dicabut (`SUSPENDED` / kembali ke `STARTER`).

---

## Section 7 — Access & Entitlement Management

- **Prinsip Wajib**: Hak akses **wajib divalidasi di backend** melalui helper sentral `getWorkspaceEntitlement()` (`lib/subscription.ts`), tidak pernah hanya menyembunyikan tombol di frontend.
- **Evaluasi Status Real-Time**: Helper menghitung status efektif berdasarkan `currentPeriodEnd` dan `gracePeriodEnd` setiap kali dipanggil (akurat detik itu juga tanpa ketergantungan cron berbayar).
- **Portal Publik Selalu Gratis**: Seluruh halaman & endpoint baca jemaah (`/`, `/cari`, `/donatur`, `/pengeluaran`, `GET /api/treasury`, `GET /api/reports`) **tidak pernah dibatasi** oleh status langganan.

| Endpoint / Fitur | `STARTER` / `EXPIRED` | `ACTIVE` / `PAST_DUE` / `CANCELLED (belum habis)` |
|---|---|---|
| `POST /api/attachments/[id]/extract` | Maks. **4x / bulan** (ke-5 → HTTP `403`, `AI_QUOTA_EXCEEDED`) | Maks. **50x / bulan** |
| Auto-Kategorisasi Pengeluaran AI | Nonaktif (manual) | **Aktif otomatis** |
| `POST/DELETE /api/treasury/transfers` & `PATCH .../payment-method` | HTTP `403` (`PRO_FEATURE_REQUIRED`) | **Diizinkan** |
| `GET /api/reports/export/yearly/pdf` & `/excel` | HTTP `403` (`PRO_FEATURE_REQUIRED`) | **Diizinkan** |
| Portal Publik & Arsip Lama | **Gratis penuh, data 100% aman** | **Gratis penuh** |

---

## Section 8 — Technical Architecture

### 8.1 Architecture Diagram
```mermaid
flowchart LR
    subgraph Client["Frontend — Next.js App Router (Browser / PWA)"]
        UI["Halaman /langganan & Modal Upgrade"]
        SnapJS["Midtrans snap.js (Client Key)"]
    end

    subgraph Server["Backend — Next.js Route Handlers (Vercel HTTPS)"]
        Auth["NextAuth JWT + proxy.ts (ADMIN / BENDAHARA)"]
        CheckoutAPI["POST /api/payments/checkout"]
        SubAPI["GET /api/subscription & /api/payments"]
        SyncAPI["POST /api/payments/[orderId]/sync"]
        WebhookAPI["POST /api/webhooks/midtrans (SHA-512)"]
        EntGuard["lib/subscription.ts (Entitlement Guard)"]
    end

    subgraph External["Midtrans Payment Gateway"]
        SnapAPI["Snap API (/snap/v1/transactions)"]
        StatusAPI["Core Status API (/v2/{order_id}/status)"]
        Notifier["Midtrans HTTP Notification"]
    end

    subgraph DB["PostgreSQL + Prisma ORM"]
        Tables[("Subscription, BillingOrder, PaymentEvent, User")]
    end

    UI -->|"1. Pilih Paket (planCode)"| Auth --> CheckoutAPI
    CheckoutAPI -->|"2. Server Key + Order"| SnapAPI
    SnapAPI -->|"3. Snap Token"| CheckoutAPI --> UI
    UI -->|"4. snap.pay(token)"| SnapJS
    SnapJS -.->|"5. Bayar QRIS / VA / E-Wallet"| External
    Notifier -->|"6. POST Webhook (JSON + signature_key)"| WebhookAPI
    WebhookAPI -->|"7. Verifikasi & Update Atomic"| Tables
    SyncAPI -->|"Fallback Cek Status"| StatusAPI
    UI -->|"8. Refresh Status Paket"| SubAPI --> Tables
    EntGuard -->|"Cek Kuota AI & Fitur Pro"| Tables
```

### 8.2 Payment Sequence Diagram
```mermaid
sequenceDiagram
    actor Staff as Staf DKM (Admin/Bendahara)
    participant FE as Frontend (/langganan + snap.js)
    participant BE as Backend (Next.js API)
    participant MT as Midtrans (Snap & Core API)
    participant DB as PostgreSQL (Prisma)

    Staff->>FE: 1. Pilih Pro Bulanan/Tahunan & klik Bayar
    FE->>BE: 2. POST /api/payments/checkout { planCode }
    BE->>BE: 3. Validasi sesi (isStaff) & ambil harga dari PLAN_CATALOG
    BE->>DB: 4. Simpan BillingOrder (orderId unik, PENDING)
    BE->>MT: 5. POST /snap/v1/transactions (Server Key + enabled_payments)
    MT-->>BE: 6. Return { token, redirect_url }
    BE->>DB: 7. Simpan snapToken & snapRedirectUrl
    BE-->>FE: 8. Return { orderId, snapToken, redirectUrl }
    FE->>Staff: 9. Buka Popup window.snap.pay(snapToken)
    Staff->>MT: 10. Bayar via QRIS / VA / E-Wallet non-paylater
    MT-->>FE: 11a. Callback onSuccess / onPending (UI feedback saja)
    MT->>BE: 11b. POST /api/webhooks/midtrans (HTTP Notification)
    BE->>BE: 12. Verifikasi SHA-512 signature_key & cocokkan gross_amount
    BE->>DB: 13. Cek idempotency (PaymentEvent & appliedAt)
    alt Valid (settlement / capture+accept) & Belum Diproses
        BE->>DB: 14. $transaction: BillingOrder=PAID + Subscription=ACTIVE (+30/+365 hari)
        BE-->>MT: 15. HTTP 200 OK
    else Duplikat / Sudah PAID
        BE-->>MT: 15. HTTP 200 OK (abaikan)
    else Signature Invalid
        BE-->>MT: 15. HTTP 403 Forbidden
    end
    FE->>BE: 16. GET /api/subscription (refresh UI)
    BE-->>FE: 17. Paket Pro ACTIVE, kuota 50 AI/bln terbuka
```

### 8.3 Ringkasan Perubahan Komponen & Konfigurasi Environment
- **Frontend**: Halaman `/langganan`, loader `snap.js`, modal limit AI `4/4`, indikator Pro di tombol ekspor tahunan & `/keuangan`, badge + banner pengingat di `components/app-shell.tsx`.
- **Backend**: `lib/midtrans.ts`, `lib/subscription.ts`, 7 endpoint API baru, dan pemasangan entitlement guard pada 4 titik endpoint Pro.
- **Database**: Migrasi aditif 3 tabel baru (`Subscription`, `BillingOrder`, `PaymentEvent`).
- **Environment**: `MIDTRANS_IS_PRODUCTION` (`"false"` di lokal/preview, `"true"` hanya di Vercel Production), `MIDTRANS_MERCHANT_ID`, `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY`, dan `MIDTRANS_SERVER_KEY` (server only).

### 8.4 Implementation Scope (MoSCoW — Bagian 5.1)
| Feature | Description | Priority |
|---|---|---|
| Checkout Page (`/langganan`) | Halaman pilihan paket Starter vs Pro (Bulanan/Tahunan) & review order | **Must** |
| Create Transaction API | Membuat `BillingOrder` unik & meminta Snap Token dari Midtrans via backend | **Must** |
| Midtrans Snap Integration | Menampilkan Popup pembayaran (QRIS, VA Bank, E-Wallet non-paylater) + fallback redirect | **Must** |
| Webhook Handler | Menerima HTTP Notification Midtrans, verifikasi SHA-512, validasi nominal & anti proses ganda | **Must** |
| Subscription & Status Management | Mengelola status internal (`STARTER`, `ACTIVE`, `PAST_DUE` 7 hari, `CANCELLED`, `EXPIRED`) | **Must** |
| Backend Access & Entitlement Guard | Membatasi kuota AI (4 vs 50/bln), auto-kategorisasi, ekspor tahunan, & mutasi kas di server | **Must** |
| Sandbox QA & Automated Test | Pengujian 14 skenario Sandbox & skrip `npm run test:payment` | **Must** |
| Payment History (Invoice) | Menampilkan daftar riwayat transaksi & status tagihan DKM di `/langganan` | **Should** |
| Fallback Status Sync & Cancel | Tombol Cek Status manual ke Midtrans Core API (`sync`) & fitur hentikan perpanjangan (`cancel`) | **Should** |
| External Notification (Email/WA) | Pengingat perpanjangan & kwitansi otomatis via email atau WhatsApp | **Could** |
| Auto-Debit Recurring API | Penagihan otomatis via Midtrans Subscription API (khusus Kartu Kredit/GoPay) | **Not Now** |
| Automatic Refund API & Multi-Tenant | Refund otomatis lewat API, refactor multi-masjid penuh, dan donasi online jemaah | **Not Now** |

---

## Section 9 — API Specification

### 9.1 Ringkasan Endpoint (3 Kolom)
| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/subscription` | Melihat status paket aktif masjid, sisa kuota AI bulan ini, dan hak akses |
| `POST` | `/api/payments/checkout` | Membuat order pembayaran dan meminta Snap Token ke Midtrans |
| `GET` | `/api/payments` | Mendapatkan daftar riwayat transaksi / tagihan DKM |
| `GET` | `/api/payments/[orderId]` | Mendapatkan status detail dari satu transaksi tertentu |
| `POST` | `/api/payments/[orderId]/sync` | Mengecek status transaksi langsung ke Midtrans Core API (cadangan jika webhook telat) |
| `POST` | `/api/subscription/cancel` | Menghentikan perpanjangan langganan (`cancelAtPeriodEnd = true`) |
| `POST` | `/api/webhooks/midtrans` | Menerima notifikasi perubahan status pembayaran dari Midtrans |

### 9.2 Dokumentasi Rinci per Endpoint (7 Poin Wajib — Bagian 5.3)

#### 1. `GET /api/subscription`
- **Purpose**: Mengambil status langganan aktif masjid (termasuk evaluasi otomatis `PAST_DUE` / `EXPIRED`), sisa kuota ekstraksi AI bulan berjalan, dan daftar hak akses fitur Pro.
- **Authentication requirement**: Wajib login NextAuth JWT dengan peran staf (`ADMIN` atau `BENDAHARA` via `isStaff(session)`).
- **Request parameters**: Tidak ada parameter wajib.
- **Validation rules**: Memastikan sesi valid dan role pengguna adalah `ADMIN` atau `BENDAHARA`.
- **Response structure**:
  ```json
  {
    "planCode": "STARTER",
    "status": "STARTER",
    "currentPeriodStart": null,
    "currentPeriodEnd": null,
    "gracePeriodEnd": null,
    "cancelAtPeriodEnd": false,
    "aiQuota": { "used": 4, "limit": 4, "month": "2026-12" },
    "entitlements": {
      "canExtractAi": false,
      "canAutoCategorize": false,
      "canManageTreasury": false,
      "canExportYearly": false
    }
  }
  ```
- **Error handling**: Jika belum login mengembalikan JSON `{ "error": "Unauthorized" }`; jika role Jamaah (`null`) mengembalikan `{ "error": "Forbidden" }`.
- **Expected status code**: `200 OK`, `401 Unauthorized`, `403 Forbidden`, `500 Internal Server Error`.

#### 2. `POST /api/payments/checkout`
- **Purpose**: Membuat `BillingOrder` baru berstatus `PENDING` di database dan meminta Snap Token serta `redirect_url` ke Midtrans Snap API.
- **Authentication requirement**: Wajib login & `isStaff(session)` (`ADMIN` / `BENDAHARA`).
- **Request parameters**: JSON body `{ "planCode": "PRO_MONTHLY" | "PRO_YEARLY" }`. *(Nominal harga **tidak pernah** dikirim dari frontend).*
- **Validation rules**: `planCode` wajib salah satu dari `"PRO_MONTHLY"` (`Rp49.000`, 30 hari) atau `"PRO_YEARLY"` (`Rp490.000`, 365 hari) yang diambil dari konstanta `PLAN_CATALOG` di server.
- **Response structure**:
  ```json
  {
    "orderId": "MA-PRO-20261211-A1B2C3",
    "planCode": "PRO_MONTHLY",
    "grossAmount": 49000,
    "snapToken": "66e4fa55-fdac-4ef9-91b5-733b97d1b862",
    "redirectUrl": "https://app.sandbox.midtrans.com/snap/v2/vtweb/..."
  }
  ```
- **Error handling**: Input salah → `400`; Midtrans timeout (>15 detik) atau gagal → catat log server & balas `502 Bad Gateway` tanpa mengubah status `Subscription`.
- **Expected status code**: `201 Created`, `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `502 Bad Gateway`.

#### 3. `GET /api/payments`
- **Purpose**: Menampilkan daftar riwayat transaksi / invoice pembayaran langganan DKM dari terbaru ke terlama.
- **Authentication requirement**: Wajib login & `isStaff(session)`.
- **Request parameters**: Query opsional `?limit=20` (default `20`, maksimal `50`).
- **Validation rules**: `limit` harus bilangan bulat positif `1..50`.
- **Response structure**:
  ```json
  {
    "items": [
      {
        "orderId": "MA-PRO-20261211-A1B2C3",
        "planCode": "PRO_MONTHLY",
        "grossAmount": 49000,
        "status": "PAID",
        "paymentType": "qris",
        "paidAt": "2026-12-11T03:15:00.000Z",
        "createdAt": "2026-12-11T03:12:00.000Z"
      }
    ]
  }
  ```
- **Error handling**: Jika `limit` tidak valid gunakan default `20`; error DB mengembalikan `500`.
- **Expected status code**: `200 OK`, `401 Unauthorized`, `403 Forbidden`, `500 Internal Server Error`.

#### 4. `GET /api/payments/[orderId]`
- **Purpose**: Mengambil detail status satu transaksi pembayaran untuk menampilkan feedback UI saat pending, sukses, atau refresh halaman.
- **Authentication requirement**: Wajib login & `isStaff(session)`.
- **Request parameters**: Path parameter `orderId` (mis. `MA-PRO-20261211-A1B2C3`).
- **Validation rules**: `orderId` wajib non-kosong dan harus ditemukan di tabel `BillingOrder` milik workspace masjid.
- **Response structure**:
  ```json
  {
    "orderId": "MA-PRO-20261211-A1B2C3",
    "planCode": "PRO_MONTHLY",
    "grossAmount": 49000,
    "status": "PENDING",
    "midtransStatus": "pending",
    "snapToken": "66e4fa55-...",
    "snapRedirectUrl": "https://app.sandbox.midtrans.com/snap/v2/vtweb/..."
  }
  ```
- **Error handling**: Jika `orderId` tidak ditemukan mengembalikan `404 Not Found`.
- **Expected status code**: `200 OK`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`.

#### 5. `POST /api/payments/[orderId]/sync`
- **Purpose**: Melakukan *Status Inquiry* langsung ke Midtrans Core API (`GET /v2/{orderId}/status`) sebagai mekanisme cadangan apabila webhook terlambat masuk.
- **Authentication requirement**: Wajib login & `isStaff(session)`.
- **Request parameters**: Path parameter `orderId`.
- **Validation rules**: `orderId` harus ada di `BillingOrder`. Memproses hasil status memakai fungsi idempotent yang sama dengan webhook handler.
- **Response structure**:
  ```json
  {
    "orderId": "MA-PRO-20261211-A1B2C3",
    "orderStatus": "PAID",
    "subscriptionStatus": "ACTIVE",
    "currentPeriodEnd": "2027-01-10T03:15:00.000Z"
  }
  ```
- **Error handling**: Jika `orderId` tidak ada → `404`; jika Midtrans Core API gagal/timeout → `502 Bad Gateway`.
- **Expected status code**: `200 OK`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, `502 Bad Gateway`.

#### 6. `POST /api/subscription/cancel`
- **Purpose**: Menghentikan perpanjangan langganan Pro dengan menyetel `cancelAtPeriodEnd = true` sehingga akses tetap berjalan sampai akhir periode yang sudah dibayar.
- **Authentication requirement**: Wajib login & `isStaff(session)`.
- **Request parameters**: Tidak ada body wajib (opsional `{ "reason": "..." }` untuk catatan internal).
- **Validation rules**: Hanya dapat dijalankan jika status langganan saat ini `ACTIVE`.
- **Response structure**:
  ```json
  {
    "status": "CANCELLED",
    "cancelAtPeriodEnd": true,
    "accessUntil": "2027-01-10T03:15:00.000Z"
  }
  ```
- **Error handling**: Jika paket masih `STARTER` atau sudah `EXPIRED`/`CANCELLED` → `400 Bad Request`.
- **Expected status code**: `200 OK`, `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`.

#### 7. `POST /api/webhooks/midtrans`
- **Purpose**: Menerima HTTP Notification resmi dari server Midtrans, memverifikasi keaslian transaksi, mencatat `PaymentEvent`, memperbarui `BillingOrder`, dan mengaktifkan/memperpanjang `Subscription`.
- **Authentication requirement**: Publik (di luar `proxy.ts` / tanpa NextAuth session), diamankan mutlak dengan **verifikasi `signature_key` SHA-512** (`SHA512(order_id + status_code + gross_amount + MIDTRANS_SERVER_KEY)`).
- **Request parameters**: JSON payload notifikasi Midtrans (`order_id`, `status_code`, `gross_amount`, `signature_key`, `transaction_id`, `transaction_status`, `fraud_status`, `payment_type`, `transaction_time`, `settlement_time`).
- **Validation rules**:
  1. Cek `signature_key` cocok memakai `crypto.timingSafeEqual`.
  2. Cek `order_id` ada di `BillingOrder`.
  3. Cocokkan `Math.round(Number(gross_amount)) === order.grossAmount`.
  4. Cek idempotency lewat `PaymentEvent.eventKey @unique` dan `BillingOrder.appliedAt === null`.
- **Response structure**: `{ "received": true }`.
- **Error handling**: Signature tidak valid → `403 Forbidden` (log keamanan); nominal tidak sesuai → `400 Bad Request` (jangan aktifkan Pro); `order_id` tidak ditemukan → `404 Not Found`; webhook duplikat → abaikan pemrosesan ulang & tetap balas `200 OK`.
- **Expected status code**: `200 OK`, `400 Bad Request`, `403 Forbidden`, `404 Not Found`, `500 Internal Server Error`.

---

## Section 10 — Database Design

Model `Transaction` eksisting di `prisma/schema.prisma` tetap didedikasikan untuk transaksi kas masjid (`pemasukan`/`pengeluaran`). Integrasi Midtrans menambahkan 3 model Prisma baru yang terpisah bersih melalui migrasi aditif:

```prisma
// 1. Status langganan aktif workspace Masjid Archive (siap ditambah mosqueId saat multi-tenant)
model Subscription {
  id                 String         @id @default(cuid())
  workspaceKey       String         @unique @default("default") // "default" = Masjid Al-Luqman
  planCode           String         @default("STARTER") // "STARTER" | "PRO_MONTHLY" | "PRO_YEARLY"
  status             String         @default("STARTER") // "STARTER" | "ACTIVE" | "PAST_DUE" | "CANCELLED" | "EXPIRED" | "SUSPENDED"
  currentPeriodStart DateTime?
  currentPeriodEnd   DateTime?
  gracePeriodEnd     DateTime?      // currentPeriodEnd + 7 hari
  cancelAtPeriodEnd  Boolean        @default(false)
  cancelledAt        DateTime?
  createdAt          DateTime       @default(now())
  updatedAt          DateTime       @updatedAt
  billingOrders      BillingOrder[]
}

// 2. Setiap percobaan checkout & invoice Midtrans
model BillingOrder {
  id                   String         @id @default(cuid())
  orderId              String         @unique // mis. "MA-PRO-20261211-A1B2C3"
  subscriptionId       String
  subscription         Subscription   @relation(fields: [subscriptionId], references: [id])
  createdById          String
  createdBy            User           @relation("CreatedBillingOrders", fields: [createdById], references: [id])
  planCode             String         // "PRO_MONTHLY" | "PRO_YEARLY"
  durationDays         Int            // 30 | 365
  grossAmount          Int            // 49000 | 490000 (IDR)
  currency             String         @default("IDR")
  status               String         @default("PENDING") // "PENDING" | "PAID" | "FAILED" | "CANCELLED" | "EXPIRED" | "REFUNDED"
  midtransTxnId        String?        // transaction_id dari Midtrans
  midtransStatus       String?        // raw: pending, settlement, capture, deny, cancel, expire, refund
  fraudStatus          String?        // accept, challenge, deny
  paymentType          String?        // qris, bank_transfer, gopay, shopeepay, dll.
  snapToken            String?
  snapRedirectUrl      String?
  paidAt               DateTime?      // settlement_time
  appliedAt            DateTime?      // timestamp saat durasi Pro SUDAH diterapkan (kunci anti proses ganda)
  createdAt            DateTime       @default(now())
  updatedAt            DateTime       @updatedAt
  events               PaymentEvent[]
}

// 3. Log audit & deduplikasi seluruh webhook / status sync Midtrans
model PaymentEvent {
  id             String       @id @default(cuid())
  eventKey       String       @unique // "${orderId}:${midtransStatus}:${statusCode}"
  billingOrderId String
  billingOrder   BillingOrder @relation(fields: [billingOrderId], references: [id])
  source         String       // "WEBHOOK" | "STATUS_SYNC" | "ADMIN_MANUAL"
  midtransStatus String
  rawPayload     Json         // payload lengkap untuk audit trail
  processedAt    DateTime     @default(now())
}
```

### Alasan Desain Setiap Tabel & Relasinya
- **`Subscription`**: Memisahkan status bisnis langganan dari transaksi individual sehingga cek hak akses (*entitlement*) cukup membaca 1 baris. Kolom `workspaceKey` memudahkan ekspansi ke multi-masjid tanpa merombak tabel.
- **`BillingOrder`**: Menyimpan setiap transaksi Midtrans terhubung ke `User` (`createdById`) dan `Subscription`. Kolom `appliedAt` menjadi pengunci kedua agar satu order tidak pernah memperpanjang masa aktif dua kali.
- **`PaymentEvent`**: Menyimpan jejak audit lengkap (`rawPayload`) dan mencegah pemrosesan webhook duplikat lewat constraint `eventKey @unique`.

---

## Section 11 — Security Considerations & Error Handling

### 11.1 12 Standar Keamanan Wajib
1. `MIDTRANS_SERVER_KEY` hanya di backend (tanpa `NEXT_PUBLIC_`).
2. Secret tidak pernah di-commit ke Git (`.env` di-ignore, hanya placeholder di `.env.example`).
3. Nominal (`49000` / `490000`) ditentukan mutlak dari `PLAN_CATALOG` di server.
4. `orderId` unik (`MA-PRO-YYYYMMDD-<6hex>`) dengan constraint `@unique`.
5. Verifikasi `SHA512(order_id + status_code + gross_amount + ServerKey)` memakai `crypto.timingSafeEqual`.
6. Status final hanya dari webhook/sync backend, bukan callback frontend `snap.pay`.
7. Deduplikasi webhook lewat `PaymentEvent.eventKey @unique`.
8. Anti proses ganda lewat update atomik `prisma.$transaction` dengan syarat `BillingOrder.appliedAt === null`.
9. Otorisasi RBAC `isStaff(session)` pada seluruh endpoint langganan & pembayaran.
10. Aplikasi tidak pernah menyimpan atau menyentuh data kartu sensitif (ditangani penuh oleh Snap).
11. Endpoint `/api/webhooks/midtrans` berjalan di atas HTTPS otomatis Vercel Production.
12. Jejak audit penuh tersimpan di `PaymentEvent.rawPayload`.

### 11.2 Penanganan Error Lengkap (12 Skenario — Bagian 5.6)
| # | Skenario Error | Penanganan di Masjid Archive |
|---|---|---|
| 1 | **Gagal membuat transaksi** | Backend mengembalikan error JSON (`400`/`500`), tidak mengubah `Subscription`, UI tampilkan pesan ramah + tombol coba lagi. |
| 2 | **Midtrans tidak dapat diakses / timeout** | Request backend memakai `AbortController` 15 detik, catat log error, balas `502 Bad Gateway`, UI sediakan retry aman. |
| 3 | **User menutup popup Snap sebelum bayar** | Callback `onClose` tampilkan status `PENDING` (*"Pembayaran belum selesai"*); akses Pro **belum aktif**; user bisa lanjutkan bayar. |
| 4 | **Pembayaran gagal (`deny`)** | Webhook menandai `BillingOrder.status = FAILED`, UI tampilkan pesan gagal & tombol buat transaksi baru. |
| 5 | **Pembayaran kedaluwarsa (`expire`)** | Webhook menandai `BillingOrder.status = EXPIRED`; user membuat checkout baru dengan `order_id` baru. |
| 6 | **Webhook diterima berulang (duplikat)** | Dicegat `PaymentEvent.eventKey @unique` & `BillingOrder.appliedAt !== null` → tidak proses ulang, langsung balas `200 OK`. |
| 7 | **Signature webhook tidak valid** | Langsung tolak `403 Forbidden`, catat peringatan keamanan di server log, tidak menyentuh DB. |
| 8 | **Nominal (`gross_amount`) tidak sesuai** | Tolak pemrosesan (`400`), catat anomali, **jangan aktifkan akses Pro**. |
| 9 | **Order ID tidak ditemukan** | Jangan ubah transaksi manapun, catat log anomali, kembalikan `404 Not Found`. |
| 10 | **Webhook terlambat / status belum update** | User klik tombol **"Cek Status"** yang memanggil `POST /api/payments/[orderId]/sync` ke Midtrans Core API. |
| 11 | **Perpanjangan gagal / belum dibayar** | Dilindungi **Grace Period 7 hari (`PAST_DUE`)** dengan banner pengingat di area staf sebelum turun ke `EXPIRED`. |
| 12 | **Subscription dibatalkan (`CANCELLED`)** | `cancelAtPeriodEnd = true`; akses Pro tetap berjalan sampai `currentPeriodEnd`, lalu kembali ke Starter tanpa menghapus data arsip. |

---

## Section 12 — Notification & Communication

| Event | Pesan Utama | Channel Tahap 1 (*Must*) | Channel Lanjutan (*Could*) |
|---|---|---|---|
| Checkout dibuat / Pending | Instruksi selesaikan pembayaran + tombol Lanjutkan / Cek Status | Banner & status card `/langganan` | Email invoice |
| Pembayaran Lunas (`settlement`) | *"Alhamdulillah, Paket Pro DKM aktif hingga [tanggal] (50 AI/bln)."* | Banner hijau `/langganan` + Notif bell `AppShell` | Email kwitansi |
| Pembayaran Gagal / Expired | *"Pembayaran gagal/kedaluwarsa. Paket belum berubah, silakan coba lagi."* | Banner merah `/langganan` + Toast | — |
| Pengingat H-7 & H-3 | *"Masa aktif Pro berakhir [tanggal]. Perpanjang agar fitur tetap aktif."* | Banner staf `AppShell` + Notif bell | Email / WhatsApp |
| Masuk `PAST_DUE` (Grace Period) | *"Masa aktif Pro berakhir. Masa tenggang 7 hari hingga [tanggal]."* | Banner oranye permanen area staf | Email / WhatsApp |
| `CANCELLED` / `EXPIRED` | Konfirmasi status + jaminan data arsip lama tetap 100% aman | Status card `/langganan` + Notif bell | Email |
| `REFUNDED` | Konfirmasi pengembalian dana oleh Admin | Riwayat invoice `/langganan` | Email |

---

## Section 13 — Testing Plan

- **Environment**: **Midtrans Sandbox** (Akun MAP `Masjid-Archive`) + **Midtrans Payment Simulator** (`https://simulator.sandbox.midtrans.com/`) + **Vercel Preview HTTPS** (webhook) + skrip otomatis `npm run test:payment`.
- **14 Skenario Uji Minimum**:
  1. Pembayaran sukses (`settlement` QRIS/VA) → `PAID`, `ACTIVE`, kuota AI `50/bln`.
  2. Pembayaran `pending` → Pro belum aktif.
  3. Pembayaran gagal (`deny`) → `FAILED`, tetap `STARTER`.
  4. Pembayaran kedaluwarsa (`expire`) → `EXPIRED`, bisa checkout baru.
  5. Pembayaran dibatalkan / tutup Snap → tidak aktifkan Pro.
  6. Webhook duplikat 2x → idempotent (`200 OK`), masa aktif tetap +30 hari (tidak 60).
  7. Signature webhook palsu → tolak `403`, DB tidak berubah.
  8. Nominal (`gross_amount`) tidak sesuai → tolak `400`, Pro tidak aktif.
  9. `order_id` tidak dikenal → tolak `404`, DB tidak berubah.
  10. User refresh halaman saat pending/sesudah bayar → state konsisten dari DB.
  11. Webhook terlambat → tombol *"Cek Status"* (`sync`) menyinkronkan dari Midtrans Core API.
  12. Manual renewal saat `ACTIVE`/`PAST_DUE` → durasi bertambah di akhir `currentPeriodEnd`.
  13. Pembatalan (`cancel`) → `CANCELLED`, akses tetap aktif hingga `currentPeriodEnd`.
  14. `EXPIRED` & RBAC/Entitlement check → AI ke-5 & fitur Pro ditolak `403`, Jamaah ditolak di `/langganan`, **arsip lama & portal publik tetap tampil 100%**.
- **Acceptance Criteria**: 14/14 skenario Sandbox lulus, `npm run test:payment` & `npm run test:all` (285+ checks) lulus 100%, `tsc --noEmit` & `npm run lint` 0 error.

---

## Section 14 — Task Breakdown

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

### 14.2 Rincian 9 Atribut Wajib per Task (Bagian 6.2)

1. **`PAY-01` — Setup Midtrans Sandbox Credentials & Environment Config**
   - **Description**: Menambahkan variabel `MIDTRANS_IS_PRODUCTION`, `MIDTRANS_MERCHANT_ID`, `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY`, dan `MIDTRANS_SERVER_KEY` ke `.env` lokal dan placeholder ke `.env.example`, serta memastikan konfigurasi channel pembayaran non-paylater di MAP Sandbox.
   - **Expected Outcome**: Kredensial Sandbox siap dipakai backend/frontend tanpa pernah masuk Git.
   - **Acceptance Criteria**: `.env.example` terbarui; `git status` bersih dari secret; koneksi uji ke Snap Sandbox berhasil.
   - **Component**: Backend · **Priority**: Must · **Estimated Effort**: 2 jam · **Dependencies**: –

2. **`PAY-02` — Migrasi Skema Database Prisma (`Subscription`, `BillingOrder`, `PaymentEvent`)**
   - **Description**: Menambahkan 3 model baru di `prisma/schema.prisma`, relasi ke `User`, menjalankan `prisma migrate dev`, dan membuat seed default `Subscription` (`workspaceKey: "default"`, `STARTER`).
   - **Expected Outcome**: Tabel pembayaran & langganan terbentuk tanpa konflik dengan tabel `Transaction` kas masjid.
   - **Acceptance Criteria**: Migrasi sukses di PostgreSQL; `prisma generate` bersih; seluruh query eksisting tetap berjalan normal.
   - **Component**: Database · **Priority**: Must · **Estimated Effort**: 3 jam · **Dependencies**: `PAY-01`

3. **`PAY-03` — Helper `lib/midtrans.ts` & `lib/subscription.ts` (Katalog & Entitlement Guard)**
   - **Description**: Membuat helper request Snap API (dengan `AbortController` 15s & daftar `enabled_payments` syariah), helper verifikasi signature SHA-512 (`timingSafeEqual`), konstanta `PLAN_CATALOG` (`49000`/`490000`), dan fungsi `getWorkspaceEntitlement()` beserta evaluasi `PAST_DUE` (7 hari) & `EXPIRED`.
   - **Expected Outcome**: Seluruh logika harga, Midtrans, dan hak akses terpusat di backend.
   - **Acceptance Criteria**: Unit check signature SHA-512 dan kalkulasi status `ACTIVE`/`PAST_DUE`/`EXPIRED` lulus 100%.
   - **Component**: Backend · **Priority**: Must · **Estimated Effort**: 4 jam · **Dependencies**: `PAY-02`

4. **`PAY-04` — API Checkout (`POST /api/payments/checkout`) & Subscription (`GET /api/subscription`)**
   - **Description**: Membangun endpoint pembuatan `BillingOrder` unik (`MA-PRO-...`) + permintaan Snap Token ke Midtrans, serta endpoint baca status paket & sisa kuota AI bulan berjalan.
   - **Expected Outcome**: Staf DKM dapat memulai checkout dan melihat status paket real-time.
   - **Acceptance Criteria**: Hanya `ADMIN`/`BENDAHARA` yang diizinkan (`401`/`403` untuk lainnya); nominal mutlak dari server; mengembalikan `snapToken` & `redirectUrl` valid.
   - **Component**: Backend · **Priority**: Must · **Estimated Effort**: 4 jam · **Dependencies**: `PAY-03`

5. **`PAY-05` — Webhook Handler (`POST /api/webhooks/midtrans`) dengan SHA-512 & Idempotency**
   - **Description**: Membangun endpoint penerima HTTP Notification Midtrans yang memverifikasi `signature_key`, mencocokkan `gross_amount`, mencatat `PaymentEvent` (`eventKey @unique`), dan mengaktifkan/memperpanjang `Subscription` secara atomik via `prisma.$transaction`.
   - **Expected Outcome**: Status order & akses Pro diperbarui otomatis, aman, dan anti-proses ganda.
   - **Acceptance Criteria**: Signature invalid ditolak `403`; nominal beda ditolak `400`; webhook duplikat membalas `200` tanpa menambah masa aktif 2x.
   - **Component**: Backend · **Priority**: Must · **Estimated Effort**: 5 jam · **Dependencies**: `PAY-04`

6. **`PAY-06` — API Fallback Status Sync & Pembatalan Langganan**
   - **Description**: Membangun `POST /api/payments/[orderId]/sync` (panggil Midtrans Core Status API) dan `POST /api/subscription/cancel` (`cancelAtPeriodEnd = true`).
   - **Expected Outcome**: Sistem tetap tahan terhadap webhook telat dan mendukung pembatalan sesuai siklus periode.
   - **Acceptance Criteria**: `sync` memakai handler idempotent yang sama dengan webhook; `cancel` mempertahankan akses Pro hingga `currentPeriodEnd`.
   - **Component**: Backend · **Priority**: Should · **Estimated Effort**: 3 jam · **Dependencies**: `PAY-05`

7. **`PAY-07` — Pasang Backend Entitlement Guard di Endpoint Fitur Pro**
   - **Description**: Memasang pemeriksaan `getWorkspaceEntitlement()` pada `app/api/attachments/[id]/extract/route.ts` (batas 4 vs 50 AI/bln + auto-kategorisasi), `yearly/pdf`, `yearly/excel`, dan `treasury/transfers` + `payment-method`.
   - **Expected Outcome**: Fitur Pro terlindungi penuh di sisi server, sedangkan portal publik tetap gratis 100%.
   - **Acceptance Criteria**: Request AI ke-5 pada paket `STARTER` ditolak HTTP `403` (`AI_QUOTA_EXCEEDED`); fitur Pro terbuka otomatis saat status `ACTIVE`/`PAST_DUE`.
   - **Component**: Backend · **Priority**: Must · **Estimated Effort**: 4 jam · **Dependencies**: `PAY-03`

8. **`PAY-08` — Halaman `/langganan`, Integrasi Snap Popup & Proteksi `proxy.ts`**
   - **Description**: Membuat halaman `/langganan` (tema *Deep Mosque Emerald*), kartu paket Starter vs Pro (Bulanan/Tahunan), meteran kuota AI, integrasi `snap.js` popup + fallback redirect, tampilan status pending/sukses/gagal, tombol *Cek Status*, dan proteksi rute di `proxy.ts`.
   - **Expected Outcome**: Pengurus DKM dapat melakukan checkout end-to-end dengan UX ramah mobile & desktop.
   - **Acceptance Criteria**: Jemaah dialihkan dari `/langganan`; Snap popup terbuka normal; status UI sinkron setelah refresh.
   - **Component**: Frontend · **Priority**: Must · **Estimated Effort**: 6 jam · **Dependencies**: `PAY-04`

9. **`PAY-09` — Conversion Triggers, Entry Points & Banner Pengingat di `AppShell`**
   - **Description**: Menambahkan menu **"Langganan"** & badge paket di sidebar staf `components/app-shell.tsx`, modal limit AI `4/4` di `/laporan/[id]`, indikator Pro di tombol ekspor tahunan & `/keuangan`, serta banner pengingat `H-7` / `PAST_DUE`.
   - **Expected Outcome**: Seluruh 6 entry point & 4 conversion trigger aktif secara natural di alur kerja bendahara.
   - **Acceptance Criteria**: Banner hanya tampil untuk staf (`isStaff`), tidak mengganggu tampilan portal publik jemaah.
   - **Component**: Frontend · **Priority**: Must · **Estimated Effort**: 5 jam · **Dependencies**: `PAY-07`, `PAY-08`

10. **`PAY-10` — Riwayat Pembayaran & Invoice (`GET /api/payments` + UI Tabel)**
    - **Description**: Menambahkan endpoint daftar order DKM & komponen tabel riwayat tagihan di `/langganan` (menampilkan tanggal, `orderId`, paket, nominal, metode bayar, dan status).
    - **Expected Outcome**: DKM memiliki catatan transparan atas seluruh pembayaran langganan untuk pertanggungjawaban kas.
    - **Acceptance Criteria**: Riwayat terurut terbaru ke terlama dan konsisten dengan data `BillingOrder`.
    - **Component**: Frontend / Backend · **Priority**: Should · **Estimated Effort**: 3 jam · **Dependencies**: `PAY-08`

11. **`PAY-11` — Eksekusi 14 Skenario Sandbox & Automated Test (`npm run test:payment`)**
    - **Description**: Menjalankan seluruh 14 skenario uji di Midtrans Sandbox Simulator dan membuat skrip pengujian otomatis `scripts/test-payment-gateway.ts`.
    - **Expected Outcome**: Terbukti aman terhadap error/duplikat/serangan dan bebas regresi.
    - **Acceptance Criteria**: 14/14 skenario lulus; `npm run test:payment` & `npm run test:all` lulus 100%; `tsc` & `lint` 0 error.
    - **Component**: QA · **Priority**: Must · **Estimated Effort**: 5 jam · **Dependencies**: `PAY-05`..`PAY-10`

12. **`PAY-12` — Deployment Vercel, Konfigurasi Notification URL MAP & Verifikasi E2E**
    - **Description**: Memasang env vars Midtrans di Vercel, mendaftarkan URL HTTPS `/api/webhooks/midtrans` di MAP Sandbox, dan menguji alur checkout → webhook → Pro aktif secara live.
    - **Expected Outcome**: Integrasi Midtrans berjalan penuh di environment deployment nyata.
    - **Acceptance Criteria**: Transaksi Sandbox live tercatat di Vercel Postgres via webhook HTTPS dan akses Pro aktif otomatis.
    - **Component**: DevOps / QA · **Priority**: Must · **Estimated Effort**: 3 jam · **Dependencies**: `PAY-11`

---

## Section 15 — Timeline & Estimation

- **Total Effort**: **47 jam** (seluruh task berukuran 2–6 jam / ≤ 1 hari kerja).
- **Minggu 1 (14–18 Des 2026)**: `PAY-01` s/d `PAY-06` — Setup Sandbox, Migrasi DB, Helper, Checkout API, Webhook SHA-512 & Fallback Sync.
- **Minggu 2 (21–25 Des 2026)**: `PAY-07`, `PAY-08`, `PAY-09` — Backend Entitlement Guard, Halaman `/langganan` + Snap Popup, Conversion Triggers & Banner `AppShell`.
- **Minggu 3 (28–31 Des 2026)**: `PAY-10`, `PAY-11`, `PAY-12` — Riwayat Invoice, 14 Skenario Sandbox QA, Automated Test, Deploy Vercel & Verifikasi Live.
- **Target Selesai**: **31 Desember 2026** (dimulai pasca-approval mentor 11 Desember 2026).
- **GitHub Project**: `https://github.com/RezaDwiPrasetya/masjid-archive` (`Backlog → Todo → In Progress → Review → Done`).
- **Potential Blockers**: Perbedaan aktivasi channel Sandbox vs Production di MAP Midtrans; kebutuhan tunnel/Vercel Preview untuk uji webhook; pencegahan regresi pada 285+ test eksisting.

---

## Section 16 — Risks & Mitigation

| # | Kategori | Risiko | Dampak | Mitigasi |
|---|---|---|---|---|
| 1 | Technical | Webhook gagal terkirim / terlambat | Pembayaran lunas tapi paket masih `STARTER` | Endpoint & tombol *"Cek Status"* (`POST /api/payments/[orderId]/sync`). |
| 2 | Technical | Duplicate webhook diterima berulang | Masa aktif Pro bertambah ganda | Double-lock idempotency (`PaymentEvent.eventKey @unique` + `appliedAt === null`). |
| 3 | Security | `MIDTRANS_SERVER_KEY` bocor | Penyalahgunaan transaksi merchant | Hanya di server `.env` / Vercel Secret, dilarang pakai `NEXT_PUBLIC_`. |
| 4 | Security | Spoofing webhook / manipulasi harga | Aktivasi Pro ilegal / bayar Rp1 | Verifikasi SHA-512 (`timingSafeEqual`), harga mutlak server, validasi `gross_amount`. |
| 5 | Product | Paket habis mendadak saat hari Jumat | Operasional bendahara terganggu | **Grace Period 7 hari (`PAST_DUE`)** + pengingat sejak `H-7`. |
| 6 | Product | DKM khawatir data arsip hilang saat expired | Hambatan adopsi langganan | Data lama **100% aman** & portal publik **gratis selamanya**. |
| 7 | Syariah | PayLater / kredit berbunga tampil di Snap | Tidak sesuai nilai syariah DKM | Batasi `enabled_payments` ke QRIS, VA Bank, & E-Wallet non-paylater. |
| 8 | Operational | Bentrok tabel DB / regresi fitur lama | Fitur kas masjid rusak | Tabel terpisah (`BillingOrder` ≠ `Transaction`) + wajib lulus `npm run test:all`. |
