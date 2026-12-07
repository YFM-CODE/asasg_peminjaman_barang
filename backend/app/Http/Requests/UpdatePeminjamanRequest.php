<?php

declare(strict_types=1);

namespace App\Http\Requests;

use Core\FormRequest;

final class UpdatePeminjamanRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'id_user' => 'required|integer|min:1',
            'id_barang' => 'required|integer|min:1',
            'jumlah' => 'required|integer|min:1',
            'tgl_pinjam' => 'required|date',
            'tgl_kembali_rencana' => 'required|date|after_or_equal:tgl_pinjam',
            'catatan' => 'nullable|string|max:255',
        ];
    }
}
