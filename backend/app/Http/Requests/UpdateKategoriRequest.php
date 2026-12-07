<?php

declare(strict_types=1);

namespace App\Http\Requests;

use Core\FormRequest;

final class UpdateKategoriRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'nama_kategori' => 'required|string|min:2|max:50',
            'deskripsi' => 'nullable|string|max:255',
        ];
    }
}
