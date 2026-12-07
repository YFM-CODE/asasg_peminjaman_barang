<?php

declare(strict_types=1);

namespace App\Repositories;

use App\Contracts\LogAktivitasInterface;
use App\Filters\LogAktivitasFilter;
use App\Models\LogAktivitas;
use Core\Database;

final class LogAktivitasRepository extends BaseRepository implements LogAktivitasInterface
{
    public function __construct(Database $db, LogAktivitas $model)
    {
        parent::__construct($db, $model);
    }

    public function paginate(LogAktivitasFilter $filter): array
    {
        ['whereSql' => $whereSql, 'params' => $params] = $filter->buildWhere();

        $countRow = $this->db->fetchOne(
            "SELECT COUNT(*) AS total
             FROM log_aktivitas l
             LEFT JOIN users u ON u.id_user = l.id_user
             {$whereSql}",
            $params
        );
        $total = (int) ($countRow['total'] ?? 0);

        $orderSql = $filter->orderBySql();
        $items = $this->db->fetchAll(
            "SELECT l.id_log, l.id_user, COALESCE(u.nama_lengkap, 'Sistem') AS nama_user,
                    COALESCE(u.username, '-') AS username, u.role,
                    l.aktivitas, l.keterangan, l.waktu
             FROM log_aktivitas l
             LEFT JOIN users u ON u.id_user = l.id_user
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

    public function getRecent(int $limit = 8): array
    {
        return $this->db->fetchAll(
            "SELECT l.id_log, l.id_user, COALESCE(u.nama_lengkap, 'Sistem') AS nama_user,
                    u.role, l.aktivitas, l.keterangan, l.waktu
             FROM log_aktivitas l
             LEFT JOIN users u ON u.id_user = l.id_user
             ORDER BY l.id_log DESC
             LIMIT ?",
            [$limit]
        );
    }

    public function record(?int $idUser, string $aktivitas, ?string $keterangan = null): int
    {
        return $this->db->insert(
            'INSERT INTO log_aktivitas (id_user, aktivitas, keterangan) VALUES (?, ?, ?)',
            [$idUser, $aktivitas, $keterangan]
        );
    }
}
