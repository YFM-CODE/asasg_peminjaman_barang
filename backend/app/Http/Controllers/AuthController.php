<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Handlers\AuthHandler;
use App\Http\Requests\LoginRequest;
use Core\Api;
use Core\Database;
use Core\Response;

final class AuthController
{
    public function __construct(
        private readonly AuthHandler $handler,
        private readonly Database $db
    ) {
    }

    public function login(LoginRequest $request): void
    {
        $this->db->beginTransaction();
        try {
            $user = $this->handler->login($request->validated(), $request->rawRequest());
            $this->db->commit();
            Api::response($user, 'Login berhasil.', Response::HTTP_OK);
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function logout(): void
    {
        $this->handler->logout();
        Api::response(null, 'Logout berhasil.', Response::HTTP_OK);
    }

    public function me(): void
    {
        $user = $this->handler->currentUser();
        if ($user === null) {
            Api::error('Tidak terautentikasi.', Response::HTTP_UNAUTHORIZED);
        }

        Api::response($user, 'Profil pengguna aktif.', Response::HTTP_OK);
    }
}
