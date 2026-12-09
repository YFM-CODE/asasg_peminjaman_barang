<?php
namespace App\Exports;

final class BarcodeLabelsExport
{
    /** @param array<int, array<string, mixed>> $rows */
    public function __construct(private readonly array $rows)
    {
    }

    public function title(): string
    {
        return 'Daftar Label Barcode Unit (Code 128) - Lab RPL SMK PGRI 2 Ponorogo';
    }

    /** @return array<int, string> */
    public function headings(): array
    {
        return [
            'No',
            'Kode Unit / Barcode',
            'Kode Induk',
            'Nama Barang',
            'Kategori',
            'Kondisi',
            'Status Unit',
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
            (int) ($row['no'] ?? 0),
            (string) ($row['barcode_unit'] ?? ''),
            (string) ($row['kode_barang'] ?? ''),
            (string) ($row['nama_barang'] ?? ''),
            (string) ($row['nama_kategori'] ?? ''),
            (string) ($row['kondisi'] ?? 'baik'),
            (string) ($row['status'] ?? 'tersedia'),
        ];
    }
}
