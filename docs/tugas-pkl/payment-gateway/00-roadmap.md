# Roadmap Tugas PKL: Midtrans Payment Gateway â€” Masjid Archive

> **Pemilik**: Reza Dwi Prasetya Â· **Dibuat**: 9 Desember 2026 Â· **Status**: Disetujui Reza (9 Des 2026) — Fase 0 berjalan
> **Alur kerja dari mentor**: Study â†’ Analyze â†’ Design â†’ Plan â†’ Review â†’ Implement
> **Aturan utama**: belum ada coding sampai implementation plan disetujui mentor.

---

## 1. Tujuan & Definisi Selesai

**Tujuan**: menghasilkan rencana implementasi Midtrans yang cocok dengan Masjid Archive, konsisten dengan PPTX Market Sizing, dan bisa Reza jelaskan alasannya sendiri saat sesi Q&A.

**Tugas fase planning dianggap selesai jika:**

- [ ] Dokumen **Midtrans Payment Gateway Implementation Plan** (16 Section) lengkap.
- [ ] **Slide presentasi (12 slide)** dari template mentor sudah terisi dan angkanya sama dengan dokumen.
- [ ] Semua task `PAY-xx` sudah ada di **GitHub Issues + GitHub Project** (Backlog â†’ Todo â†’ In Progress â†’ Review â†’ Done).
- [ ] Reza bisa menjawab "kenapa?" untuk setiap keputusan (diuji lewat latihan Q&A).
- [ ] Mentor sudah menyetujui rencana â†’ baru masuk tahap coding.

---

## 2. Keputusan yang Sudah Dikunci (Baseline)

| # | Keputusan | Sumber |
|---|---|---|
| B-1 | Ruang lingkup = **Opsi 1**: langganan Starter â†’ Pro DKM pada instance Masjid Archive saat ini (pilot Masjid Al-Luqman). **Tidak** ada refactor multi-tenant dan **tidak** ada donasi online jemaah. | Diskusi 9 Des 2026 |
| B-2 | Payment provider = **Midtrans**, pendekatan = **Snap**. | Materi mentor |
| B-3 | Harga: **Starter Rp0** (maks. 4 ekstraksi AI/bln) Â· **Pro DKM Rp49.000/bln** atau **Rp490.000/thn**. | Market Sizing Slide 12â€“13 |
| B-4 | Pihak yang membayar = Pengurus DKM (`ADMIN` / `BENDAHARA`). Jemaah tidak pernah membayar. | Market Sizing Slide 12 |
| B-5 | Kode terbaru adalah acuan, bukan dokumentasi lama (Next.js 16 `proxy.ts`, Prisma + PostgreSQL, NextAuth JWT, RBAC `ADMIN`/`BENDAHARA`/`null`). | Audit 29 Nov 2026 |

**Arah awal yang masih perlu dikonfirmasi** (dibahas di Fase 2):

- Model pembayaran = **Subscription + Manual Renewal via Snap**, bukan auto-debit. Alasan: Subscription API Midtrans hanya mendukung kartu kredit & GoPay, sedangkan DKM pada umumnya membayar dengan QRIS / Transfer VA.
- Nama tabel pembayaran **tidak boleh** memakai `Transaction`, karena nama itu sudah dipakai untuk kas masjid. Usulan nama: `Subscription`, `BillingOrder`, `PaymentEvent`.

---

## 3. Peta Deliverable (Panduan â†” Dokumen â†” Slide)

Tabel ini memastikan setiap bagian panduan mentor punya tempat di dokumen dan slide, sehingga tidak ada yang terlewat.

