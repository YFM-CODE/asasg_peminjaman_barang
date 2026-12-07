<?php

declare(strict_types=1);

namespace App\Repositories;

use App\Contracts\KategoriInterface;
use App\Filters\KategoriFilter;
use App\Models\Kategori;
use Core\Database;

final class KategoriRepository extends BaseRepository implements KategoriInterface
{
    public function __construct(Database $db, Kategori $model)
    {
        parent::__construct($db, $model);
    }

    public function paginate(KategoriFilter $filter): array
    {
        ['whereSql' => $whereSql, 'params' => $params] = $filter->buildWhere();

        $countRow = $this->db->fetchOne(
            "SELECT COUNT(*) AS total FROM kategori k {$whereSql}",
            $params
        );
        $total = (int) ($countRow['total'] ?? 0);

        $orderSql = $filter->orderBySql();
        $items = $this->db->fetchAll(
            "SELECT k.id_kategori, k.nama_kategori, k.deskripsi,
                    COUNT(b.id_barang) AS jumlah_barang,
                    COALESCE(SUM(b.stok), 0) AS total_stok
             FROM kategori k
             LEFT JOIN barang b ON b.id_kategori = k.id_kategori
             {$whereSql}
             GROUP BY k.id_kategori, k.nama_kategori, k.deskripsi
             {$orderSql}
             LIMIT ? OFFSET ?",
            [...$params, $filter->perPage, $filter->offset()]
        );

        return [
            'items' => $items,
            'meta' => $this->buildPaginationMeta($total, $filter->page, $filter->perPage),
        ];
    }

    public function all(): array
    {
        return $this->db->fetchAll(
            'SELECT id_kategori, nama_kategori, deskripsi FROM kategori ORDER BY nama_kategori ASC'
        );
    }
}
