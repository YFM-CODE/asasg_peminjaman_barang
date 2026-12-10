<div align="center">

# Sistem Peminjaman & Inventaris Barang Lab RPL

**Aplikasi Manajemen Inventaris, Barcode Code 128 Per Unit, Foto & Detail Barang, Peminjaman, Pengembalian & Sistem Denda**  
*Laboratorium Rekayasa Perangkat Lunak · SMK PGRI 2 Ponorogo*

![PHP](https://img.shields.io/badge/PHP-8.2%2B-777BB4?style=for-the-badge&logo=php&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=0f172a)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL%20%2F%20MariaDB-InnoDB-4479A1?style=for-the-badge&logo=mysql&logoColor=white)
![Status](https://img.shields.io/badge/3%20Role%20RBAC-Active-16A34A?style=for-the-badge)
![Created](https://img.shields.io/badge/Created-07%20Des%202026-0F172A?style=for-the-badge)
![Updated](https://img.shields.io/badge/Updated-09%20Des%202026-673DE6?style=for-the-badge)

> **Dibuat:** 7 Desember 2026 · **Terakhir Diperbarui:** 9 Desember 2026 (14:01 WIB)

[Teknologi](#teknologi-utama) · [Struktur Proyek](#struktur-proyek) · [Fitur Per Role](#fitur-lengkap-3-role-rbac) · [Skema Database](#skema-database-db_peminjaman_barang) · [Endpoint API](#ringkasan-endpoint-api) · [Cara Menjalankan](#cara-menjalankan-di-lokal-windows) · [Riwayat Pembaruan](#riwayat-pembaruan)

</div>

---

Dibangun dengan arsitektur terpisah (*decoupled*): **REST API Backend PHP 8 OOP (Clean Architecture)** + **Frontend React, TypeScript & Vite** di atas database **MySQL / MariaDB** dengan proteksi hak akses **3 Role (Admin, Petugas, Peminjam)**.

---

## Teknologi Utama

| Layer | Teknologi |
| --- | --- |
| **Database** | MySQL / MariaDB (`InnoDB`, `utf8mb4_general_ci`) — 7 Tabel, 2 View, 2 Function, 4 Stored Procedure, 5 Trigger |
| **Backend API** | PHP 8.5+ Native OOP (Auto-Wiring DI Container, `UserRole` Enum RBAC, Repository–Interface, Handler, FormRequest, MySQLi Prepared Statements) |
| **Frontend UI** | React 19, TypeScript (strict), Vite 6 (`React.lazy` code-splitting), React Router 7, Lucide Icons, Custom SaaS CSS |
| **Barcode & Scanner** | `jsbarcode` (Code 128 SVG) & `@zxing/browser` (Kamera + dukungan USB Keyboard-Wedge Scanner) |
| **Export Laporan & Backup** | Generator `.xlsx` (ZipArchive OpenXML), `.pdf` (PDF 1.4 biner murni), & **Backup `.sql` lengkap** langsung dari panel Admin |

---

## Struktur Proyek

```text
asasg_xiirpl2_peminjaman_barang/
├── database/
│   └── db_peminjaman_barang.sql        # Skema lengkap, data sampel, Function, SP, Trigger, View
├── backend/
│   ├── .env.example                    # Template konfigurasi environment
│   ├── config/app.php                  # Konfigurasi aplikasi, database, session, rate limit
│   ├── core/                           # Container DI, Router (RBAC UserRole), Request, FormRequest, Database, Model, Auth, Session, SecurityHeaders, RateLimiter, Excel, Pdf, Code128
│   ├── app/
│   │   ├── Enums/UserRole.php          # Enum role: admin, petugas, peminjam
│   │   ├── Contracts/                  # Interface kontrak (*Interface)
│   │   ├── Models/                     # Definisi tabel, $fillable, $hidden, dan relasi
│   │   ├── Repositories/               # Akses data berbasis Prepared Statements
│   │   ├── Filters/                    # Pencarian (termasuk barcode unit), filter multi-nilai, rentang tanggal, sorting aman
│   │   ├── Handlers/                   # Logika bisnis, upload foto barang, kebijakan denda kerusakan, & orkestrasi ekspor
│   │   ├── Exports/                    # BarangExport & LaporanPeminjamanExport (dengan Total Periode)
│   │   ├── Providers/                  # AppServiceProvider (binding Interface -> Repository)
│   │   └── Http/
│   │       ├── Controllers/            # REST API Controllers (termasuk BackupController, PetugasController, PeminjamController)
│   │       ├── Middleware/             # ThrottleMiddleware, AuthMiddleware, RoleMiddleware
│   │       └── Requests/               # Validasi input deklaratif (FormRequest)
│   ├── routes/api.php                  # Definisi seluruh rute API deklaratif berbasis UserRole
│   ├── public/
│   │   ├── index.php                   # Front controller & PSR-4 autoloader
│   │   └── uploads/barang/             # Direktori penyimpanan foto barang inventaris
│   └── tests/CoreSmokeTest.php         # Pengujian unit inti via CLI
└── frontend/
    ├── index.html                      # Entry HTML + Google Fonts non-blocking
    ├── public/images/                  # Ilustrasi welcome-lab-hero.svg
    ├── vite.config.ts                  # Proxy /api & /uploads -> http://127.0.0.1:8000, allowedHosts (ngrok), manualChunks
    └── src/
        ├── App.tsx                     # SPA Router dengan React.lazy code-splitting & RoleRoute guard
        ├── types/                      # Definisi tipe TypeScript API
        ├── utils/                      # sound.ts (beep scanner) & barcodeDownload.ts (stiker PNG satuan)
        ├── services/api.ts             # Klien HTTP API (adminApi, petugasApi, peminjamApi) berbasis HttpOnly cookie
        ├── context/                    # AuthContext & ToastContext
        ├── layouts/                    # AuthenticatedLayout (sidebar fixed, drawer responsif)
        ├── components/
        │   ├── ui/                     # Button, Input, Modal, DataTable, Pagination bernomor, BarcodeSvg, BarangThumb, BarangDetailView
        │   └── admin/                  # ReceiptModal, BarcodeLabelModal, BarcodeScannerModal, BarangUnitsModal, ReturnFinePolicyBox
        └── pages/
            ├── WelcomePage.tsx         # Halaman beranda publik bergaya SaaS
            ├── LoginPage.tsx
            ├── admin/                  # Dashboard, Users, Categories, Items, ItemDetail, Transactions, Returns, Fines, ActivityLogs
            ├── petugas/                # PetugasDashboard, PetugasInventory, PetugasItemDetail, PetugasLoans, PetugasFines
            └── peminjam/               # PeminjamDashboard, PeminjamCatalog, PeminjamItemDetail, PeminjamHistory
```

---

## Fitur Lengkap 3 Role (RBAC)

### 0. Halaman Publik, Autentikasi & Keamanan
- **Halaman Welcome (`/`):** Tampilan *landing page* publik dengan ilustrasi Lab RPL, ringkasan fitur 3 role, dan FAQ interaktif.
- **Autentikasi Berlapis:** Login berbasis session cookie (`HttpOnly`, `SameSite=Lax`, auto `Secure` untuk HTTPS/ngrok, regenerasi Session ID, *User-Agent fingerprinting*).
- **Dual-Verify Password:** Verifikasi hash `SHA2` data sampel SQL dengan migrasi otomatis ke `bcrypt` saat login pertama.
- **Proteksi Keamanan:** *Rate limiting* login & throttling API (`429 Too Many Requests`), *Prepared Statements*, validasi MIME asli (`finfo`) untuk upload foto barang (JPG/PNG/WebP maks 2 MB), sanitasi input, serta proteksi *Spreadsheet Formula Injection* pada ekspor Excel.

### 1. Role Admin (`/admin`)
- **Dashboard Admin:** Ringkasan pengguna aktif, stok tersedia vs total aset, peminjaman aktif/menunggu/terlambat, total denda terkumpul, daftar keterlambatan aktif, serta log aktivitas terbaru.
- **Manajemen Pengguna (`users`):** CRUD lengkap (`admin`, `petugas`, `peminjam`), filter role & status, tombol **Toggle Aktif/Nonaktif 1 klik**, proteksi hapus akun sendiri, serta penanganan `DELETE RESTRICT`.
- **Manajemen Kategori (`kategori`):** CRUD kategori barang beserta ringkasan jumlah jenis barang dan total stok.
- **Master Barang, Foto & Unit Barcode (`barang`, `barang_unit`):**
  - CRUD barang dengan **auto-generate kode urut (`gap-reuse`)** serta **upload/ganti/hapus foto barang**.
  - Setiap stok unit otomatis memiliki **kode & barcode Code 128 unik** (`BRG-001-01` s.d. `BRG-001-10`).
  - **Halaman Detail Barang (`/admin/barang/:id`):** Foto penuh, info barang, statistik stok, daftar seluruh unit barcode (klik unit untuk fokus 1 barcode + tombol **Unduh PNG** satuan), riwayat peminjaman + Total Denda, serta tombol *Kelola Unit* & *Cetak Label*.
  - **Cek Barcode Cepat (`F2`)** lewat Scanner USB maupun Kamera (native `BarcodeDetector` + ZXing `CODE_128` terfokus ke kotak bidik tengah), pencarian tabel hingga level kode unit (`BRG-004-01`), **Cetak Label Stiker A4** (dengan pemilih per barang), **Unduh PDF Stiker Grid 3 Kolom**, **Unduh Stiker PNG Satuan**, serta ekspor **Excel (`.xlsx`) / PDF (`.pdf`)**.
- **Peminjaman, Laporan Periode & Struk (`peminjaman`):** CRUD peminjaman (maks **3 peminjaman aktif**), **Setujui** (`FOR UPDATE`), **Tolak** dengan alasan, filter tanggal/tombol cepat **Hari Ini**, ringkasan **Total Denda Periode**, **Cetak Ulang Struk (Thermal / A5)** & **Unduh PDF Struk (vektor Code 128)**, serta export **Excel & PDF** lengkap dengan baris `TOTAL PERIODE`.
- **Pengembalian (`pengembalian`):** CRUD pengembalian dengan **kalkulator denda live** (`Rp2.000/hari/unit`), opsi **Denda Kerusakan** vs **Tidak Didenda (Fasilitas Sekolah)** saat barang kembali rusak ringan/berat, KPI strip **Total Denda**, filter tanggal **Hari Ini**, serta trigger `trg_pengembalian_ai` untuk pemulihan stok otomatis.
- **Sistem Denda & Pelunasan:** Ringkasan KPI, **Rekap Denda per Peminjam**, pelunasan 1 klik, penyesuaian nominal/catatan (termasuk tombol cepat **Bebaskan Denda Fasilitas Sekolah**), dan status pelunasan pada struk.
- **Log Aktivitas, Backup & Restore `.sql`:** Audit trail gabungan trigger SQL + aksi operasional, tombol **Unduh Backup .sql** lengkap (struktur, data, view, function, stored procedure, trigger), serta tombol **Restore .sql** dengan modal konfirmasi keamanan (`RESTORE`).

### 2. Role Petugas (`/petugas`)
- **Dashboard Loket:** Pantau pengajuan menunggu, peminjaman aktif, keterlambatan, dan ringkasan denda.
- **Loket Transaksi & Serah-Terima (`/petugas/transaksi`):** Setujui/Tolak pengajuan, proses pengembalian + kalkulator denda live, cetak struk & **Unduh PDF**, filter tanggal / **Hari Ini**, ringkasan **Total Denda Periode**, serta export laporan **Excel & PDF**.
- **Loket Denda (`/petugas/denda`):** Pantau tagihan denda siswa dan catat pelunasan denda.
- **Cek Stok, Scan & Detail Barang (`/petugas/barang` & `/petugas/barang/:id`):** Cek stok *read-only*, scan barcode USB/Kamera (`F2`), lihat detail foto & seluruh unit barcode + riwayat peminjaman, serta export inventaris **Excel & PDF**.

### 3. Role Peminjam (`/peminjam`)
- **Dashboard Saya:** Info kuota pinjaman aktif (`maks 3`), status tunggakan denda, dan status kelayakan pinjam.
- **Katalog & Detail Alat (`/peminjam/katalog` & `/peminjam/katalog/:id`):** Lihat daftar alat beserta foto thumbnail, buka halaman detail alat (foto, keterangan, stok, dan daftar unit barcode *read-only*), serta ajukan peminjaman mandiri.
  - **Aturan Blokir Sampai Lunas:** Peminjam yang masih memiliki denda `belum_lunas` otomatis **diblokir** dari pengajuan pinjaman baru hingga denda dilunasi.
- **Riwayat, Denda & Laporan Pribadi (`/peminjam/riwayat`):** Isolasi data ketat anti-IDOR per akun sesi, filter status & tanggal (**Hari Ini**), **Total Denda Periode**, batalkan pengajuan `menunggu`, cetak bukti struk pribadi (Thermal / A5 / **Unduh PDF**), dan export laporan pribadi **Excel & PDF**.

---

## Skema Database (`db_peminjaman_barang`)

Database terdiri dari **7 tabel fisik (`BASE TABLE`)** dan **2 `VIEW`** (`v_inventaris_barang`, `v_laporan_peminjaman`), dilengkapi **2 Function** (`fn_hitung_denda`, `fn_pinjam_aktif`), **4 Stored Procedure** (`sp_ajukan_peminjaman`, `sp_setujui_peminjaman`, `sp_tolak_peminjaman`, `sp_proses_pengembalian`), dan **5 Trigger** (`trg_alat_bu_cek_stok`, `trg_peminjaman_ai_log`, `trg_peminjaman_au_log`, `trg_pengembalian_ai`, `trg_barang_bi_barcode`).

```mermaid
erDiagram
    kategori ||--o{ barang : "memiliki (id_kategori)"
    barang ||--o{ barang_unit : "memiliki unit (id_barang)"
    users ||--o{ peminjaman : "mengajukan (id_user)"
    users |o--o{ peminjaman : "menyetujui (id_petugas)"
    barang ||--o{ peminjaman : "dipinjam (id_barang)"
    peminjaman ||--o| pengembalian : "dikembalikan (id_peminjaman)"
    users ||--o{ pengembalian : "menerima (id_petugas)"
    users |o--o{ log_aktivitas : "tercatat (id_user)"

    users {
        INT id_user PK
        VARCHAR(100) nama_lengkap
        VARCHAR(50) username UK
        VARCHAR(255) password
        ENUM role
        VARCHAR(15) no_telp
        ENUM status
        TIMESTAMP created_at
    }

    kategori {
        INT id_kategori PK
        VARCHAR(50) nama_kategori UK
        VARCHAR(255) deskripsi
    }

    barang {
        INT id_barang PK
        INT id_kategori FK
        VARCHAR(20) kode_barang UK
        VARCHAR(30) barcode UK
        VARCHAR(100) nama_barang
        INT stok
        ENUM kondisi
        VARCHAR(255) keterangan
        VARCHAR(255) gambar
    }

    barang_unit {
        INT id_unit PK
        INT id_barang FK
        VARCHAR(35) kode_unit UK
        VARCHAR(40) barcode_unit UK
        ENUM kondisi
        ENUM status
        TIMESTAMP created_at
    }

    peminjaman {
        INT id_peminjaman PK
        INT id_user FK
        INT id_barang FK
        INT id_petugas FK
        INT jumlah
        DATETIME tgl_pengajuan
        DATE tgl_pinjam
        DATE tgl_kembali_rencana
        ENUM status
        VARCHAR(255) catatan
    }

    pengembalian {
        INT id_pengembalian PK
        INT id_peminjaman FK,UK
        INT id_petugas FK
        DATE tgl_kembali
        ENUM kondisi_kembali
        INT hari_terlambat
        DECIMAL denda
        ENUM status_denda
        DATETIME tgl_bayar_denda
        VARCHAR(255) catatan
    }

    log_aktivitas {
        INT id_log PK
        INT id_user FK
        VARCHAR(100) aktivitas
        TEXT keterangan
        TIMESTAMP waktu
    }
```

---

## Ringkasan Endpoint API

Semua endpoint berikut menggunakan prefix `/api` dan dikawal `UserRole` RBAC di `backend/routes/api.php`.

| Modul | Endpoint |
| --- | --- |
| **Health & Auth** | `GET /api/health`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| **Dashboard** | `GET /api/dashboard` (admin), `GET /api/petugas/dashboard` (petugas/admin), `GET /api/peminjam/dashboard` (peminjam) |
| **Users** | `GET/POST /api/users`, `GET/PUT/DELETE /api/users/{id}` |
| **Kategori** | `GET/POST /api/kategori`, `PUT/DELETE /api/kategori/{id}` |
| **Barang, Foto & Unit** | `GET/POST /api/barang`, `GET/PUT/DELETE /api/barang/{id}`, `GET /api/barang/next-code`, `GET /api/barang/lookup?code=...`, `GET /api/barang/{id}/units`, `GET /api/barang/{id}/riwayat`, `DELETE /api/barang/units/{idUnit}`, `POST/DELETE /api/barang/{id}/gambar`, `GET /api/barang/labels/pdf`, `GET /api/barang/export/{excel\|pdf}` |
| **Transaksi & Struk** | `GET/POST /api/transaksi`, `PUT/DELETE /api/transaksi/{id}`, `POST /api/transaksi/{id}/approve`, `POST /api/transaksi/{id}/reject`, `GET /api/transaksi/{id}/struk`, `GET /api/transaksi/{id}/struk/pdf`, `GET /api/transaksi/export/{excel\|pdf}` |
| **Pengembalian & Denda** | `GET/POST /api/pengembalian`, `PUT/DELETE /api/pengembalian/{id}`, `GET /api/denda/summary`, `POST /api/denda/{id}/bayar` |
| **Portal Peminjam** | `GET/POST /api/peminjam/peminjaman`, `DELETE /api/peminjam/peminjaman/{id}`, `GET /api/peminjam/peminjaman/{id}/struk`, `GET /api/peminjam/peminjaman/{id}/struk/pdf`, `GET /api/peminjam/peminjaman/export/{excel\|pdf}`, `GET /api/peminjam/denda` |
| **Log, Backup & Restore** | `GET /api/log-aktivitas`, `GET /api/backup/sql`, `POST /api/backup/restore` |

---

## Cara Menjalankan di Lokal (Windows)

### Prasyarat
- **PHP 8.2+** (dengan ekstensi `mysqli`, `zip`, `mbstring`, `openssl`, `fileinfo`)
- **MySQL / MariaDB** (XAMPP atau Laragon)
- **Node.js 20+** & `npm`

### 1. Import Database
Jalankan layanan MySQL/MariaDB di XAMPP/Laragon, lalu import file `database/db_peminjaman_barang.sql` melalui phpMyAdmin, HeidiSQL, atau CLI MySQL.

### 2. Konfigurasi & Jalankan Backend PHP (Terminal 1)
```powershell
cd d:\project_percontohan\asasg_xiirpl2_peminjaman_barang
Copy-Item backend\.env.example backend\.env
php -S 127.0.0.1:8000 -t backend/public
```
*(Sesuaikan `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD` di `backend/.env` jika berbeda dari default XAMPP/Laragon.)*

### 3. Jalankan Frontend React + Vite (Terminal 2)
```powershell
cd d:\project_percontohan\asasg_xiirpl2_peminjaman_barang\frontend
npm install
npm run dev -- --port 5173
```

### 4. Menjalankan via `ngrok` (Opsional / Demo Online)
Untuk akses cepat dan ringan lewat internet menggunakan **ngrok**:
```powershell
# Build produksi terlebih dahulu
cd d:\project_percontohan\asasg_xiirpl2_peminjaman_barang\frontend
npm run build
npm run preview -- --port 5173 --host
```
Lalu di terminal baru jalankan:
```powershell
ngrok http 5173
```
*(Pastikan server backend PHP di port `8000` tetap berjalan; Vite akan mem-proxy `/api` dan `/uploads` secara otomatis.)*

### 5. Akses Aplikasi & Akun Sampel
Buka **`http://localhost:5173`** di browser.

| Role | Username | Password | Catatan Uji |
| --- | --- | --- | --- |
| **Admin** | `admin` | `admin123` | Akses penuh semua modul, user, barang, denda, log, backup `.sql` |
| **Petugas** | `petugas1` | `petugas123` | Loket persetujuan, pengembalian, denda, cetak struk & laporan |
| **Peminjam** | `siswa1` | `siswa123` | Pengajuan mandiri, katalog & detail alat, riwayat & laporan pribadi |
| **Peminjam (Tunggakan)** | `siswa2` | `siswa123` | Memiliki sampel denda `belum_lunas` untuk menguji aturan blokir pinjaman |

---

## Pengujian & Build

```powershell
# Uji unit inti backend PHP
php backend/tests/CoreSmokeTest.php

# Type-check & build produksi frontend
cd frontend
npm run build
```

---

## Riwayat Pembaruan

| Tanggal | Ringkasan Perubahan |
| --- | --- |
| **7 Des 2026** | Inisialisasi proyek, skema database `db_peminjaman_barang` (tabel, view, function, stored procedure, trigger, `barang_unit`), API & UI Role Admin, serta dokumentasi awal `README.md`. |
| **9 Des 2026** | Penambahan Role **Petugas** & **Peminjam** (RBAC & anti-IDOR), halaman **Welcome**, **Upload Foto & Detail Barang** per role, **Laporan Periode & Total Denda** (Excel/PDF), **Pagination bernomor**, *code-splitting* Vite (`ngrok`-ready), **Restore `.sql`**, **PDF Struk & Stiker Barcode vektor Code 128**, **Unduh Stiker PNG satuan**, optimasi **Scanner Kamera terfokus** + filter kode unit (`BRG-004-01`), serta **Kebijakan Denda Kerusakan / Fasilitas Sekolah**. |
