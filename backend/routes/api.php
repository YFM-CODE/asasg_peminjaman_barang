<?php
/**
 * Rute API Backend PHP (Gaya Deklaratif RBAC dengan Enum UserRole)
 * backend/routes/api.php
 */

use App\Enums\UserRole;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\BackupController;
use App\Http\Controllers\BarangController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\KategoriController;
use App\Http\Controllers\LogAktivitasController;
use App\Http\Controllers\PeminjamController;
use App\Http\Controllers\PengembalianController;
use App\Http\Controllers\PetugasController;
use App\Http\Controllers\TransaksiController;
use App\Http\Controllers\UserController;
use App\Http\Middleware\AuthMiddleware;
use App\Http\Middleware\ThrottleMiddleware;
use Core\Api;
use Core\Response;
use Core\Router;

return static function (Router $router): void {
    $router->group(['prefix' => '/api', 'middleware' => [ThrottleMiddleware::class]], static function (Router $r): void {
        // 1. Health & Autentikasi
        $r->get('/health', static function (): void {
            Api::response(['status' => 'healthy', 'timestamp' => date('c')], 'Service ready.', Response::HTTP_OK);
        });
        $r->post('/auth/login', [AuthController::class, 'login']);
        $r->post('/auth/logout', [AuthController::class, 'logout'], [AuthMiddleware::class]);
        $r->get('/auth/me', [AuthController::class, 'me'], [AuthMiddleware::class]);

        // 2. Dashboard per Role
        $r->get('/dashboard', [DashboardController::class, 'index'], [UserRole::ADMIN]);
        $r->get('/petugas/dashboard', [PetugasController::class, 'dashboard'], [UserRole::PETUGAS, UserRole::ADMIN]);
        $r->get('/peminjam/dashboard', [PeminjamController::class, 'dashboard'], [UserRole::PEMINJAM]);

        // 3. Manajemen Pengguna & Hak Akses (HANYA ADMIN)
        $r->get('/users', [UserController::class, 'index'], [UserRole::ADMIN]);
        $r->get('/users/{id}', [UserController::class, 'show'], [UserRole::ADMIN]);
        $r->post('/users', [UserController::class, 'store'], [UserRole::ADMIN]);
        $r->put('/users/{id}', [UserController::class, 'update'], [UserRole::ADMIN]);
        $r->delete('/users/{id}', [UserController::class, 'destroy'], [UserRole::ADMIN]);

        // 4. Master Kategori (Lihat: Semua Role, Ubah/Hapus: HANYA ADMIN)
        $r->get('/kategori', [KategoriController::class, 'index'], [UserRole::ADMIN, UserRole::PETUGAS, UserRole::PEMINJAM]);
        $r->post('/kategori', [KategoriController::class, 'store'], [UserRole::ADMIN]);
        $r->put('/kategori/{id}', [KategoriController::class, 'update'], [UserRole::ADMIN]);
        $r->delete('/kategori/{id}', [KategoriController::class, 'destroy'], [UserRole::ADMIN]);

        // 5. Master Barang, Unit Barcode & Export (Lihat: Semua Role, Lookup/Unit: Admin & Petugas, CRUD/Export: HANYA ADMIN)
        $r->get('/barang/next-code', [BarangController::class, 'nextCode'], [UserRole::ADMIN]);
        $r->get('/barang/lookup', [BarangController::class, 'lookup'], [UserRole::ADMIN, UserRole::PETUGAS]);
        $r->get('/barang/export/excel', [BarangController::class, 'exportExcel'], [UserRole::ADMIN, UserRole::PETUGAS]);
        $r->get('/barang/export/pdf', [BarangController::class, 'exportPdf'], [UserRole::ADMIN, UserRole::PETUGAS]);
        $r->get('/barang/labels/pdf', [BarangController::class, 'labelsPdf'], [UserRole::ADMIN]);
        $r->delete('/barang/units/{idUnit}', [BarangController::class, 'destroyUnit'], [UserRole::ADMIN]);
        $r->get('/barang', [BarangController::class, 'index'], [UserRole::ADMIN, UserRole::PETUGAS, UserRole::PEMINJAM]);
        $r->get('/barang/{id}/units', [BarangController::class, 'units'], [UserRole::ADMIN, UserRole::PETUGAS, UserRole::PEMINJAM]);
        $r->get('/barang/{id}/riwayat', [BarangController::class, 'riwayat'], [UserRole::ADMIN, UserRole::PETUGAS]);
        $r->post('/barang/{id}/gambar', [BarangController::class, 'uploadGambar'], [UserRole::ADMIN]);
        $r->delete('/barang/{id}/gambar', [BarangController::class, 'deleteGambar'], [UserRole::ADMIN]);
        $r->get('/barang/{id}', [BarangController::class, 'show'], [UserRole::ADMIN, UserRole::PETUGAS, UserRole::PEMINJAM]);
        $r->post('/barang', [BarangController::class, 'store'], [UserRole::ADMIN]);
        $r->put('/barang/{id}', [BarangController::class, 'update'], [UserRole::ADMIN]);
        $r->delete('/barang/{id}', [BarangController::class, 'destroy'], [UserRole::ADMIN]);

        // 6. Operasional Peminjaman, Persetujuan, Struk & Export (Admin & Petugas)
        $r->get('/transaksi/export/excel', [TransaksiController::class, 'exportExcel'], [UserRole::ADMIN, UserRole::PETUGAS]);
        $r->get('/transaksi/export/pdf', [TransaksiController::class, 'exportPdf'], [UserRole::ADMIN, UserRole::PETUGAS]);
        $r->get('/transaksi', [TransaksiController::class, 'index'], [UserRole::ADMIN, UserRole::PETUGAS]);
        $r->post('/transaksi', [TransaksiController::class, 'store'], [UserRole::ADMIN]);
        $r->put('/transaksi/{id}', [TransaksiController::class, 'update'], [UserRole::ADMIN]);
        $r->post('/transaksi/{id}/approve', [TransaksiController::class, 'approve'], [UserRole::ADMIN, UserRole::PETUGAS]);
        $r->post('/transaksi/{id}/reject', [TransaksiController::class, 'reject'], [UserRole::ADMIN, UserRole::PETUGAS]);
        $r->delete('/transaksi/{id}', [TransaksiController::class, 'destroy'], [UserRole::ADMIN]);
        $r->get('/transaksi/{id}/struk/pdf', [TransaksiController::class, 'strukPdf'], [UserRole::ADMIN, UserRole::PETUGAS]);
        $r->get('/transaksi/{id}/struk', [TransaksiController::class, 'struk'], [UserRole::ADMIN, UserRole::PETUGAS]);

        // 7. Operasional Pengembalian & Sistem Denda (Proses/Bayar: Admin & Petugas, Ubah/Hapus: HANYA ADMIN)
        $r->get('/pengembalian', [PengembalianController::class, 'index'], [UserRole::ADMIN, UserRole::PETUGAS]);
        $r->post('/pengembalian', [PengembalianController::class, 'store'], [UserRole::ADMIN, UserRole::PETUGAS]);
        $r->put('/pengembalian/{id}', [PengembalianController::class, 'update'], [UserRole::ADMIN]);
        $r->delete('/pengembalian/{id}', [PengembalianController::class, 'destroy'], [UserRole::ADMIN]);
        $r->get('/denda/summary', [PengembalianController::class, 'dendaSummary'], [UserRole::ADMIN, UserRole::PETUGAS]);
        $r->post('/denda/{id}/bayar', [PengembalianController::class, 'payDenda'], [UserRole::ADMIN, UserRole::PETUGAS]);

        // 8. Portal Peminjam (Isolasi Ketat Anti-IDOR per id_user Sesi)
        $r->get('/peminjam/peminjaman/export/excel', [PeminjamController::class, 'exportExcel'], [UserRole::PEMINJAM]);
        $r->get('/peminjam/peminjaman/export/pdf', [PeminjamController::class, 'exportPdf'], [UserRole::PEMINJAM]);
        $r->get('/peminjam/peminjaman', [PeminjamController::class, 'index'], [UserRole::PEMINJAM]);
        $r->post('/peminjam/peminjaman', [PeminjamController::class, 'store'], [UserRole::PEMINJAM]);
        $r->delete('/peminjam/peminjaman/{id}', [PeminjamController::class, 'destroy'], [UserRole::PEMINJAM]);
        $r->get('/peminjam/peminjaman/{id}/struk/pdf', [PeminjamController::class, 'strukPdf'], [UserRole::PEMINJAM]);
        $r->get('/peminjam/peminjaman/{id}/struk', [PeminjamController::class, 'struk'], [UserRole::PEMINJAM]);
        $r->get('/peminjam/denda', [PeminjamController::class, 'denda'], [UserRole::PEMINJAM]);

        // 9. Audit Log Aktivitas & Backup/Restore SQL (HANYA ADMIN)
        $r->get('/log-aktivitas', [LogAktivitasController::class, 'index'], [UserRole::ADMIN]);
        $r->get('/backup/sql', [BackupController::class, 'downloadSql'], [UserRole::ADMIN]);
        $r->post('/backup/restore', [BackupController::class, 'restoreSql'], [UserRole::ADMIN]);
    });
};
