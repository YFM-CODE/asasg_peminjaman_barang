<div align="center">

# Sistem Peminjaman & Inventaris Barang Lab RPL

**Aplikasi Manajemen Inventaris, Barcode Code 128 Per Unit, Peminjaman, Pengembalian & Sistem Denda**  
*Laboratorium Rekayasa Perangkat Lunak · SMK PGRI 2 Ponorogo*

![PHP](https://img.shields.io/badge/PHP-8.2%2B-777BB4?style=for-the-badge&logo=php&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=0f172a)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL%20%2F%20MariaDB-InnoDB-4479A1?style=for-the-badge&logo=mysql&logoColor=white)
![Status](https://img.shields.io/badge/Role%20Admin-Ready-16A34A?style=for-the-badge)

[Teknologi](#teknologi-utama) · [Struktur Proyek](#struktur-proyek) · [Fitur Admin](#fitur-role-admin) · [Skema Database](#skema-database-db_peminjaman_barang) · [Endpoint API](#ringkasan-endpoint-api) · [Cara Menjalankan](#cara-menjalankan-di-lokal-windows)

</div>

---

Dibangun dengan arsitektur terpisah (*decoupled*): **REST API Backend PHP 8 OOP (Clean Architecture)** + **Frontend React, TypeScript & Vite** di atas database **MySQL / MariaDB**.

---

## Teknologi Utama

| Layer | Teknologi |
| --- | --- |
| **Database** | MySQL / MariaDB (`InnoDB`, `utf8mb4_general_ci`) — Tables, Views, Functions, Stored Procedures, Triggers |
| **Backend API** | PHP 8.5+ Native OOP (Auto-Wiring DI Container, Repository–Interface, Handler, FormRequest, MySQLi Prepared Statements) |
| **Frontend UI** | React 19, TypeScript (strict), Vite 6, React Router 7, Lucide Icons |
| **Barcode & Scanner** | `jsbarcode` (Code 128 SVG) & `@zxing/browser` (Kamera + dukungan USB Keyboard-Wedge Scanner) |
| **Export Laporan** | Generator `.xlsx` (ZipArchive OpenXML) & `.pdf` (PDF 1.4 biner murni tanpa dependensi eksternal) |

---

## Struktur Proyek

```text
asasg_xiirpl2_peminjaman_barang/
├── database/
│   └── db_peminjaman_barang.sql        # Skema lengkap, data sampel, Function, SP, Trigger, View
├── backend/
│   ├── .env.example                    # Template konfigurasi environment
│   ├── config/app.php                  # Konfigurasi aplikasi, database, session, rate limit
│   ├── core/                           # Container DI, Router, Request, FormRequest, Database, Model, Auth, Session, RateLimiter, Excel, Pdf
│   ├── app/
│   │   ├── Contracts/                  # Interface kontrak (*Interface)
│   │   ├── Models/                     # Definisi tabel, $fillable, $hidden, dan relasi
│   │   ├── Repositories/               # Akses data berbasis Prepared Statements
│   │   ├── Filters/                    # Pencarian, filter multi-nilai, rentang tanggal, sorting aman
│   │   ├── Handlers/                   # Logika bisnis & orkestrasi ekspor
│   │   ├── Exports/                    # Definisi kolom & pemetaan baris ekspor
│   │   ├── Providers/                  # AppServiceProvider (binding Interface -> Repository)
│   │   └── Http/
│   │       ├── Controllers/            # REST API Controllers
│   │       ├── Middleware/             # ThrottleMiddleware, AuthMiddleware, RoleMiddleware
│   │       └── Requests/               # Validasi input deklaratif (FormRequest)
│   ├── routes/api.php                  # Definisi seluruh rute API
│   ├── public/index.php                # Front controller & PSR-4 autoloader
│   └── tests/CoreSmokeTest.php         # Pengujian unit inti via CLI
└── frontend/
    ├── vite.config.ts                  # Proxy /api -> http://127.0.0.1:8000
    └── src/
        ├── types/                      # Definisi tipe TypeScript API
        ├── services/api.ts             # Klien HTTP API berbasis fetch + HttpOnly cookie
        ├── context/                    # AuthContext & ToastContext
        ├── layouts/                    # GuestLayout & AuthenticatedLayout (status bar live + shortcut bar)
        ├── components/
        │   ├── ui/                     # Komponen UI reusable (Button, Input, Modal, DataTable, Pagination, BarcodeSvg, dll.)
        │   └── admin/                  # ReceiptModal, BarcodeLabelModal, BarcodeScannerModal, BarangUnitsModal
        └── pages/
            ├── LoginPage.tsx
            └── admin/                  # Dashboard, Users, Categories, Items, Transactions, Returns, Fines, ActivityLogs
```

---

## Fitur Role Admin

1. **Autentikasi & Keamanan**
   - Login berbasis session cookie (`HttpOnly`, `SameSite=Lax`, regenerasi Session ID, *User-Agent fingerprinting*).
   - Mendukung verifikasi hash `SHA2` data sampel SQL dengan migrasi otomatis ke `bcrypt` saat login pertama.
   - Proteksi *rate limiting* login & throttling API (`429 Too Many Requests`), *Prepared Statements*, sanitasi input berbahaya, dan proteksi *Spreadsheet Formula Injection* pada ekspor Excel.
2. **Dashboard Admin**
   - Ringkasan jumlah pengguna aktif, stok tersedia vs total aset, peminjaman aktif/menunggu/terlambat, total denda terkumpul, daftar keterlambatan aktif, serta aktivitas terbaru.
3. **Manajemen User (`users`)**
   - CRUD lengkap (`admin`, `petugas`, `peminjam`), filter role & status, tombol **Toggle Aktif/Nonaktif 1 klik**, proteksi tidak bisa menghapus/menonaktifkan akun sendiri, serta penanganan `DELETE RESTRICT`.
4. **Manajemen Kategori (`kategori`)**
   - CRUD kategori barang beserta ringkasan jumlah jenis barang dan total stok, dengan proteksi `DELETE RESTRICT`.
5. **Inventaris Barang & Unit Barcode (`barang` & `barang_unit`)**
   - CRUD barang dengan **auto-generate kode barang urut** dan *gap-reuse* (mengisi kembali nomor yang kosong akibat penghapusan).
   - Setiap stok unit otomatis memiliki **kode & barcode Code 128 unik** (`BRG-001-01` s.d. `BRG-001-10`).
   - **Cek Barcode Cepat (`F2`)** menggunakan Scanner USB maupun Kamera browser untuk melacak barang induk dan unit spesifik.
   - **Cetak Label Barcode** seluruh unit unik serta ekspor **Excel (`.xlsx`)** dan **PDF (`.pdf`)**.
6. **Peminjaman & Cetak Struk (`peminjaman`)**
   - CRUD peminjaman (validasi maksimal **3 peminjaman aktif** per peminjam), aksi **Setujui** (pengurangan stok atomik `FOR UPDATE`), **Tolak** (dengan alasan), proses pengembalian cepat, **Cetak Ulang Struk**, serta ekspor Excel & PDF.
7. **Pengembalian (`pengembalian`)**
   - CRUD pengembalian dengan **kalkulator denda live** (`Rp2.000 / hari / unit`). Penyimpanan pengembalian memicu trigger `trg_pengembalian_ai` untuk menambah stok dan mengubah status peminjaman menjadi `dikembalikan`.
8. **Sistem Denda & Pelunasan**
   - Ringkasan KPI (*Belum Lunas*, *Sudah Lunas*, *Estimasi Berjalan*, *Total Denda*), **Rekap Denda per Peminjam**, pelunasan 1 klik, penyesuaian nominal/catatan denda, dan status pelunasan pada struk.
9. **Log Aktivitas (`log_aktivitas`)**
   - Audit trail read-only yang menggabungkan pencatatan otomatis dari trigger SQL (`trg_peminjaman_ai_log`, `trg_peminjaman_au_log`) dan aktivitas operasional Admin.
10. **Antarmuka Backoffice Operasional & Shortcut Keyboard**
    - Bar status koneksi backend & jam real-time, tabel *high-density* responsif, notifikasi toast, serta shortcut **`F2`** (fokus cari/scan), **`F4`** (tambah data), dan **`Esc`** (tutup dialog).

---

## Skema Database (`db_peminjaman_barang`)

Database terdiri dari **7 tabel fisik (`BASE TABLE`)** dan **2 `VIEW`** (`v_inventaris_barang`, `v_laporan_peminjaman`), dilengkapi Function (`fn_hitung_denda`, `fn_pinjam_aktif`), Stored Procedure (`sp_ajukan_peminjaman`, `sp_setujui_peminjaman`, `sp_tolak_peminjaman`, `sp_proses_pengembalian`), dan Trigger (`trg_alat_bu_cek_stok`, `trg_peminjaman_ai_log`, `trg_peminjaman_au_log`, `trg_pengembalian_ai`, `trg_barang_bi_barcode`).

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

| Modul | Endpoint |
| --- | --- |
| **Health & Auth** | `GET /api/health`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| **Dashboard** | `GET /api/admin/dashboard` |
| **Users** | `GET/POST /api/admin/users`, `GET/PUT/DELETE /api/admin/users/{id}` |
| **Kategori** | `GET/POST /api/admin/kategori`, `PUT/DELETE /api/admin/kategori/{id}` |
| **Barang & Unit** | `GET/POST /api/admin/barang`, `GET/PUT/DELETE /api/admin/barang/{id}`, `GET /api/admin/barang/next-code`, `GET /api/admin/barang/lookup?code=...`, `GET /api/admin/barang/{id}/units`, `DELETE /api/admin/barang/units/{idUnit}`, `GET /api/admin/barang/export/{excel\|pdf}` |
| **Peminjaman & Struk** | `GET/POST /api/admin/transaksi`, `PUT/DELETE /api/admin/transaksi/{id}`, `POST /api/admin/transaksi/{id}/approve`, `POST /api/admin/transaksi/{id}/reject`, `GET /api/admin/transaksi/{id}/struk`, `GET /api/admin/transaksi/export/{excel\|pdf}` |
| **Pengembalian & Denda** | `GET/POST /api/admin/pengembalian`, `PUT/DELETE /api/admin/pengembalian/{id}`, `GET /api/admin/denda/summary`, `POST /api/admin/denda/{id}/bayar` |
| **Log Aktivitas** | `GET /api/admin/log-aktivitas` |

---

## Cara Menjalankan di Lokal (Windows)

### Prasyarat
- **PHP 8.2+** (dengan ekstensi `mysqli`, `zip`, `mbstring`, `openssl`)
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

### 4. Akses Aplikasi & Akun Sampel
Buka **`http://localhost:5173`** di browser.

| Role | Username | Password |
| --- | --- | --- |
| **Admin** | `admin` | `admin123` |
| **Petugas** | `petugas1` | `petugas123` |
| **Peminjam** | `siswa1` | `siswa123` |
| **Peminjam** | `siswa2` | `siswa123` |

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

## Roadmap Pengembangan Berikutnya
- [ ] Modul **Role Petugas** (loket persetujuan peminjaman, scan serah-terima unit, pengembalian & cetak struk operasional)
- [ ] Modul **Role Peminjam** (katalog barang tersedia, pengajuan peminjaman mandiri, riwayat & status denda pribadi)
