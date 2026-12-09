<?php
namespace App\Http\Controllers;

use App\Contracts\PeminjamanInterface;
use App\Exports\StrukExport;
use App\Filters\PeminjamanFilter;
use App\Handlers\TransaksiHandler;
use App\Http\Requests\RejectPeminjamanRequest;
use App\Http\Requests\StorePeminjamanRequest;
use App\Http\Requests\UpdatePeminjamanRequest;
use Core\Api;
use Core\Database;
use Core\Pdf;
use Core\Request;
use Core\Response;

final class TransaksiController
{
    public function __construct(
        private readonly PeminjamanInterface $peminjamanInterface,
        private readonly TransaksiHandler $handler,
        private readonly Database $db
    ) {
    }

    public function index(Request $request): void
    {
        $result = $this->peminjamanInterface->paginateLaporan(new PeminjamanFilter($request));
        Api::response($result['items'], 'Laporan transaksi peminjaman berhasil dimuat.', Response::HTTP_OK, $result['meta']);
    }

    public function store(StorePeminjamanRequest $request): void
    {
        $this->db->beginTransaction();
        try {
            $item = $this->handler->createPeminjaman($request->validated());
            $this->db->commit();
            Api::response($item, 'Pengajuan peminjaman berhasil ditambahkan.', Response::HTTP_CREATED);
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function update(int $id, UpdatePeminjamanRequest $request): void
    {
        $this->db->beginTransaction();
        try {
            $item = $this->handler->updatePeminjaman($id, $request->validated());
            $this->db->commit();
            Api::response($item, 'Data peminjaman berhasil diperbarui.', Response::HTTP_OK);
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function approve(int $id): void
    {
        $this->db->beginTransaction();
        try {
            $item = $this->handler->approvePeminjaman($id);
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
            $item = $this->handler->rejectPeminjaman($id, $validated['catatan'] ?? null);
            $this->db->commit();
            Api::response($item, 'Peminjaman berhasil ditolak.', Response::HTTP_OK);
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function destroy(int $id): void
    {
        $this->db->beginTransaction();
        try {
            $this->handler->deletePeminjaman($id);
            $this->db->commit();
            Api::response(null, 'Data peminjaman berhasil dihapus.', Response::HTTP_OK);
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function struk(int $id): void
    {
        $detail = $this->handler->getStrukDetail($id);
        Api::response($detail, 'Data struk transaksi berhasil dimuat.', Response::HTTP_OK);
    }

    public function strukPdf(int $id): void
    {
        $detail = $this->handler->getStrukDetail($id);
        $export = new StrukExport($detail);
        Pdf::download($export, 'struk-transaksi-' . $id . '-' . date('Ymd-His') . '.pdf', $export->title());
    }

    public function exportExcel(Request $request): void
    {
        $this->handler->exportExcel(new PeminjamanFilter($request));
    }

    public function exportPdf(Request $request): void
    {
        $this->handler->exportPdf(new PeminjamanFilter($request));
    }
}
