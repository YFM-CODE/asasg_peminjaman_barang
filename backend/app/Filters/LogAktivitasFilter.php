<?php

declare(strict_types=1);

namespace App\Filters;

use Core\Request;

final class LogAktivitasFilter extends BaseFilter
{
    public readonly ?int $idUser;

    public function __construct(Request $request)
    {
        parent::__construct($request);
        $rawUser = $request->query('id_user');
        $this->idUser = is_numeric($rawUser) && (int) $rawUser > 0 ? (int) $rawUser : null;
    }

    protected function allowedSorts(): array
    {
        return [
            'id_log' => 'l.id_log',
            'waktu' => 'l.waktu',
            'aktivitas' => 'l.aktivitas',
        ];
    }

    protected function defaultSortColumn(): string
    {
        return 'l.id_log';
    }

    protected function apply(array &$conditions, array &$params): void
    {
        if ($this->search !== '') {
            $conditions[] = '(l.aktivitas LIKE ? OR l.keterangan LIKE ? OR u.nama_lengkap LIKE ? OR u.username LIKE ?)';
            $like = '%' . $this->search . '%';
            array_push($params, $like, $like, $like, $like);
        }

        if ($this->idUser !== null) {
            $conditions[] = 'l.id_user = ?';
            $params[] = $this->idUser;
        }

        if ($this->dateFrom !== null) {
            $conditions[] = 'DATE(l.waktu) >= ?';
            $params[] = $this->dateFrom;
        }

        if ($this->dateTo !== null) {
            $conditions[] = 'DATE(l.waktu) <= ?';
            $params[] = $this->dateTo;
        }
    }
}
