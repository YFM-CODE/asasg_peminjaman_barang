<?php

declare(strict_types=1);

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

    public function delete(int $idUnit): bool;
}
