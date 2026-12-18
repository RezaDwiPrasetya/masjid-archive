# 04. Technical Design — Midtrans Integration pada Masjid Archive

> **Fase**: Fase 3 (Part B — Technical Architecture, API, Database, Security & Error Handling)  
> **Tanggal**: 9 Desember 2026  
> **Status**: Draf Fase 3 (hanya rancangan di dokumen — belum ada perubahan kode aplikasi)  
> **Memetakan ke**: Dokumen Section 8, 9, 10, 11 · **Slide 8, 9, 10**

---

## 1. Technical Architecture (Section 8 · Slide 8)

### A. Diagram Arsitektur Sistem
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
        WebhookAPI["POST /api/webhooks/midtrans (SHA-512 Verify)"]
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

### B. Payment Sequence Diagram (11+ Langkah Teknis — Bagian 5.5)
```mermaid
sequenceDiagram
    actor Staff as Staf DKM (Admin/Bendahara)
    participant FE as Frontend (/langganan + snap.js)
    participant BE as Backend (Next.js API)
    participant MT as Midtrans (Snap & Core API)
    participant DB as PostgreSQL (Prisma)

    Staff->>FE: 1. Pilih Pro Bulanan (Rp49rb) / Tahunan (Rp490rb) & klik Bayar
    FE->>BE: 2. POST /api/payments/checkout { planCode }
    BE->>BE: 3. Validasi sesi (isStaff) & tentukan harga dari katalog server
    BE->>DB: 4. Simpan BillingOrder (orderId unik, status=PENDING)
    BE->>MT: 5. POST /snap/v1/transactions (Basic Auth Server Key + enabled_payments)
    MT-->>BE: 6. Return { token, redirect_url }
    BE->>DB: 7. Simpan snapToken & snapRedirectUrl ke BillingOrder
    BE-->>FE: 8. Return { orderId, snapToken, redirectUrl }
    FE->>Staff: 9. Buka Popup window.snap.pay(snapToken)
    Staff->>MT: 10. Selesaikan pembayaran (QRIS / VA / E-Wallet non-paylater)
    MT-->>FE: 11a. Callback onSuccess / onPending (hanya untuk feedback UI)
    MT->>BE: 11b. POST /api/webhooks/midtrans (HTTP Notification)
    BE->>BE: 12. Verifikasi SHA-512 signature_key & cocokkan gross_amount
    BE->>DB: 13. Cek idempotency (PaymentEvent) & status BillingOrder
    alt Pembayaran Valid (settlement / capture+accept) & Belum Diproses
        BE->>DB: 14. Prisma $transaction: BillingOrder=PAID + Subscription=ACTIVE (+30/+365 hari)
        BE-->>MT: 15. Return HTTP 200 OK
    else Duplikat / Sudah PAID
        BE-->>MT: 15. Return HTTP 200 OK (abaikan tanpa tambah durasi)
    else Signature Invalid
        BE-->>MT: 15. Return HTTP 403 Forbidden (tolak)
    end
    FE->>BE: 16. GET /api/subscription (refresh status UI)
    BE-->>FE: 17. Status ACTIVE, kuota AI 50/bln aktif
```

### C. Keputusan Teknis Kunci
1. **Mode Snap — Popup (`window.snap.pay`) dengan fallback `redirect_url`**:
   - *Alasan*: User tetap berada di domain Masjid Archive (`/langganan`), tidak kehilangan konteks halaman, dan terasa mulus baik di desktop maupun mobile PWA. Jika `snap.js` gagal dimuat (mis. diblokir ad-blocker), frontend otomatis fallback mengarahkan ke `redirect_url`.
2. **Mekanisme Expiry Tanpa Ketergantungan Cron Berbayar**:
   - *Alasan*: Helper `getWorkspaceEntitlement()` menghitung status efektif secara *real-time* setiap kali diakses (`now > currentPeriodEnd` → `PAST_DUE` selama 7 hari; `now > gracePeriodEnd` → `EXPIRED`) dan menyinkronkan ke DB secara idempotent. Tidak ada keterlambatan pencabutan akses meskipun tanpa cron job berbayar.
