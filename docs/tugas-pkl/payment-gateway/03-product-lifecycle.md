# 03. Product Payment Lifecycle Design — Masjid Archive

> **Fase**: Fase 2 (Part A — Product Payment Lifecycle)  
> **Tanggal**: 9 Desember 2026  
> **Status**: Draf Fase 2 (menunggu konfirmasi Gate 2)  
> **Memetakan ke**: Dokumen Section 2, 3, 4, 5, 6, 7, 12, Lampiran Refund · **Slide 3, 4, 5, 6, 7**

---

## 1. Payment Model Decision (Section 2 · Slide 3)

### Pilihan Model
| Model | Status | Keterangan |
|---|---|---|
| **One-Time Payment** | `[ ]` Tidak dipilih | Layanan Masjid Archive membutuhkan biaya operasional rutin tiap bulan (kuota AI Gemini & storage WebP ~Rp7.500/masjid/bln). |
| **Subscription** | `[x]` **Dipilih** | Akses fitur Pro berlaku berdasarkan periode waktu (**30 hari** untuk Bulanan atau **365 hari** untuk Tahunan). |
| **Recurring Payment (Auto-Debit)** | `[ ]` Tidak dipilih | Midtrans Subscription API hanya mendukung **Kartu Kredit & GoPay Tokenization** (dengan aktivasi khusus). Pengurus DKM hampir tidak pernah memakai kartu kredit untuk kas masjid. |
| **Manual Renewal** | `[x]` **Dipilih** | Pengurus DKM memperpanjang paket secara manual via **Midtrans Snap** (QRIS, Virtual Account Bank, E-Wallet non-paylater) dengan bantuan pengingat in-app & *grace period* 7 hari. |

### Paket & Harga (Sinkron dengan Market Sizing Slide 12–13)
- **Paket Starter (`Rp0 / selamanya`)**: Portal transparansi publik tanpa login, arsip kas mingguan dasar, maksimal **4 ekstraksi AI Vision-LLM / bulan**, cetak/ekspor laporan mingguan & bulanan.
- **Paket Pro DKM**:
  - **Pro Bulanan**: **`Rp49.000 / 30 hari`**
  - **Pro Tahunan**: **`Rp490.000 / 365 hari`** *(hemat 2 bulan / diskon 16,67%)*
- **Yang Didapat Setelah Bayar**: Kuota ekstraksi AI naik dari 4 menjadi **50 dokumen / bulan**, **Auto-Kategorisasi Pengeluaran AI** (7 pos belanja baku), **Manajemen Mutasi Kas Tunai ↔ Bank** (`/keuangan`), dan **Ekspor PDF & Excel Tahunan (12 bulan)**.

### Alasan Keputusan (untuk Slide 3 & Q&A)
1. **Selaras perilaku DKM**: Pengurus masjid membayar operasional lewat rekening bank masjid (VA) atau QRIS, bukan auto-debit kartu kredit.
2. **Rendah hambatan adopsi**: Tanpa trial berbatas waktu yang membuat panik—Paket Starter gratis selamanya sudah cukup membuktikan kemudahan foto buku kas → AI (4x/bln, pas untuk 4 Jumat pertama).
3. **Nilai syariah terjaga**: Metode kredit berbunga/paylater (`Akulaku`, `Kredivo`, `GoPay Later`, `SPayLater`) **dinonaktifkan** melalui `enabled_payments` Midtrans Snap.

---

## 2. User Conversion Flow: Free to Paid (Section 3 · Slide 4)

### Perbandingan Free (`Starter`) vs Paid (`Pro DKM`)
| Aspek | Starter (`Rp0`) | Pro DKM (`Rp49.000/bln` atau `Rp490.000/thn`) |
|---|---|---|
| Portal Transparansi Publik (Jemaah) | Gratis selamanya | Gratis selamanya |
| Unggah Arsip & Verifikasi Manual | Ya | Ya |
| Kuota Ekstraksi AI Vision-LLM | **Maks. 4 dokumen / bulan** | **Hingga 50 dokumen / bulan** |
| Auto-Kategorisasi Pengeluaran AI | Manual | **Otomatis (7 pos belanja)** |
| Pencatatan Mutasi Kas Tunai ↔ Bank | Read-only (lihat saldo saja) | **Penuh (catat setor/tarik & ubah kanal)** |
| Ekspor Laporan Tahunan (PDF & Excel 12 bln) | Terkunci | **Penuh** |