| Section Dokumen | Bagian di Panduan Mentor | Slide | Bobot Nilai | Dikerjakan di Fase |
|---|---|---|---|---|
| 1. Product Overview | 4.1 | 1 | 10% | 1 |
| 1. (Arsitektur saat ini) | 4.x | 2 | 10% | 1 |
| 2. Payment Model | 3.4 | 3 | 15% | 2 |
| 3. User Conversion Flow | 3.1 | 4 | 15% | 2 |
| 4. Payment Entry Points | 3.2 | 5 | 15% | 2 |
| 5. Checkout & Payment Flow | 3.3, 4.2 | 6 | 15% | 2 + 3 |
| 6. Subscription Lifecycle | 3.5, 3.6, 3.7 | 7 | 15% | 2 |
| 7. Access & Entitlement | 3.10 | (4, 7) | â€” | 2 |
| 8. Technical Architecture | 5.2, 5.5 | 8 | 15% | 3 |
| 9. API Specification | 5.3 | 9 | 15% | 3 |
| 10. Database Design | 5.4 | 9 | 15% | 3 |
| 11. Security | 5.7 | 10 | 15% | 3 |
| 12. Notification & Communication | 3.9 | â€” | â€” | 2 |
| 13. Testing Plan | 5.8 | 11 | 15% | 4 |
| 14. Task Breakdown | 6.1, 6.2 | 12 | 10% | 4 |
| 15. Timeline & Estimation | 6.4 | 12 | 10% | 4 |
| 16. Risks & Mitigation | 6.5, 5.6 | 10 | â€” | 4 |
| *(Lampiran)* Refund & Dispute | 3.8 | â€” | â€” | 2 |

---

## 4. Tahapan Kerja

```mermaid
flowchart LR
  F0["Fase 0: Persiapan"] --> F1["Fase 1: Study & Analyze"]
  F1 --> F2["Fase 2: Product Lifecycle Design"]
  F2 --> F3["Fase 3: Technical Design"]
  F3 --> F4["Fase 4: Plan, Testing & Tasks"]
  F4 --> F5["Fase 5: Dokumen & Slide"]
  F5 --> F6["Fase 6: Review & Finalisasi"]
  F6 --> F7["Fase 7: Implementasi (setelah approval)"]
```

Setiap fase punya **Gate**: daftar periksa yang harus Reza setujui sebelum lanjut ke fase berikutnya. Semua keputusan dicatat di **Decision Log** (Bagian 5).

---

### Fase 0 â€” Persiapan & Setup

**Tujuan**: semua bahan dan akses siap sebelum mulai analisis.

| Aktivitas | Siapa |
|---|---|
| Daftar akun Midtrans dan pastikan bisa masuk ke **Sandbox** di MAP (Merchant Administration Portal) | Reza |
| Catat Merchant ID, Client Key, dan Server Key **Sandbox**. Jangan kirim key ke chat dan jangan commit ke Git | Reza |
| Cek metode pembayaran yang aktif di Sandbox (QRIS, VA, GoPay) | Reza + AI |
| Buat folder kerja `docs/tugas-pkl/payment-gateway/` | AI |
| Konfirmasi tenggat presentasi dan link GitHub Project | Reza |

**Gate 0**: akun Sandbox aktif Â· tenggat diketahui Â· folder kerja tersedia.

---

### Fase 1 â€” Study & Analyze (Step 1â€“2 mentor)

**Tujuan**: memahami dokumentasi Midtrans terbaru dan kondisi nyata kode Masjid Archive.

1. **Ringkasan Studi Midtrans** (`01-study-notes.md`): Snap, Access Keys, Create Transaction, Snap Token, HTTP Notification, Transaction Status, Sandbox testing, dan Subscription API. Bagian Subscription API hanya untuk memperkuat alasan **tidak** memakainya.
   - Setiap poin dicek ke link resmi di Bagian 7, lalu dicatat tanggal pengecekannya.
2. **Analisis Aplikasi** (`02-app-analysis.md`), dibuktikan langsung dari kode:
   - Arsitektur saat ini: Next.js 16 App Router, API routes, Prisma schema, auth/RBAC, `proxy.ts`, deployment di Vercel.
   - Titik sentuh pembayaran: endpoint ekstraksi AI (untuk kuota), fitur Pro (ekspor tahunan, kas Tunai vs Bank, auto-kategorisasi), halaman staf.
   - Daftar fitur aktual â†’ dipetakan ke Starter vs Pro.
   - Kebutuhan pembayaran (Section 4.1 panduan).

