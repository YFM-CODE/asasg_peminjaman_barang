<?php

declare(strict_types=1);

namespace App\Models;

use Core\Model;

final class Peminjaman extends Model
{
    protected string $table = 'peminjaman';
    protected string $primaryKey = 'id_peminjaman';

    protected array $fillable = [
        'id_user',
        'id_barang',
        'id_petugas',
        'jumlah',
        'tgl_pinjam',
        'tgl_kembali_rencana',
        'status',
        'catatan',
    ];

    public function relations(): array
    {
        return [
            'peminjam' => $this->belongsTo(User::class, 'id_user', 'id_user'),
            'petugas' => $this->belongsTo(User::class, 'id_petugas', 'id_user'),
            'barang' => $this->belongsTo(Barang::class, 'id_barang', 'id_barang'),
            'pengembalian' => $this->hasOne(Pengembalian::class, 'id_peminjaman', 'id_peminjaman'),
        ];
    }
}
