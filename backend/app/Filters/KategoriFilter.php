<?php

declare(strict_types=1);

namespace App\Filters;

final class KategoriFilter extends BaseFilter
{
    protected function allowedSorts(): array
    {
        return [
            'id_kategori' => 'k.id_kategori',
            'nama_kategori' => 'k.nama_kategori',
        ];
    }

    protected function defaultSortColumn(): string
    {
        return 'k.id_kategori';
    }

    protected function defaultSortDirection(): string
    {
        return 'ASC';
    }

    protected function apply(array &$conditions, array &$params): void
    {
        if ($this->search !== '') {
            $conditions[] = '(k.nama_kategori LIKE ? OR k.deskripsi LIKE ?)';
            $like = '%' . $this->search . '%';
            array_push($params, $like, $like);
        }
    }
}
