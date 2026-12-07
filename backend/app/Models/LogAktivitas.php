<?php

declare(strict_types=1);

namespace App\Models;

use Core\Model;

final class LogAktivitas extends Model
{
    protected string $table = 'log_aktivitas';
    protected string $primaryKey = 'id_log';

    protected array $fillable = [
        'id_user',
        'aktivitas',
        'keterangan',
    ];

    public function relations(): array
    {
        return [
            'user' => $this->belongsTo(User::class, 'id_user', 'id_user'),
        ];
    }
}
