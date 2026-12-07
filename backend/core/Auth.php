<?php

declare(strict_types=1);

namespace Core;

final class Auth
{
    public function __construct(private readonly Session $session)
    {
    }

    /** @param array<string, mixed> $user */
    public function login(array $user, string $userAgent): void
    {
        $this->session->regenerate();
        $this->session->set('auth_user', [
            'id_user' => (int) $user['id_user'],
            'nama_lengkap' => (string) $user['nama_lengkap'],
            'username' => (string) $user['username'],
            'role' => (string) $user['role'],
            'status' => (string) $user['status'],
        ]);
        $this->session->setFingerprint($userAgent);
    }

    public function check(string $userAgent): bool
    {
        $user = $this->session->get('auth_user');
        if (!is_array($user) || empty($user['id_user'])) {
            return false;
        }

        if (!$this->session->verifyFingerprint($userAgent)) {
            $this->session->destroy();
            return false;
        }

        return true;
    }

    /** @return array<string, mixed>|null */
    public function user(): ?array
    {
        $user = $this->session->get('auth_user');
        return is_array($user) ? $user : null;
    }

    public function id(): ?int
    {
        $user = $this->user();
        return isset($user['id_user']) ? (int) $user['id_user'] : null;
    }

    public function role(): ?string
    {
        $user = $this->user();
        return isset($user['role']) ? (string) $user['role'] : null;
    }

    public function logout(): void
    {
        $this->session->destroy();
    }

    /**
     * Verifikasi password bcrypt sekaligus dukung hash SHA2 dari data sampel SQL,
     * lalu kembalikan status apakah perlu di-upgrade ke bcrypt.
     *
     * @return array{valid: bool, needs_rehash: bool}
     */
    public static function verifyPasswordWithUpgradeCheck(string $plain, string $storedHash): array
    {
        if (str_starts_with($storedHash, '$2y$') || str_starts_with($storedHash, '$2a$') || str_starts_with($storedHash, '$argon2')) {
            $valid = password_verify($plain, $storedHash);
            return [
                'valid' => $valid,
                'needs_rehash' => $valid && password_needs_rehash($storedHash, PASSWORD_BCRYPT),
            ];
        }

        // Kompatibilitas data sampel SQL (SHA2('...', 256) menghasilkan 64 karakter hex)
        if (preg_match('/^[a-f0-9]{64}$/i', $storedHash) === 1) {
            $valid = hash_equals(strtolower($storedHash), hash('sha256', $plain));
            return [
                'valid' => $valid,
                'needs_rehash' => $valid,
            ];
        }

        return ['valid' => false, 'needs_rehash' => false];
    }

    public static function hashPassword(string $plain): string
    {
        return password_hash($plain, PASSWORD_BCRYPT);
    }
}
