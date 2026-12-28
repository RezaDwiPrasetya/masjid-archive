# 16. Blueprint Renovasi SaaS Multi-Tenant: Masjid Archive

> **Dokumen Acuan Utama (Master Reference & Living Tracker)**  
> **Tanggal Dibuat**: 28 Desember 2026  
> **Versi Dokumen**: `1.0.1` *(harga resmi dikunci ke `Rp49.000/bln` & `Rp490.000/thn`)*  
> **Base Commit**: `58a5eec` (Fase V19: Single-Tenant Pilot Masjid Al-Luqman + Midtrans Snap Sandbox)  
> **Target Transformasi**: Aplikasi Single-Tenant → **Murni SaaS Multi-Tenant (2 Tier: Starter & Pro DKM)** yang berorientasi profit  
> **Aturan Besi**: **Feature Freeze** (dilarang menambah fitur dashboard/UI baru di luar dokumen ini sampai minimal **5 masjid benar-benar membayar**).

---

## 0. Ringkasan Eksekutif & Tujuan Dokumen

Proyek `Masjid Archive` telah memiliki fondasi teknis dan monetisasi yang kuat (`V1–V19`, 43 fitur, 285+ automated checks, Midtrans Snap Sandbox, parser hybrid PDF/Excel non-AI, dan kompresi WebP). Namun, aplikasi saat ini masih **single-tenant** untuk **DKM Masjid Al-Luqman**, sehingga:
1. Masjid ke-2 belum dapat mendaftar dan memakai sistem secara mandiri.
2. Seluruh data, kuota AI/storage, dan autentikasi masih bersifat global (belum terisolasi per masjid).
3. Belum ada pemisahan antara identitas SaaS (`/`), portal transparansi masing-masing masjid (`/m/[slug]`), dan tenant demo fiktif (`/m/masjid-demo`).
4. Model paket masih terlalu longgar untuk pengguna gratis sehingga belum optimal mendorong konversi berbayar dan profitabilitas.

Dokumen ini menjadi **satu-satunya acuan** untuk:
- **Keputusan arsitektur & bisnis** (agar arah tidak berubah-ubah di tengah pengerjaan).
- **Milestone eksekusi terstruktur** (`M0` s/d `M5`) dengan daftar task dan kriteria selesai (*Definition of Done*).
- **Disiplin histori perubahan** (branching, commit, migrasi database, changelog).
- **Standar pengkodean & matriks pengujian** (khususnya uji anti-kebocoran lintas tenant).

---

## 1. Keputusan Arsitektur & Bisnis Terkunci (ADR)

| ID | Topik | Keputusan Final | Alasan Utama |
| :--- | :--- | :--- | :--- |
| **ADR-001** | Arah Produk & Pembayaran | **Opsi 1A**: Fokus murni SaaS langganan DKM (arsip + AI + transparansi kas). **Opsi 1B** (infaq/donasi online jamaah dengan *split payment*) ditunda ke masa depan. | Menghindari kompleksitas legalitas, *payout*, dan rekonsiliasi dana publik sebelum ada *paying customers* SaaS. |
| **ADR-002** | Isolasi Database Multi-Tenant | **Shared Database + kolom `workspaceId`** di semua tabel inti + scoping wajib di helper backend. | Paling hemat biaya dan paling realistis untuk Vercel Postgres + Prisma `5.22.0` saat ini. |
| **ADR-003** | Struktur URL Publik | **`/`** = Landing Page SaaS · **`/m/[slug]`** = Portal Transparansi Publik per masjid. Subdomain (`*.domain.id`) & custom domain ditunda ke masa depan. | Sederhana di Vercel tanpa konfigurasi wildcard DNS/SSL dan cookie lintas subdomain. |
| **ADR-004** | Strategi Login & Onboarding | **Hybrid Rp0**: Google OAuth + **Email OTP / Magic Link** (Resend Free Tier) + **durasi sesi 30 hari** + **Invite Pengurus via link WhatsApp manual (`wa.me/...`)**. | Ramah pengurus DKM yang enggan memakai Gmail pribadi/lupa password, tanpa membakar biaya WhatsApp OTP resmi (~Rp357–438/pesan + BSP). |
| **ADR-005** | Struktur Paket (2 Tier Saja) | Fokus **2 tier**: **Starter (`Rp0`)** dan **Pro DKM (Bulanan / Tahunan)**. Tier Yayasan/Plus **tidak dibuat sekarang**. | Menjaga kesederhanaan produk, UI `/langganan`, dan fokus konversi. |
| **ADR-006** | Batas Starter & Growth Loop | Starter dibatasi **maks. 2 pengurus**, **4× AI total** (seumur hidup), **50 MB**, arsip publik terbatas (**3 bulan terakhir / maks. 2 laporan per bulan**), dan **watermark kecil** di `/m/[slug]`. | Mencegah *free-rider* selamanya (khususnya pengguna Excel rapi) sekaligus menjadikan portal publik saluran akuisisi gratis. |
| **ADR-007** | Harga Resmi & Optimasi Margin Pembayaran | Tetapkan harga resmi **`Rp49.000/bln`** dan **`Rp490.000/thn`** (hemat 2 bulan / 16,67%) tanpa label promo artifisial. Dorong **Paket Tahunan** & **QRIS (0,7%)** secara visual di checkout. | Psikologi harga *di bawah Rp50rb* (~Rp12rb/pekan) mudah disetujui rapat DKM dan sejajar kompetitor. Fee VA Midtrans `Rp4.000/trx` (~8,2% di bulanan) turun jadi ~0,8% di paket tahunan; evaluasi penyesuaian harga untuk pendaftar baru dilakukan setelah data biaya AI riil terkumpul di M5. |
| **ADR-008** | Privasi Donatur | Sediakan toggle boolean **`showDonorNamesPublicly`** di pengaturan masjid (Pro atau default fleksibel per kebijakan DKM). | Menghilangkan penolakan saat *sales pitch* ke masjid yang ingin menyamarkan nama donatur di portal publik. |
| **ADR-009** | Pilot vs Demo | **Pisah total.** Masjid Al-Luqman menjadi **Tenant #1 (Founding Partner: Pro gratis 12 bulan)** dengan izin studi kasus/testimoni. Demo publik menggunakan **Tenant Demo fiktif (`/m/masjid-demo`)**. | Menjaga privasi data asli Al-Luqman dan mencegah pengunjung mengutak-atik data produksi. |
| **ADR-010** | Notifikasi & AI Produksi | Notifikasi eksternal pakai **Email (Resend Free Tier, 3.000/bln)**. **Gemini API Paid Tier** wajib aktif sebelum onboarding masjid berbayar pertama. | Biaya tetap Rp0 untuk email awal; paid tier AI wajib untuk *rate limit* dan privasi data keuangan masjid. |
| **ADR-011** | Pembayaran & RBAC 2 Lapis | Pisahkan `User.platformRole` (`SUPER_ADMIN` \| `null`) dari `WorkspaceMember.role` (`OWNER` \| `ADMIN` \| `BENDAHARA`). Billing/checkout hanya boleh oleh `OWNER`/`ADMIN` (atau `BENDAHARA` bila diizinkan setting, default `OWNER`/`ADMIN`). | Mencegah eskalasi hak akses lintas masjid dan mendukung 1 akun mengelola >1 masjid di masa depan. |

