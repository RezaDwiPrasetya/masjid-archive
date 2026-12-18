# 01. Ringkasan Studi Dokumentasi Resmi Midtrans

> **Diverifikasi pada**: 9 Desember 2026  
> **Sumber**: Dokumentasi resmi Midtrans (`https://docs.midtrans.com/`) & pengecekan langsung akun Sandbox MAP **Masjid-Archive**  
> **Tujuan**: Menjadi landasan teknis Fase 2–5 agar setiap keputusan di *Implementation Plan* dan sesi Q&A berdasar pada fakta resmi Midtrans.

---

## 1. Peran Midtrans & Pendekatan Integrasi (Snap)

- **Peran**:
  - **Masjid Archive** = *Merchant* (penjual layanan langganan Pro DKM).
  - **Midtrans** = *Payment Provider* (memproses transaksi & notifikasi).
  - **Pengurus DKM (`ADMIN` / `BENDAHARA`)** = *Customer* (pembayar).
- **Pendekatan Default — Midtrans Snap**:
  - Menyediakan antarmuka checkout siap pakai (*Popup* `snap.pay(token)`, *Embedded*, *Redirect* via `redirect_url`, atau *WebView*).
  - Kita tidak perlu membuat UI input nomor kartu/QRIS/VA sendiri dan tidak pernah menyentuh data sensitif kartu.
- **4 Langkah Inti Snap**:
  1. **Backend** membuat order di DB lokal → memanggil Midtrans Snap API untuk meminta `token` (Snap Token).
  2. **Frontend** memanggil `window.snap.pay(token)` menggunakan `Client Key` (script `snap.js`).
  3. **Customer** memilih metode bayar (mis. QRIS / Virtual Account) dan menyelesaikan pembayaran.
  4. **Midtrans** mengirim **HTTP Notification (Webhook)** ke endpoint backend kita untuk mengabarkan status final transaksi.

---

## 2. Kredensial & Environment (Sandbox vs Production)

| Kredensial | Fungsi | Lokasi Pemakaian | Aturan Keamanan |
|---|---|---|---|
| **Merchant ID** | Identitas akun merchant | Konfigurasi MAP / referensi | Boleh di konfigurasi server |
| **Client Key** | Memuat `snap.js` di browser | Frontend (`NEXT_PUBLIC_MIDTRANS_CLIENT_KEY`) | Aman di publik, tetap pisahkan Sandbox vs Production |
| **Server Key** | Otorisasi request API backend (`Basic Auth`) & verifikasi webhook | **Backend only** (`MIDTRANS_SERVER_KEY`) | **DILARANG** bocor ke frontend (`NEXT_PUBLIC_*`) atau di-commit ke Git |

### Perbedaan Endpoint Sandbox vs Production

| Komponen | Sandbox (Development & Testing) | Production (Live) |
|---|---|---|
| **Snap Create Transaction API** | `https://app.sandbox.midtrans.com/snap/v1/transactions` | `https://app.midtrans.com/snap/v1/transactions` |
| **Core Status API (Cek Status)** | `https://api.sandbox.midtrans.com/v2/{order_id}/status` | `https://api.midtrans.com/v2/{order_id}/status` |
| **Snap JS Script** | `https://app.sandbox.midtrans.com/snap/snap.js` | `https://app.midtrans.com/snap/snap.js` |
| **Uang / Pembayaran** | Simulasi gratis via Midtrans Simulator | Uang riil |

> **Pencegahan salah environment**: Gunakan flag `MIDTRANS_IS_PRODUCTION="false"` di lokal/preview. Environment variable Production hanya dipasang di Vercel Production environment setelah proses approval & verifikasi MAP selesai.

---

## 3. Create Transaction & Snap Token

- **Method & Header**:
  - `POST` ke endpoint Snap Transactions.
  - `Authorization: Basic base64(MIDTRANS_SERVER_KEY + ":")`
  - `Content-Type: application/json`, `Accept: application/json`
- **Field Utama Request**:
  - `transaction_details`: `order_id` (unik, dibuat backend) dan `gross_amount` (integer Rupiah, **dihitung backend** dari katalog paket, bukan dari input browser).
  - `item_details`: rincian paket (mis. `PRO_MONTHLY` — `Paket Pro DKM Masjid Archive (Bulanan)`, `price: 49000`, `quantity: 1`).
  - `customer_details`: nama & email pengurus DKM yang sedang login (`session.user.name`, `session.user.email`).
  - `enabled_payments` *(opsional tapi penting)*: membatasi channel pembayaran yang muncul di Snap.
- **Response (`201 Created`)**:
  - `token`: dipakai frontend untuk `window.snap.pay(token)`.
  - `redirect_url`: tautan alternatif jika ingin mode redirect atau fallback.

---

## 4. Metode Pembayaran Aktif di Akun Sandbox Masjid-Archive

