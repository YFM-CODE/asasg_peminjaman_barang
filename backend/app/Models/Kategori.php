<?php

declare(strict_types=1);

namespace App\Models;

use Core\Model;

final class Kategori extends Model
{
    protected string $table = 'kategori';
    protected string $primaryKey = 'id_kategori';

    protected array $fillable = [
        'nama_kategori',
        'deskripsi',
    ];

    public function relations(): array
    {
        return [
            'barang' => $this->hasMany(Barang::class, 'id_kategori', 'id_kategori'),
        ];
    }
}
