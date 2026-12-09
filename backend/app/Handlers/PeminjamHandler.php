<?php
namespace App\Handlers;

use App\Contracts\BarangInterface;
use App\Contracts\LogAktivitasInterface;
use App\Contracts\PeminjamanInterface;
use App\Contracts\PengembalianInterface;
use App\Exports\LaporanPeminjamanExport;
use App\Filters\PeminjamanFilter;
use Core\Auth;
use Core\Excel;
use Core\Pdf;
use Core\Response;
use RuntimeException;

final class PeminjamHandler
{
    public function __construct(
        private readonly PeminjamanInterface $peminjamanInterface,
        private readonly PengembalianInterface $pengembalianInterface,
        private readonly BarangInterface $barangInterface,
        private readonly LogAktivitasInterface $logAktivitasInterface,
        private readonly Auth $auth
    ) {
    }

    /** @return array<string, mixed> */
    public function getDashboard(): array
    {
        $idUser = $this->requireUserId();
        $stats = $this->peminjamanInterface->getUserDashboardStats($idUser);
        $unpaid = $this->pengembalianInterface->getUnpaidFineByUser($idUser);

        return [
            'stats' => $stats,
            'denda' => $unpaid,
            'is_blocked_by_fine' => $unpaid['total_belum_lunas'] > 0,
            'can_borrow' => $unpaid['total_belum_lunas'] <= 0 && $stats['aktif_kuota'] < $stats['maks_kuota'],
        ];
    }

    /**
     * @param array<string, mixed> $validated
     * @return array<string, mixed>
     */
    public function ajukanPeminjaman(array $validated): array
    {
        $idUser = $this->requireUserId();

        // Aturan blokir sampai lunas: peminjam dengan denda belum_lunas tidak bisa mengajukan pinjaman baru
        $unpaid = $this->pengembalianInterface->getUnpaidFineByUser($idUser);
        if ($unpaid['total_belum_lunas'] > 0) {
            $nominal = number_format($unpaid['total_belum_lunas'], 0, ',', '.');
            throw new RuntimeException(
                "Pengajuan diblokir: Anda masih memiliki tunggakan denda belum lunas sebesar Rp {$nominal}. Lunasi denda di loket petugas terlebih dahulu.",
                Response::HTTP_UNPROCESSABLE_ENTITY
            );
        }

        if ($this->peminjamanInterface->countActiveByUser($idUser) >= 3) {
            throw new RuntimeException(
                'Batas maksimal 3 peminjaman aktif (menunggu/disetujui) telah tercapai.',
                Response::HTTP_UNPROCESSABLE_ENTITY
            );
        }

        $barang = $this->barangInterface->find((int) $validated['id_barang']);
        if ($barang === null) {
            throw new RuntimeException('Barang tidak ditemukan.', Response::HTTP_NOT_FOUND);
        }

        $jumlah = (int) $validated['jumlah'];
        if ((int) $barang['stok'] < $jumlah) {
            throw new RuntimeException(
                "Stok barang tidak mencukupi (tersedia: {$barang['stok']}, diminta: {$jumlah}).",
                Response::HTTP_UNPROCESSABLE_ENTITY
            );
        }

        // Anti-IDOR: paksa id_user dari sesi aktif, bukan input klien
        $validated['id_user'] = $idUser;
        $validated['status'] = 'menunggu';

        $id = $this->peminjamanInterface->create($validated);

        return $this->peminjamanInterface->findStrukDetailForUser($id, $idUser) ?? [];
    }

    public function batalkanPeminjaman(int $idPeminjaman): void
    {
        $idUser = $this->requireUserId();
        $existing = $this->peminjamanInterface->findForUpdate($idPeminjaman);

        if ($existing === null || (int) $existing['id_user'] !== $idUser) {
            throw new RuntimeException('Data peminjaman tidak ditemukan.', Response::HTTP_NOT_FOUND);
        }

        if (($existing['status'] ?? '') !== 'menunggu') {
            throw new RuntimeException(
                'Hanya pengajuan berstatus menunggu yang dapat dibatalkan.',
                Response::HTTP_UNPROCESSABLE_ENTITY
            );
        }

        $this->peminjamanInterface->delete($idPeminjaman);
        $this->logAktivitasInterface->record(
            $idUser,
            'BATALKAN PEMINJAMAN',
            "Peminjam membatalkan pengajuan peminjaman ID #{$idPeminjaman}"
        );
    }

    /** @return array<string, mixed> */
    public function getStruk(int $idPeminjaman): array
    {
        $idUser = $this->requireUserId();
        $detail = $this->peminjamanInterface->findStrukDetailForUser($idPeminjaman, $idUser);

        if ($detail === null) {
            throw new RuntimeException('Bukti transaksi tidak ditemukan.', Response::HTTP_NOT_FOUND);
        }

        $detail['tarif_denda_per_hari'] = 2000;
        $detail['dicetak_oleh'] = $this->auth->user()['nama_lengkap'] ?? 'Peminjam';
        $detail['waktu_cetak'] = date('Y-m-d H:i:s');

        return $detail;
    }

    public function exportExcel(PeminjamanFilter $filter): never
    {
        $idUser = $this->requireUserId();
        $rows = $this->peminjamanInterface->getLaporanForExportByUser($idUser, $filter);
        $this->logAktivitasInterface->record(
            $idUser,
            'EXPORT LAPORAN PEMINJAM EXCEL',
            'Peminjam mengekspor riwayat peminjaman pribadi ke Excel (' . count($rows) . ' baris)'
        );
        Excel::download(
            new LaporanPeminjamanExport($rows, $filter->dateFrom, $filter->dateTo, 'Laporan Peminjaman Pribadi Lab RPL'),
            'riwayat-peminjaman-' . date('Ymd-His') . '.xlsx'
        );
    }

    public function exportPdf(PeminjamanFilter $filter): never
    {
        $idUser = $this->requireUserId();
        $rows = $this->peminjamanInterface->getLaporanForExportByUser($idUser, $filter);
        $this->logAktivitasInterface->record(
            $idUser,
            'EXPORT LAPORAN PEMINJAM PDF',
            'Peminjam mengekspor riwayat peminjaman pribadi ke PDF (' . count($rows) . ' baris)'
        );
        $export = new LaporanPeminjamanExport($rows, $filter->dateFrom, $filter->dateTo, 'Laporan Peminjaman Pribadi Lab RPL');
        Pdf::download($export, 'riwayat-peminjaman-' . date('Ymd-His') . '.pdf', $export->title());
    }

    private function requireUserId(): int
    {
        $id = $this->auth->id();
        if ($id === null) {
            throw new RuntimeException('Pengguna tidak terautentikasi.', Response::HTTP_UNAUTHORIZED);
        }
        return $id;
    }
}
