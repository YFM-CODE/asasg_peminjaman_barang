<?php
namespace App\Http\Controllers;

use App\Contracts\BarangInterface;
use App\Contracts\KategoriInterface;
use App\Contracts\PeminjamanInterface;
use App\Contracts\PengembalianInterface;
use App\Filters\BarangFilter;
use App\Filters\PeminjamanFilter;
use App\Filters\PengembalianFilter;
use App\Handlers\BarangHandler;
use App\Handlers\DashboardHandler;
use App\Handlers\TransaksiHandler;
use App\Http\Requests\PayDendaRequest;
use App\Http\Requests\RejectPeminjamanRequest;
use App\Http\Requests\StorePengembalianRequest;
use Core\Api;
use Core\Database;
use Core\DatabaseException;
use Core\Request;
use Core\Response;

final class PetugasController
{
    public function __construct(
        private readonly DashboardHandler $dashboardHandler,
        private readonly TransaksiHandler $transaksiHandler,
        private readonly BarangHandler $barangHandler,
        private readonly PeminjamanInterface $peminjamanInterface,
        private readonly PengembalianInterface $pengembalianInterface,
        private readonly BarangInterface $barangInterface,
        private readonly KategoriInterface $kategoriInterface,
        private readonly Database $db
    ) {
    }

    public function dashboard(): void
    {
        $overview = $this->dashboardHandler->getAdminOverview();
        $dendaSummary = $this->pengembalianInterface->getDendaSummary();
        $overview['denda_summary'] = $dendaSummary;
        Api::response($overview, 'Ringkasan dashboard petugas berhasil dimuat.', Response::HTTP_OK);
    }

    public function barangIndex(Request $request): void
    {
        $result = $this->barangInterface->paginate(new BarangFilter($request));
        Api::response($result['items'], 'Daftar stok barang berhasil dimuat.', Response::HTTP_OK, $result['meta']);
    }

    public function kategoriAll(): void
    {
        $items = $this->kategoriInterface->all();
        Api::response($items, 'Daftar kategori berhasil dimuat.', Response::HTTP_OK);
    }

    public function barangLookup(Request $request): void
    {
        $code = trim((string) $request->query('code', ''));
        if ($code === '') {
            Api::error('Kode barang atau barcode wajib diisi.', Response::HTTP_BAD_REQUEST);
        }

        $barang = $this->barangHandler->lookupByCode($code);
        Api::response($barang, 'Barang ditemukan.', Response::HTTP_OK);
    }

    public function barangUnits(int $id): void
    {
        $units = $this->barangHandler->getUnits($id);
        Api::response($units, 'Daftar unit barcode berhasil dimuat.', Response::HTTP_OK);
    }

    public function transaksiIndex(Request $request): void
    {
        $result = $this->peminjamanInterface->paginateLaporan(new PeminjamanFilter($request));
        Api::response($result['items'], 'Daftar transaksi peminjaman berhasil dimuat.', Response::HTTP_OK, $result['meta']);
    }

    public function approve(int $id): void
    {
        $this->db->beginTransaction();
        try {
            $item = $this->transaksiHandler->approvePeminjaman($id);
            $this->db->commit();
            Api::response($item, 'Peminjaman berhasil disetujui dan stok barang berkurang.', Response::HTTP_OK);
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function reject(int $id, RejectPeminjamanRequest $request): void
    {
        $this->db->beginTransaction();
        try {
            $validated = $request->validated();
            $item = $this->transaksiHandler->rejectPeminjaman($id, $validated['catatan'] ?? null);
            $this->db->commit();
            Api::response($item, 'Peminjaman berhasil ditolak.', Response::HTTP_OK);
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function struk(int $id): void
    {
        $detail = $this->transaksiHandler->getStrukDetail($id);
        Api::response($detail, 'Data struk transaksi berhasil dimuat.', Response::HTTP_OK);
    }

    public function pengembalianIndex(Request $request): void
    {
        $result = $this->pengembalianInterface->paginate(new PengembalianFilter($request));
        Api::response($result['items'], 'Daftar pengembalian berhasil dimuat.', Response::HTTP_OK, $result['meta']);
    }

    public function pengembalianStore(StorePengembalianRequest $request): void
    {
        $this->db->beginTransaction();
        try {
            $item = $this->transaksiHandler->createPengembalian($request->validated());
            $this->db->commit();
            Api::response($item, 'Pengembalian berhasil diproses dan stok barang bertambah.', Response::HTTP_CREATED);
        } catch (DatabaseException $e) {
            $this->db->rollBack();
            if ($e->isDuplicateEntry()) {
                Api::error('Peminjaman ini sudah pernah dikembalikan.', Response::HTTP_CONFLICT);
            }
            throw $e;
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function dendaSummary(): void
    {
        $summary = $this->pengembalianInterface->getDendaSummary();
        Api::response($summary, 'Ringkasan denda berhasil dimuat.', Response::HTTP_OK);
    }

    public function payDenda(int $id, PayDendaRequest $request): void
    {
        $this->db->beginTransaction();
        try {
            $item = $this->transaksiHandler->payDenda($id, $request->validated());
            $this->db->commit();
            Api::response($item, 'Status pembayaran denda berhasil diperbarui.', Response::HTTP_OK);
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }
}
