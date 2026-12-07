<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Contracts\UserInterface;
use App\Filters\UserFilter;
use App\Handlers\UserHandler;
use App\Http\Requests\StoreUserRequest;
use App\Http\Requests\UpdateUserRequest;
use Core\Api;
use Core\Database;
use Core\DatabaseException;
use Core\Request;
use Core\Response;

final class UserController
{
    public function __construct(
        private readonly UserInterface $userInterface,
        private readonly UserHandler $handler,
        private readonly Database $db
    ) {
    }

    public function index(Request $request): void
    {
        $result = $this->userInterface->paginate(new UserFilter($request));
        Api::response($result['items'], 'Daftar pengguna berhasil dimuat.', Response::HTTP_OK, $result['meta']);
    }

    public function show(int $id): void
    {
        $user = $this->userInterface->find($id);
        if ($user === null) {
            Api::error('User tidak ditemukan.', Response::HTTP_NOT_FOUND);
        }

        Api::response($user, 'Detail pengguna berhasil dimuat.', Response::HTTP_OK);
    }

    public function store(StoreUserRequest $request): void
    {
        $this->db->beginTransaction();
        try {
            $user = $this->handler->createUser($request->validated());
            $this->db->commit();
            Api::response($user, 'User berhasil ditambahkan.', Response::HTTP_CREATED);
        } catch (DatabaseException $e) {
            $this->db->rollBack();
            if ($e->isDuplicateEntry()) {
                Api::error('Username sudah terdaftar.', Response::HTTP_CONFLICT);
            }
            throw $e;
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function update(int $id, UpdateUserRequest $request): void
    {
        $this->db->beginTransaction();
        try {
            $user = $this->handler->updateUser($id, $request->validated());
            $this->db->commit();
            Api::response($user, 'User berhasil diperbarui.', Response::HTTP_OK);
        } catch (DatabaseException $e) {
            $this->db->rollBack();
            if ($e->isDuplicateEntry()) {
                Api::error('Username sudah digunakan oleh user lain.', Response::HTTP_CONFLICT);
            }
            throw $e;
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function destroy(int $id): void
    {
        $this->db->beginTransaction();
        try {
            $this->handler->deleteUser($id);
            $this->db->commit();
            Api::response(null, 'User berhasil dihapus.', Response::HTTP_OK);
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }
}