**Gate 1**: Reza bisa menjelaskan alur Snap + Webhook dengan kata-katanya sendiri Â· daftar titik sentuh di kode disepakati.

---

### Fase 2 â€” Product Payment Lifecycle Design (Part A / Step 3)

**Tujuan**: memutuskan aturan bisnis langganan. Ini bagian yang paling sering ditanyakan mentor.

| Diskusi | Output | Section |
|---|---|---|
| 2.1 Payment Model (One-time / Subscription / Recurring / Manual Renewal) | Payment Model Decision | 2 |
| 2.2 Matriks fitur Starter vs Pro + entitlement | Access & Entitlement Spec | 7 |
| 2.3 Minimal 3 conversion trigger (trigger, tampilan, value, CTA, tujuan) | User Conversion Flow | 3 |
| 2.4 Semua entry point (lokasi, kondisi, aksi, paket, tujuan) | Entry Point Mapping | 4 |
| 2.5 Checkout dari sisi pengguna + penanganan pending/gagal | Checkout & Payment Flow | 5 |
| 2.6 Status internal (Starter / Active / Past Due / Cancelled / Expired), grace period, renewal, reaktivasi | Subscription Lifecycle Diagram | 6 |
| 2.7 Skenario gagal perpanjang Aâ€“D | Failure & Recovery Spec | 6 |
| 2.8 Ganti paket (Bulanan â†” Tahunan), prorata atau tidak | Plan Change Flow | 6 |
| 2.9 Refund & dispute (manual oleh Admin) | Refund Spec | Lampiran |
| 2.10 Matriks notifikasi & channel (in-app dulu, email opsional) | Notification Matrix | 12 |

**Gate 2**: semua keputusan bisnis tercatat di Decision Log dan disetujui Reza.

---

### Fase 3 â€” Technical Design (Part B / Step 3)

**Tujuan**: mengubah aturan bisnis menjadi desain teknis yang aman.

| Diskusi | Output | Section |
|---|---|---|
| 3.1 Diagram arsitektur (Browser â†” Next.js API â†” Midtrans â†” DB) | Architecture Diagram | 8 |
| 3.2 Sequence diagram: checkout, webhook, sync status, expiry | Sequence Diagrams | 5, 8 |
| 3.3 Mode Snap (Popup vs Redirect) beserta alasannya | Keputusan Snap | 5 |
| 3.4 Skema Prisma: `Subscription`, `BillingOrder`, `PaymentEvent` + relasi ke `User` | Database Design | 10 |
| 3.5 Spesifikasi endpoint: method, auth, request, response, validasi, error, status code | API Specification | 9 |
| 3.6 Mekanisme expiry tanpa cron berbayar (cek saat akses vs Vercel Cron) | Keputusan expiry | 6, 8 |
| 3.7 Security: env var, signature SHA512, idempotency, validasi nominal, kepemilikan, audit trail, HTTPS | Security Spec | 11 |
| 3.8 Tabel error handling (12 skenario dari 5.6) | Error Handling | 11, 16 |
| 3.9 Konfigurasi environment: Sandbox vs Production, Notification URL, cara uji webhook di lokal | Env & Deployment | 8, 11 |

**Gate 3**: diagram dan skema disetujui Â· tidak ada konflik dengan tabel `Transaction` kas Â· semua endpoint punya aturan auth.

---

### Fase 4 â€” Plan: Testing, Tasks, Timeline, Risiko (Step 4)

| Diskusi | Output | Section |
|---|---|---|
| 4.1 Skenario uji Sandbox (minimal 11 skenario yang relevan + skenario expiry) beserta cara simulasinya | Testing Plan | 13 |
| 4.2 Task `PAY-01â€¦PAY-xx` lengkap dengan 9 atribut wajib, maksimal 1 hari per task | Task Breakdown | 14 |
| 4.3 Urutan dependency + estimasi jam + target tanggal | Timeline | 15 |
| 4.4 Minimal 5 risiko (teknis, produk, keamanan, operasional) | Risk Register | 16 |

**Gate 4**: total estimasi masuk akal dibanding tenggat Â· semua task bisa dilacak ke Section dokumen.

