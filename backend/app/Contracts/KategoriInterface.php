<?php

declare(strict_types=1);

namespace App\Contracts;

use App\Filters\KategoriFilter;

interface KategoriInterface
{
    /** @return array{items: array<int, array<string, mixed>>, meta: array<string, int>} */
    public function paginate(KategoriFilter $filter): array;

    /** @return array<int, array<string, mixed>> */
    public function all(): array;

    /** @return array<string, mixed>|null */
    public function find(int $id): ?array;

    /** @param array<string, mixed> $data */
    public function create(array $data): int;

    /** @param array<string, mixed> $data */
    public function update(int $id, array $data): bool;

    public function delete(int $id): bool;
}
