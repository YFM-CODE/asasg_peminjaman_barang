<?php
namespace App\Models;

use Core\Model;

final class Barang extends Model
{
    protected string $table = 'barang';
    protected string $primaryKey = 'id_barang';

    protected array $fillable = [
        'id_kategori',
        'kode_barang',
        'barcode',
        'nama_barang',
        'stok',
        'kondisi',
        'keterangan',
        'gambar',
    ];

    public function relations(): array
    {
        return [
            'kategori' => $this->belongsTo(Kategori::class, 'id_kategori', 'id_kategori'),
            'peminjaman' => $this->hasMany(Peminjaman::class, 'id_barang', 'id_barang'),
        ];
    }
}