---

### Fase 5 â€” Penyusunan Dokumen & Slide

| Aktivitas | Output |
|---|---|
| Gabungkan output Fase 1â€“4 menjadi satu dokumen 16 Section | `Midtrans-Payment-Gateway-Implementation-Plan.md`, opsional diekspor ke DOCX/PDF |
| Isi template 12 slide (tanpa mengubah gaya template), termasuk kotak **"Alasan keputusan"** di setiap slide | `Presentasi_Payment_Gateway_Masjid_Archive.pptx` |
| Render pratinjau slide â†’ cek teks tidak terpotong atau bertumpuk | Gambar pratinjau |
| Cek konsistensi angka: harga, kuota, status, nama endpoint/tabel sama di dokumen, slide, dan Market Sizing | Checklist konsistensi |

**Gate 5**: Reza sudah membaca semuanya Â· tidak ada angka yang berbeda antar dokumen.

---

### Fase 6 â€” Review, Latihan Presentasi & Finalisasi (Step 5â€“6)

| Aktivitas | Output |
|---|---|
| Naskah bicara per slide (10â€“15 menit) | `speaker-notes.md` |
| Simulasi Q&A: AI berperan sebagai mentor dan memberi pertanyaan kritis | Daftar Q&A + jawaban |
| Presentasi ke mentor â†’ catat feedback | Catatan review |
| Revisi dokumen & slide sesuai feedback | Versi final |
| Buat GitHub Issues dari task yang disetujui â†’ masukkan ke GitHub Project | Board siap |

**Gate 6**: **approval mentor** âœ…

---

### Fase 7 â€” Implementasi (baru dimulai setelah approval)

Dikerjakan **satu issue dalam satu waktu** sesuai pola kerja Masjid Archive. Setiap issue melewati: kode â†’ `tsc` + lint + test suite baru (misalnya `npm run test:payment`) â†’ uji di Sandbox â†’ Reza review manual â†’ commit/push â†’ issue dipindah ke Done. Rinciannya mengikuti hasil Fase 4.

---

## 5. Decision Log (Diisi Selama Diskusi)

| ID | Pertanyaan | Usulan Awal (AI) | Keputusan Final | Fase |
|---|---|---|---|---|
| D-01 | Model pembayaran | Subscription + Manual Renewal via Snap | â€” | 2 |
| D-02 | Fitur yang dikunci di Starter | Kuota AI 4/bln; fitur Pro tertentu dikunci; portal publik selalu gratis | â€” | 2 |
| D-03 | Periode trial | Tidak ada trial (Starter sudah gratis) | â€” | 2 |
| D-04 | Grace period setelah masa habis | 3â€“7 hari dengan status Past Due | â€” | 2 |
| D-05 | Data saat Expired | Data arsip tetap aman & bisa dibaca; hanya fitur Pro yang dikunci | â€” | 2 |
| D-06 | Ganti Bulanan â†’ Tahunan | Berlaku setelah periode berjalan habis, tanpa prorata | â€” | 2 |
| D-07 | Refund | Manual oleh Admin via MAP, dicatat di sistem | â€” | 2 |
| D-08 | Channel notifikasi | Banner in-app dulu; email ditandai "Could" | â€” | 2 |
| D-09 | Mode Snap | Popup (`snap.pay`) | â€” | 3 |
| D-10 | Nama tabel | `Subscription`, `BillingOrder`, `PaymentEvent` | â€” | 3 |
| D-11 | Mekanisme expiry | Status dihitung saat akses + Vercel Cron harian (opsional) | â€” | 3 |
| D-12 | Uji webhook di lokal | Tunnel (ngrok/cloudflared) atau Vercel Preview | â€” | 3 |
| D-13 | Siapa yang boleh checkout | `ADMIN` & `BENDAHARA` | â€” | 3 |

---

## 6. Aturan Kerja Kita

