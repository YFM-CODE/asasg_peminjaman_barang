<?php

declare(strict_types=1);

namespace App\Exports;

final class LaporanPeminjamanExport
{
    /** @param array<int, array<string, mixed>> $rows */
    public function __construct(private readonly array $rows)
    {
    }

    public function title(): string
    {
        return 'Laporan Peminjaman & Pengembalian Barang Lab RPL';
    }

    /** @return array<int, string> */
    public function headings(): array
    {
        return [
            'ID',
            'Peminjam',
            'Kode',
            'Nama Barang',
            'Kategori',
            'Jumlah',
            'Tgl Pinjam',
            'Rencana Kembali',
            'Tgl Kembali',
            'Terlambat (Hari)',
            'Denda (Rp)',
            'Petugas',
            'Status',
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
            (int) ($row['id_peminjaman'] ?? 0),
            $row['peminjam'] ?? '',
            $row['kode_barang'] ?? '',
            $row['nama_barang'] ?? '',
            $row['nama_kategori'] ?? '',
            (int) ($row['jumlah'] ?? 0),
            $row['tgl_pinjam'] ?? '',
            $row['tgl_kembali_rencana'] ?? '',
            $row['tgl_kembali'] ?? '-',
            (int) ($row['hari_terlambat'] ?? 0),
            (float) ($row['denda'] ?? 0),
            $row['petugas_penyetuju'] ?? '-',
            $row['status'] ?? '',
        ];
    }
}
