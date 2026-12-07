<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Contracts\PengembalianInterface;
use App\Filters\PengembalianFilter;
use App\Handlers\TransaksiHandler;
use App\Http\Requests\PayDendaRequest;
use App\Http\Requests\StorePengembalianRequest;
use App\Http\Requests\UpdatePengembalianRequest;
use Core\Api;
use Core\Database;
use Core\DatabaseException;
use Core\Request;
use Core\Response;

final class PengembalianController
{
    public function __construct(
        private readonly PengembalianInterface $pengembalianInterface,
        private readonly TransaksiHandler $handler,
        private readonly Database $db
    ) {
    }

    public function index(Request $request): void
    {
        $result = $this->pengembalianInterface->paginate(new PengembalianFilter($request));
        Api::response($result['items'], 'Daftar pengembalian berhasil dimuat.', Response::HTTP_OK, $result['meta']);
    }

    public function store(StorePengembalianRequest $request): void
    {
        $this->db->beginTransaction();
        try {
            $item = $this->handler->createPengembalian($request->validated());
            $this->db->commit();
            Api::response($item, 'Pengembalian berhasil diproses dan stok barang bertambah.', Response::HTTP_CREATED);
        } catch (DatabaseException $e) {
            $this->db->rollBack();
            if ($e->isDuplicateEntry()) {
                Api::error('Peminjaman ini sudah pernah dikembalikan.', Response::HTTP_CONFLICT);
            }
            throw $e;
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function update(int $id, UpdatePengembalianRequest $request): void
    {
        $this->db->beginTransaction();
        try {
            $item = $this->handler->updatePengembalian($id, $request->validated());
            $this->db->commit();
            Api::response($item, 'Data pengembalian berhasil diperbarui.', Response::HTTP_OK);
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function destroy(int $id): void
    {
        $this->db->beginTransaction();
        try {
            $this->handler->deletePengembalian($id);
            $this->db->commit();
            Api::response(null, 'Data pengembalian berhasil dihapus.', Response::HTTP_OK);
        } catch (DatabaseException $e) {
            $this->db->rollBack();
            Api::error($e->getMessage(), Response::HTTP_UNPROCESSABLE_ENTITY);
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function dendaSummary(): void
    {
        $summary = $this->pengembalianInterface->getDendaSummary();
        Api::response($summary, 'Ringkasan sistem denda berhasil dimuat.', Response::HTTP_OK);
    }

    public function payDenda(int $id, PayDendaRequest $request): void
    {
        $this->db->beginTransaction();
        try {
            $item = $this->handler->payDenda($id, $request->validated());
            $this->db->commit();
            Api::response($item, 'Status pembayaran denda berhasil diperbarui.', Response::HTTP_OK);
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }
}