3. **Konfigurasi Environment & Uji Webhook**:
   - **Sandbox (Lokal & Vercel Preview)**: `MIDTRANS_IS_PRODUCTION="false"`, `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY="SB-Mid-client-..."`, `MIDTRANS_SERVER_KEY="SB-Mid-server-..."`.
   - **Production (Vercel Production)**: `MIDTRANS_IS_PRODUCTION="true"` dengan key Production (tidak pernah disimpan di Git).
   - **Notification URL**: Didaftarkan di MAP Midtrans (`Settings → Payment → Notification URL`) mengarah ke `https://<domain-vercel>/api/webhooks/midtrans` (HTTPS otomatis dari Vercel). Saat development lokal, memakai **Vercel Preview URL** atau tunnel (`ngrok`/`cloudflared`).

### D. Ringkasan Perubahan per Komponen (untuk Slide 8)
- **Frontend**: Halaman `/langganan`, komponen loader `snap.js`, modal limit kuota AI (`4/4`), lock indicator di tombol ekspor tahunan & mutasi kas, serta badge paket + banner pengingat di `components/app-shell.tsx`.
- **Backend**: Modul helper `lib/midtrans.ts` (client Snap & verifikasi SHA-512), `lib/subscription.ts` (katalog paket & entitlement guard), 7 endpoint API baru, serta pemasangan guard di `extract/route.ts`, `yearly/pdf`, `yearly/excel`, dan `treasury/transfers`.
- **Database**: Penambahan 3 model Prisma baru (`Subscription`, `BillingOrder`, `PaymentEvent`) melalui migrasi aditif (tanpa menyentuh tabel kas eksisting).
- **Authentication**: Menambahkan `/langganan` ke `proxy.ts` (khusus `ADMIN` & `BENDAHARA`); memastikan `/api/webhooks/midtrans` **tidak** terblokir oleh `proxy.ts`.

---

## 2. API Specification (Section 9 · Slide 9)

### Daftar Endpoint Baru
| Method | Endpoint | Auth | Tujuan |
|---|---|---|---|
| `GET` | `/api/subscription` | Staf (`ADMIN`/`BENDAHARA`) | Melihat paket aktif, sisa kuota AI bulan ini, dan entitlement |
| `POST` | `/api/payments/checkout` | Staf (`ADMIN`/`BENDAHARA`) | Membuat `BillingOrder` dan mengambil `snapToken` dari Midtrans |
| `GET` | `/api/payments` | Staf (`ADMIN`/`BENDAHARA`) | Menampilkan riwayat order/invoice pembayaran DKM |
| `GET` | `/api/payments/[orderId]` | Staf (`ADMIN`/`BENDAHARA`) | Mengambil status terkini satu order pembayaran |
| `POST` | `/api/payments/[orderId]/sync` | Staf (`ADMIN`/`BENDAHARA`) | Mengecek status transaksi langsung ke Midtrans Core API (fallback webhook telat) |
| `POST` | `/api/subscription/cancel` | Staf (`ADMIN`/`BENDAHARA`) | Menghentikan perpanjangan (`cancelAtPeriodEnd = true`) |
| `POST` | `/api/webhooks/midtrans` | **SHA-512 Signature** (Publik) | Menerima HTTP Notification Midtrans, update order & aktifkan Pro |

### Detail Kontrak Endpoint Utama

#### 1. `POST /api/payments/checkout`
- **Auth**: Wajib login & `isStaff(session)` (`401` jika belum login, `403` jika Jamaah/`null`).
- **Request Body**:
  ```json
  { "planCode": "PRO_MONTHLY" }
  ```
  *(Validasi: hanya menerima `"PRO_MONTHLY"` atau `"PRO_YEARLY"`. Nominal **tidak pernah** diterima dari body request).*
- **Response (`201 Created`)**:
  ```json
  {
    "orderId": "MA-PRO-20261209-A1B2C3",
    "planCode": "PRO_MONTHLY",
    "grossAmount": 49000,
    "snapToken": "66e4fa55-fdac-4ef9-91b5-733b97d1b862",
    "redirectUrl": "https://app.sandbox.midtrans.com/snap/v2/vtweb/..."
  }
  ```
- **Error Handling**: `400` jika `planCode` tidak valid · `409` jika sudah ada order `PENDING` aktif yang masih valid (opsional: kembalikan token lama agar tidak spam order) · `502` jika Midtrans API tidak dapat dijangkau.

