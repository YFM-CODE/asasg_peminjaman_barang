<?php
namespace Core;

final class Session
{
    private bool $started = false;

    /** @param array<string, mixed> $config */
    public function __construct(private readonly array $config)
    {
    }

    public function start(): void
    {
        if ($this->started || session_status() === PHP_SESSION_ACTIVE) {
            $this->started = true;
            return;
        }

        ini_set('session.use_strict_mode', '1');
        ini_set('session.use_only_cookies', '1');

        $isHttps = (
            (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || strtolower((string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https'
        );

        session_name((string) ($this->config['name'] ?? 'rpl_inv_sid'));
        session_set_cookie_params([
            'lifetime' => (int) ($this->config['lifetime'] ?? 7200),
            'path' => '/',
            'domain' => '',
            'secure' => (bool) ($this->config['secure'] ?? false) || $isHttps,
            'httponly' => true,
            'samesite' => (string) ($this->config['samesite'] ?? 'Lax'),
        ]);

        session_start();
        $this->started = true;
    }

    public function regenerate(): void
    {
        $this->start();
        if (session_status() === PHP_SESSION_ACTIVE) {
            session_regenerate_id(true);
        }
    }

    public function get(string $key, mixed $default = null): mixed
    {
        $this->start();
        return $_SESSION[$key] ?? $default;
    }

    public function set(string $key, mixed $value): void
    {
        $this->start();
        $_SESSION[$key] = $value;
    }

    public function verifyFingerprint(string $userAgent): bool
    {
        $stored = $this->get('_ua_fingerprint');
        if ($stored === null) {
            return false;
        }
        return hash_equals((string) $stored, hash('sha256', $userAgent));
    }

    public function setFingerprint(string $userAgent): void
    {
        $this->set('_ua_fingerprint', hash('sha256', $userAgent));
    }

    public function destroy(): void
    {
        $this->start();
        $_SESSION = [];

        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(
                session_name(),
                '',
                time() - 42000,
                $params['path'],
                $params['domain'],
                (bool) $params['secure'],
                (bool) $params['httponly']
            );
        }

        if (session_status() === PHP_SESSION_ACTIVE) {
            session_destroy();
        }
        $this->started = false;
    }
}
