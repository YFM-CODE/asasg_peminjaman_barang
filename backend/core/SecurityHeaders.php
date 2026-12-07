<?php

declare(strict_types=1);

namespace Core;

final class SecurityHeaders
{
    /** @param array<string, mixed> $config */
    public static function apply(array $config): void
    {
        if (headers_sent()) {
            return;
        }

        header('X-Frame-Options: DENY');
        header('X-Content-Type-Options: nosniff');
        header('Referrer-Policy: strict-origin-when-cross-origin');
        header('Permissions-Policy: camera=(), microphone=(), geolocation=()');
        header('X-XSS-Protection: 0');
        header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

        $allowedOrigin = rtrim((string) ($config['app']['frontend_url'] ?? 'http://localhost:5173'), '/');
        $requestOrigin = rtrim((string) ($_SERVER['HTTP_ORIGIN'] ?? ''), '/');

        if ($requestOrigin !== '' && hash_equals($allowedOrigin, $requestOrigin)) {
            header("Access-Control-Allow-Origin: {$allowedOrigin}");
            header('Access-Control-Allow-Credentials: true');
            header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
            header('Access-Control-Allow-Headers: Content-Type, Accept, X-Requested-With');
            header('Vary: Origin');
        }
    }
}
