<?php
namespace App\Repositories;

use App\Contracts\BarangInterface;
use App\Filters\BarangFilter;
use App\Models\Barang;
use Core\Database;

final class BarangRepository extends BaseRepository implements BarangInterface
{
    public function __construct(Database $db, Barang $model)
    {
        parent::__construct($db, $model);
    }

    public function paginate(BarangFilter $filter): array
    {
        ['whereSql' => $whereSql, 'params' => $params] = $filter->buildWhere();

        $countRow = $this->db->fetchOne(
            "SELECT COUNT(*) AS total
             FROM barang b
             INNER JOIN kategori k ON k.id_kategori = b.id_kategori
             {$whereSql}",
            $params
        );
        $total = (int) ($countRow['total'] ?? 0);

        $orderSql = $filter->orderBySql();
        $items = $this->db->fetchAll(
            "SELECT b.id_barang, b.id_kategori, k.nama_kategori, b.kode_barang, b.barcode,
                    b.nama_barang, b.stok, b.kondisi, b.keterangan, b.gambar,
                    COALESCE(p_sum.sedang_dipinjam, 0) AS sedang_dipinjam,
                    b.stok + COALESCE(p_sum.sedang_dipinjam, 0) AS total_aset
             FROM barang b
             INNER JOIN kategori k ON k.id_kategori = b.id_kategori
             LEFT JOIN (
                 SELECT id_barang, SUM(jumlah) AS sedang_dipinjam
                 FROM peminjaman
                 WHERE status = 'disetujui'
                 GROUP BY id_barang
             ) p_sum ON p_sum.id_barang = b.id_barang
             {$whereSql}
             {$orderSql}
             LIMIT ? OFFSET ?",
            [...$params, $filter->perPage, $filter->offset()]
        );

        return [
            'items' => $items,
            'meta' => $this->buildPaginationMeta($total, $filter->page, $filter->perPage),
        ];
    }

    public function getForExport(BarangFilter $filter): array
    {
        ['whereSql' => $whereSql, 'params' => $params] = $filter->buildWhere();
        $orderSql = $filter->orderBySql();

        return $this->db->fetchAll(
            "SELECT b.id_barang, b.kode_barang, b.barcode, b.nama_barang, k.nama_kategori,
                    b.kondisi, b.stok AS stok_tersedia,
                    COALESCE(p_sum.sedang_dipinjam, 0) AS sedang_dipinjam,
                    b.stok + COALESCE(p_sum.sedang_dipinjam, 0) AS total_aset,
                    b.keterangan
             FROM barang b
             INNER JOIN kategori k ON k.id_kategori = b.id_kategori
             LEFT JOIN (
                 SELECT id_barang, SUM(jumlah) AS sedang_dipinjam
                 FROM peminjaman
                 WHERE status = 'disetujui'
                 GROUP BY id_barang
             ) p_sum ON p_sum.id_barang = b.id_barang
             {$whereSql}
             {$orderSql}",
            $params
        );
    }

    public function find(int $id): ?array
    {
        return $this->db->fetchOne(
            "SELECT b.id_barang, b.id_kategori, k.nama_kategori, b.kode_barang, b.barcode,
                    b.nama_barang, b.stok, b.kondisi, b.keterangan, b.gambar
             FROM barang b
             INNER JOIN kategori k ON k.id_kategori = b.id_kategori
             WHERE b.id_barang = ?
             LIMIT 1",
            [$id]
        );
    }

    public function findDetail(int $id): ?array
    {
        return $this->db->fetchOne(
            "SELECT b.id_barang, b.id_kategori, k.nama_kategori, b.kode_barang, b.barcode,
                    b.nama_barang, b.stok, b.kondisi, b.keterangan, b.gambar,
                    COALESCE(p_sum.sedang_dipinjam, 0) AS sedang_dipinjam,
                    b.stok + COALESCE(p_sum.sedang_dipinjam, 0) AS total_aset
             FROM barang b
             INNER JOIN kategori k ON k.id_kategori = b.id_kategori
             LEFT JOIN (
                 SELECT id_barang, SUM(jumlah) AS sedang_dipinjam
                 FROM peminjaman
                 WHERE status = 'disetujui'
                 GROUP BY id_barang
             ) p_sum ON p_sum.id_barang = b.id_barang
             WHERE b.id_barang = ?
             LIMIT 1",
            [$id]
        );
    }

    public function findByCodeOrBarcode(string $code): ?array
    {
        return $this->db->fetchOne(
            "SELECT b.id_barang, b.id_kategori, k.nama_kategori, b.kode_barang, b.barcode,
                    b.nama_barang, b.stok, b.kondisi, b.keterangan, b.gambar,
                    COALESCE(p_sum.sedang_dipinjam, 0) AS sedang_dipinjam,
                    b.stok + COALESCE(p_sum.sedang_dipinjam, 0) AS total_aset
             FROM barang b
             INNER JOIN kategori k ON k.id_kategori = b.id_kategori
             LEFT JOIN (
                 SELECT id_barang, SUM(jumlah) AS sedang_dipinjam
                 FROM peminjaman
                 WHERE status = 'disetujui'
                 GROUP BY id_barang
             ) p_sum ON p_sum.id_barang = b.id_barang
             WHERE b.barcode = ? OR b.kode_barang = ?
             LIMIT 1",
            [$code, $code]
        );
    }

    public function getNextAvailableCode(string $prefix = 'BRG-'): string
    {
        $rows = $this->db->fetchAll(
            'SELECT kode_barang FROM barang WHERE kode_barang LIKE ? ORDER BY kode_barang ASC',
            [$prefix . '%']
        );

        $used = [];
        $pattern = '/^' . preg_quote($prefix, '/') . '(\d+)$/';
        foreach ($rows as $row) {
            $kode = (string) ($row['kode_barang'] ?? '');
            if (preg_match($pattern, $kode, $m) === 1) {
                $num = (int) $m[1];
                if ($num > 0) {
                    $used[$num] = true;
                }
            }
        }

        $candidate = 1;
        while (isset($used[$candidate])) {
            $candidate++;
        }

        return $prefix . str_pad((string) $candidate, 3, '0', STR_PAD_LEFT);
    }

    public function getInventorySummary(): array
    {
        $row = $this->db->fetchOne(
            "SELECT
                COUNT(*) AS total_jenis_barang,
                COALESCE(SUM(stok), 0) AS total_stok_tersedia,
                SUM(CASE WHEN kondisi = 'baik' THEN 1 ELSE 0 END) AS kondisi_baik,
                SUM(CASE WHEN kondisi = 'rusak ringan' THEN 1 ELSE 0 END) AS kondisi_rusak_ringan,
                SUM(CASE WHEN kondisi = 'rusak berat' THEN 1 ELSE 0 END) AS kondisi_rusak_berat
             FROM barang"
        );

        return [
            'total_jenis_barang' => (int) ($row['total_jenis_barang'] ?? 0),
            'total_stok_tersedia' => (int) ($row['total_stok_tersedia'] ?? 0),
            'kondisi_baik' => (int) ($row['kondisi_baik'] ?? 0),
            'kondisi_rusak_ringan' => (int) ($row['kondisi_rusak_ringan'] ?? 0),
            'kondisi_rusak_berat' => (int) ($row['kondisi_rusak_berat'] ?? 0),
        ];
    }
}