### 4 Situasi Conversion Trigger (Minimal 3 Sesuai Panduan)

#### Situasi #1 — Kuota Ekstraksi AI Bulanan Habis (`4/4`) *(Trigger Utama)*
- **Trigger / Kondisi**: Bendahara mengklik **"Ekstrak AI"** pada lampiran ke-5 di bulan berjalan (misal bulan dengan 5 hari Jumat, ada lampiran tambahan/nota pembangunan, atau ekstraksi ulang).
- **Tampilan**: Modal dialog interaktif (*"Kuota AI Starter Bulan Ini Habis (4/4)"*) dengan ringkasan perbandingan kuota Starter vs Pro.
- **Value Proposition**: *"Naikkan kuota ke 50 ekstraksi AI/bulan hanya Rp49.000/bln (~Rp12rb/pekan) agar rekap buku kas Jumat dan nota tambahan tetap otomatis tanpa ketik ulang."*
- **CTA**: `"Upgrade ke Pro DKM"` (dan opsi sekunder `"Input Manual Saja"`).
- **Halaman Tujuan**: `/langganan?source=ai-limit&plan=PRO_MONTHLY`.

#### Situasi #2 — Mencoba Fitur Ekspor Laporan Tahunan (PDF/Excel 12 Bulan)
- **Trigger / Kondisi**: Staf DKM (`ADMIN` / `BENDAHARA`) memilih mode **Tahunan** di Beranda/Dashboard lalu mengklik tombol **"Cetak / Unduh Laporan Tahunan"** saat status masih `STARTER`.
- **Tampilan**: Preview modal / popover bergembok menampilkan manfaat dokumen A4 resmi 12 bulan & buku besar mutasi Excel.
- **Value Proposition**: *"Buat laporan pertanggungjawaban kas tahunan resmi 12 bulan (PDF A4 & Excel) dalam satu klik untuk rapat tahunan DKM dan jemaah."*
- **CTA**: `"Aktifkan Pro untuk Ekspor Tahunan"`.
- **Halaman Tujuan**: `/langganan?source=yearly-export&plan=PRO_YEARLY`.

#### Situasi #3 — Mencoba Mencatat Mutasi Kas Tunai ↔ Bank di `/keuangan`
- **Trigger / Kondisi**: Bendahara mengklik tombol **"Catat Mutasi Kas"** (setor tunai tromol ke rekening BSI / tarik tunai) saat status `STARTER`.
- **Tampilan**: Banner / modal *Feature Restriction* menjelaskan manfaat pemisahan kas fisik vs bank.
- **Value Proposition**: *"Pisahkan pencatatan kas fisik brankas dan rekening bank/QRIS secara transparan dan akurat dengan Paket Pro DKM."*
- **CTA**: `"Buka Fitur Perbendaharaan Pro"`.
- **Halaman Tujuan**: `/langganan?source=treasury&plan=PRO_MONTHLY`.

#### Situasi #4 — Membuka Halaman Paket (`/langganan`) atau Pengingat Masa Aktif (`H-7` / `Past Due`)
- **Trigger / Kondisi**: Pengurus membuka menu **Langganan** di sidebar, atau melihat banner pengingat saat sisa masa Pro ≤ 7 hari / masuk masa tenggang (*Grace Period*).
- **Tampilan**: Kartu perbandingan paket Starter vs Pro (Bulanan & Tahunan, badge *"Hemat 2 Bulan"* pada Tahunan) + meteran pemakaian AI bulan ini.
- **Value Proposition**: *"Jaga kelancaran arsip digital & transparansi kas masjid tanpa gangguan setiap pekannya."*
- **CTA**: `"Pilih Paket Pro"` / `"Perpanjang Sekarang"`.
- **Halaman Tujuan**: Memicu review ringkasan order → popup **Midtrans Snap** langsung di `/langganan`.