Berdasarkan pengecekan langsung di MAP Sandbox (**Masjid-Archive**, 9 Des 2026), metode yang aktif secara default meliputi:
- **QRIS & E-Wallet**: GoPay / GoPay Later, ShopeePay / SPayLater, Dana, Other QRIS.
- **Bank Transfer / Virtual Account**: BCA, Mandiri, BNI, dan +5 bank lainnya.
- **Lainnya**: Card Payment (Visa/Mastercard/JCB), Google Pay, Alfamart, Indomaret, Akulaku, Kredivo.

> **Catatan Konteks DKM Masjid (Nilai Tambah untuk Presentasi)**:  
> Karena target pengguna adalah **DKM Masjid**, pembayaran berunsur kredit berbunga/paylater (`akulaku`, `kredivo`, `gopay_later`, `spaylater`) sebaiknya **dinonaktifkan** melalui `enabled_payments` atau pengaturan Snap Checkout. Channel yang diprioritaskan untuk DKM adalah **QRIS, Virtual Account Bank (termasuk BSI/BRI/BCA/Mandiri/BNI), dan E-Wallet non-paylater (GoPay/ShopeePay/Dana)**.

---

## 5. HTTP Notification (Webhook) & Keamanan

- **Mengapa Webhook wajib?**  
  Callback frontend (`onSuccess` pada `snap.pay`) bisa dimanipulasi di browser atau gagal terpanggil jika user menutup tab/kehilangan sinyal. **Satu-satunya bukti sah** pembayaran berhasil adalah **Webhook dari server Midtrans** (atau hasil *Status Inquiry* langsung dari backend ke Midtrans Core API).
- **Verifikasi `signature_key` (SHA-512)**:
  ```text
  expectedSignature = SHA512(order_id + status_code + gross_amount + MIDTRANS_SERVER_KEY)
  ```
  *(Catatan: periksa pula pengaturan Signature Secret Key di MAP apabila akun memakai key terpisah; nilai `gross_amount` pada payload webhook berbentuk string desimal seperti `"49000.00"` — wajib memakai string mentah dari payload saat menghitung hash, lalu membandingkan nilai numeriknya dengan `BillingOrder.grossAmount` di DB).*
- **Idempotency (Anti Proses Ganda)**:
  - Midtrans dapat mengirim ulang webhook yang sama jika jaringan melambat atau server lambat membalas `200 OK`.
  - Backend wajib mengecek status order di DB (atau menyimpan `eventKey` unik di tabel `PaymentEvent`): jika order sudah `PAID` / `SETTLEMENT`, jangan memperpanjang masa aktif langganan untuk kedua kalinya — cukup kembalikan HTTP `200 OK`.
- **Respons Cepat**: Selalu kembalikan HTTP `200 OK` setelah validasi & pembaruan DB selesai agar Midtrans tidak melakukan retry terus-menerus.

---

## 6. Siklus Status Transaksi Midtrans (`transaction_status`)

| Status Midtrans | Arti | Tindakan Aplikasi Masjid Archive |
|---|---|---|
| `pending` | Menunggu pembayaran (mis. VA/QRIS belum dibayar) | Simpan status `PENDING`. **Belum** mengaktifkan Paket Pro. |
| `settlement` | Dana telah diterima & lunas | Validasi nominal & idempotency → tandai order `PAID` → aktifkan/perpanjang Paket Pro. |
| `capture` | Otorisasi kartu berhasil | Cek `fraud_status`: jika `accept` → aktifkan Pro; jika `challenge` → tahan (`PENDING_REVIEW`); jika `deny` → gagal. |
| `deny` | Pembayaran ditolak bank/FDS | Tandai order `FAILED`. Tidak mengubah paket aktif. |
| `cancel` | Transaksi dibatalkan | Tandai order `CANCELLED`. |
| `expire` | Batas waktu pembayaran habis | Tandai order `EXPIRED`. User dapat membuat checkout baru. |
| `refund` / `partial_refund` | Dana dikembalikan melalui MAP/API | Catat status `REFUNDED` dan evaluasi pencabutan akses sesuai kebijakan admin. |

---

## 7. Evaluasi Midtrans Subscription API (Alasan Memilih Manual Renewal)

Berdasarkan dokumentasi resmi `POST /v1/subscriptions` (diverifikasi 9 Des 2026):
- **Payment type yang didukung**: **hanya `credit_card`** (membutuhkan *saved token* / 1-click tokenization) dan **`gopay`** (membutuhkan GoPay Tokenization `account_id`).
- **Persyaratan tambahan**: memerlukan aktivasi fitur recurring/tokenization khusus oleh tim Midtrans.
- **Kesimpulan untuk Masjid Archive**:
  - Pengurus DKM Masjid di Indonesia umumnya mengelola kas melalui **rekening bank masjid (BSI/BRI/Mandiri/BCA)** atau **QRIS**, dan hampir tidak pernah menggunakan kartu kredit atas nama masjid.
  - Oleh karena itu, **Midtrans Subscription API tidak cocok** sebagai mekanisme utama.
  - Pendekatan terbaik adalah **Model Subscription (Bulanan Rp49.000 / Tahunan Rp490.000) dengan Manual Renewal melalui Midtrans Snap**, didukung pengingat perpanjangan di aplikasi dan *grace period* (`PAST_DUE`).
