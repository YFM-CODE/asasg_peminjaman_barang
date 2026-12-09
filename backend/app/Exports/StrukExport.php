<?php
namespace App\Exports;

final class StrukExport
{
    /** @var array<int, array{0: string, 1: string}> */
    private array $lines;

    /** @param array<string, mixed> $struk */
    public function __construct(private readonly array $struk)
    {
        $id = str_pad((string) ($struk['id_peminjaman'] ?? 0), 5, '0', STR_PAD_LEFT);
        $denda = (float) ($struk['denda'] ?? 0);
        $statusDenda = ($struk['status_denda'] ?? '') === 'lunas' ? 'LUNAS' : 'BELUM LUNAS';

        $rows = [
            ['No. Transaksi', '#INV-' . $id],
            ['Status Peminjaman', strtoupper((string) ($struk['status'] ?? '-'))],
            ['Peminjam', (string) ($struk['nama_peminjam'] ?? '-') . ' (@' . (string) ($struk['username_peminjam'] ?? '-') . ')'],
            ['No. Telepon', (string) ($struk['telp_peminjam'] ?? '-')],
            ['Nama Barang', (string) ($struk['nama_barang'] ?? '-') . ' [' . (string) ($struk['kode_barang'] ?? '-') . ']'],
            ['Kategori', (string) ($struk['nama_kategori'] ?? '-')],
            ['Barcode Induk', (string) ($struk['barcode'] ?? $struk['kode_barang'] ?? '-')],
            ['Jumlah Unit', (string) ($struk['jumlah'] ?? 0) . ' unit'],
            ['Tanggal Pinjam', (string) ($struk['tgl_pinjam'] ?? '-')],
            ['Rencana Kembali', (string) ($struk['tgl_kembali_rencana'] ?? '-')],
            ['Petugas Penyetuju', (string) ($struk['nama_petugas_penyetuju'] ?? '-')],
            ['Catatan', (string) ($struk['catatan'] ?? '-')],
        ];

        if (($struk['id_pengembalian'] ?? null) !== null) {
            $rows[] = ['Tanggal Kembali', (string) ($struk['tgl_kembali'] ?? '-')];
            $rows[] = ['Kondisi Kembali', (string) ($struk['kondisi_kembali'] ?? '-')];
            $rows[] = ['Petugas Penerima', (string) ($struk['nama_petugas_penerima'] ?? '-')];
            $rows[] = ['Keterlambatan', (string) ($struk['hari_terlambat'] ?? 0) . ' hari'];
            $rows[] = ['Total Denda', 'Rp ' . number_format($denda, 0, ',', '.')];
            if ($denda > 0) {
                $rows[] = ['Status Denda', $statusDenda];
                if (!empty($struk['tgl_bayar_denda'])) {
                    $rows[] = ['Tanggal Pelunasan', (string) $struk['tgl_bayar_denda']];
                }
            }
        }

        $rows[] = ['Tarif Denda', 'Rp ' . number_format((float) ($struk['tarif_denda_per_hari'] ?? 2000), 0, ',', '.') . ' / hari / unit'];
        $rows[] = ['Dicetak Oleh', (string) ($struk['dicetak_oleh'] ?? '-')];
        $rows[] = ['Waktu Cetak', (string) ($struk['waktu_cetak'] ?? date('Y-m-d H:i:s'))];

        $this->lines = $rows;
    }

    public function title(): string
    {
        $id = str_pad((string) ($this->struk['id_peminjaman'] ?? 0), 5, '0', STR_PAD_LEFT);
        return "Struk Bukti Transaksi #INV-{$id} - Lab RPL SMK PGRI 2 Ponorogo";
    }

    /** @return array<int, string> */
    public function headings(): array
    {
        return ['Komponen Transaksi', 'Keterangan'];
    }

    /** @return array<int, array{0: string, 1: string}> */
    public function collection(): array
    {
        return $this->lines;
    }

    /**
     * @param array{0: string, 1: string} $row
     * @return array<int, string>
     */
    public function map(array $row): array
    {
        return [$row[0], $row[1]];
    }
}
