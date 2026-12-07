<?php

declare(strict_types=1);

namespace Core;

use RuntimeException;

final class DatabaseException extends RuntimeException
{
    public function __construct(
        string $message,
        public readonly int $sqlCode = 0,
        ?\Throwable $previous = null
    ) {
        parent::__construct($message, $sqlCode, $previous);
    }

    public function isDuplicateEntry(): bool
    {
        return $this->sqlCode === 1062;
    }

    public function isForeignKeyRestricted(): bool
    {
        return $this->sqlCode === 1451 || $this->sqlCode === 1452;
    }
}
