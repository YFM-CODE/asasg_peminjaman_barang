<?php
namespace App\Repositories;

use App\Contracts\BarangUnitInterface;
use App\Models\BarangUnit;
use Core\Database;

final class BarangUnitRepository extends BaseRepository implements BarangUnitInterface
{
    public function __construct(Database $db, BarangUnit $model)
    {
        parent::__construct($db, $model);
    }

    public function getByBarang(int $idBarang): array
    {
        return $this->db->fetchAll(
            'SELECT u.id_unit, u.id_barang, u.kode_unit, u.barcode_unit, u.kondisi, u.status, u.created_at,
                    b.kode_barang, b.nama_barang, k.nama_kategori
             FROM barang_unit u
             INNER JOIN barang b ON b.id_barang = u.id_barang
             INNER JOIN kategori k ON k.id_kategori = b.id_kategori
             WHERE u.id_barang = ?
             ORDER BY u.kode_unit ASC',
            [$idBarang]
        );
    }

    public function findByCodeOrBarcode(string $code): ?array
    {
        return $this->db->fetchOne(
            'SELECT u.id_unit, u.id_barang, u.kode_unit, u.barcode_unit, u.kondisi AS kondisi_unit, u.status AS status_unit
             FROM barang_unit u
             WHERE u.barcode_unit = ? OR u.kode_unit = ?
             LIMIT 1',
            [$code, $code]
        );
    }

    /**
     * Sinkronkan jumlah unit barcode dengan stok barang.
     * Penambahan unit baru memakai nomor urut terkecil yang kosong (gap-reuse).
     */
    public function syncUnitsToStock(int $idBarang, string $kodeBarang, string $kondisi, int $targetStok): void
    {
        $existing = $this->db->fetchAll(
            'SELECT id_unit, kode_unit, status FROM barang_unit WHERE id_barang = ? ORDER BY kode_unit ASC',
            [$idBarang]
        );

        $currentCount = count($existing);
        if ($currentCount < $targetStok) {
            $used = [];
            $prefix = $kodeBarang . '-';
            $pattern = '/^' . preg_quote($prefix, '/') . '(\d+)$/';
            foreach ($existing as $row) {
                $kode = (string) ($row['kode_unit'] ?? '');
                if (preg_match($pattern, $kode, $m) === 1) {
                    $num = (int) $m[1];
                    if ($num > 0) {
                        $used[$num] = true;
                    }
                }
            }

            $toAdd = $targetStok - $currentCount;
            $candidate = 1;
            for ($i = 0; $i < $toAdd; $i++) {
                while (isset($used[$candidate])) {
                    $candidate++;
                }
                $used[$candidate] = true;
                $unitCode = $prefix . str_pad((string) $candidate, 2, '0', STR_PAD_LEFT);
                $this->create([
                    'id_barang' => $idBarang,
                    'kode_unit' => $unitCode,
                    'barcode_unit' => $unitCode,
                    'kondisi' => $kondisi,
                    'status' => 'tersedia',
                ]);
            }
        } elseif ($currentCount > $targetStok) {
            $toRemove = $currentCount - $targetStok;
            $removable = array_values(array_filter(
                array_reverse($existing),
                static fn (array $r): bool => ($r['status'] ?? '') === 'tersedia'
            ));
            for ($i = 0; $i < min($toRemove, count($removable)); $i++) {
                $this->delete((int) $removable[$i]['id_unit']);
            }
        }
    }

    public function markUnitsLoaned(int $idBarang, int $jumlah): void
    {
        if ($jumlah <= 0) {
            return;
        }
        $rows = $this->db->fetchAll(
            "SELECT id_unit FROM barang_unit WHERE id_barang = ? AND status = 'tersedia' ORDER BY kode_unit ASC LIMIT ?",
            [$idBarang, $jumlah]
        );
        foreach ($rows as $r) {
            $this->db->execute("UPDATE barang_unit SET status = 'dipinjam' WHERE id_unit = ?", [(int) $r['id_unit']]);
        }
    }

    public function markUnitsReturned(int $idBarang, int $jumlah): void
    {
        if ($jumlah <= 0) {
            return;
        }
        $rows = $this->db->fetchAll(
            "SELECT id_unit FROM barang_unit WHERE id_barang = ? AND status = 'dipinjam' ORDER BY kode_unit ASC LIMIT ?",
            [$idBarang, $jumlah]
        );
        foreach ($rows as $r) {
            $this->db->execute("UPDATE barang_unit SET status = 'tersedia' WHERE id_unit = ?", [(int) $r['id_unit']]);
        }
    }
}
