<?php

declare(strict_types=1);

use App\Http\Controllers\AuthController;
use App\Http\Controllers\BarangController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\KategoriController;
use App\Http\Controllers\LogAktivitasController;
use App\Http\Controllers\PengembalianController;
use App\Http\Controllers\TransaksiController;
use App\Http\Controllers\UserController;
use App\Http\Middleware\AuthMiddleware;
use App\Http\Middleware\RoleMiddleware;
use App\Http\Middleware\ThrottleMiddleware;
use Core\Api;
use Core\Response;
use Core\Router;

return static function (Router $router): void {
    $router->group(['prefix' => '/api', 'middleware' => [ThrottleMiddleware::class]], static function (Router $r): void {
        $r->get('/health', static function (): void {
            Api::response(['status' => 'healthy', 'timestamp' => date('c')], 'Service ready.', Response::HTTP_OK);
        });

        // Auth routes
        $r->post('/auth/login', [AuthController::class, 'login']);
        $r->post('/auth/logout', [AuthController::class, 'logout'], [AuthMiddleware::class]);
        $r->get('/auth/me', [AuthController::class, 'me'], [AuthMiddleware::class]);

        // Role Admin routes
        $r->group([
            'prefix' => '/admin',
            'middleware' => [AuthMiddleware::class, RoleMiddleware::class . ':admin'],
        ], static function (Router $admin): void {
            $admin->get('/dashboard', [DashboardController::class, 'index']);

            // Users
            $admin->get('/users', [UserController::class, 'index']);
            $admin->get('/users/{id}', [UserController::class, 'show']);
            $admin->post('/users', [UserController::class, 'store']);
            $admin->put('/users/{id}', [UserController::class, 'update']);
            $admin->delete('/users/{id}', [UserController::class, 'destroy']);

            // Kategori
            $admin->get('/kategori', [KategoriController::class, 'index']);
            $admin->post('/kategori', [KategoriController::class, 'store']);
            $admin->put('/kategori/{id}', [KategoriController::class, 'update']);
            $admin->delete('/kategori/{id}', [KategoriController::class, 'destroy']);

            // Barang, Unit Barcode & Export
            $admin->get('/barang/next-code', [BarangController::class, 'nextCode']);
            $admin->get('/barang/lookup', [BarangController::class, 'lookup']);
            $admin->get('/barang/export/excel', [BarangController::class, 'exportExcel']);
            $admin->get('/barang/export/pdf', [BarangController::class, 'exportPdf']);
            $admin->delete('/barang/units/{idUnit}', [BarangController::class, 'destroyUnit']);
            $admin->get('/barang', [BarangController::class, 'index']);
            $admin->get('/barang/{id}/units', [BarangController::class, 'units']);
            $admin->get('/barang/{id}', [BarangController::class, 'show']);
            $admin->post('/barang', [BarangController::class, 'store']);
            $admin->put('/barang/{id}', [BarangController::class, 'update']);
            $admin->delete('/barang/{id}', [BarangController::class, 'destroy']);

            // Laporan Transaksi, CRUD Peminjaman, & Cetak Ulang Struk (Opsi B)
            $admin->get('/transaksi/export/excel', [TransaksiController::class, 'exportExcel']);
            $admin->get('/transaksi/export/pdf', [TransaksiController::class, 'exportPdf']);
            $admin->get('/transaksi', [TransaksiController::class, 'index']);
            $admin->post('/transaksi', [TransaksiController::class, 'store']);
            $admin->put('/transaksi/{id}', [TransaksiController::class, 'update']);
            $admin->post('/transaksi/{id}/approve', [TransaksiController::class, 'approve']);
            $admin->post('/transaksi/{id}/reject', [TransaksiController::class, 'reject']);
            $admin->delete('/transaksi/{id}', [TransaksiController::class, 'destroy']);
            $admin->get('/transaksi/{id}/struk', [TransaksiController::class, 'struk']);

            // CRUD Pengembalian
            $admin->get('/pengembalian', [PengembalianController::class, 'index']);
            $admin->post('/pengembalian', [PengembalianController::class, 'store']);
            $admin->put('/pengembalian/{id}', [PengembalianController::class, 'update']);
            $admin->delete('/pengembalian/{id}', [PengembalianController::class, 'destroy']);

            // Sistem Denda
            $admin->get('/denda/summary', [PengembalianController::class, 'dendaSummary']);
            $admin->post('/denda/{id}/bayar', [PengembalianController::class, 'payDenda']);

            // Log Aktivitas
            $admin->get('/log-aktivitas', [LogAktivitasController::class, 'index']);
        });
    });
};