#### 2. `POST /api/webhooks/midtrans`
- **Auth**: Tidak memakai NextAuth session; wajib lolos verifikasi `signature_key` SHA-512 menggunakan `crypto.timingSafeEqual`.
- **Request Body (dari Midtrans)**: `order_id`, `status_code`, `gross_amount`, `signature_key`, `transaction_id`, `transaction_status`, `fraud_status`, `payment_type`, `transaction_time`, `settlement_time`.
- **Validasi**:
  1. Cek `signature_key` valid (`403` jika tidak cocok).
  2. Cari `BillingOrder` berdasarkan `order_id` (`404` / log anomali jika tidak ditemukan — jangan ubah data apapun).
  3. Cocokkan `Math.round(Number(gross_amount)) === order.grossAmount` (`400` jika tidak sesuai — jangan aktifkan akses).
  4. Cek idempotency via `PaymentEvent.eventKey` (`${order_id}:${transaction_status}:${status_code}`) dan status order saat ini.
- **Response**: Selalu `200 OK` `{ "received": true }` untuk notifikasi valid (termasuk duplikat) agar Midtrans berhenti retry.

#### 3. `GET /api/subscription`
- **Auth**: `isStaff(session)`.
- **Response (`200 OK`)**:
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

#### 4. `POST /api/payments/[orderId]/sync`
- **Auth**: `isStaff(session)`.
- **Fungsi**: Memanggil `GET https://api.[sandbox.]midtrans.com/v2/{orderId}/status` dengan `Basic Auth` Server Key, lalu menjalankan fungsi pemrosesan status yang **sama** (idempotent) dengan webhook handler. Berguna jika webhook terlambat masuk atau hilang saat gangguan jaringan.
- **Response (`200 OK`)**: Status terbaru `BillingOrder` dan `Subscription`.

#### 5. `POST /api/subscription/cancel`
- **Auth**: `isStaff(session)`.
- **Validasi**: Hanya bisa dipanggil jika status saat ini `ACTIVE` (`400` jika masih `STARTER` atau sudah `EXPIRED`).
- **Response (`200 OK`)**: `{ "status": "CANCELLED", "cancelAtPeriodEnd": true, "accessUntil": "2027-01-08T..." }`.

---

## 3. Database Design — Rancangan Skema Prisma (Section 10 · Slide 9)

> **Catatan Penting**: Model `Transaction` di `prisma/schema.prisma` sudah digunakan untuk transaksi kas masjid (`pemasukan`/`pengeluaran`). Karena itu, tabel pembayaran Midtrans dirancang terpisah dengan nama **`Subscription`**, **`BillingOrder`**, dan **`PaymentEvent`** agar tidak terjadi bentrok nama maupun domain data.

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
  orderId              String         @unique // mis. "MA-PRO-20261209-A1B2C3"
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
  appliedAt            DateTime?      // timestamp saat durasi Pro SUDAH diterapkan (kunci idempotency!)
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

