<?php

declare(strict_types=1);

namespace App\Handlers;

use App\Contracts\LogAktivitasInterface;
use App\Contracts\UserInterface;
use Core\Auth;
use Core\RateLimiter;
use Core\Request;
use Core\Response;
use RuntimeException;

final class AuthHandler
{
    public function __construct(
        private readonly UserInterface $userInterface,
        private readonly LogAktivitasInterface $logAktivitasInterface,
        private readonly Auth $auth,
        private readonly RateLimiter $rateLimiter,
        private readonly int $maxAttempts = 5,
        private readonly int $decaySeconds = 60
    ) {
    }

    /**
     * @param array<string, mixed> $credentials
     * @return array<string, mixed>
     */
    public function login(array $credentials, Request $request): array
    {
        $username = (string) $credentials['username'];
        $password = (string) $credentials['password'];
        $throttleKey = 'login:' . $request->ip() . ':' . strtolower($username);

        if ($this->rateLimiter->tooManyAttempts($throttleKey, $this->maxAttempts, $this->decaySeconds)) {
            $retryAfter = $this->rateLimiter->availableIn($throttleKey, $this->decaySeconds);
            throw new RuntimeException(
                "Terlalu banyak percobaan login. Silakan coba lagi dalam {$retryAfter} detik.",
                Response::HTTP_TOO_MANY_REQUESTS
            );
        }

        $user = $this->userInterface->findByUsernameWithPassword($username);
        if ($user === null) {
            $this->rateLimiter->hit($throttleKey, $this->decaySeconds);
            throw new RuntimeException('Username atau password salah.', Response::HTTP_UNAUTHORIZED);
        }

        $check = Auth::verifyPasswordWithUpgradeCheck($password, (string) $user['password']);
        if (!$check['valid']) {
            $this->rateLimiter->hit($throttleKey, $this->decaySeconds);
            throw new RuntimeException('Username atau password salah.', Response::HTTP_UNAUTHORIZED);
        }

        if (($user['status'] ?? 'nonaktif') !== 'aktif') {
            throw new RuntimeException('Akun Anda berstatus nonaktif. Hubungi administrator.', Response::HTTP_FORBIDDEN);
        }

        // Upgrade hash SHA2 dari data sampel SQL ke bcrypt secara transparan
        if ($check['needs_rehash']) {
            $this->userInterface->update((int) $user['id_user'], [
                'password' => Auth::hashPassword($password),
            ]);
        }

        $this->rateLimiter->clear($throttleKey);
        $this->auth->login($user, $request->userAgent());
        $this->logAktivitasInterface->record(
            (int) $user['id_user'],
            'LOGIN',
            "Pengguna {$user['username']} ({$user['role']}) masuk ke sistem"
        );

        return $this->auth->user() ?? [];
    }

    public function logout(): void
    {
        $user = $this->auth->user();
        if ($user !== null) {
            $this->logAktivitasInterface->record(
                (int) $user['id_user'],
                'LOGOUT',
                "Pengguna {$user['username']} keluar dari sistem"
            );
        }
        $this->auth->logout();
    }

    /** @return array<string, mixed>|null */
    public function currentUser(): ?array
    {
        $sessionUser = $this->auth->user();
        if ($sessionUser === null) {
            return null;
        }

        $fresh = $this->userInterface->find((int) $sessionUser['id_user']);
        if ($fresh === null || ($fresh['status'] ?? 'nonaktif') !== 'aktif') {
            $this->auth->logout();
            return null;
        }

        return $fresh;
    }
}
