<?php

declare(strict_types=1);

namespace App\Repositories;

use Core\Database;
use Core\Model;

abstract class BaseRepository
{
    public function __construct(
        protected readonly Database $db,
        protected readonly Model $model
    ) {
    }

    /** @return array<string, mixed>|null */
    public function find(int $id): ?array
    {
        $table = $this->model->getTable();
        $pk = $this->model->getPrimaryKey();
        $row = $this->db->fetchOne("SELECT * FROM {$table} WHERE {$pk} = ? LIMIT 1", [$id]);

        return $row ? $this->model->stripHidden($row) : null;
    }

    /** @param array<string, mixed> $data */
    public function create(array $data): int
    {
        $filtered = $this->model->filterFillable($data);
        $table = $this->model->getTable();

        $columns = array_keys($filtered);
        $placeholders = implode(', ', array_fill(0, count($columns), '?'));
        $colSql = implode(', ', $columns);

        return $this->db->insert(
            "INSERT INTO {$table} ({$colSql}) VALUES ({$placeholders})",
            array_values($filtered)
        );
    }

    /** @param array<string, mixed> $data */
    public function update(int $id, array $data): bool
    {
        $filtered = $this->model->filterFillable($data);
        if ($filtered === []) {
            return false;
        }

        $table = $this->model->getTable();
        $pk = $this->model->getPrimaryKey();

        $sets = implode(', ', array_map(static fn (string $col): string => "{$col} = ?", array_keys($filtered)));
        $params = array_values($filtered);
        $params[] = $id;

        $this->db->execute("UPDATE {$table} SET {$sets} WHERE {$pk} = ?", $params);
        return true;
    }

    public function delete(int $id): bool
    {
        $table = $this->model->getTable();
        $pk = $this->model->getPrimaryKey();

        return $this->db->execute("DELETE FROM {$table} WHERE {$pk} = ?", [$id]) > 0;
    }

    /** @return array<string, int> */
    protected function buildPaginationMeta(int $total, int $page, int $perPage): array
    {
        return [
            'total' => $total,
            'page' => $page,
            'per_page' => $perPage,
            'last_page' => max(1, (int) ceil($total / $perPage)),
        ];
    }
}