### Alasan Desain Setiap Tabel
- **`Subscription`**: Memisahkan status bisnis langganan dari transaksi individu, sehingga frontend & backend cukup membaca 1 baris untuk mengecek hak akses (*entitlement*). Menggunakan `workspaceKey` unik (`"default"`) agar kelak sangat mudah dikembangkan ke multi-masjid tanpa merombak logika billing.
- **`BillingOrder`**: Menyimpan setiap upaya pembayaran dengan `appliedAt` sebagai pengaman ekstra (*double-lock idempotency*) agar satu order yang sudah lunas tidak pernah menambah masa aktif Pro dua kali. Terhubung ke `User` (`createdById`) agar jelas pengurus mana yang melakukan pembayaran.
- **`PaymentEvent`**: Menjamin **audit trail** penuh (Syarat Keamanan #12) dan mencegah pemrosesan webhook duplikat lewat `eventKey @unique`.

---

## 4. Security Requirements — 12 Standar Wajib (Section 11 · Slide 10)

| # | Persyaratan Keamanan Mentor | Penerapan Konkret di Masjid Archive |
|---|---|---|
| 1 | Server Key hanya di backend | Disimpan di `MIDTRANS_SERVER_KEY` (tanpa prefix `NEXT_PUBLIC_`), hanya dibaca di `lib/midtrans.ts` (server-only). |
| 2 | Secret tidak di-commit ke Git | `.env` sudah ada di `.gitignore`; hanya placeholder kosong yang dicatat di `.env.example`. |
| 3 | Nominal divalidasi di backend | `POST /api/payments/checkout` hanya menerima `planCode`; harga `49000`/`490000` diambil dari konstanta server (`PLAN_CATALOG`). |
| 4 | Order ID harus unik | Format `MA-PRO-YYYYMMDD-<random6hex>` + constraint `@unique` di DB. |
| 5 | Verifikasi signature webhook | Hitung `SHA512(order_id + status_code + gross_amount + ServerKey)` dan bandingkan dengan `crypto.timingSafeEqual`. |
| 6 | Status final bukan dari frontend | Callback `onSuccess` di `snap.pay` hanya memicu pesan *"Memverifikasi pembayaran..."* dan refresh `GET /api/subscription`; aktivasi Pro hanya terjadi di webhook/sync backend. |
| 7 | Idempotency & deduplikasi | Constraint `PaymentEvent.eventKey @unique` + pengecekan `BillingOrder.appliedAt !== null` di dalam `prisma.$transaction`. |
| 8 | Transaksi tidak diproses 2x | Update `BillingOrder.appliedAt` dan perpanjangan `Subscription` dibungkus dalam satu transaksi atomik DB (`prisma.$transaction`) dengan kondisi `where: { appliedAt: null }`. |
| 9 | Validasi kepemilikan & RBAC | Semua endpoint `/api/subscription*` & `/api/payments*` wajib lolos `isStaff(session)` (`ADMIN` / `BENDAHARA`). |
| 10 | Tidak menyimpan data kartu | Seluruh input pembayaran ditangani penuh oleh iframe/popup Midtrans Snap; server kita tidak pernah menerima nomor kartu/CVV. |
| 11 | Webhook wajib HTTPS di production | Hosting di Vercel Production menyediakan TLS/HTTPS otomatis untuk `/api/webhooks/midtrans`. |
| 12 | Jejak audit perubahan status | Setiap webhook & status sync dicatat utuh (`rawPayload`, `source`, `processedAt`) di tabel `PaymentEvent`. |

---

## 5. Error Handling Matrix — 12 Skenario (Bagian 5.6 · Slide 10)

| Skenario Error | Penanganan di Masjid Archive |
|---|---|
| **Gagal membuat transaksi** | Backend mengembalikan error JSON terstruktur (`400`/`500`), tidak mengubah `Subscription`, dan UI menampilkan pesan ramah + tombol coba lagi. |
| **Midtrans tidak dapat diakses / timeout** | Request backend memakai `AbortController` timeout (15 detik), mencatat log error, mengembalikan `502 Bad Gateway`, dan UI menyediakan tombol retry aman. |
| **User menutup popup Snap sebelum bayar** | Callback `onClose` menampilkan status `PENDING` (*"Pembayaran belum diselesaikan"*); akses Pro **tidak** diaktifkan; user bisa lanjutkan bayar selama token belum expire. |
| **Pembayaran gagal (`deny`)** | Webhook menandai `BillingOrder.status = FAILED`, UI menampilkan pesan gagal & tombol buat transaksi baru. |
| **Pembayaran kedaluwarsa (`expire`)** | Webhook menandai `BillingOrder.status = EXPIRED`; user membuat checkout baru (order ID baru). |
| **Webhook diterima berulang (duplikat)** | Dicegat oleh `PaymentEvent.eventKey @unique` dan `BillingOrder.appliedAt !== null` → tidak memproses ulang, langsung balas `200 OK`. |
| **Signature webhook tidak valid** | Langsung tolak dengan `403 Forbidden`, catat peringatan keamanan di server log, tidak menyentuh DB. |
| **Nominal (`gross_amount`) tidak sesuai** | Bandingkan dengan `BillingOrder.grossAmount`; jika beda, tolak pemrosesan (`400`), catat anomali, dan **jangan aktifkan akses Pro**. |
| **Order ID tidak ditemukan** | Jangan ubah transaksi manapun, catat log anomali, kembalikan `404 Not Found`. |
| **Webhook telat / status belum update** | User dapat klik tombol **"Cek Status Pembayaran"** yang memanggil `POST /api/payments/[orderId]/sync` ke Midtrans Core API secara langsung. |
| **Perpanjangan gagal / belum dibayar** | Dilindungi **Grace Period 7 hari (`PAST_DUE`)** dengan banner pengingat di area staf sebelum turun otomatis ke `EXPIRED` (Starter). |
| **Subscription dibatalkan (`CANCELLED`)** | `cancelAtPeriodEnd = true`; akses Pro tetap berjalan sampai `currentPeriodEnd`, lalu kembali ke Starter tanpa menghapus data arsip. |
