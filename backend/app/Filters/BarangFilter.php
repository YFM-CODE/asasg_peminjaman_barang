<?php
namespace App\Filters;

use Core\Request;

final class BarangFilter extends BaseFilter
{
    public readonly ?int $idKategori;

    /** @var array<int, string> */
    public readonly array $kondisi;

    public readonly bool $stokTersediaSaja;

    public function __construct(Request $request)
    {
        parent::__construct($request);
        $rawKat = $request->query('id_kategori');
        $this->idKategori = is_numeric($rawKat) && (int) $rawKat > 0 ? (int) $rawKat : null;
        $this->kondisi = $this->parseMultiValue($request->query('kondisi'), ['baik', 'rusak ringan', 'rusak berat']);
        $this->stokTersediaSaja = filter_var($request->query('stok_tersedia', false), FILTER_VALIDATE_BOOL);
    }

    protected function allowedSorts(): array
    {
        return [
            'id_barang' => 'b.id_barang',
            'kode_barang' => 'b.kode_barang',
            'nama_barang' => 'b.nama_barang',
            'nama_kategori' => 'k.nama_kategori',
            'stok' => 'b.stok',
            'kondisi' => 'b.kondisi',
        ];
    }

    protected function defaultSortColumn(): string
    {
        return 'b.kode_barang';
    }

    protected function defaultSortDirection(): string
    {
        return 'ASC';
    }

    protected function apply(array &$conditions, array &$params): void
    {
        if ($this->search !== '') {
            $conditions[] = '(b.kode_barang LIKE ? OR b.barcode LIKE ? OR b.nama_barang LIKE ? OR k.nama_kategori LIKE ? OR EXISTS (SELECT 1 FROM barang_unit bu WHERE bu.id_barang = b.id_barang AND (bu.kode_unit LIKE ? OR bu.barcode_unit LIKE ?)))';
            $like = '%' . $this->search . '%';
            array_push($params, $like, $like, $like, $like, $like, $like);
        }

        if ($this->idKategori !== null) {
            $conditions[] = 'b.id_kategori = ?';
            $params[] = $this->idKategori;
        }

        if ($this->kondisi !== []) {
            $placeholders = implode(', ', array_fill(0, count($this->kondisi), '?'));
            $conditions[] = "b.kondisi IN ({$placeholders})";
            array_push($params, ...$this->kondisi);
        }

        if ($this->stokTersediaSaja) {
            $conditions[] = 'b.stok > 0';
        }
    }
}
