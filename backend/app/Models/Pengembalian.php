<?php

declare(strict_types=1);

namespace App\Models;

use Core\Model;

final class Pengembalian extends Model
{
    protected string $table = 'pengembalian';
    protected string $primaryKey = 'id_pengembalian';

    protected array $fillable = [
        'id_peminjaman',
        'id_petugas',
        'tgl_kembali',
        'kondisi_kembali',
        'hari_terlambat',
        'denda',
        'status_denda',
        'tgl_bayar_denda',
        'catatan',
    ];

    public function relations(): array
    {
        return [
            'peminjaman' => $this->belongsTo(Peminjaman::class, 'id_peminjaman', 'id_peminjaman'),
            'petugas' => $this->belongsTo(User::class, 'id_petugas', 'id_user'),
        ];
    }
}
