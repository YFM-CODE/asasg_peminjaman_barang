<?php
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
        header('Permissions-Policy: camera=(self), microphone=(), geolocation=()');
        header('X-XSS-Protection: 0');
        header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

        $allowedOrigin = rtrim((string) ($config['app']['frontend_url'] ?? 'http://localhost:5173'), '/');
        $requestOrigin = rtrim((string) ($_SERVER['HTTP_ORIGIN'] ?? ''), '/');
        $isLocalEnv = (($config['app']['env'] ?? 'local') === 'local');

        $isAllowed = false;
        if ($requestOrigin !== '') {
            if (hash_equals($allowedOrigin, $requestOrigin)) {
                $isAllowed = true;
            } elseif ($isLocalEnv) {
                $host = strtolower((string) parse_url($requestOrigin, PHP_URL_HOST));
                if (
                    in_array($host, ['localhost', '127.0.0.1'], true)
                    || str_ends_with($host, '.ngrok-free.app')
                    || str_ends_with($host, '.ngrok-free.dev')
                    || str_ends_with($host, '.ngrok.io')
                    || str_ends_with($host, '.ngrok.app')
                ) {
                    $isAllowed = true;
                }
            }
        }

        if ($isAllowed) {
            header("Access-Control-Allow-Origin: {$requestOrigin}");
            header('Access-Control-Allow-Credentials: true');
            header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
            header('Access-Control-Allow-Headers: Content-Type, Accept, X-Requested-With, ngrok-skip-browser-warning');
            header('Vary: Origin');
        }
    }
}