### Di Luar Cakupan Renovasi Ini (Ditunda ke Pasca-Validasi Revenue)
Item berikut **sengaja tidak dikerjakan** sampai *revenue gate* di Bagian 9 terpenuhi:
- Opsi 1B: Donasi/infaq online jamaah, *split payment*, dan *payout* ke rekening masjid.
- Tier Yayasan / Plus / Multi-cabang.
- Subdomain (`slug.domain.id`) & Custom Domain (`kas.masjidxxx.id`).
- WhatsApp OTP Resmi (WABA) & notifikasi bot WhatsApp otomatis.
- Super Admin Panel UI penuh (sementara pengelolaan Tenant #1 & kompensasi dilakukan lewat skrip aman / SQL terkontrol).
- Fitur dashboard/analitik/visual baru di luar kebutuhan multi-tenancy dan konversi SaaS.

---

## 2. Model Bisnis, Paket Final (2 Tier) & Unit Economics

### 2.1 Tabel Paket Final

| Aspek | Starter (`Rp0`) | Pro DKM (`Rp49.000/bln` · `Rp490.000/thn`¹) |
| :--- | :--- | :--- |
| **Tujuan** | Uji coba & akuisisi | Konversi utama & pendapatan berulang |
| **Portal Publik `/m/[slug]`** | Ya (dengan watermark *"Dikelola dengan Masjid Archive"*) | Ya (**tanpa watermark**) |
| **Batas Pengurus (Seat)** | Maks. **2 akun** (`OWNER`/`ADMIN` + 1 pengurus) | Maks. **5 akun** |
| **Kuota AI Vision-LLM** | **4× total** (seumur hidup, khusus foto/PDF scan) | **50 dokumen / bulan** |
| **Parser Excel & PDF Teks Non-AI** | Gratis untuk uji coba (dibatasi kuota laporan/arsip Starter) | Gratis tanpa potong kuota AI |
| **Batas Laporan / Arsip Publik** | **Maks. 2 laporan/bulan** & publik menampilkan **3 bulan terakhir**² | **Tanpa batas** (riwayat penuh sejak awal) |
| **Kapasitas Storage** | **50 MB** | **10 GB** |
| **Auto-Kategorisasi Pengeluaran AI** | Manual | Otomatis (7 kategori baku) |
| **Kas Tunai vs Bank & Mutasi Internal** | Read-only (lihat saldo) | Penuh (catat setor/tarik & ubah kanal) |
| **Ekspor Bulanan PDF/Excel** | Ya (watermark kecil) | Ya (bersih, kop DKM penuh) |
| **Ekspor Tahunan 12 Bulan PDF/Excel** | Terkunci | Penuh |
| **Pengaturan Privasi Nama Donatur** | Terkunci / default sesuai standar | Penuh (`showDonorNamesPublicly` on/off) |

> ¹ **Harga Resmi Pro DKM**: `Rp49.000/bulan` atau `Rp490.000/tahun` (hemat 2 bulan / 16,67%, setara `Rp40.833/bulan`), selaras dengan katalog di `lib/subscription.ts`. Penyesuaian harga di masa depan (jika biaya AI naik signifikan) hanya berlaku untuk pendaftar baru setelah validasi **M5**.  
> ² Data lama di atas batas 3 bulan **tidak pernah dihapus**; hanya disembunyikan dari tampilan publik/terkunci sampai upgrade ke Pro.

### 2.2 Layanan Pendamping Pemasukan Hari Pertama (Non-Teknis)
- **Paket "Terima Beres" (Opsional, Sekali Bayar `Rp150.000–300.000/masjid`)**: Bantuan setup profil masjid, rekening/QRIS, onboarding bendahara, dan digitalisasi 1–3 bulan arsip awal. Ditawarkan sebagai CTA tambahan di landing page & demo lapangan, tanpa membangun modul software tambahan.

### 2.3 Catatan Unit Economics & Break-Even (Basis Riset Des 2026)
- **Biaya tetap produksi komersial**: Vercel Pro (`US\$20/bln`, syarat ToS komersial) + Supabase Pro (`US\$25/bln`, storage & backup harian) + domain ≈ **Rp750.000–800.000/bln**.
- **Fee Midtrans aktual**:
  - Virtual Account: **`Rp4.000/transaksi`** (+ PPN atas fee) → di `Rp49.000` memakan **~8,2%** (sebelum PPN); di `Rp490.000` tahunan hanya **~0,8%**.
  - QRIS reguler: **`0,7%/transaksi`** → di `Rp49.000` hanya **~Rp343** (metode yang direkomendasikan di UI checkout untuk paket bulanan).
- **Biaya AI Gemini**: Tarif input Flash terjadwal naik dari `US\$0,75 → US\$1,50 / 1M token` per **1 Januari 2027**. Hitungan margin wajib memakai tarif baru dan dipantau pada **M5**.
- **Estimasi Break-Even Infra Dasar** *(asumsi biaya variabel AI + storage konservatif `Rp5.000–7.500/masjid/bln`)*:
  - Bulanan `Rp49.000` via QRIS (bersih `~Rp41.000–43.500/bln`, margin ~84–89%): **~18–20 masjid berbayar**.
  - Bulanan `Rp49.000` via VA (bersih `~Rp37.000–39.500/bln`, margin ~76–81%): **~20–22 masjid berbayar**.
  - Tahunan `Rp490.000` (bersih efektif `~Rp33.000–35.500/bln`, cash masuk di depan): **~22–24 masjid berbayar** *(2 masjid tahunan sudah menutup >1 bulan biaya infra dasar)*.

### 2.4 Metrik Keberhasilan (KPI, Bukan Jumlah Fitur)
- **Gate M1–M4 (Teknis)**: `0` kebocoran data lintas tenant (`test:tenant` 100% pass), onboarding masjid baru dari 0 hingga portal publik aktif `< 5 menit`.
- **Gate M5 (Bisnis: Pilot Subang)**: Jangkau **10–20 masjid**, target minimal **3–5 masjid benar-benar membayar** (Pro Bulanan/Tahunan atau *Terima Beres*).

---

## 3. Peta Dampak Codebase (Audit Aktual Base Commit `58a5eec`)

### 3.1 Celah Kritis yang Terkonfirmasi di Kode Saat Ini
1. **[lib/subscription.ts](file:///d:/projects/masjid-archive/lib/subscription.ts)**: `DEFAULT_WORKSPACE_KEY = "default"` ter-hardcode; `getWorkspaceEntitlement()` menghitung `attachment.count` dan `attachment.aggregate` secara global tanpa filter tenant.
2. **[app/api/reports/route.ts](file:///d:/projects/masjid-archive/app/api/reports/route.ts)**: Pengecekan duplikat `reportDate` masih global (`findFirst({ where: { reportDate } })`); path upload Supabase masih `reports/${uploadSessionId}` tanpa prefix tenant.
3. **[app/api/attachments/[id]/extract/route.ts](file:///d:/projects/masjid-archive/app/api/attachments/[id]/extract/route.ts)**: Cek `extractionStatus === "processing"` dan cek kuota AI (`canExtractAi`) belum atomik (`race condition` bila klik ganda/upload paralel pada kuota Starter `4×`).
4. **[prisma/schema.prisma](file:///d:/projects/masjid-archive/prisma/schema.prisma)**: `Donor.normalizedName` unik global (`@unique`); seluruh model inti (`Report`, `Attachment`, `Transaction`, `Donor`, `TreasuryTransfer`, `Subscription`) belum memiliki `workspaceId`.
5. **[lib/auth.ts](file:///d:/projects/masjid-archive/lib/auth.ts) & [lib/auth-guard.ts](file:///d:/projects/masjid-archive/lib/auth-guard.ts)**: Hanya Google OAuth, `role` tunggal global, belum ada `WorkspaceMember` maupun `platformRole`.
6. **[prisma/seed.ts](file:///d:/projects/masjid-archive/prisma/seed.ts)**: Masih memakai nilai role legacy `"Bendahara 1"` / `"Bendahara 2"` (perlu diselaraskan ke `"ADMIN"` / `"BENDAHARA"` / `"OWNER"` saat seed demo tenant dibuat).

### 3.2 Daftar 16 File dengan Hardcode Identitas Masjid Al-Luqman
Seluruh teks/data khusus *Al-Luqman / Soklat / Subang / Mayjen Sutoyo / BSI* berikut wajib dipindah ke konfigurasi `Workspace`:
- `lib/export-pdf.ts` (16 kemunculan): Kop DKM, alamat, kota tanda tangan, label Ketua DKM.
- `lib/export-excel.ts` (13 kemunculan): Header sheet, alamat, nama masjid.
- `components/public-portal/official-bank-accounts.tsx` (5): Rekening BSI & QRIS resmi.
- `components/app-shell.tsx` (5): Nama, subjudul, dan identitas sidebar/navbar.
- `app/page.tsx` (4): Metadata & konten portal Al-Luqman.
- `app/pending/pending-client.tsx` (4): Branding halaman tunggu akses.
- `app/layout.tsx` (2): Title/metadata global & manifest SaaS.
- `components/treasury-client.tsx` (2): Label identitas kas.
- `app/cari/page.tsx` (1), `app/dashboard/page.tsx` (1), `app/pending/page.tsx` (1), `app/pengeluaran/page.tsx` (1): Metadata halaman.
- `components/billing/subscription-client.tsx` (1): Judul perpanjangan Pro.
- `components/monthly-export-dialog.tsx` (1), `components/print-action-bar.tsx` (1): Nama file/label cetak.
- `lib/midtrans.ts` (1): `bsi_va` (tetap dipertahankan sebagai channel syariah, bukan hardcode masjid).
- Plus cek nama file download di `app/api/reports/export/**` (mis. `Rekap-Kas-Bulanan-Al-Luqman-...` → ganti memakai `workspace.slug`).

### 3.3 Inventori 39 API Routes Aktual & Strategi Isolasi

| Kelompok | Endpoint | Strategi SaaS Multi-Tenant |
| :--- | :--- | :--- |
| **Publik / Portal Masjid** *(terima `workspaceSlug` / `slug`)* | `GET /api/reports`<br>`GET /api/reports/[id]`<br>`GET /api/reports/[id]/transactions`<br>`GET /api/reports/[id]/export/pdf`<br>`GET /api/reports/[id]/export/excel`<br>`GET /api/reports/export/monthly/pdf`<br>`GET /api/reports/export/monthly/excel`<br>`GET /api/dashboard/trend`<br>`GET /api/donors`<br>`GET /api/donors/[id]`<br>`GET /api/donors/anonymous/transactions`<br>`GET /api/expenses`<br>`GET /api/expenses/transactions`<br>`GET /api/treasury` | Wajib resolusi `workspace` via helper `resolvePublicWorkspace(slug)`. Jika tidak ada / nonaktif → `404`. Terapkan filter `workspaceId`, filter `isVerified: true` untuk non-staf, batas arsip 3 bulan Starter, dan masking nama bila `showDonorNamesPublicly = false`. |
| **Staf Operasional** *(wajib sesi + `WorkspaceMember`)* | `POST /api/reports`<br>`DELETE /api/reports/[id]`<br>`POST /api/reports/[id]/attachments`<br>`DELETE /api/attachments/[id]`<br>`POST /api/attachments/[id]/extract`<br>`POST /api/attachments/[id]/transactions`<br>`PATCH / DELETE /api/transactions/[id]`<br>`POST /api/transactions/[id]/confirm`<br>`POST /api/transactions/[id]/unverify`<br>`PATCH /api/transactions/[id]/category`<br>`PATCH /api/transactions/[id]/donor`<br>`PATCH /api/transactions/[id]/payment-method`<br>`POST /api/treasury/transfers`<br>`DELETE /api/treasury/transfers/[id]`<br>`GET /api/reports/export/yearly/pdf`<br>`GET /api/reports/export/yearly/excel` | Ambil `workspaceId` **hanya dari sesi/keanggotaan terverifikasi** (`requireWorkspaceStaff()`), **bukan** dari body/query mentah. Setiap query/mutasi wajib mencocokkan `{ id, workspaceId }`. Kunci reservasi kuota AI & storage secara atomik. |
| **Manajemen Anggota Tenant** | `GET / PATCH / DELETE /api/users` | Ubah menjadi manajemen `WorkspaceMember` dalam `activeWorkspaceId` (khusus `OWNER`/`ADMIN` tenant, dengan *lockout protection* admin terakhir per masjid). |
| **Billing & Langganan Tenant** | `GET /api/subscription`<br>`POST /api/subscription/cancel`<br>`GET /api/payments`<br>`POST /api/payments/checkout`<br>`GET /api/payments/[orderId]`<br>`POST /api/payments/[orderId]/cancel`<br>`POST /api/payments/[orderId]/sync` | Scope seluruhnya ke `subscription` milik `activeWorkspaceId`. Batasi checkout/cancel sesuai kebijakan role (`OWNER`/`ADMIN`). Pastikan `[orderId]` dicek kepemilikan `subscription.workspaceId`. |
| **Demo & Webhook** | `POST /api/subscription/demo-simulate`<br>`POST /api/webhooks/midtrans` | `demo-simulate`: **blokir total** saat `NODE_ENV === "production"` atau `isMidtransProduction() === true` (plus hanya boleh untuk `isDemo` / sandbox).<br>`webhooks/midtrans`: tetap publik (di luar `proxy.ts`), diamankan SHA-512 `timingSafeEqual`, validasi `gross_amount`, dan idempotency; otomatis mengaktifkan `subscriptionId` milik order terkait. |
| **Auth Eksisting** | `GET / POST /api/auth/[...nextauth]` | Pertahankan wrapper `await context.params` Next.js 16. Tambah Email OTP/Magic Link (Resend) + callback `jwt/session` memuat `platformRole`, `activeWorkspaceId`, dan `workspaceRole`. |
| **Endpoint Baru yang Dibutuhkan** | `POST /api/auth/otp/request` *(jika custom OTP)*<br>`POST /api/workspaces` (buat masjid baru)<br>`GET / PATCH /api/workspaces/current` (profil, rekening, QRIS, privasi donatur)<br>`POST /api/workspaces/switch` (ganti masjid aktif)<br>`POST /api/workspaces/invites` & `POST /api/workspaces/invites/[token]/accept`<br>`GET /api/public/workspaces/[slug]` (profil portal publik)<br>`DELETE /api/workspaces/current` / ekspor data penuh (offboarding UU PDP) | Seluruh mutasi memakai validasi Zod/manual ketat, rate limiting dasar pada request OTP/invite, dan pencatatan `AuditLog` untuk aksi sensitif. |

### 3.4 Inventori 16 Halaman App Router & Rute Baru
- **Tetap Rute Staf Operasional** (dilindungi `proxy.ts`, membaca `activeWorkspaceId`):
  `/dashboard`, `/unggah`, `/keuangan`, `/laporan/[id]`, `/laporan/[id]/cetak`, `/laporan/cetak/bulanan`, `/laporan/cetak/tahunan`, `/pengguna`, `/langganan`.
- **Rute Publik SaaS vs Portal Masjid**:
  - `/` → **Berubah** menjadi Landing Page SaaS (Masalah → Nilai AI Vision → Demo → Harga 2 Tier → FAQ → CTA Daftar).
  - `/m/[slug]` → Portal Transparansi Publik per masjid (hasil refactor dari `app/page.tsx`).
  - `/m/[slug]/cari`, `/m/[slug]/donatur`, `/m/[slug]/donatur/[id]`, `/m/[slug]/pengeluaran`, `/m/[slug]/laporan/[id]`.
  - *(Rute lama `/cari`, `/donatur`, `/pengeluaran` dapat me-redirect ke `/m/masjid-al-luqman/...` selama masa transisi atau bila user belum login, atau tetap berfungsi kontekstual untuk staf yang login.)*
- **Rute Baru**:
  - `/daftar` (Onboarding buat masjid pertama dalam 1 langkah).
  - `/pengaturan` (Profil masjid, alamat, kota tanda tangan, logo, rekening & QRIS, toggle privasi nama donatur, link portal publik + tombol salin).
  - `/undang/[token]` (Terima undangan pengurus via link WA/email).
  - `/legal/syarat` & `/legal/privasi` (Wajib sebelum Go-Live & KYC Midtrans).
- **Tetap Ada**: `/login`, `/pending` (diubah menjadi ramah SaaS: *"Buat Masjid Baru"* atau *"Minta Link Undangan dari Admin"*).

### 3.5 Guardrails Eksisting yang DILARANG Rusak
- **Tetap di Prisma `5.22.0`** (jangan upgrade ke v6+).
- **Tetap pisahkan Vercel Postgres dan Supabase Storage**.
- **Tetap pakai `proxy.ts`** dengan fungsi `proxy` (jangan ubah ke `middleware.ts` di Next.js 16).
- **Tetap pertahankan wrapper async `await context.params`** pada `app/api/auth/[...nextauth]/route.ts`.
- **Tetap pertahankan `ON DELETE RESTRICT`** pada relasi `Transaction → Attachment/Report`.
- **Tetap larang penghapusan otomatis `isVerified = true`** dan proteksi `isManual = true` saat ekstrak ulang biasa.
- **Tetap larang pembuatan entity `Donor` untuk pola anonim** (`hamba allah`, `anonim`, `kas masjid`).

---

## 4. Rancangan Skema Database Multi-Tenant & Strategi Migrasi

### 4.1 Model Baru & Perubahan Kolom (Target Prisma 5.22)

```prisma
model Workspace {
  id                     String             @id @default(cuid())
  slug                   String             @unique // ex: "masjid-al-luqman", "masjid-demo"
  name                   String             // ex: "Masjid Al-Luqman"
  legalTitle             String?            // ex: "DEWAN KEMAKMURAN MASJID (DKM) AL-LUQMAN"
  address                String?
  city                   String?            // untuk tanggal tanda tangan PDF, ex: "Subang"
  chairpersonName        String?            // Ketua DKM (opsional)
  logoUrl                String?
  bankAccounts           Json?              // [{ bankName, accountNumber, accountHolder }]
  qrisImageUrl           String?
  showDonorNamesPublicly Boolean            @default(true)
  isPublicPortalEnabled  Boolean            @default(true)
  isDemo                 Boolean            @default(false)
  status                 String             @default("ACTIVE") // "ACTIVE" | "SUSPENDED" | "ARCHIVED"
  createdAt              DateTime           @default(now())
  updatedAt              DateTime           @updatedAt

  members                WorkspaceMember[]
  invites                WorkspaceInvite[]
  reports                Report[]
  attachments            Attachment[]
  transactions           Transaction[]
  donors                 Donor[]
  treasuryTransfers      TreasuryTransfer[]
  subscription           Subscription?
  auditLogs              AuditLog[]
}

model WorkspaceMember {
  id          String    @id @default(cuid())
  workspaceId String
  workspace   Workspace @relation(fields: [workspaceId], references: [id], onDelete: Restrict)
  userId      String
  user        User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  role        String    // "OWNER" | "ADMIN" | "BENDAHARA"
  invitedById String?
  joinedAt    DateTime  @default(now())

  @@unique([workspaceId, userId])
  @@index([userId])
}

model WorkspaceInvite {
  id          String    @id @default(cuid())
  workspaceId String
  workspace   Workspace @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  tokenHash   String    @unique // SHA-256 dari token URL (jangan simpan token mentah!)
  role        String    // "ADMIN" | "BENDAHARA"
  email       String?   // opsional jika dikirim via email; null jika link WA manual
  expiresAt   DateTime
  acceptedAt  DateTime?
  acceptedById String?
  createdById String
  createdAt   DateTime  @default(now())

  @@index([workspaceId])
}

model AuditLog {
  id          String    @id @default(cuid())
  workspaceId String?
  workspace   Workspace? @relation(fields: [workspaceId], references: [id], onDelete: SetNull)
  actorId     String?
  action      String    // ex: "REPORT_DELETED", "ROLE_CHANGED", "SETTING_UPDATED", "BILLING_ACTIVATED"
  entityType  String
  entityId    String?
  metadata    Json?
  createdAt   DateTime  @default(now())

  @@index([workspaceId, createdAt])
}
```

**Perubahan pada model eksisting:**
- `User`: tambah `platformRole String?` (`"SUPER_ADMIN"` \| `null`), `activeWorkspaceId String?`, dan relasi `memberships WorkspaceMember[]`. *(Kolom `role` lama dipertahankan sementara saat fase expand lalu dihapus setelah M2/M3 stabil.)*
- `Report`: tambah `workspaceId String` + `@@unique([workspaceId, reportDate])` + `@@index([workspaceId, year, month])`.
- `Attachment`: tambah `workspaceId String` + `@@index([workspaceId, extractionStatus])`.
- `Transaction`: tambah `workspaceId String` + `@@index([workspaceId, isVerified, type])`.
- `Donor`: tambah `workspaceId String`; **hapus `@unique` global** pada `normalizedName`, ganti menjadi `@@unique([workspaceId, normalizedName])`.
- `TreasuryTransfer`: tambah `workspaceId String` + `@@index([workspaceId, transferDate])`.
- `Subscription`: tambah `workspaceId String? @unique` (saat *enforce* menjadi non-nullable `String @unique`) + relasi ke `Workspace`. Pertahankan `workspaceKey` sementara untuk kompatibilitas mundur sampai M3 selesai.

### 4.2 Strategi Migrasi Data Aman (Expand → Backfill → Enforce → Clean)
Wajib mengikuti 4 langkah agar data produksi **Masjid Al-Luqman** 100% aman tanpa kehilangan 1 baris pun:
1. **Expand**: Tambah tabel baru & kolom `workspaceId` dalam kondisi **nullable** dulu. Jalankan `prisma migrate deploy` (tidak merusak aplikasi yang sedang jalan).
2. **Backfill** (skrip idempotent `scripts/backfill-default-tenant.ts`):
   - Buat record `Workspace` untuk **Masjid Al-Luqman** (`slug: "masjid-al-luqman"`, alamat/rekening aktual, `isDemo: false`).
   - Buat record `WorkspaceMember` untuk setiap `User` existing yang punya role `ADMIN` → `"OWNER"`/`"ADMIN"`, `BENDAHARA` → `"BENDAHARA"`.
   - Isi `workspaceId` pada seluruh `Report`, `Attachment`, `Transaction`, `Donor`, `TreasuryTransfer`, `Subscription` yang masih `null` ke ID Masjid Al-Luqman.
   - Beri Masjid Al-Luqman status **Founding Partner** (`ACTIVE`, `PRO_YEARLY`, `currentPeriodEnd = +365 hari`, dicatat di `AuditLog`).
   - Verifikasi count: jumlah baris sebelum dan sesudah backfill **wajib identik 100%**.
3. **Enforce**: Setelah kode aplikasi sudah 100% menulis & membaca `workspaceId`, ubah kolom `workspaceId` menjadi `NOT NULL` + aktifkan `@@unique([workspaceId, normalizedName])` & `@@unique([workspaceId, reportDate])` dalam migrasi Prisma berikutnya.
4. **Clean** (setelah produksi stabil ≥1–2 pekan): Hapus kolom legacy `User.role` dan `Subscription.workspaceKey`.

> **Supabase Storage**: File lama Al-Luqman tetap terbaca dari URL tersimpan di `Attachment.fileUrl` (tidak perlu memindahkan paksa saat M1 agar zero downtime). Semua upload **baru** wajib memakai prefix `workspaces/${workspaceId}/reports/${uploadSessionId}/...`.

---

## 5. Milestone & Peta Eksekusi Terstruktur (M0 s/d M5)

### M0: Baseline, Backup & Disiplin Repo
- [x] **SAAS-00**: Backup database baseline (`db.prisma.io`) selesai via `scripts/backup-db-snapshot.ts` → `317.481` byte, SHA-256 `56d1d05a61bea9554d52ead6217b19ff9f611f4b7a53ac33e35d362f075fbc87` *(disimpan di luar repo agar aman dari git commit)*. Count awal: `User=6` (`ADMIN:2, BENDAHARA:1, NULL:3`), `Account=5`, `Report=69`, `Attachment=69`, `Transaction=239`, `Donor=32`, `TreasuryTransfer=4`, `Subscription=1` (`workspaceKey:"default"`, `PRO_MONTHLY`, `ACTIVE`), `BillingOrder=8`, `PaymentEvent=2`, `_prisma_migrations=11` (8 applied + 3 `rolled_back_at` lama, bersih). *Catatan: `pg_dump` lokal belum terpasang; pastikan snapshot provider di dashboard sebelum migrasi produksi M1/M2.*
- [x] **SAAS-01**: Git tag `v19-single-tenant-baseline` dibuat pada commit `58a5eec`, branch kerja `feat/saas-m1-schema` aktif.
- [x] **SAAS-02**: Baseline hijau: `npx tsc --noEmit` (`0 error`), `npm run lint` (`0 error`, 28 warning lama), dan `npm run test:all` (exit code `0`: `test:auth 79`, `test:files 27`, `test:ai 27`, `test:finance` pass, `test:ui 61`, `test:v5` pass, `test:payment 15/15`, `test:audit 39/39`).
- [x] **SAAS-03**: Audit env selesai: key eksisting (14 key di `.env`, termasuk `MIDTRANS_SIGNATURE_KEY` yang **belum** tercantum di `.env.example`). Env baru yang dibutuhkan M3–M5: `RESEND_API_KEY`, `EMAIL_FROM`, `NEXT_PUBLIC_APP_URL`, `DEMO_WORKSPACE_SLUG`, `OTP_PEPPER`.

**DoD M0**: Backup terverifikasi, tag baseline terbuat, seluruh suite tes lama hijau. ✅ **TUNTAS (2026-12-28)**

---

### M1: Fondasi Multi-Tenant Database & Migrasi Pilot Al-Luqman
- [x] **SAAS-04**: Model `Workspace`, `WorkspaceMember`, `WorkspaceInvite`, `AuditLog` + kolom `workspaceId` *nullable* (*Expand*) & `User.platformRole`/`activeWorkspaceId` ditambahkan di [schema.prisma](file:///d:/projects/masjid-archive/prisma/schema.prisma). Migrasi aditif `20261228113000_add_multitenant_expand_m1` diterapkan bersih ke `db.prisma.io` + `prisma generate` (v5.22.0).
- [x] **SAAS-05**: Skrip idempotent [backfill-default-tenant.ts](file:///d:/projects/masjid-archive/scripts/backfill-default-tenant.ts) dijalankan: `Workspace` **Masjid Al-Luqman** (`slug: "masjid-al-luqman"`) dibuat (`cmy6s4h040000u0yl67fir5jf`), **3** staf dimigrasi ke `WorkspaceMember` (`OWNER`/`ADMIN`/`BENDAHARA`), seluruh baris ter-backfill (`Report=69`, `Attachment=69`, `Transaction=239`, `Donor=32`, `TreasuryTransfer=4`, `Subscription=1`) dengan **`0` NULL tersisa**, dan `Subscription` ditingkatkan ke **`PRO_YEARLY` Founding Partner 12 bulan** (`2026-12-28` → `2027-12-28`, tercatat di `AuditLog`).
- [x] **SAAS-06**: Skrip seed terpisah [seed-demo-tenant.ts](file:///d:/projects/masjid-archive/scripts/seed-demo-tenant.ts) dijalankan dalam mode aman (*shell* saja pra-M2: `Workspace` `masjid-demo` + `Subscription` `workspaceKey: "demo"` + 2 user role standar `OWNER`/`BENDAHARA`, **0 transaksi fiktif** agar data live Al-Luqman tidak tercampur sebelum M2). Mode `--seed-financial-data` terverifikasi penuh lewat fixture terisolasi di `test-saas-m1.ts`.
- [x] **SAAS-07**: Helper sentral [workspace-context.ts](file:///d:/projects/masjid-archive/lib/workspace-context.ts) selesai (`normalizeWorkspaceSlug`, `validateWorkspaceSlug`, `normalizeWorkspaceRole`, `normalizePlatformRole`, `isWorkspace*Role`, `isPlatformSuperAdmin`, `resolvePublicWorkspace`, `resolveUserActiveWorkspace`, `requireWorkspaceMember/Staff/Admin/Owner`).

**DoD M1**: Skema migrate bersih, Al-Luqman ter-backfill penuh, shell `masjid-demo` tersedia tanpa mencemari data live, helper konteks & seluruh regresi lulus. ✅ **TUNTAS (2026-12-28)**

---

### M2: Isolasi Backend API, Storage, Auth Guard & Quota Atomic
- [x] **SAAS-08**: `lib/auth-guard.ts` (dukungan `OWNER`), `lib/auth.ts` (JWT/session membawa `platformRole`, `activeWorkspaceId`, `activeWorkspaceSlug` & `role` dari `WorkspaceMember` + helper `safeGetServerSession`), `lib/subscription.ts` (isolasi `workspaceId`, `planLimits`, `reserveAiExtractionSlot` & `checkAiQuotaAtomic` berbasis `pg_advisory_xact_lock`), `lib/donor-service.ts`, `lib/treasury.ts`, `lib/yearly-report.ts`, dan `lib/period-filter.ts` selesai di-refactor.
- [x] **SAAS-09**: Seluruh endpoint publik (`reports`, `reports/[id]`, `reports/[id]/transactions`, `reports/[id]/export/*`, `reports/export/monthly/*`, `dashboard/trend`, `donors*`, `expenses*`, `treasury`) diisolasi via `resolveApiReadWorkspace` (ketat via `?slug=`, default tunggal pra-M3), filter `isVerified: true` non-staf, batas arsip publik Starter 3 bulan, serta masking `showDonorNamesPublicly`.
- [x] **SAAS-10**: Seluruh endpoint staf (`POST /api/reports`, `DELETE /api/reports/[id]`, `attachments`, `extract`, `transactions/*`, `treasury/transfers/*`, `yearly/pdf`, `yearly/excel`) diisolasi via `requireWorkspaceStaff`, prefix storage Supabase `workspaces/${workspaceId}/reports/...`, `AuditLog` (`REPORT_DELETED`, `ROLE_CHANGED`, `MEMBER_REMOVED`), dan `app/api/users/route.ts` berbasis `WorkspaceMember` dengan proteksi admin/owner terakhir per masjid.
- [x] **SAAS-11**: Seluruh endpoint billing & pembayaran (`subscription*`, `payments*`) diisolasi ke `subscription.workspaceId` (`OWNER`/`ADMIN` untuk checkout/cancel, staf untuk read/sync), pengecekan kepemilikan `[orderId]`, dan `demo-simulate` diblokir pada `NODE_ENV=production`, `MIDTRANS_IS_PRODUCTION=true`, serta workspace non-demo.
- [x] **SAAS-12**: Atomic guard & concurrency lock (`pg_advisory_xact_lock` 2 round-trip SQL cepat) terpasang pada `extract/route.ts` (`reserveAiExtractionSlot` + `checkAiQuotaAtomic` PDF scan) dan cek batas laporan bulanan + storage pada `POST /api/reports`.
- [x] **SAAS-13**: Migrasi **Enforce** `20261228115000_enforce_multitenant_m2` diterapkan bersih (`workspaceId NOT NULL` di 6 tabel inti, `@@unique([workspaceId, normalizedName])` pada `Donor`, `@@unique([workspaceId, reportDate])` pada `Report`). `prisma/seed.ts`, `scripts/test-v5-functional.ts`, `scripts/test-payment-gateway.ts`, dan `scripts/test-manual-transaction.ts` ikut diselaraskan.
- [x] **SAAS-14**: Suite baru [test-tenant-isolation.ts](file:///d:/projects/masjid-archive/scripts/test-tenant-isolation.ts) ditambahkan ke `package.json` (`npm run test:tenant`) dan masuk `npm run test:all` (**16/16 PASS** termasuk concurrency 6 paralel AI).

**DoD M2**: 0 query lintas tenant tersisa, semua 39 endpoint ter-scope `workspaceId`, `npm run test:tenant` & seluruh suite regresi lulus 100%. ✅ **TUNTAS (2026-12-28)**

---

### M3: Lepas Hardcode, Routing `/m/[slug]` & Pengaturan Masjid
- [x] **SAAS-15**: Refactor `lib/export-pdf.ts`, `lib/export-excel.ts`, `lib/workspace-profile.ts`, dan 6 route export agar menerima objek `workspaceProfile` (kop DKM, alamat, kota tanda tangan, ketua DKM, watermark Starter, dan nama file memakai `workspace.slug`).
- [x] **SAAS-16**: Buat rute publik `/m/[slug]` (serta `/m/[slug]/cari`, `/m/[slug]/donatur`, `/m/[slug]/donatur/[id]`, `/m/[slug]/pengeluaran`, `/m/[slug]/laporan/[id]`) lengkap dengan komponen **watermark Starter**, batas arsip publik 3 bulan Starter, banner mode demo, dan **masking nama donatur**.
- [x] **SAAS-17**: Buat API `GET/PATCH /api/workspaces/current`, `POST /api/workspaces/current/media`, `POST /api/workspaces/switch`, dan halaman **`/pengaturan`** (nama masjid, slug, kop surat, alamat, kota, ketua DKM, logo upload, rekening bank hingga 5, gambar QRIS, toggle portal publik, toggle `showDonorNamesPublicly` dengan kunci Pro, tombol salin link `/m/[slug]` & buka portal). *Catatan: QR code siap cetak mading akan dilengkapi saat M4/polish onboarding jika dibutuhkan.*
- [x] **SAAS-18**: Bersihkan sisa hardcode di `app-shell.tsx`, `official-bank-accounts.tsx`, `treasury-client.tsx`, `pending-client.tsx`, `layout.tsx`, `monthly-export-dialog.tsx`, `print-action-bar.tsx`, `lib/subscription.ts`, `app/page.tsx`, `app/donatur/[id]/page.tsx`, `app/laporan/[id]/page.tsx`, dan metadata halaman (serta pembersihan strip ganda).
- [x] **SAAS-19**: Tambahkan *workspace switcher* di sidebar `app-shell.tsx` untuk user dengan `>1` masjid + perbaiki guard `OWNER` di `proxy.ts` dan `app/auth/post-login/route.ts`. Rute publik lama tetap melayani workspace default (`masjid-al-luqman`) secara aman hingga M4 memindahkan `/` ke SaaS Landing Page. Data finansial `masjid-demo` juga sudah di-seed terpisah (`2` laporan, `6` transaksi, `2` donatur, `1` mutasi).

**DoD M3**: Tidak ada teks `Al-Luqman`/`Subang`/`BSI` yang tampil untuk tenant lain (`masjid-demo` 100% memakai identitasnya sendiri), ekspor PDF/Excel dinamis per masjid, `masjid-demo` dapat dijelajahi penuh tanpa login. ✅ **TUNTAS (2026-12-28)**

---

### M4: Hybrid Auth (Google + Email OTP + Invite WA), Onboarding & Landing Page SaaS
- [x] **SAAS-20**: Konfigurasi **Resend** (Free Tier REST API) + helper [email.ts](file:///d:/projects/masjid-archive/lib/email.ts) (template email Deep Mosque Emerald: OTP, bukti pembayaran, pengingat H-7 & `PAST_DUE`, fallback aman bila `RESEND_API_KEY` belum dipasang) + pembaruan `.env.example`.
- [x] **SAAS-21**: Tambahkan login **Email OTP 6-digit** ([email-otp.ts](file:///d:/projects/masjid-archive/lib/email-otp.ts) + `POST /api/auth/otp/request`) berdampingan dengan Google OAuth di [auth.ts](file:///d:/projects/masjid-archive/lib/auth.ts) & [app/login/page.tsx](file:///d:/projects/masjid-archive/app/login/page.tsx) (hash HMAC-SHA256 di `VerificationToken`, cooldown 60s, rate limit 5x/15m, lockout 5 salah, expiry 10 menit, single-use atomik). Set **durasi sesi JWT `30 hari`** (`maxAge: 2592000`).
- [x] **SAAS-22**: Buat **Self-Serve Onboarding** (`/daftar` + `POST /api/workspaces`): buat masjid baru + validasi slug unik/reserved words + auto-assign `OWNER` + auto-create `Subscription (STARTER)` + update `User.activeWorkspaceId` atomik.
- [x] **SAAS-23**: Buat sistem **Invite Pengurus** ([workspace-invites.ts](file:///d:/projects/masjid-archive/lib/workspace-invites.ts), `GET/POST/DELETE /api/workspaces/invites`, `GET/POST /api/workspaces/invites/[token]`, `/undang/[token]`) terintegrasi di `/pengguna` (termasuk perbaikan akses `OWNER`) lengkap dengan tombol ***"Kirim Undangan via WhatsApp"*** (`wa.me/?text=...`) + pembatasan **seat Starter (2) vs Pro (5)**.
- [x] **SAAS-24**: Bangun **Landing Page SaaS di `/`** ([saas-landing-page.tsx](file:///d:/projects/masjid-archive/components/landing/saas-landing-page.tsx)) tetap mempertahankan identitas visual **Deep Mosque Emerald + Outfit**: Headline *"Foto Buku Kas, Laporan Jamaah Beres Tanpa Ketik Ulang"*, preview portal langsung, alur 3 langkah, CTA `/m/masjid-demo` & `/daftar`, harga 2 tier (`Starter` vs `Pro DKM`, sorot Tahunan `Rp490.000/thn` & QRIS), studi kasus live **Masjid Al-Luqman**, layanan *Terima Beres*, dan FAQ.
- [x] **SAAS-25**: Perbarui [pending-client.tsx](file:///d:/projects/masjid-archive/app/pending/pending-client.tsx) untuk user tanpa keanggotaan masjid (arahkan ke `/daftar`, tempel link `/undang/...`, atau jelajahi `/m/masjid-demo`). Tambah & luluskan [test-saas-onboarding-auth.ts](file:///d:/projects/masjid-archive/scripts/test-saas-onboarding-auth.ts) (**6/6 PASS**).

**DoD M4**: User baru bisa daftar memakai Google **atau** Email OTP tanpa bantuan developer, membuat masjid sendiri, mengundang bendahara lewat WA manual, dan membuka `/m/[slug]` dalam `< 5 menit`. ✅ **TUNTAS (2026-12-28)**

---

### M5: Monetisasi Ketat, Kepatuhan Produksi & Validasi Revenue Subang
- [x] **SAAS-26**: Terapkan **limitasi final Starter** di backend & UI (`2 seat`, `4x AI total`, `50 MB`, `2 laporan/bln`, tampilan publik `3 bulan`, watermark `/m/[slug]`, `showDonorNamesPublicly` terkunci di Pro) + perbarui tampilan [subscription-client.tsx](file:///d:/projects/masjid-archive/components/billing/subscription-client.tsx) menjadi **2 tier rapi** (`Starter Rp0` vs `Pro DKM` dengan toggle **Tahunan `Rp490.000/thn`** / Bulanan `Rp49.000/bln`, sorotan **QRIS**, dan 4 meteran kuota). [app/langganan/page.tsx](file:///d:/projects/masjid-archive/app/langganan/page.tsx) ikut mengunci panel sandbox hanya untuk `NODE_ENV !== "production" && !isMidtransProduction() && isDemo`.
- [x] **SAAS-27**: Tambah halaman legal [syarat/page.tsx](file:///d:/projects/masjid-archive/app/legal/syarat/page.tsx) & [privasi/page.tsx](file:///d:/projects/masjid-archive/app/legal/privasi/page.tsx) (kepatuhan dasar UU PDP), endpoint [export/route.ts](file:///d:/projects/masjid-archive/app/api/workspaces/current/export/route.ts) & [deletion-request/route.ts](file:///d:/projects/masjid-archive/app/api/workspaces/current/deletion-request/route.ts), tombol ekspor arsip JSON & pengajuan hapus masjid di [workspace-settings-client.tsx](file:///d:/projects/masjid-archive/components/workspace-settings-client.tsx), serta tautan footer di Landing Page.
- [ ] **SAAS-28**: Kesiapan produksi eksternal (checklist lengkap sudah ditulis di [17-Production-Launch-And-Subang-Pilot.md](./17-Production-Launch-And-Subang-Pilot.md)): pindah **Gemini API ke paid tier**, beli & verifikasi domain di Resend, aktifkan **Midtrans Production** (KYC) + daftarkan Notification URL `https://<domain>/api/webhooks/midtrans`, serta uji 1 transaksi nyata. *(Blokir `demo-simulate` di kode sudah aktif & teruji `403`.)*
- [x] **SAAS-29**: Perluas [test-payment-gateway.ts](file:///d:/projects/masjid-archive/scripts/test-payment-gateway.ts) menjadi **20/20 skenario** (limit SaaS, isolasi billing lintas tenant, blokir `demo-simulate` di mode produksi, batas laporan `2/bln` + watermark Starter, ekspor JSON UU PDP & permintaan hapus) + lulus penuh `npm run test:all`, `tsc --noEmit`, `eslint`, dan `next build`.
- [ ] **SAAS-30**: **Validasi Bisnis Lapangan (Go-Live Pilot Subang)**: Gunakan lembar pencatatan di [17-Production-Launch-And-Subang-Pilot.md](./17-Production-Launch-And-Subang-Pilot.md) untuk demo ke **10 sampai 20 masjid** dan kejar target awal **3 sampai 5 masjid berbayar** (Pro atau *Terima Beres*).

**Status M5 (Kode & Pengujian)**: Seluruh kode renovasi SaaS M0 s/d M5 **TUNTAS (2026-12-28)**. Tersisa aksi eksternal pemilik produk (`SAAS-28`: domain/Resend/Gemini paid/Midtrans Production KYC & `SAAS-30`: validasi lapangan Subang).

---

## 6. Standar Pengkodean, Git & Histori Perubahan

### 6.1 Konvensi Branch & Commit
- **Branching**:
  - `main`: selalu stabil & *deployable* (hanya menerima merge setelah DoD milestone/task lulus).
  - Branch kerja: `feat/saas-m1-schema`, `feat/saas-m2-isolation`, `feat/saas-m3-routing`, `feat/saas-m4-onboarding`, `feat/saas-m5-monetization`.
- **Commit Message** (Conventional Commits dengan ID task):
  - `feat(saas-m1): add Workspace, WorkspaceMember, and WorkspaceInvite schema (SAAS-04)`
  - `fix(saas-m2): scope reportDate duplicate check per workspaceId (SAAS-10)`
  - `test(saas-m2): add cross-tenant isolation test suite (SAAS-14)`
- **Aturan Kerja**: Maksimal 1 task fokus per sesi/commit besar; review manual diff sebelum commit/push.

### 6.2 Standar Pengkodean Multi-Tenant (Wajib Dipatuhi)
1. **Dilarang menerima `workspaceId` dari body/query client** pada endpoint mutasi/pembacaan privat staf. Selalu turunkan dari sesi + tabel `WorkspaceMember`.
2. **Every query must be tenant-scoped**: Tidak ada `prisma.report.findUnique({ where: { id } })` tanpa memverifikasi `workspaceId` (gunakan `findFirst({ where: { id, workspaceId } })`).
3. **Storage isolation**: Semua unggahan file baru wajib di `workspaces/${workspaceId}/...`.
4. **No secret leak**: `RESEND_API_KEY`, `MIDTRANS_SERVER_KEY`, `GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `OTP_PEPPER` hanya di server.
5. **Sinkronisasi docs**: Setiap milestone selesai, perbarui `docs/CONTEXT-HANDOFF.md`, `docs/TESTING.md`, dan tabel histori di bawah ini. Saat M1 & M2 tuntas, selaraskan `docs/13-Data-Model.md` dan `docs/14-API-Specification.md`.

### 6.3 Tabel Histori Perubahan Renovasi SaaS (Changelog Tracker)

| Tanggal | Milestone | Task ID | Branch / Commit | Migrasi DB | Ringkasan Perubahan | Status Test |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-12-28 | Baseline | - | `main` (`58a5eec`) | - | Audit awal single-tenant V19 & penyusunan blueprint (`1.0.0`); pembaruan harga resmi ke `Rp49.000/bln` & `Rp490.000/thn` (`1.0.1`) | `tsc 0 err`, `lint 0 err (28 warn)`, `test:all PASS` |
| 2026-12-28 | M0 | SAAS-00..03 | `feat/saas-m1-schema` (tag `v19-single-tenant-baseline`) | - | Backup JSON DB (`317.481` B, SHA-256 terverifikasi) via `scripts/backup-db-snapshot.ts`, audit env (temukan `MIDTRANS_SIGNATURE_KEY` belum ada di `.env.example`), verifikasi 8 migrasi bersih di `_prisma_migrations` | `test:auth 79`, `test:files 27`, `test:ai 27`, `test:finance PASS`, `test:ui 61`, `test:v5 PASS`, `test:payment 15/15`, `test:audit 39/39` |
| 2026-12-28 | M1 | SAAS-04..07 | `feat/saas-m1-schema` | `20261228113000_add_multitenant_expand_m1` | Skema multi-tenant Expand (`Workspace`, `WorkspaceMember`, `WorkspaceInvite`, `AuditLog` + `workspaceId` nullable), backfill Al-Luqman (`PRO_YEARLY` Founding Partner 12 bln, 0 NULL), shell `masjid-demo` aman pra-M2, helper `lib/workspace-context.ts`, suite `scripts/test-saas-m1.ts` | `test-saas-m1 11/11`, `tsc 0 err`, `eslint lib/workspace-context.ts 0 err`, `test:all PASS (39/39 audit)` |
| 2026-12-28 | M2 | SAAS-08..14 | `feat/saas-m1-schema` | `20261228115000_enforce_multitenant_m2` | Isolasi penuh 39 API routes & lib services per `workspaceId`, RBAC `WorkspaceMember` di `/api/users`, billing isolation + guard `demo-simulate`, advisory lock AI quota atomik (`pg_advisory_xact_lock`), Enforce `NOT NULL` & unique komposit `Donor`/`Report`, suite `npm run test:tenant` | `test:tenant 16/16`, `test-saas-m1 11/11`, `test:v5 PASS`, `test:payment 15/15`, `test:finance PASS (21/21 manual)`, `test:ui 61/61`, `test:audit 39/39`, `tsc 0 err` |
| 2026-12-28 | M3 | SAAS-15..19 | `feat/saas-m1-schema` | - | Profil ekspor dinamis PDF/Excel (`workspaceProfile` + watermark Starter), rute publik `/m/[slug]` beserta 5 sub-rute (masking donatur + batas arsip 3 bln Starter), API & UI `/pengaturan`, `WorkspaceSwitcher`, perbaikan `OWNER` di `proxy.ts`, seed data finansial `masjid-demo`, isolasi `audit-full-system.ts` & `test-treasury-cash-bank.ts`, suite `npm run test:m3` | `test:m3 6/6`, `test:all EXIT 0 (audit 39/39, treasury 27/27, tenant 16/16, payment 15/15)`, `tsc 0 err`, `eslint M3 0 err`, `next build EXIT 0` |
| 2026-12-28 | M4 | SAAS-20..25 | `feat/saas-m1-schema` | - | Helper email Resend (`lib/email.ts`), Email OTP aman (`lib/email-otp.ts`, `POST /api/auth/otp/request`, JWT 30 hari), onboarding `/daftar` (`POST /api/workspaces`), invite WA manual `/undang/[token]` + integrasi `/pengguna` (`OWNER` fix + seat cap Starter 2), SaaS Landing Page `/` (Deep Mosque Emerald + Outfit), pembaruan `/pending`, suite `npm run test:onboarding` | `test:onboarding 6/6`, `test:all EXIT 0 (audit 39/39, m3 6/6, tenant 16/16, payment 15/15)`, `tsc 0 err`, `eslint M4 0 err`, `next build EXIT 0` |
| 2026-12-28 | M5 | SAAS-26, 27, 29 (+ dok 28, 30) | `main` (`0f7d9ff`) | - | Billing 2 tier rapi di `/langganan` (toggle Tahunan `Rp490rb`/Bulanan `Rp49rb`, sorot QRIS, 4 meteran kuota, kunci panel sandbox), `/legal/syarat` & `/legal/privasi`, ekspor JSON UU PDP & permintaan hapus masjid di `/pengaturan`, perluasan `test:payment` (20/20), panduan `docs/17-Production-Launch-And-Subang-Pilot.md` | `test:payment 20/20`, `test:all EXIT 0 (audit 39/39, m3 6/6, m4 6/6, tenant 16/16)`, `tsc 0 err`, `eslint M5 0 err`, `next build EXIT 0` |
| 2026-12-28 | SA | SA-1..4 | `main` | - | Root Control Plane `/superadmin` (Command Center + 4 grafik Recharts, direktori masjid & override langganan wajib alasan, transaksi + webhook inspector + manual sync + CSV, pengguna & tim `SUPER_ADMIN`, antrean hapus UU PDP & audit global, kesehatan sistem zero secret leak, bootstrap env `PLATFORM_ADMIN_EMAILS`, tanpa migrasi DB & tanpa generator masjid fiktif), suite `npm run test:superadmin` | `test:superadmin 8/8`, `tsc 0 err`, `eslint SA 0 err` |

---

## 7. Strategi & Matriks Pengujian Renovasi SaaS

Mengikuti arsitektur pengujian [docs/TESTING.md](file:///d:/projects/masjid-archive/docs/TESTING.md) (**zero external framework**, native `node:assert`, runner `tsx`, fixture bertanda `__FIXTURE_*__` dengan cleanup penuh di blok `finally`).

### 7.1 Suite Pengujian Baru (Wajib Ditambahkan)

| Suite Baru | NPM Script | File Uji | Skenario Kritis yang Wajib Lulus |
| :--- | :--- | :--- | :--- |
| **8. Tenant Isolation** | `npm run test:tenant` | `scripts/test-tenant-isolation.ts` | - Staf Masjid A **tidak bisa** membaca/edit/hapus `Report`, `Attachment`, `Transaction`, `Donor`, `TreasuryTransfer`, atau `WorkspaceMember` milik Masjid B (`403`/`404`).<br>- Nama donatur ternormalisasi sama di Masjid A & B tidak bentrok.<br>- Tanggal Jumat sama di Masjid A & B **diperbolehkan**.<br>- Endpoint publik `/m/[slug]` tidak pernah bocor transaksi `isVerified: false` atau data masjid lain.<br>- `showDonorNamesPublicly = false` benar-benar menyamarkan nama donatur di API publik & ekspor publik.<br>- Prefix Supabase upload mengandung `workspaces/${workspaceId}/`. |
| **9. Onboarding & Auth** | `npm run test:onboarding` | `scripts/test-saas-onboarding-auth.ts` | - Pembuatan workspace baru otomatis membuat `OWNER` + `Subscription (STARTER)`.<br>- Slug invalid / reserved words (`api`, `m`, `admin`, `login`) ditolak `400`; duplikat ditolak `409`.<br>- Email OTP: hash tersimpan, expiry bekerja, single-use, rate limit aktif.<br>- Invite token: single-use, expiry, menolak bila batas seat paket penuh (`Starter 2`, `Pro 5`).<br>- Multi-workspace switcher hanya mengizinkan pindah ke workspace yang benar-benar diikuti user.<br>- Admin terakhir di 1 masjid tidak dapat mencabut hak aksesnya sendiri, tanpa memengaruhi masjid lain. |
| **10. SaaS Billing & Limits** *(perluasan `test:payment`)* | `npm run test:payment` | `scripts/test-payment-gateway.ts` | - Pembayaran lunas di Masjid A **tidak** mengubah status langganan Masjid B.<br>- Limit seat Starter (`2`), batas laporan/bulan (`2`), dan jendela arsip publik (`3 bulan`) ditegakkan di backend.<br>- **Concurrency test**: 6 request ekstraksi AI paralel pada akun Starter hanya boleh lolos maksimal sesuai sisa kuota (≤4).<br>- `POST /api/subscription/demo-simulate` selalu mengembalikan `403` saat mode produksi.<br>- Watermark flag aktif di `STARTER` dan mati di `ACTIVE`/`PAST_DUE`/`CANCELLED (belum habis)`. |

### 7.2 Daftar Uji Regresi & Pra-Rilis
1. **Otomatis**: `npx tsc --noEmit`, `npm run lint`, `npm run test:all` (termasuk `test:tenant`, `test:onboarding`, `test:payment`), `npm run build`.
2. **Manual Staging/Preview (2 Browser / Incognito)**:
   - Daftar Masjid Baru via Email OTP → upload 1 foto tulisan tangan → verifikasi → cek `/m/[slug]` di incognito.
   - Uji kirim link undangan WA manual → terima dari akun ke-2 sebagai `BENDAHARA` → pastikan tidak bisa akses `/langganan` (jika dibatasi ke `OWNER`/`ADMIN`) atau hapus transaksi terverifikasi.
   - Uji checkout Midtrans Sandbox (QRIS & VA) → webhook masuk → status jadi `ACTIVE` & watermark hilang.
   - Cek **Masjid Al-Luqman** (`/m/masjid-al-luqman`): seluruh saldo, riwayat Jumat sejak lama, donatur, dan PDF/Excel 100% cocok dengan angka sebelum migrasi.
   - Uji **1 transaksi pembayaran riil nominal kecil / penuh** di Midtrans Production sebelum pengumuman publik.

---

## 8. Risiko Utama, Mitigasi & Rencana Rollback

| Risiko | Dampak | Mitigasi | Rollback |
| :--- | :--- | :--- | :--- |
| **Kebocoran data lintas tenant** | Kritis (kehilangan kepercayaan total) | Helper `requireWorkspaceStaff()` wajib + `test:tenant` wajib hijau sebelum merge + review manual semua raw SQL (`dashboard/trend`). | Tutup sementara endpoint bermasalah / rollback deployment Vercel ke versi stabil sebelumnya. |
| **Kegagalan migrasi data Al-Luqman** | Tinggi | Strategi *Expand → Backfill → Enforce*, backup DB penuh di M0, uji dry-run di DB staging/copy sebelum produksi. | Restore snapshot DB M0 & revert ke tag `v19-single-tenant-baseline`. |
| **URL lama jamaah Al-Luqman tidak ditemukan** | Sedang | Pasang banner/link/redirect transisi ke `/m/masjid-al-luqman` dan cetak QR mading baru. | Tambah/ubah rule redirect di `next.config.ts` atau route handler. |
| **Biaya AI bocor (race condition / abuse)** | Sedang–Tinggi | Reservasi kuota atomik di backend, paid tier budget alert di Google Cloud/AI Studio, rate limit per workspace. | Turunkan cap AI sementara atau matikan sementara jalur Vision-LLM fallback ke parser manual. |
| **Pembayaran riil gagal / webhook tertunda** | Sedang | Fallback `POST /api/payments/[orderId]/sync` yang sudah ada + pencatatan `PaymentEvent` + email bukti bayar. | Rekonsiliasi manual dari dashboard Midtrans MAP menggunakan `orderId`. |

---

## 9. Gate Keputusan Sebelum Membangun Fitur Masa Depan

Jangan membuka pengerjaan fitur besar di luar SaaS inti sebelum metrik bisnis tercapai:

| Fitur Masa Depan | Syarat Gate untuk Dibuka |
| :--- | :--- |
| **Tier ke-3 (Yayasan / Multi-Unit)** | ≥15 masjid berbayar & ada permintaan nyata dari yayasan ber-cabang yang siap bayar lebih mahal. |
| **Super Admin Panel UI penuh** | **Selesai (2026-12-28)**: dibangun di `/superadmin` untuk kebutuhan kendali root & demo pembimbing dengan privasi UU PDP dan tanpa generator fiktif. |
| **Subdomain / Custom Domain (Opsi 3B/3C)** | ≥20 masjid berbayar & dijadikan alasan upgrade / add-on berbayar. |
| **WhatsApp OTP Resmi (WABA)** | ≥30–50 masjid berbayar (pendapatan bulanan cukup menutup biaya BSP + Rp357–438/OTP). |
| **Donasi / Infaq Online Jamaah (Opsi 1B)** | ≥20 masjid aktif rutin memakai portal `/m/[slug]`, validasi kebutuhan payout & kesiapan badan hukum (PT/CV/Yayasan). |
