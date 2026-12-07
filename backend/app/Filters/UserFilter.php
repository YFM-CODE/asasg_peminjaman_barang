<?php

declare(strict_types=1);

namespace App\Filters;

use Core\Request;

final class UserFilter extends BaseFilter
{
    /** @var array<int, string> */
    public readonly array $roles;

    /** @var array<int, string> */
    public readonly array $statuses;

    public function __construct(Request $request)
    {
        parent::__construct($request);
        $this->roles = $this->parseMultiValue($request->query('role'), ['admin', 'petugas', 'peminjam']);
        $this->statuses = $this->parseMultiValue($request->query('status'), ['aktif', 'nonaktif']);
    }

    protected function allowedSorts(): array
    {
        return [
            'id_user' => 'u.id_user',
            'nama_lengkap' => 'u.nama_lengkap',
            'username' => 'u.username',
            'role' => 'u.role',
            'status' => 'u.status',
            'created_at' => 'u.created_at',
        ];
    }

    protected function defaultSortColumn(): string
    {
        return 'u.id_user';
    }

    protected function defaultSortDirection(): string
    {
        return 'ASC';
    }

    protected function apply(array &$conditions, array &$params): void
    {
        if ($this->search !== '') {
            $conditions[] = '(u.nama_lengkap LIKE ? OR u.username LIKE ? OR u.no_telp LIKE ?)';
            $like = '%' . $this->search . '%';
            array_push($params, $like, $like, $like);
        }

        if ($this->roles !== []) {
            $placeholders = implode(', ', array_fill(0, count($this->roles), '?'));
            $conditions[] = "u.role IN ({$placeholders})";
            array_push($params, ...$this->roles);
        }

        if ($this->statuses !== []) {
            $placeholders = implode(', ', array_fill(0, count($this->statuses), '?'));
            $conditions[] = "u.status IN ({$placeholders})";
            array_push($params, ...$this->statuses);
        }
    }
}
