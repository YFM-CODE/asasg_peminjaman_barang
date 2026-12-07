<?php

declare(strict_types=1);

namespace App\Http\Requests;

use Core\FormRequest;

final class LoginRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'username' => 'required|string|min:3|max:50',
            'password' => 'required|string|min:4|max:100',
        ];
    }
}
