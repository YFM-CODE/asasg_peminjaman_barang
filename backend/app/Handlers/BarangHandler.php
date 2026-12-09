<?php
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

        if (!empty($existing['gambar'])) {
            $this->removeLocalImage((string) $existing['gambar']);
        }

        $this->logAktivitasInterface->record(
            $this->auth->id(),
            'HAPUS BARANG',
            "Admin menghapus barang #{$id} ({$existing['kode_barang']} - {$existing['nama_barang']})"
        );
    }

    /**
     * @param array<string, mixed> $file
     * @return array<string, mixed>
     */
    public function uploadImage(int $id, array $file): array
    {
        $existing = $this->barangInterface->find($id);
        if ($existing === null) {
            throw new RuntimeException('Barang tidak ditemukan.', Response::HTTP_NOT_FOUND);
        }

        $error = (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE);
        if ($error !== UPLOAD_ERR_OK) {
            throw new RuntimeException('File gambar wajib dipilih dan diunggah dengan benar.', Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $tmpPath = (string) ($file['tmp_name'] ?? '');
        $size = (int) ($file['size'] ?? 0);
        if ($tmpPath === '' || !is_uploaded_file($tmpPath)) {
            throw new RuntimeException('Berkas unggahan tidak valid.', Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $maxBytes = 2 * 1024 * 1024;
        if ($size <= 0 || $size > $maxBytes) {
            throw new RuntimeException('Ukuran foto barang maksimal 2 MB.', Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $mime = (string) $finfo->file($tmpPath);
        $allowedMimes = [
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp',
        ];
        if (!isset($allowedMimes[$mime])) {
            throw new RuntimeException('Format foto harus JPG, PNG, atau WebP.', Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $uploadDir = $this->imageStorageDir();
        if (!is_dir($uploadDir) && !mkdir($uploadDir, 0775, true) && !is_dir($uploadDir)) {
            throw new RuntimeException('Gagal menyiapkan direktori penyimpanan foto.', Response::HTTP_INTERNAL_SERVER_ERROR);
        }

        $filename = 'barang_' . $id . '_' . bin2hex(random_bytes(8)) . '.' . $allowedMimes[$mime];
        $destination = $uploadDir . DIRECTORY_SEPARATOR . $filename;
        if (!move_uploaded_file($tmpPath, $destination)) {
            throw new RuntimeException('Gagal menyimpan file foto ke server.', Response::HTTP_INTERNAL_SERVER_ERROR);
        }

        $relativeUrl = '/uploads/barang/' . $filename;
        $this->barangInterface->update($id, ['gambar' => $relativeUrl]);

        if (!empty($existing['gambar'])) {
            $this->removeLocalImage((string) $existing['gambar']);
        }

        $this->logAktivitasInterface->record(
            $this->auth->id(),
            'UPLOAD GAMBAR BARANG',
            "Admin mengunggah foto untuk barang #{$id} ({$existing['kode_barang']})"
        );

        return $this->barangInterface->find($id) ?? [];
    }

    /** @return array<string, mixed> */
    public function deleteImage(int $id): array
    {
        $existing = $this->barangInterface->find($id);
        if ($existing === null) {
            throw new RuntimeException('Barang tidak ditemukan.', Response::HTTP_NOT_FOUND);
        }

        if (!empty($existing['gambar'])) {
            $this->removeLocalImage((string) $existing['gambar']);
        }

        $this->barangInterface->update($id, ['gambar' => null]);

        $this->logAktivitasInterface->record(
            $this->auth->id(),
            'HAPUS GAMBAR BARANG',
            "Admin menghapus foto barang #{$id} ({$existing['kode_barang']})"
        );

        return $this->barangInterface->find($id) ?? [];
    }

    private function imageStorageDir(): string
    {
        return dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'public' . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . 'barang';
    }

    private function removeLocalImage(string $relativeUrl): void
    {
        $filename = basename($relativeUrl);
        if ($filename === '' || $filename === '.' || $filename === '..') {
            return;
        }
        $fullPath = $this->imageStorageDir() . DIRECTORY_SEPARATOR . $filename;
        if (is_file($fullPath)) {
            @unlink($fullPath);
        }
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
