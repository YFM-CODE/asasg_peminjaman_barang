<?php
namespace App\Exports;

final class LaporanPeminjamanExport
{
    /** @param array<int, array<string, mixed>> $rows */
    public function __construct(
        private readonly array $rows,
        private readonly ?string $dateFrom = null,
        private readonly ?string $dateTo = null,
        private readonly string $baseTitle = 'Laporan Peminjaman & Pengembalian Barang Lab RPL'
    ) {
    }

    public function title(): string
    {
        if ($this->dateFrom !== null && $this->dateTo !== null) {
            $periode = $this->dateFrom === $this->dateTo
                ? $this->dateFrom
                : "{$this->dateFrom} s.d. {$this->dateTo}";
            return "{$this->baseTitle} (Periode: {$periode})";
        }
        if ($this->dateFrom !== null) {
            return "{$this->baseTitle} (Sejak: {$this->dateFrom})";
        }
        if ($this->dateTo !== null) {
            return "{$this->baseTitle} (Sampai: {$this->dateTo})";
        }
        return $this->baseTitle;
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
        if ($this->rows === []) {
            return [];
        }

        $totalJumlah = 0;
        $totalHari = 0;
        $totalDenda = 0.0;
        foreach ($this->rows as $row) {
            $totalJumlah += (int) ($row['jumlah'] ?? 0);
            $totalHari += (int) ($row['hari_terlambat'] ?? 0);
            $totalDenda += (float) ($row['denda'] ?? 0);
        }

        $rows = $this->rows;
        $rows[] = [
            '__is_total' => true,
            'count' => count($this->rows),
            'jumlah' => $totalJumlah,
            'hari_terlambat' => $totalHari,
            'denda' => $totalDenda,
        ];
        return $rows;
    }

    /**
     * @param array<string, mixed> $row
     * @return array<int, mixed>
     */
    public function map(array $row): array
    {
        if (!empty($row['__is_total'])) {
            return [
                '',
                'TOTAL PERIODE (' . (int) ($row['count'] ?? 0) . ' transaksi)',
                '',
                '',
                '',
                (int) ($row['jumlah'] ?? 0),
                '',
                '',
                '',
                (int) ($row['hari_terlambat'] ?? 0),
                (float) ($row['denda'] ?? 0),
                '',
                '',
            ];
        }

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