---

## 3. Payment Entry Point Mapping (Section 4 · Slide 5)

| Entry Point | Lokasi di Masjid Archive | Kondisi Muncul | User Action | Paket Ditawarkan | Halaman Tujuan |
|---|---|---|---|---|---|
| **Pricing & Billing Page** | Menu sidebar staf **"Langganan"** (`/langganan`) | Selalu tampil untuk `ADMIN` & `BENDAHARA` | Memilih kartu Bulanan/Tahunan & klik bayar | Pro Bulanan (`Rp49rb`) & Pro Tahunan (`Rp490rb`) | Checkout Snap Popup di `/langganan` |
| **Usage Limit Prompt** | Panel Ekstraksi AI di `/laporan/[id]` | Paket `STARTER` & pemakaian AI bulan ini `>= 4` | Klik tombol `"Ekstrak AI"` → klik CTA modal | Pro Bulanan (default) / Tahunan | `/langganan?source=ai-limit` |
| **Feature Restriction (Export)** | Toolbar Ekspor Tahunan di Beranda (`/`) | Paket `STARTER` & staf klik ekspor/cetak Tahunan | Klik tombol `"Unduh Tahunan"` → klik CTA | Pro Tahunan (rekomendasi) / Bulanan | `/langganan?source=yearly-export` |
| **Feature Restriction (Treasury)** | Tombol **"Catat Mutasi Kas"** di `/keuangan` | Paket `STARTER` & staf mencoba catat mutasi | Klik `"Catat Mutasi"` → klik CTA modal | Pro Bulanan / Tahunan | `/langganan?source=treasury` |
| **Upgrade / Renewal Banner** | Header/banner in-app di `AppShell` (area staf) | Masa Pro sisa `<= 7 hari` atau status `PAST_DUE` | Klik `"Perpanjang Paket Pro"` | Paket terakhir (Bulanan / Tahunan) | `/langganan?source=renewal` |
| **Sidebar Status Badge** | Footer sidebar staf (`components/app-shell.tsx`) | Selalu tampil untuk staf (`Starter` / `Pro`) | Klik badge paket | Ringkasan paket aktif & upgrade | `/langganan` |

> **Prioritas Entry Point**: **Usage Limit (Ekstraksi AI 4/4)** dan **Halaman `/langganan`** diprioritaskan karena langsung menyentuh nilai utama Masjid Archive (*foto buku kas → AI tanpa ketik ulang*) dan menjadi titik konversi paling alami bagi bendahara.

---

## 4. Checkout & Payment Flow (Section 5 · Slide 6)

### Alur Pengguna (End-to-End)
1. **Pilih Paket**: Pengurus DKM (`ADMIN` / `BENDAHARA`) membuka `/langganan` dan memilih **Pro Bulanan (`Rp49.000 / 30 hari`)** atau **Pro Tahunan (`Rp490.000 / 365 hari`)**.
2. **Review Order**: Aplikasi menampilkan ringkasan paket, durasi aktif, total harga `Rp49.000` / `Rp490.000`, serta catatan bahwa pembayaran menggunakan QRIS/VA/E-Wallet tanpa auto-debit.
3. **Bayar via Midtrans Snap (Popup)**: User klik **"Bayar Sekarang"** → Frontend memanggil `POST /api/payments/checkout` (hanya mengirim `planCode`, **bukan nominal**) → Backend membuat `BillingOrder` (`PENDING`) dan meminta `snapToken` ke Midtrans → Frontend membuka **Snap Popup** (`window.snap.pay(token)`).
4. **Penyelesaian Pembayaran**: User memilih **QRIS**, **Virtual Account Bank**, atau **E-Wallet non-paylater** lalu membayar.
5. **Konfirmasi Backend (Webhook)**: Midtrans mengirim HTTP Notification ke `POST /api/webhooks/midtrans` → Backend memverifikasi `signature_key` (SHA-512), mengecek nominal & idempotency → mengubah `BillingOrder` menjadi `PAID` dan mengaktifkan/memperpanjang `Subscription` menjadi `ACTIVE`.
6. **Akses Aktif & Feedback UI**: Frontend melakukan polling/refresh singkat ke `GET /api/subscription` (atau user klik *"Cek Status"*) → menampilkan status **"Paket Pro Aktif"** + kuota AI `50/bln` langsung terbuka.

