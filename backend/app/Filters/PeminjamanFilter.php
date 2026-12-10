<?php
namespace App\Filters;

use Core\Request;

final class PeminjamanFilter extends BaseFilter
{
    /** @var array<int, string> */
    public readonly array $statuses;

    public readonly bool $overdueOnly;

    public function __construct(Request $request)
    {
        parent::__construct($request);
        $this->statuses = $this->parseMultiValue(
            $request->query('status'),
            ['menunggu', 'disetujui', 'ditolak', 'dikembalikan']
        );
        $this->overdueOnly = filter_var($request->query('overdue_only', false), FILTER_VALIDATE_BOOL);
    }

    protected function allowedSorts(): array
    {
        return [
            'id_peminjaman' => 'p.id_peminjaman',
            'tgl_pengajuan' => 'p.tgl_pengajuan',
            'tgl_pinjam' => 'p.tgl_pinjam',
            'tgl_kembali_rencana' => 'p.tgl_kembali_rencana',
            'status' => 'p.status',
            'denda' => 'pg.denda',
        ];
    }

    protected function defaultSortColumn(): string
    {
        return 'p.id_peminjaman';
    }

    protected function apply(array &$conditions, array &$params): void
    {
        if ($this->search !== '') {
            $conditions[] = '(u.nama_lengkap LIKE ? OR u.username LIKE ? OR b.nama_barang LIKE ? OR b.kode_barang LIKE ? OR b.barcode LIKE ? OR EXISTS (SELECT 1 FROM barang_unit bu WHERE bu.id_barang = b.id_barang AND (bu.kode_unit LIKE ? OR bu.barcode_unit LIKE ?)))';
            $like = '%' . $this->search . '%';
            array_push($params, $like, $like, $like, $like, $like, $like, $like);
        }

        if ($this->statuses !== []) {
            $placeholders = implode(', ', array_fill(0, count($this->statuses), '?'));
            $conditions[] = "p.status IN ({$placeholders})";
            array_push($params, ...$this->statuses);
        }

        if ($this->overdueOnly) {
            $conditions[] = "p.status = 'disetujui' AND p.tgl_kembali_rencana < CURDATE()";
        }

        if ($this->dateFrom !== null) {
            $conditions[] = 'p.tgl_pinjam >= ?';
            $params[] = $this->dateFrom;
        }

        if ($this->dateTo !== null) {
            $conditions[] = 'p.tgl_pinjam <= ?';
            $params[] = $this->dateTo;
        }
    }
}
