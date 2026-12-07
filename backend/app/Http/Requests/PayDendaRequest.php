<?php

declare(strict_types=1);

namespace App\Http\Requests;

use Core\FormRequest;

final class PayDendaRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'status_denda' => 'required|in:belum_lunas,lunas',
            'denda' => 'nullable|numeric|min:0',
            'catatan' => 'nullable|string|max:255',
        ];
    }
}
