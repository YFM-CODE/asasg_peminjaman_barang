<?php

declare(strict_types=1);

namespace App\Models;

use Core\Model;

final class User extends Model
{
    protected string $table = 'users';
    protected string $primaryKey = 'id_user';

    protected array $fillable = [
        'nama_lengkap',
        'username',
        'password',
        'role',
        'no_telp',
        'status',
    ];

    protected array $hidden = [
        'password',
    ];

    public function relations(): array
    {
        return [
            'peminjaman' => $this->hasMany(Peminjaman::class, 'id_user', 'id_user'),
            'peminjamanDisetujui' => $this->hasMany(Peminjaman::class, 'id_petugas', 'id_user'),
            'pengembalianDiterima' => $this->hasMany(Pengembalian::class, 'id_petugas', 'id_user'),
            'logAktivitas' => $this->hasMany(LogAktivitas::class, 'id_user', 'id_user'),
        ];
    }
}