### Penanganan Kondisi Non-Sukses di UI
- **Pending** *(mis. VA belum ditransfer atau user menutup popup sebelum bayar)*: Menampilkan banner kuning *"Menunggu Pembayaran"* beserta nomor order, batas waktu bayar, tombol **"Lanjutkan Pembayaran"** (pakai `snapToken` yang sama jika belum expire), dan tombol **"Cek Status"**. Akses Pro **belum** aktif.
- **Failed / Deny / Cancel / Expired**: Menampilkan pesan ramah *"Pembayaran tidak berhasil / kedaluwarsa. Paket Anda belum berubah."* disertai tombol **"Coba Bayar Lagi"** (membuat `order_id` baru).

---

## 5. Subscription Lifecycle & Failure Handling (Section 6 · Slide 7)

### Diagram Siklus Hidup Langganan (Internal Application States)
```mermaid
stateDiagram-v2
    [*] --> STARTER: Default Masjid Baru (Rp0)
    STARTER --> ACTIVE: Bayar Pro Lunas (Webhook settlement)
    ACTIVE --> ACTIVE: Perpanjang Manual sebelum habis (+30 / +365 hari)
    ACTIVE --> CANCELLED: Staf klik "Hentikan Perpanjangan" (akses tetap jalan s/d akhir periode)
    ACTIVE --> PAST_DUE: Lewat currentPeriodEnd belum bayar (Grace Period 7 hari)
    PAST_DUE --> ACTIVE: Bayar Perpanjangan Lunas dalam 7 hari
    PAST_DUE --> EXPIRED: Lewat 7 hari Grace Period tetap belum bayar
    CANCELLED --> EXPIRED: Mencapai currentPeriodEnd
    CANCELLED --> ACTIVE: Staf klik "Aktifkan Kembali" / Bayar Lagi
    EXPIRED --> ACTIVE: Reaktivasi (Bayar Pro Lagi via Snap)
    ACTIVE --> SUSPENDED: Refund / Dispute disetujui Admin
    SUSPENDED --> STARTER: Pemulihan akun ke paket dasar
```

### Aturan Status Internal
| Status Internal | Arti | Hak Akses Aplikasi |
|---|---|---|
| `STARTER` | Paket gratis default (tanpa trial terpisah) | Fitur gratis: portal publik, arsip dasar, maks. **4 ekstraksi AI/bln**. |
| `ACTIVE` | Langganan Pro sedang berjalan (`now <= currentPeriodEnd`) | **Akses Pro penuh** (50 AI/bln, auto-kategorisasi, mutasi kas, ekspor tahunan). |
| `PAST_DUE` | Lewat `currentPeriodEnd`, masuk **Grace Period 7 hari** | **Akses Pro sementara tetap aktif** (1 siklus Jumat) + banner merah/oranye pengingat perpanjangan agar operasional DKM tidak macet mendadak. |
| `CANCELLED` | Staf menandai tidak akan memperpanjang | **Akses Pro tetap aktif sampai `currentPeriodEnd`**, pengingat berhenti menagih, lalu otomatis menjadi `EXPIRED` setelah periode habis. |
| `EXPIRED` | Melewati akhir Grace Period / akhir periode batal | **Kembali ke batas `STARTER`** (kuota AI 4/bln, fitur Pro terkunci). **Seluruh data arsip lama 100% aman & tetap tampil di portal publik.** |
| `SUSPENDED` | Akses Pro dicabut akibat refund/dispute | Fitur Pro dibekukan sementara sampai ditinjau Admin. |

