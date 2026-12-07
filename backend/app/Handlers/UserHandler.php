<?php

declare(strict_types=1);

namespace App\Handlers;

use App\Contracts\LogAktivitasInterface;
use App\Contracts\UserInterface;
use Core\Auth;
use Core\DatabaseException;
use Core\Response;
use RuntimeException;

final class UserHandler
{
    public function __construct(
        private readonly UserInterface $userInterface,
        private readonly LogAktivitasInterface $logAktivitasInterface,
        private readonly Auth $auth
    ) {
    }

    /**
     * @param array<string, mixed> $validated
     * @return array<string, mixed>
     */
    public function createUser(array $validated): array
    {
        $validated['password'] = Auth::hashPassword((string) $validated['password']);
        $validated['status'] = $validated['status'] ?? 'aktif';
        $validated['role'] = $validated['role'] ?? 'peminjam';

        $id = $this->userInterface->create($validated);

        $this->logAktivitasInterface->record(
            $this->auth->id(),
            'TAMBAH USER',
            "Admin menambahkan user baru #{$id} ({$validated['username']}, role: {$validated['role']})"
        );

        return $this->userInterface->find($id) ?? [];
    }

    /**
     * @param array<string, mixed> $validated
     * @return array<string, mixed>
     */
    public function updateUser(int $id, array $validated): array
    {
        $existing = $this->userInterface->find($id);
        if ($existing === null) {
            throw new RuntimeException('User tidak ditemukan.', Response::HTTP_NOT_FOUND);
        }

        if ($id === $this->auth->id()) {
            if (($validated['status'] ?? $existing['status']) === 'nonaktif') {
                throw new RuntimeException('Tidak dapat menonaktifkan akun Anda sendiri.', Response::HTTP_UNPROCESSABLE_ENTITY);
            }
            if (($validated['role'] ?? $existing['role']) !== 'admin') {
                throw new RuntimeException('Tidak dapat menurunkan role akun Anda sendiri.', Response::HTTP_UNPROCESSABLE_ENTITY);
            }
        }

        if (!empty($validated['password'])) {
            $validated['password'] = Auth::hashPassword((string) $validated['password']);
        } else {
            unset($validated['password']);
        }

        $this->userInterface->update($id, $validated);

        $this->logAktivitasInterface->record(
            $this->auth->id(),
            'UBAH USER',
            "Admin memperbarui data user #{$id} ({$existing['username']})"
        );

        return $this->userInterface->find($id) ?? [];
    }

    public function deleteUser(int $id): void
    {
        if ($id === $this->auth->id()) {
            throw new RuntimeException('Tidak dapat menghapus akun yang sedang digunakan.', Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $existing = $this->userInterface->find($id);
        if ($existing === null) {
            throw new RuntimeException('User tidak ditemukan.', Response::HTTP_NOT_FOUND);
        }

        try {
            $this->userInterface->delete($id);
        } catch (DatabaseException $e) {
            if ($e->isForeignKeyRestricted()) {
                throw new RuntimeException(
                    'User tidak dapat dihapus karena masih memiliki riwayat transaksi peminjaman/pengembalian. Gunakan status nonaktif.',
                    Response::HTTP_CONFLICT
                );
            }
            throw $e;
        }

        $this->logAktivitasInterface->record(
            $this->auth->id(),
            'HAPUS USER',
            "Admin menghapus user #{$id} ({$existing['username']})"
        );
    }
}
