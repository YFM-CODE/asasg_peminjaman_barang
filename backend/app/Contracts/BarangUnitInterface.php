<?php
namespace App\Contracts;

interface BarangUnitInterface
{
    /** @return array<int, array<string, mixed>> */
    public function getByBarang(int $idBarang): array;

    /** @return array<string, mixed>|null */
    public function find(int $idUnit): ?array;

    /** @return array<string, mixed>|null */
    public function findByCodeOrBarcode(string $code): ?array;

    public function syncUnitsToStock(int $idBarang, string $kodeBarang, string $kondisi, int $targetStok): void;

    public function markUnitsLoaned(int $idBarang, int $jumlah): void;

    public function markUnitsReturned(int $idBarang, int $jumlah): void;

    public function delete(int $idUnit): bool;
}
