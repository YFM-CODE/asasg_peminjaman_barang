<?php

declare(strict_types=1);

$envFile = dirname(__DIR__) . '/.env';
if (is_file($envFile)) {
    $lines = file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [];
    foreach ($lines as $line) {
        $trimmed = trim($line);
        if ($trimmed === '' || str_starts_with($trimmed, '#') || !str_contains($trimmed, '=')) {
            continue;
        }
        [$key, $val] = explode('=', $trimmed, 2);
        $key = trim($key);
        $val = trim($val, " \t\n\r\0\x0B\"'");
        if (!array_key_exists($key, $_ENV)) {
            $_ENV[$key] = $val;
        }
    }
}

$env = static fn (string $key, mixed $default = null): mixed => $_ENV[$key] ?? getenv($key) ?: $default;

return [
    'app' => [
        'name' => $env('APP_NAME', 'Inventaris Lab RPL'),
        'env' => $env('APP_ENV', 'local'),
        'debug' => filter_var($env('APP_DEBUG', 'true'), FILTER_VALIDATE_BOOL),
        'url' => $env('APP_URL', 'http://127.0.0.1:8000'),
        'frontend_url' => $env('FRONTEND_URL', 'http://localhost:5173'),
        'timezone' => 'Asia/Jakarta',
    ],
    'db' => [
        'host' => $env('DB_HOST', '127.0.0.1'),
        'port' => (int) $env('DB_PORT', 3306),
        'database' => $env('DB_DATABASE', 'db_peminjaman_barang'),
        'username' => $env('DB_USERNAME', 'root'),
        'password' => $env('DB_PASSWORD', ''),
        'charset' => 'utf8mb4',
    ],
    'session' => [
        'name' => 'rpl_inv_sid',
        'lifetime' => (int) $env('SESSION_LIFETIME', 7200),
        'secure' => filter_var($env('SESSION_SECURE', 'false'), FILTER_VALIDATE_BOOL),
        'samesite' => 'Lax',
    ],
    'rate_limit' => [
        'storage_path' => dirname(__DIR__) . '/storage/rate_limits',
        'api_max_attempts' => 120,
        'api_decay_seconds' => 60,
        'login_max_attempts' => 5,
        'login_decay_seconds' => 60,
    ],
];