### Penanganan 4 Skenario Gagal & Non-Renewal (Bagian 3.6 Panduan)
- **Skenario A — Pembayaran Perpanjangan Gagal / Kedaluwarsa**: Karena memakai *Manual Renewal*, tidak ada auto-retry di belakang layar. Order ditandai `FAILED`/`EXPIRED`, staf mendapat notifikasi in-app untuk mengulang checkout via Snap. Jika masa aktif sudah habis, masjid masih terlindungi **Grace Period 7 hari (`PAST_DUE`)**.
- **Skenario B — User Membatalkan Langganan (`Cancel`)**: Staf klik *"Hentikan Langganan"* di `/langganan` → `cancelAtPeriodEnd = true`, status jadi `CANCELLED`. Akses Pro **tetap berjalan sampai `currentPeriodEnd`** karena periode itu sudah dibayar. Staf dapat mengaktifkan kembali kapan saja dengan melakukan perpanjangan baru.
- **Skenario C — Subscription Expired**: Setelah melewati 7 hari Grace Period tanpa pembayaran lunas, status berubah menjadi `EXPIRED`. Fitur Pro terkunci kembali (kembali ke batas Starter 4 AI/bln), namun **tidak ada data kas/laporan/donatur yang dihapus**. Staf bisa reaktivasi kapan saja dengan membayar paket Pro lagi.
- **Skenario D — User Tidak Melanjutkan Pembayaran**: Diperlakukan mulus melalui transisi `ACTIVE → PAST_DUE (7 hari) → EXPIRED`, disertai banner penawaran reaktivasi yang sopan di `/langganan` tanpa mengganggu portal publik jemaah.

### Aturan Perubahan Paket (`Plan Change` — Bagian 3.7 Panduan)
- **Starter → Pro Bulanan / Pro Tahunan**: Berlaku **seketika** setelah webhook `settlement` diterima (`currentPeriodStart = now`, `currentPeriodEnd = now + 30 atau 365 hari`).
- **Perpanjangan Dini / Ganti Bulanan → Tahunan saat masih `ACTIVE`**: Tidak menggunakan perhitungan prorata yang rumit; durasi paket baru (**+30 hari** atau **+365 hari**) **ditambahkan langsung setelah `currentPeriodEnd`** yang sedang berjalan, sehingga hari yang sudah dibayar tidak hangus.
- **Downgrade (Pro → Starter)**: Staf memilih *"Hentikan Perpanjangan"* (`CANCELLED`), tetap memakai Pro hingga periode berakhir, lalu otomatis kembali ke batas `STARTER`.

---

## 6. Access & Entitlement Management (Section 7)

### Prinsip Wajib
1. **Backend adalah penjaga utama**: Setiap endpoint fitur Pro wajib memanggil helper sentral `getWorkspaceEntitlement()` di server (`lib/subscription.ts`), bukan sekadar menyembunyikan tombol di frontend.
2. **Evaluasi status real-time**: Helper menghitung status efektif berdasarkan `currentPeriodEnd` dan `gracePeriodEnd` (sehingga meskipun cron belum jalan, status `PAST_DUE` atau `EXPIRED` tetap akurat seketika saat endpoint dipanggil).
3. **Portal Publik bebas blokir**: Endpoint publik (`GET /api/dashboard/trend`, `GET /api/expenses`, `GET /api/donors`, `GET /api/treasury`, `GET /api/reports`) **tidak pernah dibatasi** oleh status langganan agar transparansi jemaah tetap terjaga 100%.

