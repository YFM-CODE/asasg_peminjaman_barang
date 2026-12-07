<?php

declare(strict_types=1);

namespace App\Handlers;

use App\Contracts\BarangInterface;
use App\Contracts\LogAktivitasInterface;
use App\Contracts\PeminjamanInterface;
use App\Contracts\PengembalianInterface;
use App\Contracts\UserInterface;

final class DashboardHandler
{
    public function __construct(
        private readonly UserInterface $userInterface,
        private readonly BarangInterface $barangInterface,
        private readonly PeminjamanInterface $peminjamanInterface,
        private readonly PengembalianInterface $pengembalianInterface,
        private readonly LogAktivitasInterface $logAktivitasInterface
    ) {
    }

    /** @return array<string, mixed> */
    public function getAdminOverview(): array
    {
        $users = $this->userInterface->getSummaryStats();
        $inventory = $this->barangInterface->getInventorySummary();
        $loans = $this->peminjamanInterface->getDashboardStats();
        $totalDenda = $this->pengembalianInterface->getTotalDenda();

        return [
            'summary' => [
                'users' => $users,
                'inventory' => array_merge($inventory, [
                    'sedang_dipinjam_unit' => $loans['unit_sedang_dipinjam'],
                    'total_aset_unit' => $inventory['total_stok_tersedia'] + $loans['unit_sedang_dipinjam'],
                ]),
                'loans' => $loans,
                'total_denda' => $totalDenda,
            ],
            'overdue_loans' => $this->peminjamanInterface->getOverdueLoans(5),
            'recent_logs' => $this->logAktivitasInterface->getRecent(8),
        ];
    }
}
