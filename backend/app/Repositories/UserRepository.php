<?php

declare(strict_types=1);

namespace App\Repositories;

use App\Contracts\UserInterface;
use App\Filters\UserFilter;
use App\Models\User;
use Core\Database;

final class UserRepository extends BaseRepository implements UserInterface
{
    public function __construct(Database $db, User $model)
    {
        parent::__construct($db, $model);
    }

    public function paginate(UserFilter $filter): array
    {
        ['whereSql' => $whereSql, 'params' => $params] = $filter->buildWhere();

        $countRow = $this->db->fetchOne(
            "SELECT COUNT(*) AS total FROM users u {$whereSql}",
            $params
        );
        $total = (int) ($countRow['total'] ?? 0);

        $orderSql = $filter->orderBySql();
        $limit = $filter->perPage;
        $offset = $filter->offset();

        $items = $this->db->fetchAll(
            "SELECT u.id_user, u.nama_lengkap, u.username, u.role, u.no_telp, u.status, u.created_at
             FROM users u
             {$whereSql}
             {$orderSql}
             LIMIT ? OFFSET ?",
            [...$params, $limit, $offset]
        );

        return [
            'items' => $items,
            'meta' => $this->buildPaginationMeta($total, $filter->page, $filter->perPage),
        ];
    }

    public function findByUsernameWithPassword(string $username): ?array
    {
        return $this->db->fetchOne(
            'SELECT id_user, nama_lengkap, username, password, role, no_telp, status, created_at
             FROM users
             WHERE username = ?
             LIMIT 1',
            [$username]
        );
    }

    public function getSummaryStats(): array
    {
        $row = $this->db->fetchOne(
            "SELECT
                COUNT(*) AS total_users,
                SUM(CASE WHEN status = 'aktif' THEN 1 ELSE 0 END) AS users_aktif,
                SUM(CASE WHEN role = 'admin' THEN 1 ELSE 0 END) AS total_admin,
                SUM(CASE WHEN role = 'petugas' THEN 1 ELSE 0 END) AS total_petugas,
                SUM(CASE WHEN role = 'peminjam' THEN 1 ELSE 0 END) AS total_peminjam
             FROM users"
        );

        return [
            'total_users' => (int) ($row['total_users'] ?? 0),
            'users_aktif' => (int) ($row['users_aktif'] ?? 0),
            'total_admin' => (int) ($row['total_admin'] ?? 0),
            'total_petugas' => (int) ($row['total_petugas'] ?? 0),
            'total_peminjam' => (int) ($row['total_peminjam'] ?? 0),
        ];
    }
}