### Matriks Entitlement per Endpoint
| Endpoint / Fitur | `STARTER` / `EXPIRED` | `ACTIVE` / `PAST_DUE` / `CANCELLED (belum habis)` |
|---|---|---|
| `POST /api/attachments/[id]/extract` (AI Vision) | Maks. **4x / bulan** (lebih dari 4 → HTTP `403`, code `AI_QUOTA_EXCEEDED`) | Maks. **50x / bulan** |
| Auto-kategorisasi AI (`suggestExpenseCategory`) | Nonaktif (manual saja) | **Aktif otomatis** |
| `POST/DELETE /api/treasury/transfers` & `PATCH /api/transactions/[id]/payment-method` | Ditolak HTTP `403` (`PRO_FEATURE_REQUIRED`) | **Diizinkan** |
| `GET /api/reports/export/yearly/pdf` & `/excel` | Ditolak HTTP `403` (`PRO_FEATURE_REQUIRED`) | **Diizinkan** |
| Semua halaman & API baca publik (`/`, `/cari`, `/donatur`, `/pengeluaran`, `/keuangan` GET) | **Diizinkan penuh** | **Diizinkan penuh** |

---

## 7. Payment Notification & User Communication Matrix (Section 12)

| Event | Pesan Utama ke Pengurus DKM | Channel Tahap 1 (*Must*) | Channel Lanjutan (*Could*) |
|---|---|---|---|
| **Checkout dibuat** | *"Order #MA-... dibuat. Selesaikan pembayaran sebelum batas waktu."* | UI Status `/langganan` | Email invoice |
| **Payment Pending** | *"Pembayaran menunggu diselesaikan. Klik Lanjutkan Bayar atau Cek Status."* | Banner kuning `/langganan` + Toast | Email pengingat |
| **Payment Successful (`settlement`)** | *"Alhamdulillah, Paket Pro DKM aktif hingga [tanggal] (kuota 50 AI/bln)."* | Banner hijau `/langganan` + Notif bell `AppShell` | Email kwitansi |
| **Payment Failed / Expired** | *"Pembayaran gagal/kedaluwarsa. Paket belum berubah, silakan coba lagi."* | Banner merah `/langganan` + Toast | — |
| **Pengingat H-7 & H-3 sebelum habis** | *"Masa aktif Pro berakhir pada [tanggal]. Perpanjang agar fitur tetap aktif."* | Banner pengingat `AppShell` (staf) + Notif bell | Email / WhatsApp |
| **Masuk Grace Period (`PAST_DUE`)** | *"Masa aktif Pro berakhir. Anda memiliki masa tenggang 7 hari hingga [tanggal]."* | Banner oranye permanen di area staf | Email / WhatsApp |
| **Subscription Cancelled** | *"Perpanjangan dihentikan. Akses Pro tetap aktif sampai [tanggal]."* | Status card `/langganan` | Email konfirmasi |
| **Subscription Expired** | *"Paket kembali ke Starter (4 AI/bln). Semua data arsip tetap aman."* | Banner info `/langganan` + Notif bell | Email |
| **Refund Processed** | *"Pengembalian dana untuk Order #MA-... selesai diproses oleh Admin."* | Riwayat invoice `/langganan` | Email |

---

## 8. Lampiran: Refund & Dispute Handling (Bagian 3.8 Panduan)

1. **Pengajuan Refund**: Pengurus DKM menghubungi Admin platform (melalui kontak dukungan) dengan menyertakan `order_id` dan alasan pengajuan (mis. transaksi ganda tidak sengaja dalam 3 hari setelah pembayaran).
2. **Persetujuan & Eksekusi**: Hanya **Admin platform** yang dapat menyetujui dan mengeksekusi refund langsung melalui **Midtrans Merchant Administration Portal (MAP)** (atau API refund jika diaktifkan).
3. **Sinkronisasi Sistem**: Saat Midtrans mengirim webhook `refund` / `partial_refund` (atau dicatat manual oleh Admin), sistem memperbarui `BillingOrder.status = "REFUNDED"` dan menyimpan catatan audit di `PaymentEvent`.
4. **Dampak ke Hak Akses**: Refund **tidak dibiarkan menggantung**—untuk *full refund*, sistem secara eksplisit mengubah `Subscription.status` menjadi `SUSPENDED` / `EXPIRED` (kembali ke batas Starter) agar akses Pro tidak tetap aktif setelah dana dikembalikan. Untuk sengketa (*dispute/chargeback*), akses Pro dibekukan sementara (`SUSPENDED`) selama proses investigasi.
