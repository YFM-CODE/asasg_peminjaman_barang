<?php
namespace App\Http\Controllers;

use App\Contracts\BarangInterface;
use App\Contracts\PeminjamanInterface;
use App\Exports\BarcodeLabelsExport;
use App\Filters\BarangFilter;
use App\Handlers\BarangHandler;
use App\Http\Requests\StoreBarangRequest;
use App\Http\Requests\UpdateBarangRequest;
use Core\Api;
use Core\Database;
use Core\DatabaseException;
use Core\Pdf;
use Core\Request;
use Core\Response;

final class BarangController
{
    public function __construct(
        private readonly BarangInterface $barangInterface,
        private readonly PeminjamanInterface $peminjamanInterface,
        private readonly BarangHandler $handler,
        private readonly Database $db
    ) {
    }

    public function index(Request $request): void
    {
        $result = $this->barangInterface->paginate(new BarangFilter($request));
        Api::response($result['items'], 'Daftar barang berhasil dimuat.', Response::HTTP_OK, $result['meta']);
    }

    public function show(int $id): void
    {
        $barang = $this->barangInterface->findDetail($id);
        if ($barang === null) {
            Api::error('Barang tidak ditemukan.', Response::HTTP_NOT_FOUND);
        }

        Api::response($barang, 'Detail barang berhasil dimuat.', Response::HTTP_OK);
    }

    public function riwayat(int $id): void
    {
        if ($this->barangInterface->find($id) === null) {
            Api::error('Barang tidak ditemukan.', Response::HTTP_NOT_FOUND);
        }

        $riwayat = $this->peminjamanInterface->getRecentByBarang($id);
        Api::response($riwayat, 'Riwayat peminjaman barang berhasil dimuat.', Response::HTTP_OK);
    }

    public function lookup(Request $request): void
    {
        $code = trim((string) $request->query('code', ''));
        if ($code === '') {
            Api::error('Kode barang atau barcode wajib diisi.', Response::HTTP_BAD_REQUEST);
        }

        $barang = $this->handler->lookupByCode($code);
        Api::response($barang, 'Barang ditemukan.', Response::HTTP_OK);
    }

    public function units(int $id): void
    {
        $units = $this->handler->getUnits($id);
        Api::response($units, 'Daftar unit barcode barang berhasil dimuat.', Response::HTTP_OK);
    }

    public function destroyUnit(int $idUnit): void
    {
        $this->db->beginTransaction();
        try {
            $this->handler->deleteUnit($idUnit);
            $this->db->commit();
            Api::response(null, 'Unit barang berhasil dihapus.', Response::HTTP_OK);
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function nextCode(): void
    {
        $code = $this->barangInterface->getNextAvailableCode();
        Api::response(['kode_barang' => $code, 'barcode' => $code], 'Kode barang berikutnya siap.', Response::HTTP_OK);
    }

    public function store(StoreBarangRequest $request): void
    {
        $this->db->beginTransaction();
        try {
            $barang = $this->handler->createBarang($request->validated());
            $this->db->commit();
            Api::response($barang, 'Barang berhasil ditambahkan.', Response::HTTP_CREATED);
        } catch (DatabaseException $e) {
            $this->db->rollBack();
            if ($e->isDuplicateEntry()) {
                Api::error('Kode barang atau barcode sudah terdaftar.', Response::HTTP_CONFLICT);
            }
            if ($e->isForeignKeyRestricted()) {
                Api::error('Kategori barang yang dipilih tidak valid.', Response::HTTP_UNPROCESSABLE_ENTITY);
            }
            throw $e;
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function update(int $id, UpdateBarangRequest $request): void
    {
        $this->db->beginTransaction();
        try {
            $barang = $this->handler->updateBarang($id, $request->validated());
            $this->db->commit();
            Api::response($barang, 'Barang berhasil diperbarui.', Response::HTTP_OK);
        } catch (DatabaseException $e) {
            $this->db->rollBack();
            if ($e->isDuplicateEntry()) {
                Api::error('Kode barang atau barcode sudah digunakan barang lain.', Response::HTTP_CONFLICT);
            }
            if ($e->isForeignKeyRestricted()) {
                Api::error('Kategori barang yang dipilih tidak valid.', Response::HTTP_UNPROCESSABLE_ENTITY);
            }
            throw $e;
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function destroy(int $id): void
    {
        $this->db->beginTransaction();
        try {
            $this->handler->deleteBarang($id);
            $this->db->commit();
            Api::response(null, 'Barang berhasil dihapus.', Response::HTTP_OK);
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function uploadGambar(int $id): void
    {
        $file = $_FILES['gambar'] ?? [];
        $this->db->beginTransaction();
        try {
            $barang = $this->handler->uploadImage($id, is_array($file) ? $file : []);
            $this->db->commit();
            Api::response($barang, 'Foto barang berhasil diunggah.', Response::HTTP_OK);
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function deleteGambar(int $id): void
    {
        $this->db->beginTransaction();
        try {
            $barang = $this->handler->deleteImage($id);
            $this->db->commit();
            Api::response($barang, 'Foto barang berhasil dihapus.', Response::HTTP_OK);
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function exportExcel(Request $request): void
    {
        $this->handler->exportExcel(new BarangFilter($request));
    }

    public function exportPdf(Request $request): void
    {
        $this->handler->exportPdf(new BarangFilter($request));
    }

    public function labelsPdf(Request $request): void
    {
        $rawIds = (string) $request->query('ids', '');
        $ids = array_values(array_filter(array_map('intval', explode(',', $rawIds)), static fn (int $id): bool => $id > 0));

        $rows = [];
        $no = 1;
        foreach ($ids as $idBarang) {
            $barang = $this->barangInterface->find($idBarang);
            if ($barang === null) {
                continue;
            }
            $units = $this->handler->getUnits($idBarang);
            if ($units !== []) {
                foreach ($units as $u) {
                    $rows[] = [
                        'no' => $no++,
                        'barcode_unit' => $u['barcode_unit'] ?: $u['kode_unit'],
                        'kode_barang' => $barang['kode_barang'],
                        'nama_barang' => $barang['nama_barang'],
                        'nama_kategori' => $barang['nama_kategori'],
                        'kondisi' => $u['kondisi'] ?? $barang['kondisi'],
                        'status' => $u['status'] ?? 'tersedia',
                    ];
                }
            } else {
                $rows[] = [
                    'no' => $no++,
                    'barcode_unit' => $barang['barcode'] ?: $barang['kode_barang'],
                    'kode_barang' => $barang['kode_barang'],
                    'nama_barang' => $barang['nama_barang'],
                    'nama_kategori' => $barang['nama_kategori'],
                    'kondisi' => $barang['kondisi'],
                    'status' => 'tersedia',
                ];
            }
        }

        $export = new BarcodeLabelsExport($rows);
        Pdf::download($export, 'label-barcode-unit-' . date('Ymd-His') . '.pdf', $export->title());
    }
}
