# 02. Analisis Aplikasi Eksisting — Masjid Archive

> **Tanggal Analisis**: 9 Desember 2026  
> **Sumber**: Pemeriksaan langsung kode sumber di repositori `d:\projects\masjid-archive` (branch `main`, commit `5f7ddd1`) & [Tugas Market Sizing Masjid-Archive.pptx](file:///d:/projects/masjid-archive/docs/tugas-pkl/Tugas%20Market%20Sizing%20Masjid-Archive.pptx)  
> **Ruang Lingkup**: Opsi 1 — Implementasi Billing & Feature Gating SaaS (**Starter → Pro DKM**) pada instance pilot Masjid Al-Luqman (tanpa refactor multi-tenant).

---

## 1. Profil Singkat & Masalah yang Diselesaikan

- **Nama Produk**: Masjid Archive (`https://masjid-archive.vercel.app/`)
- **Fungsi Utama**: Aplikasi web & PWA untuk mendigitalkan laporan kas mingguan masjid dari foto buku kas tulisan tangan, PDF, atau Excel menggunakan AI Vision-LLM (Gemini), diverifikasi bendahara, lalu disajikan otomatis ke portal transparansi publik tanpa login.
- **Target Pengguna vs Pihak Pembayar**:
  - **Pengguna**: Bendahara & Admin DKM (pengelola), serta Jemaah/Donatur (pembaca portal publik — **gratis selamanya**).
  - **Pembayar**: Pengurus DKM / Yayasan Masjid (melalui akun `ADMIN` atau `BENDAHARA`).

---

## 2. Arsitektur Aplikasi Saat Ini (Bukti Kode — Bahan Slide 2)

| Komponen | Teknologi Aktual di Repositori | Catatan untuk Integrasi Midtrans |
|---|---|---|
| **Frontend** | Next.js `16.3.4` App Router, React `19.2.8`, TypeScript `5`, Tailwind CSS `4`, shadcn/ui (Base UI), Recharts | Memuat script Midtrans `snap.js` (dengan `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY`) di halaman baru `/langganan` dan menampilkan banner/modal upgrade di komponen staf (`AppShell`, `TransactionReviewPanel`, dll.). |
| **Backend** | Next.js Route Handlers (`app/api/**/route.ts`, 30 endpoint eksisting) | Menambahkan endpoint baru di `app/api/subscription/**`, `app/api/payments/**`, dan `app/api/webhooks/midtrans/route.ts` (tanpa session, pakai verifikasi signature). `MIDTRANS_SERVER_KEY` hanya diakses di sini. |
| **Database** | PostgreSQL (Vercel Postgres) + Prisma ORM `5.22.0` (`prisma/schema.prisma`) | **Kritis**: Model `Transaction` sudah dipakai untuk transaksi kas masjid. Tabel pembayaran Midtrans wajib memakai nama berbeda (`Subscription`, `BillingOrder`, `PaymentEvent`) agar tidak bentrok. |
| **Authentication & RBAC** | NextAuth.js `4.24.15` + `@auth/prisma-adapter` + Google OAuth (`strategy: "jwt"`), guard di `lib/auth-guard.ts` (`isAdmin`, `isStaff`), proteksi rute di `proxy.ts` (Next.js 16) | Rute `/langganan` ditambahkan ke `proxy.ts` agar hanya `ADMIN` & `BENDAHARA` yang bisa mengakses. Endpoint `/api/webhooks/midtrans` harus tetap publik (di luar `proxy.ts` matcher) dan diamankan dengan `signature_key`. |
| **Hosting / Deployment** | Vercel Production + Supabase Storage (lampiran foto WebP/PDF/Excel) | Mendukung HTTPS otomatis (syarat wajib webhook Midtrans). Environment variables Sandbox/Production dikelola di Vercel Dashboard. |
| **API Architecture** | REST API JSON (`GET`, `POST`, `PATCH`, `DELETE`) dengan validasi sesi `getServerSession(authOptions)` | Konsisten menggunakan pola JSON & status code yang sama (`401`, `403`, `400`, `402`/`403` untuk limit paket, `409` untuk konflik). |
| **Notification Service** | Belum ada layanan email/WA eksternal; saat ini memakai notifikasi in-app (`AppShell` notification bell & toast/banner UI) | Tahap awal menggunakan notifikasi & banner **in-app** di area staf (status pembayaran, peringatan kuota AI, pengingat masa Pro habis). Email/WA ditandai prioritas *Could / fase berikutnya*. |

---

## 3. Titik Sentuh Integrasi di Kode Aktual

Berdasarkan inspeksi langsung pada 30 API routes dan komponen UI, berikut titik kode yang akan tersentuh oleh sistem langganan & *entitlement*:

### A. Pembatasan Kuota & Fitur Pro di Backend (*Entitlement Enforcement*)

| Fitur | Lokasi File Aktual | Perilaku di Paket **Starter (Rp0)** | Perilaku di Paket **Pro DKM (Rp49rb/bln)** |
|---|---|---|---|
| **Ekstraksi AI Vision-LLM** | `app/api/attachments/[id]/extract/route.ts` | Dibatasi **maksimal 4 kali ekstraksi AI per bulan kalender** (menghitung lampiran berstatus `done` atau log pemakaian AI bulan berjalan). Jika penuh → tolak dengan kode `403` (`PLAN_LIMIT_REACHED`) + pesan upgrade. *(Impor Excel non-AI tetap bisa diputuskan apakah bebas atau ikut dihitung).* | Kuota hingga **50 dokumen AI per bulan**. |
| **Ekspor PDF & Excel Tahunan** | `app/api/reports/export/yearly/pdf/route.ts` & `app/api/reports/export/yearly/excel/route.ts` | Terkunci untuk staf jika Starter (atau tampilkan preview + ajakan upgrade ke Pro). *(Catatan: perlu diputuskan di Fase 2 apakah jemaah publik tetap boleh unduh laporan bulanan/mading sementara ekspor tahunan khusus Pro).* | Bebas akses penuh PDF & Excel 12 bulan. |
| **Pencatatan Mutasi Kas Tunai ↔ Bank** | `app/api/treasury/transfers/route.ts` & `app/api/transactions/[id]/payment-method/route.ts` | Read-only / dibatasi pada paket Starter (data lama tetap tampil di portal publik). | Bebas catat setor/tarik tunai & ubah kanal `TUNAI`/`BANK`. |
| **Auto-Kategorisasi Pengeluaran AI** | `app/api/attachments/[id]/extract/route.ts` (`suggestExpenseCategory`) | Kategorisasi manual tetap bisa; auto-kategorisasi otomatis aktif penuh di Pro. | Aktif otomatis untuk 7 pos belanja baku. |
| **Portal Transparansi Publik** | `app/page.tsx`, `/cari`, `/donatur`, `/pengeluaran`, `/keuangan` (read-only) | **Gratis selamanya** — tidak pernah diblokir oleh status langganan agar kepercayaan jemaah terjaga. | **Gratis selamanya**. |

### B. Titik Sentuh di Frontend & Navigasi

1. **`components/app-shell.tsx`**:
   - Menambahkan menu **"Langganan"** (ikon `Crown` / `CreditCard`) pada sidebar staf (`isStaff(session)`), hanya muncul untuk `ADMIN` dan `BENDAHARA`.
   - Menambahkan badge paket aktif (`Starter` / `Pro`) atau banner pengingat saat status `PAST_DUE` / hampir habis.
2. **`proxy.ts`**:
   - Menambahkan `/langganan` dan `/langganan/:path*` ke `config.matcher` dengan aturan `role === "ADMIN" || role === "BENDAHARA"`.
3. **Halaman Baru `app/langganan/page.tsx`**:
   - Halaman manajemen paket, indikator kuota AI bulan berjalan (`x/4` atau `x/50`), tombol checkout Bulanan (`Rp49.000`) / Tahunan (`Rp490.000`) yang memicu Midtrans Snap Popup, status transaksi terakhir, dan riwayat invoice.
4. **Komponen Pemakaian Fitur Pro**:
   - Panel Review/Ekstraksi di `app/laporan/[id]` → menampilkan sisa kuota AI & modal/banner upgrade saat kuota `4/4` habis.
   - Halaman `/keuangan` & tombol ekspor tahunan → menampilkan indikator fitur Pro saat paket `Starter`.

---

## 4. Ringkasan Kebutuhan Pembayaran (Section 4.1 Panduan)

1. **Apa yang dibayar?** Langganan **Paket Pro DKM** untuk membuka kuota AI 50 dok/bln dan fitur lanjutan manajemen keuangan masjid.
2. **Pilihan periode & tarif** (konsisten dengan Market Sizing Slide 13):
   - **Pro Bulanan**: `Rp49.000` / 30 hari.
   - **Pro Tahunan**: `Rp490.000` / 365 hari (hemat 2 bulan / diskon 16,67%).
3. **Siapa yang bisa melakukan checkout?** Hanya pengurus DKM terautentikasi (`ADMIN` atau `BENDAHARA`).
4. **Bagaimana akses dikelola?** Berbasis status langganan di database (`Subscription`) yang diperiksa di backend pada setiap endpoint berbayar—bukan hanya disembunyikan di UI.
5. **Kompatibilitas data eksisting**: Seluruh data laporan, lampiran, transaksi kas (`Transaction`), donatur (`Donor`), dan mutasi (`TreasuryTransfer`) yang sudah ada **tidak pernah dihapus** saat paket turun ke Starter atau kedaluwarsa.