1. **Satu fase per sesi diskusi**. Tidak lompat fase sebelum Gate disetujui.
2. **Setiap keputusan wajib punya alasan**, ditulis dalam bahasa yang Reza pahami (untuk kotak "Alasan keputusan" dan Q&A).
3. **Bukti dari kode**, bukan dari ingatan. Arsitektur dan titik sentuh selalu dicek langsung ke repo.
4. **Fakta Midtrans dicek ke dokumentasi resmi terbaru**. Kalau ragu, ditandai "perlu verifikasi".
5. **Rahasia tidak pernah keluar**: tidak ada key di chat, di Git, atau di slide.
6. **Tidak ada perubahan kode aplikasi** selama Fase 0â€“6. Semua output fase planning ada di `docs/tugas-pkl/payment-gateway/`.
7. **Konsisten dengan Market Sizing**. Kalau ada angka yang berubah, PPTX Market Sizing ikut diperbarui.

---

## 7. Struktur File Output

```
docs/tugas-pkl/payment-gateway/
â”œâ”€â”€ 00-roadmap.md                  # dokumen ini
â”œâ”€â”€ 01-study-notes.md              # Fase 1
â”œâ”€â”€ 02-app-analysis.md             # Fase 1
â”œâ”€â”€ 03-product-lifecycle.md        # Fase 2 (Section 2â€“7, 12, refund)
â”œâ”€â”€ 04-technical-design.md         # Fase 3 (Section 8â€“11)
â”œâ”€â”€ 05-plan-testing-tasks.md       # Fase 4 (Section 13â€“16)
â”œâ”€â”€ diagrams/                      # mermaid / puml (lifecycle, arsitektur, sequence)
â”œâ”€â”€ Midtrans-Payment-Gateway-Implementation-Plan.md   # Fase 5 (gabungan final)
â”œâ”€â”€ Presentasi_Payment_Gateway_Masjid_Archive.pptx    # Fase 5
â””â”€â”€ speaker-notes.md               # Fase 6
```

---

## 8. Referensi Resmi (Dicek Ulang Saat Fase 1)

| Topik | Link |
|---|---|
| Dokumentasi utama | https://docs.midtrans.com/ |
| Snap overview | https://docs.midtrans.com/docs/snap |
| Snap integration guide | https://docs.midtrans.com/docs/snap-snap-integration-guide |
| Access keys | https://docs.midtrans.com/docs/access-keys |
| Backend integration | https://docs.midtrans.com/reference/backend-integration |
| Transaction status cycle | https://docs.midtrans.com/docs/transaction-status-cycle |
| HTTP notification / webhooks | https://docs.midtrans.com/docs/https-notification-webhooks |
| Payment notification | https://docs.midtrans.com/reference/http-notification |
| Snap advanced features | https://docs.midtrans.com/docs/snap-advanced-feature |
| Create / Get / Update subscription | https://docs.midtrans.com/reference/create-subscription Â· /get-subscription Â· /update-subscription |
| Payment methods | https://docs.midtrans.com/docs/which-payment-methods-do-midtrans-currently-support |

---

## 9. Risiko Proses Pengerjaan Tugas

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Lingkup melebar (multi-tenant, donasi) | Tenggat terlewat | Baseline B-1 dikunci; ide baru dicatat sebagai "Not Now" |
| Dokumen dan slide tidak konsisten | Kehilangan nilai | Checklist konsistensi di Fase 5 |
| Reza tidak bisa menjelaskan alasan saat Q&A | Penilaian rendah | Setiap keputusan dibahas bersama + simulasi Q&A di Fase 6 |
| Fitur Midtrans berubah atau belum aktif di akun | Rencana tidak bisa dijalankan | Verifikasi dokumentasi + cek MAP Sandbox di Fase 0â€“1 |
| Webhook sulit diuji dari localhost | Testing tertunda | Tunnel atau Vercel Preview (D-12) |

---

## 10. Pertanyaan Terbuka untuk Reza

1. **Kapan jadwal presentasi ke mentor?** Jawabannya menentukan kecepatan per fase.
2. Apakah **akun Midtrans Sandbox** sudah ada?
3. Apakah **GitHub Project** sudah dibuat oleh mentor (template) atau kita buat sendiri di repo `masjid-archive`?

