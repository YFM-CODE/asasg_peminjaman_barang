<?php

declare(strict_types=1);

namespace App\Http\Requests;

use Core\FormRequest;

final class RejectPeminjamanRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'catatan' => 'nullable|string|max:255',
        ];
    }
}
