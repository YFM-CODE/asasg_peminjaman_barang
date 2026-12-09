<?php
namespace App\Contracts;

use App\Filters\PeminjamanFilter;

interface PeminjamanInterface
{
    /** @return array{items: array<int, array<string, mixed>>, meta: array<string, int>} */
    public function paginateLaporan(PeminjamanFilter $filter): array;

    /** @return array<int, array<string, mixed>> */
    public function getLaporanForExport(PeminjamanFilter $filter): array;

    /** @return array<int, array<string, mixed>> */
    public function getLaporanForExportByUser(int $idUser, PeminjamanFilter $filter): array;

    /** @return array<int, array<string, mixed>> */
    public function getRecentByBarang(int $idBarang, int $limit = 10): array;

    /** @return array<string, mixed>|null */
    public function findStrukDetail(int $idPeminjaman): ?array;

    /** @return array<string, mixed> */
    public function getDashboardStats(): array;

    /** @return array<int, array<string, mixed>> */
    public function getOverdueLoans(int $limit = 5): array;

    /** @return array<string, mixed>|null */
    public function find(int $id): ?array;

    /** @return array<string, mixed>|null */
    public function findForUpdate(int $id): ?array;

    public function countActiveByUser(int $idUser): int;

    /** @param array<string, mixed> $data */
    public function create(array $data): int;

    /** @param array<string, mixed> $data */
    public function update(int $id, array $data): bool;

    public function delete(int $id): bool;

    public function approveAtomic(int $idPeminjaman, int $idPetugas): void;

    public function rejectPending(int $idPeminjaman, int $idPetugas, ?string $catatan): bool;

    public function adjustBarangStock(int $idBarang, int $delta): void;

    public function setStatus(int $idPeminjaman, string $status): void;

    /** @return array{items: array<int, array<string, mixed>>, meta: array<string, int>} */
    public function paginateByUser(int $idUser, PeminjamanFilter $filter): array;

    /** @return array<string, mixed>|null */
    public function findStrukDetailForUser(int $idPeminjaman, int $idUser): ?array;

    /** @return array<string, int> */
    public function getUserDashboardStats(int $idUser): array;
}
