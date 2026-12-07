<?php

declare(strict_types=1);

namespace App\Models;

use Core\Model;

final class BarangUnit extends Model
{
    protected string $table = 'barang_unit';
    protected string $primaryKey = 'id_unit';

    protected array $fillable = [
        'id_barang',
        'kode_unit',
        'barcode_unit',
        'kondisi',
        'status',
    ];

    public function relations(): array
    {
        return [
            'barang' => $this->belongsTo(Barang::class, 'id_barang', 'id_barang'),
        ];
    }
}
