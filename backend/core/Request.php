<?php

declare(strict_types=1);

namespace Core;

class Request
{
    /** @var array<int, string> */
    protected const PROTECTED_RAW_KEYS = ['password', 'password_confirmation', 'current_password'];

    /** @var array<int, string> */
    protected const PRESERVE_STRING_KEYS = ['username', 'no_telp', 'kode_barang', 'barcode', 'search'];

    /** @var array<string, mixed> */
    protected array $body;

    /** @var array<string, mixed> */
    protected array $query;

    /** @var array<string, string> */
    protected array $routeParams = [];

    /** @var array<string, string> */
    protected array $server;

    /**
     * @param array<string, mixed> $body
     * @param array<string, mixed> $query
     * @param array<string, string> $server
     */
    public function __construct(array $body = [], array $query = [], array $server = [])
    {
        $this->body = $this->sanitizeTree($body);
        $this->query = $this->sanitizeTree($query);
        $this->server = $server;
    }

    public static function capture(): self
    {
        $method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
        $rawBody = file_get_contents('php://input');
        $contentType = (string) ($_SERVER['CONTENT_TYPE'] ?? '');

        $body = $_POST;
        if (str_contains($contentType, 'application/json') && is_string($rawBody) && trim($rawBody) !== '') {
            $decoded = json_decode($rawBody, true);
            if (is_array($decoded)) {
                $body = $decoded;
            }
        } elseif ($method !== 'POST' && is_string($rawBody) && trim($rawBody) !== '') {
            $decoded = json_decode($rawBody, true);
            if (is_array($decoded)) {
                $body = $decoded;
            } else {
                parse_str($rawBody, $parsed);
                if (is_array($parsed)) {
                    $body = $parsed;
                }
            }
        }

        return new self($body, $_GET, $_SERVER);
    }

    /** @param array<string, string> $params */
    public function setRouteParams(array $params): void
    {
        $this->routeParams = $params;
    }

    public function route(string $key, mixed $default = null): mixed
    {
        if (!array_key_exists($key, $this->routeParams)) {
            return $default;
        }
        return $this->autoCastValue($this->routeParams[$key], $key);
    }

    public function method(): string
    {
        return strtoupper((string) ($this->server['REQUEST_METHOD'] ?? 'GET'));
    }

    public function path(): string
    {
        $uri = (string) ($this->server['REQUEST_URI'] ?? '/');
        $path = parse_url($uri, PHP_URL_PATH);
        return is_string($path) && $path !== '' ? $path : '/';
    }

    public function ip(): string
    {
        return (string) ($this->server['REMOTE_ADDR'] ?? '127.0.0.1');
    }

    public function userAgent(): string
    {
        return substr((string) ($this->server['HTTP_USER_AGENT'] ?? 'unknown'), 0, 255);
    }

    public function header(string $name, ?string $default = null): ?string
    {
        $normalized = 'HTTP_' . strtoupper(str_replace('-', '_', $name));
        return isset($this->server[$normalized]) ? (string) $this->server[$normalized] : $default;
    }

    public function input(string $key, mixed $default = null): mixed
    {
        if (array_key_exists($key, $this->body)) {
            return $this->body[$key];
        }
        if (array_key_exists($key, $this->query)) {
            return $this->query[$key];
        }
        return $default;
    }

    public function query(string $key, mixed $default = null): mixed
    {
        return $this->query[$key] ?? $default;
    }

    /** @return array<string, mixed> */
    public function all(): array
    {
        return array_merge($this->query, $this->body);
    }

    /** @return array<string, mixed> */
    public function allQuery(): array
    {
        return $this->query;
    }

    /**
     * Sanitasi rekursif (hapus null-byte, payload berbahaya) + auto-cast numerik aman.
     *
     * @param array<mixed> $data
     * @return array<mixed>
     */
    protected function sanitizeTree(array $data): array
    {
        $clean = [];
        foreach ($data as $key => $value) {
            $keyStr = is_string($key) ? $this->stripNullBytes($key) : (string) $key;
            if (is_array($value)) {
                $clean[$keyStr] = $this->sanitizeTree($value);
            } else {
                $clean[$keyStr] = $this->sanitizeScalar($value, $keyStr);
            }
        }
        return $clean;
    }

    protected function sanitizeScalar(mixed $value, string $key): mixed
    {
        if (!is_string($value)) {
            return $value;
        }

        $value = $this->stripNullBytes($value);

        if (in_array($key, self::PROTECTED_RAW_KEYS, true)) {
            return $value;
        }

        $value = trim($value);
        // Bersihkan tag eksekusi berbahaya tanpa merusak teks normal
        $value = (string) preg_replace('/<\?(?:php|=)?|\?>/i', '', $value);
        $value = (string) preg_replace('/<\s*\/?\s*(script|iframe|object|embed|applet)\b[^>]*>/i', '', $value);
        $value = (string) preg_replace('/\bjavascript\s*:/i', '', $value);
        $value = (string) preg_replace('/\bon[a-z]+\s*=\s*(?:"[^"]*"|\'[^\']*\'|[^\s>]+)/i', '', $value);

        return $this->autoCastValue($value, $key);
    }

    protected function autoCastValue(mixed $value, string $key): mixed
    {
        if (!is_string($value) || $value === '') {
            return $value;
        }

        if (in_array($key, self::PROTECTED_RAW_KEYS, true) || in_array($key, self::PRESERVE_STRING_KEYS, true)) {
            return $value;
        }

        // Pertahankan string dengan leading zero seperti "0812..." atau "001"
        if (preg_match('/^-?(?:0|[1-9]\d*)$/', $value) === 1) {
            return (int) $value;
        }

        if (preg_match('/^-?(?:0|[1-9]\d*)\.\d+$/', $value) === 1) {
            return (float) $value;
        }

        return $value;
    }

    protected function stripNullBytes(string $value): string
    {
        return str_replace("\0", '', $value);
    }
}
