<?php

declare(strict_types=1);

namespace App\Http\Requests;

use Core\FormRequest;

final class UpdateUserRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'nama_lengkap' => 'required|string|min:2|max:100',
            'username' => 'required|string|min:3|max:50|regex:/^[a-zA-Z0-9._-]+$/',
            'password' => 'nullable|string|min:6|max:100',
            'role' => 'required|in:admin,petugas,peminjam',
            'no_telp' => 'nullable|string|max:15|regex:/^[0-9+\-\s]+$/',
            'status' => 'required|in:aktif,nonaktif',
        ];
    }
}
