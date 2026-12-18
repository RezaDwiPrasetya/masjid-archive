# 06. Rencana Eksekusi & Revisi Final Implementasi Midtrans — Masjid Archive

> **Tanggal**: 18 Desember 2026  
> **Dasar**: Rencana Awal ([Midtrans-Payment-Gateway-Implementation-Plan.md](file:///d:/projects/masjid-archive/docs/tugas-pkl/payment-gateway/Midtrans-Payment-Gateway-Implementation-Plan.md)) + **Hasil Masukan Presentasi Mentor**  
> **Status**: Siap Eksekusi (Implementasi bertahap satu task per satu waktu)

---

## 1. Ringkasan Revisi dari Masukan Mentor

| Aspek | Rencana Lama | Revisi Final (Disepakati 18 Des 2026) |
|---|---|---|
| **Kuota AI Starter (`Rp0`)** | 4 ekstraksi AI / bulan (reset tiap bulan) | **4x percobaan AI total (seumur hidup)** khusus untuk **foto tulisan tangan & PDF scan** (biaya AI user gratis 100% terkunci). |
| **Ekstraksi Excel & PDF Rapi** | PDF selalu ke AI Gemini | **Jalur Hybrid 2-Tahap**: Excel rapi (`tryDeterministicParse`) & **PDF teks digital** (parser PDF non-AI) **gratis tanpa potong kuota AI**. AI hanya dipanggil untuk foto tulisan tangan, PDF scan (0 teks), atau tabel acak. |
| **Batas Storage Starter** | Belum dibatasi di sistem | **Maksimal `50 MB`** (dihitung dari `SUM(Attachment.fileSizeBytes)`), Pro DKM **`10 GB`**. Dicegah di API `/upload` / `/attachments` saat penuh + meteran storage di `/langganan`. |
| **Kesiapan Demo Mentor** | Hanya skenario Sandbox standar | Wajib ada **Mode Demo / Simulator Sandbox** (hanya aktif saat `MIDTRANS_IS_PRODUCTION=false`) agar semua status (`ACTIVE`, `PENDING`, `FAILED`, `EXPIRED`, `CANCELLED`, `PAST_DUE`, `SUSPENDED`) dan seluruh 4 conversion trigger bisa didemokan langsung. |

---

## 2. Daftar Task Eksekusi Terstruktur (14 Task)

Pengerjaan dipecah menjadi **4 Tahap** agar aman, teruji, dan tidak merusak 43 fitur eksisting (285+ checks):

### Tahap A — Pondasi Database, Midtrans & Parser Hemat AI
| ID | Task | Komponen | Target File / Perubahan | Estimasi |
|---|---|---|---|---|
| `PAY-01` | Setup Midtrans Sandbox env & channel syariah | Config | `.env.example`, `.env` (lokal, tanpa commit) | 1–2 jam |
| `PAY-02` | Migrasi Prisma (`Subscription`, `BillingOrder`, `PaymentEvent`) + seed `STARTER` | Database | `prisma/schema.prisma`, `prisma/migrations/*`, `prisma/seed.ts` | 2–3 jam |
| `PAY-03` | Helper `lib/midtrans.ts` (Snap API, Core Status API, SHA-512 `timingSafeEqual`, `enabled_payments` non-paylater) | Backend | `lib/midtrans.ts` | 3 jam |
| `PAY-04` | Helper `lib/subscription.ts`: katalog `49rb`/`490rb`, hitung kuota AI (4 total vs 50/bln), hitung storage (`50 MB` vs `10 GB`), & status real-time (`PAST_DUE` 7 hr, `EXPIRED`) | Backend | `lib/subscription.ts` | 4 jam |
| `PAY-05` | **Baru (Revisi Mentor)**: Parser PDF Teks Digital Non-AI (`lib/parse-pdf-transactions.ts`) sebelum fallback ke Gemini Vision | Backend | `package.json` (`pdf-parse`), `lib/parse-pdf-transactions.ts`, `app/api/attachments/[id]/extract/route.ts` | 4 jam |

### Tahap B — Backend API, Webhook & Entitlement Guard
| ID | Task | Komponen | Target File / Perubahan | Estimasi |
|---|---|---|---|---|
| `PAY-06` | API `GET /api/subscription`, `POST /api/payments/checkout`, `GET /api/payments`, `GET /api/payments/[orderId]` | Backend | `app/api/subscription/route.ts`, `app/api/payments/**` | 4 jam |
| `PAY-07` | Webhook `POST /api/webhooks/midtrans` (SHA-512, cocok nominal, double-lock idempotency `eventKey` + `appliedAt`) | Backend | `app/api/webhooks/midtrans/route.ts` | 4 jam |
| `PAY-08` | API Fallback `POST /api/payments/[orderId]/sync` & `POST /api/subscription/cancel` | Backend | `app/api/payments/[orderId]/sync/route.ts`, `app/api/subscription/cancel/route.ts` | 3 jam |
| `PAY-09` | Pasang Guard Backend: kuota AI (hanya potong jika pakai AI) + **Storage 50 MB** saat upload + kunci Ekspor Tahunan & Mutasi Kas | Backend | `extract/route.ts`, `reports/route.ts`, `attachments/route.ts`, `yearly/pdf`, `yearly/excel`, `treasury/transfers` | 4 jam |

### Tahap C — Frontend `/langganan`, Entry Points & Demo Simulator
| ID | Task | Komponen | Target File / Perubahan | Estimasi |
|---|---|---|---|---|
| `PAY-10` | Halaman `/langganan` (kartu Starter vs Pro, meteran kuota AI & storage MB/GB, Snap Popup + fallback redirect, riwayat invoice) & proteksi `proxy.ts` | Frontend | `app/langganan/page.tsx`, `components/billing/*`, `proxy.ts` | 6 jam |
| `PAY-11` | 4 Conversion Triggers & 6 Entry Points (modal limit AI 4/4, modal storage 50 MB penuh, lock Ekspor Tahunan & Mutasi Kas, badge & banner H-7/`PAST_DUE` di `AppShell`) | Frontend | `components/app-shell.tsx`, `components/transaction-review-panel.tsx`, `components/treasury-client.tsx`, `app/unggah/page.tsx` | 5 jam |
| `PAY-12` | **Baru (Revisi Mentor)**: Panel Simulasi Status Demo Sandbox (hanya muncul jika `MIDTRANS_IS_PRODUCTION=false`) untuk memicu demo `PAST_DUE`, `EXPIRED`, `CANCELLED`, `SUSPENDED`, & reset `STARTER` | FE / BE | `app/api/subscription/demo-simulate/route.ts`, panel dev di `/langganan` | 3 jam |

### Tahap D — Pengujian Menyeluruh, Deployment & Dokumentasi
| ID | Task | Komponen | Target File / Perubahan | Estimasi |
|---|---|---|---|---|
| `PAY-13` | Automated test suite `npm run test:payment` (SHA-512, idempotency, 4x AI limit, 50 MB storage limit, PDF non-AI bypass, RBAC) + cek 0 regresi `npm run test:all` | QA | `scripts/test-payment-gateway.ts`, `package.json` | 5 jam |
| `PAY-14` | Uji 14 skenario Midtrans Sandbox Simulator + Vercel Preview HTTPS + checklist demo lengkap mentor & sinkronisasi `Midtrans-Payment-Gateway-Implementation-Plan.md` | DevOps / QA | Vercel Env, MAP Notification URL, `docs/tugas-pkl/payment-gateway/` | 3 jam |

---

## 3. Checklist Demo Mentor (Verifikasi Akhir Tahap D)

Setiap poin berikut wajib bisa didemokan secara langsung tanpa error:
- [ ] **Semua Entry Point**: Sidebar `/langganan`, Badge Paket, Modal Kuota AI `4/4`, Modal Storage `50 MB`, Lock Ekspor Tahunan, Lock Mutasi Kas, Banner `H-7` / `PAST_DUE`.
- [ ] **4 Use Case / Conversion Trigger** berjalan mulus menuju `/langganan?source=...` → Popup Midtrans Snap.
- [ ] **Efisiensi AI**: Upload Excel rapi & PDF teks digital → berhasil diekstrak **tanpa memotong kuota AI**; upload foto tulisan tangan → memotong kuota AI.
- [ ] **Semua Status Transaksi & Langganan**:
  - `ACTIVE` (bayar sukses via Simulator QRIS/VA → Pro aktif, 50 AI/bln & 10 GB terbuka).
  - `PENDING` (tutup popup / belum bayar → banner kuning, tombol Lanjutkan Bayar & Cek Status, Pro belum aktif).
  - `FAILED` / `EXPIRED` (transaksi gagal/kedaluwarsa → pesan ramah, Pro tidak aktif).
  - `CANCELLED` (klik hentikan perpanjangan → akses Pro tetap jalan s/d akhir periode).
  - `PAST_DUE` (simulasi masa tenggang 7 hari → banner peringatan oranye, fitur Pro masih aman).
  - `SUSPENDED` (simulasi refund/suspend → fitur Pro dibekukan, data arsip lama tetap aman).
  - `EXPIRED` (habis masa tenggang → kembali ke Starter 4 AI / 50 MB, portal publik jemaah tetap 100% gratis).

---

## 4. Aturan Eksekusi
1. Dikerjakan **satu tahap / satu task dalam satu waktu** — setiap perubahan diuji dengan `npx tsc --noEmit`, `npm run lint`, dan skrip test terkait.
2. Tidak mengubah atau merusak perilaku tabel `Transaction`, `Report`, `Donor`, dan `TreasuryTransfer` yang sudah berjalan di produksi.
3. Sebelum mulai `PAY-01` & `PAY-02`, pastikan `.env` lokal sudah memiliki kredensial **Midtrans Sandbox** (`MIDTRANS_MERCHANT_ID`, `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY`, `MIDTRANS_SERVER_KEY`).
