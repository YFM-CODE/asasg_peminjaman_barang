<?php

declare(strict_types=1);

namespace App\Exports;

final class BarangExport
{
    /** @param array<int, array<string, mixed>> $rows */
    public function __construct(private readonly array $rows)
    {
    }

    public function title(): string
    {
        return 'Laporan Inventaris Barang Lab RPL';
    }

    /** @return array<int, string> */
    public function headings(): array
    {
        return [
            'Kode Barang',
            'Barcode',
            'Nama Barang',
            'Kategori',
            'Kondisi',
            'Stok Tersedia',
            'Sedang Dipinjam',
            'Total Aset',
            'Keterangan',
        ];
    }

    /** @return array<int, array<string, mixed>> */
    public function collection(): array
    {
        return $this->rows;
    }

    /**
     * @param array<string, mixed> $row
     * @return array<int, mixed>
     */
    public function map(array $row): array
    {
        return [
            $row['kode_barang'] ?? '',
            $row['barcode'] ?? '',
            $row['nama_barang'] ?? '',
            $row['nama_kategori'] ?? '',
            $row['kondisi'] ?? '',
            (int) ($row['stok_tersedia'] ?? 0),
            (int) ($row['sedang_dipinjam'] ?? 0),
            (int) ($row['total_aset'] ?? 0),
            $row['keterangan'] ?? '-',
        ];
    }
}
