<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Contracts\UserInterface;
use Core\Api;
use Core\Auth;
use Core\Request;
use Core\Response;

final class AuthMiddleware
{
    public function __construct(
        private readonly Auth $auth,
        private readonly UserInterface $userInterface
    ) {
    }

    public function handle(Request $request, callable $next, ?string $param = null): void
    {
        if (!$this->auth->check($request->userAgent())) {
            Api::error('Sesi tidak valid atau telah berakhir. Silakan login kembali.', Response::HTTP_UNAUTHORIZED);
        }

        $userId = $this->auth->id();
        $user = $userId !== null ? $this->userInterface->find($userId) : null;
        if ($user === null || ($user['status'] ?? 'nonaktif') !== 'aktif') {
            $this->auth->logout();
            Api::error('Akun tidak aktif atau tidak ditemukan.', Response::HTTP_UNAUTHORIZED);
        }

        $next($request);
    }
}
