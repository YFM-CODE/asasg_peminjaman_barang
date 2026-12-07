<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Contracts\KategoriInterface;
use App\Filters\KategoriFilter;
use App\Http\Requests\StoreKategoriRequest;
use App\Http\Requests\UpdateKategoriRequest;
use Core\Api;
use Core\Database;
use Core\DatabaseException;
use Core\Request;
use Core\Response;

final class KategoriController
{
    public function __construct(
        private readonly KategoriInterface $kategoriInterface,
        private readonly Database $db
    ) {
    }

    public function index(Request $request): void
    {
        if ($request->query('all') === '1' || $request->query('all') === 'true') {
            $items = $this->kategoriInterface->all();
            Api::response($items, 'Seluruh kategori berhasil dimuat.', Response::HTTP_OK);
        }

        $result = $this->kategoriInterface->paginate(new KategoriFilter($request));
        Api::response($result['items'], 'Daftar kategori berhasil dimuat.', Response::HTTP_OK, $result['meta']);
    }

    public function store(StoreKategoriRequest $request): void
    {
        $this->db->beginTransaction();
        try {
            $id = $this->kategoriInterface->create($request->validated());
            $kategori = $this->kategoriInterface->find($id);
            $this->db->commit();
            Api::response($kategori, 'Kategori berhasil ditambahkan.', Response::HTTP_CREATED);
        } catch (DatabaseException $e) {
            $this->db->rollBack();
            if ($e->isDuplicateEntry()) {
                Api::error('Nama kategori sudah terdaftar.', Response::HTTP_CONFLICT);
            }
            throw $e;
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function update(int $id, UpdateKategoriRequest $request): void
    {
        if ($this->kategoriInterface->find($id) === null) {
            Api::error('Kategori tidak ditemukan.', Response::HTTP_NOT_FOUND);
        }

        $this->db->beginTransaction();
        try {
            $this->kategoriInterface->update($id, $request->validated());
            $kategori = $this->kategoriInterface->find($id);
            $this->db->commit();
            Api::response($kategori, 'Kategori berhasil diperbarui.', Response::HTTP_OK);
        } catch (DatabaseException $e) {
            $this->db->rollBack();
            if ($e->isDuplicateEntry()) {
                Api::error('Nama kategori sudah digunakan.', Response::HTTP_CONFLICT);
            }
            throw $e;
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function destroy(int $id): void
    {
        if ($this->kategoriInterface->find($id) === null) {
            Api::error('Kategori tidak ditemukan.', Response::HTTP_NOT_FOUND);
        }

        $this->db->beginTransaction();
        try {
            $this->kategoriInterface->delete($id);
            $this->db->commit();
            Api::response(null, 'Kategori berhasil dihapus.', Response::HTTP_OK);
        } catch (DatabaseException $e) {
            $this->db->rollBack();
            if ($e->isForeignKeyRestricted()) {
                Api::error(
                    'Kategori tidak dapat dihapus karena masih digunakan oleh data barang.',
                    Response::HTTP_CONFLICT
                );
            }
            throw $e;
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }
}
