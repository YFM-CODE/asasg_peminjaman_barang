<?php

declare(strict_types=1);

namespace App\Contracts;

use App\Filters\LogAktivitasFilter;

interface LogAktivitasInterface
{
    /** @return array{items: array<int, array<string, mixed>>, meta: array<string, int>} */
    public function paginate(LogAktivitasFilter $filter): array;

    /** @return array<int, array<string, mixed>> */
    public function getRecent(int $limit = 8): array;

    public function record(?int $idUser, string $aktivitas, ?string $keterangan = null): int;
}
