<?php
namespace App\Contracts;

use App\Filters\PengembalianFilter;

interface PengembalianInterface
{
    /** @return array{items: array<int, array<string, mixed>>, meta: array<string, int>} */
    public function paginate(PengembalianFilter $filter): array;

    /** @return array<string, mixed>|null */
    public function find(int $id): ?array;

    /** @return array<string, mixed>|null */
    public function findByPeminjaman(int $idPeminjaman): ?array;

    /** @param array<string, mixed> $data */
    public function create(array $data): int;

    /** @param array<string, mixed> $data */
    public function update(int $id, array $data): bool;

    public function delete(int $id): bool;

    public function getTotalDenda(): float;

    /** @return array<string, mixed> */
    public function getDendaSummary(): array;

    /** @return array{total_belum_lunas: float, kasus_belum_lunas: int} */
    public function getUnpaidFineByUser(int $idUser): array;

    /** @return array<int, array<string, mixed>> */
    public function getByUser(int $idUser): array;
}
