<?php

declare(strict_types=1);

namespace App\Filters;

use Core\Request;

final class PengembalianFilter extends BaseFilter
{
    /** @var array<int, string> */
    public readonly array $statusDenda;

    public readonly bool $onlyWithFine;

    public function __construct(Request $request)
    {
        parent::__construct($request);
        $this->statusDenda = $this->parseMultiValue($request->query('status_denda'), ['belum_lunas', 'lunas']);
        $this->onlyWithFine = filter_var($request->query('only_denda', false), FILTER_VALIDATE_BOOL);
    }

    protected function allowedSorts(): array
    {
        return [
            'id_pengembalian' => 'pg.id_pengembalian',
            'tgl_kembali' => 'pg.tgl_kembali',
            'hari_terlambat' => 'pg.hari_terlambat',
            'denda' => 'pg.denda',
            'status_denda' => 'pg.status_denda',
        ];
    }

    protected function defaultSortColumn(): string
    {
        return 'pg.id_pengembalian';
    }

    protected function apply(array &$conditions, array &$params): void
    {
        if ($this->search !== '') {
            $conditions[] = '(u.nama_lengkap LIKE ? OR u.username LIKE ? OR b.nama_barang LIKE ? OR b.kode_barang LIKE ?)';
            $like = '%' . $this->search . '%';
            array_push($params, $like, $like, $like, $like);
        }

        if ($this->statusDenda !== []) {
            $placeholders = implode(', ', array_fill(0, count($this->statusDenda), '?'));
            $conditions[] = "pg.status_denda IN ({$placeholders})";
            array_push($params, ...$this->statusDenda);
        }

        if ($this->onlyWithFine) {
            $conditions[] = 'pg.denda > 0';
        }

        if ($this->dateFrom !== null) {
            $conditions[] = 'pg.tgl_kembali >= ?';
            $params[] = $this->dateFrom;
        }

        if ($this->dateTo !== null) {
            $conditions[] = 'pg.tgl_kembali <= ?';
            $params[] = $this->dateTo;
        }
    }
}
