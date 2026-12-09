<?php
namespace App\Http\Controllers;

use App\Contracts\BarangInterface;
use App\Contracts\KategoriInterface;
use App\Contracts\PeminjamanInterface;
use App\Contracts\PengembalianInterface;
use App\Exports\StrukExport;
use App\Filters\BarangFilter;
use App\Filters\PeminjamanFilter;
use App\Handlers\PeminjamHandler;
use App\Http\Requests\AjukanPeminjamanRequest;
use Core\Api;
use Core\Auth;
use Core\Database;
use Core\Pdf;
use Core\Request;
use Core\Response;

final class PeminjamController
{
    public function __construct(
        private readonly PeminjamanInterface $peminjamanInterface,
        private readonly PengembalianInterface $pengembalianInterface,
        private readonly BarangInterface $barangInterface,
        private readonly KategoriInterface $kategoriInterface,
        private readonly PeminjamHandler $handler,
        private readonly Auth $auth,
        private readonly Database $db
    ) {
    }

    public function dashboard(): void
    {
        $overview = $this->handler->getDashboard();
        Api::response($overview, 'Ringkasan dashboard peminjam berhasil dimuat.', Response::HTTP_OK);
    }

    public function katalog(Request $request): void
    {
        $result = $this->barangInterface->paginate(new BarangFilter($request));
        Api::response($result['items'], 'Katalog barang berhasil dimuat.', Response::HTTP_OK, $result['meta']);
    }

    public function kategori(): void
    {
        $items = $this->kategoriInterface->all();
        Api::response($items, 'Daftar kategori berhasil dimuat.', Response::HTTP_OK);
    }

    public function index(Request $request): void
    {
        $idUser = $this->auth->id();
        if ($idUser === null) {
            Api::error('Tidak terautentikasi.', Response::HTTP_UNAUTHORIZED);
        }

        $result = $this->peminjamanInterface->paginateByUser($idUser, new PeminjamanFilter($request));
        Api::response($result['items'], 'Riwayat peminjaman Anda berhasil dimuat.', Response::HTTP_OK, $result['meta']);
    }

    public function store(AjukanPeminjamanRequest $request): void
    {
        $this->db->beginTransaction();
        try {
            $item = $this->handler->ajukanPeminjaman($request->validated());
            $this->db->commit();
            Api::response($item, 'Pengajuan peminjaman berhasil dikirim. Menunggu persetujuan petugas.', Response::HTTP_CREATED);
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function destroy(int $id): void
    {
        $this->db->beginTransaction();
        try {
            $this->handler->batalkanPeminjaman($id);
            $this->db->commit();
            Api::response(null, 'Pengajuan peminjaman berhasil dibatalkan.', Response::HTTP_OK);
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function struk(int $id): void
    {
        $detail = $this->handler->getStruk($id);
        Api::response($detail, 'Bukti transaksi berhasil dimuat.', Response::HTTP_OK);
    }

    public function strukPdf(int $id): void
    {
        $detail = $this->handler->getStruk($id);
        $export = new StrukExport($detail);
        Pdf::download($export, 'bukti-peminjaman-' . $id . '-' . date('Ymd-His') . '.pdf', $export->title());
    }

    public function denda(): void
    {
        $idUser = $this->auth->id();
        if ($idUser === null) {
            Api::error('Tidak terautentikasi.', Response::HTTP_UNAUTHORIZED);
        }

        $items = $this->pengembalianInterface->getByUser($idUser);
        $summary = $this->pengembalianInterface->getUnpaidFineByUser($idUser);
        Api::response([
            'summary' => $summary,
            'items' => $items,
        ], 'Riwayat pengembalian dan denda Anda berhasil dimuat.', Response::HTTP_OK);
    }

    public function exportExcel(Request $request): void
    {
        $this->handler->exportExcel(new PeminjamanFilter($request));
    }

    public function exportPdf(Request $request): void
    {
        $this->handler->exportPdf(new PeminjamanFilter($request));
    }
}
