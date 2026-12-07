<?php

declare(strict_types=1);

namespace App\Handlers;

use App\Contracts\BarangInterface;
use App\Contracts\BarangUnitInterface;
use App\Contracts\LogAktivitasInterface;
use App\Exports\BarangExport;
use App\Filters\BarangFilter;
use Core\Auth;
use Core\DatabaseException;
use Core\Excel;
use Core\Pdf;
use Core\Response;
use RuntimeException;

final class BarangHandler
{
    public function __construct(
        private readonly BarangInterface $barangInterface,
        private readonly BarangUnitInterface $barangUnitInterface,
        private readonly LogAktivitasInterface $logAktivitasInterface,
        private readonly Auth $auth
    ) {
    }

    /**
     * @param array<string, mixed> $validated
     * @return array<string, mixed>
     */
    public function createBarang(array $validated): array
    {
        if (empty($validated['kode_barang']) || trim((string) $validated['kode_barang']) === '') {
            $validated['kode_barang'] = $this->barangInterface->getNextAvailableCode();
        }

        if (!isset($validated['barcode']) || trim((string) $validated['barcode']) === '') {
            $validated['barcode'] = null;
        }

        $id = $this->barangInterface->create($validated);

        $this->barangUnitInterface->syncUnitsToStock(
            $id,
            (string) $validated['kode_barang'],
            (string) ($validated['kondisi'] ?? 'baik'),
            (int) ($validated['stok'] ?? 0)
        );

        $this->logAktivitasInterface->record(
            $this->auth->id(),
            'TAMBAH BARANG',
            "Admin menambahkan barang #{$id} ({$validated['kode_barang']} - {$validated['nama_barang']}, {$validated['stok']} unit barcode)"
        );

        return $this->barangInterface->find($id) ?? [];
    }

    /**
     * @param array<string, mixed> $validated
     * @return array<string, mixed>
     */
    public function updateBarang(int $id, array $validated): array
    {
        $existing = $this->barangInterface->find($id);
        if ($existing === null) {
            throw new RuntimeException('Barang tidak ditemukan.', Response::HTTP_NOT_FOUND);
        }

        if (array_key_exists('barcode', $validated) && trim((string) $validated['barcode']) === '') {
            $validated['barcode'] = $validated['kode_barang'] ?? $existing['kode_barang'];
        }

        $this->barangInterface->update($id, $validated);

        $this->barangUnitInterface->syncUnitsToStock(
            $id,
            (string) ($validated['kode_barang'] ?? $existing['kode_barang']),
            (string) ($validated['kondisi'] ?? $existing['kondisi']),
            (int) ($validated['stok'] ?? $existing['stok'])
        );

        $this->logAktivitasInterface->record(
            $this->auth->id(),
            'UBAH BARANG',
            "Admin memperbarui barang #{$id} ({$existing['kode_barang']})"
        );

        return $this->barangInterface->find($id) ?? [];
    }

    public function deleteBarang(int $id): void
    {
        $existing = $this->barangInterface->find($id);
        if ($existing === null) {
            throw new RuntimeException('Barang tidak ditemukan.', Response::HTTP_NOT_FOUND);
        }

        try {
            $this->barangInterface->delete($id);
        } catch (DatabaseException $e) {
            if ($e->isForeignKeyRestricted()) {
                throw new RuntimeException(
                    'Barang tidak dapat dihapus karena masih tercatat pada transaksi peminjaman.',
                    Response::HTTP_CONFLICT
                );
            }
            throw $e;
        }

        $this->logAktivitasInterface->record(
            $this->auth->id(),
            'HAPUS BARANG',
            "Admin menghapus barang #{$id} ({$existing['kode_barang']} - {$existing['nama_barang']})"
        );
    }

    /** @return array<string, mixed> */
    public function lookupByCode(string $code): array
    {
        $unit = $this->barangUnitInterface->findByCodeOrBarcode($code);
        if ($unit !== null) {
            $barang = $this->barangInterface->find((int) $unit['id_barang']);
            if ($barang !== null) {
                $barang['matched_unit'] = $unit;
                return $barang;
            }
        }

        $barang = $this->barangInterface->findByCodeOrBarcode($code);
        if ($barang === null) {
            throw new RuntimeException("Barang atau unit dengan kode/barcode \"{$code}\" tidak ditemukan.", Response::HTTP_NOT_FOUND);
        }

        return $barang;
    }

    /** @return array<int, array<string, mixed>> */
    public function getUnits(int $idBarang): array
    {
        if ($this->barangInterface->find($idBarang) === null) {
            throw new RuntimeException('Barang tidak ditemukan.', Response::HTTP_NOT_FOUND);
        }
        return $this->barangUnitInterface->getByBarang($idBarang);
    }

    public function deleteUnit(int $idUnit): void
    {
        $unit = $this->barangUnitInterface->find($idUnit);
        if ($unit === null) {
            throw new RuntimeException('Unit barang tidak ditemukan.', Response::HTTP_NOT_FOUND);
        }

        if (($unit['status'] ?? '') === 'dipinjam') {
            throw new RuntimeException('Unit sedang berstatus dipinjam dan tidak dapat dihapus.', Response::HTTP_CONFLICT);
        }

        $this->barangUnitInterface->delete($idUnit);

        $barang = $this->barangInterface->find((int) $unit['id_barang']);
        if ($barang !== null && ($unit['status'] ?? '') === 'tersedia' && (int) $barang['stok'] > 0) {
            $this->barangInterface->update((int) $barang['id_barang'], [
                'stok' => (int) $barang['stok'] - 1,
            ]);
        }

        $this->logAktivitasInterface->record(
            $this->auth->id(),
            'HAPUS UNIT BARANG',
            "Admin menghapus unit barcode {$unit['kode_unit']} dari barang #{$unit['id_barang']}"
        );
    }

    public function exportExcel(BarangFilter $filter): never
    {
        $rows = $this->barangInterface->getForExport($filter);
        $this->logAktivitasInterface->record(
            $this->auth->id(),
            'EXPORT BARANG EXCEL',
            'Admin mengekspor data inventaris barang ke Excel (' . count($rows) . ' baris)'
        );
        Excel::download(new BarangExport($rows), 'inventaris-barang-' . date('Ymd-His') . '.xlsx');
    }

    public function exportPdf(BarangFilter $filter): never
    {
        $rows = $this->barangInterface->getForExport($filter);
        $this->logAktivitasInterface->record(
            $this->auth->id(),
            'EXPORT BARANG PDF',
            'Admin mengekspor data inventaris barang ke PDF (' . count($rows) . ' baris)'
        );
        $export = new BarangExport($rows);
        Pdf::download($export, 'inventaris-barang-' . date('Ymd-His') . '.pdf', $export->title());
    }
}
