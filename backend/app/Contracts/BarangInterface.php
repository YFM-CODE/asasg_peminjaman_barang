<?php
namespace App\Contracts;

use App\Filters\BarangFilter;

interface BarangInterface
{
    /** @return array{items: array<int, array<string, mixed>>, meta: array<string, int>} */
    public function paginate(BarangFilter $filter): array;

    /** @return array<int, array<string, mixed>> */
    public function getForExport(BarangFilter $filter): array;

    /** @return array<string, mixed>|null */
    public function find(int $id): ?array;

    /** @return array<string, mixed>|null */
    public function findDetail(int $id): ?array;

    /** @return array<string, mixed>|null */
    public function findByCodeOrBarcode(string $code): ?array;

    public function getNextAvailableCode(string $prefix = 'BRG-'): string;

    /** @param array<string, mixed> $data */
    public function create(array $data): int;

    /** @param array<string, mixed> $data */
    public function update(int $id, array $data): bool;

    public function delete(int $id): bool;

    /** @return array<string, int> */
    public function getInventorySummary(): array;
}
