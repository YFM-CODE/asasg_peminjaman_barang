<?php

declare(strict_types=1);

namespace App\Http\Requests;

use Core\FormRequest;

final class StorePengembalianRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'id_peminjaman' => 'required|integer|min:1',
            'tgl_kembali' => 'required|date',
            'kondisi_kembali' => 'required|in:baik,rusak ringan,rusak berat',
            'catatan' => 'nullable|string|max:255',
        ];
    }
}
