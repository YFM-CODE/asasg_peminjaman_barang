<?php

declare(strict_types=1);

namespace Core;

use RuntimeException;

final class ValidationException extends RuntimeException
{
    /** @param array<string, array<int, string>> $errors */
    public function __construct(
        public readonly array $errors,
        string $message = 'Data yang dikirim tidak valid.'
    ) {
        parent::__construct($message, Response::HTTP_UNPROCESSABLE_ENTITY);
    }
}
