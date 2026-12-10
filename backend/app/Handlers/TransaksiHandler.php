<?php
namespace App\Handlers;

use App\Contracts\BarangInterface;
use App\Contracts\BarangUnitInterface;
use App\Contracts\LogAktivitasInterface;
use App\Contracts\PeminjamanInterface;
use App\Contracts\PengembalianInterface;
use App\Contracts\UserInterface;
use App\Exports\LaporanPeminjamanExport;
use App\Filters\PeminjamanFilter;
use Core\Auth;
use Core\DatabaseException;
use Core\Excel;
use Core\Pdf;
use Core\Response;
use RuntimeException;

final class TransaksiHandler
{
    public function __construct(
        private readonly PeminjamanInterface $peminjamanInterface,
        private readonly PengembalianInterface $pengembalianInterface,
        private readonly BarangInterface $barangInterface,
        private readonly BarangUnitInterface $barangUnitInterface,
        private readonly UserInterface $userInterface,
        private readonly LogAktivitasInterface $logAktivitasInterface,
        private readonly Auth $auth
    ) {
    }

    /**
     * @param array<string, mixed> $validated
     * @return array<string, mixed>
     */
    public function createPeminjaman(array $validated): array
    {
        $user = $this->userInterface->find((int) $validated['id_user']);
        if ($user === null || ($user['status'] ?? 'nonaktif') !== 'aktif') {
            throw new RuntimeException('Peminjam tidak ditemukan atau berstatus nonaktif.', Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $barang = $this->barangInterface->find((int) $validated['id_barang']);
        if ($barang === null) {
            throw new RuntimeException('Barang yang dipilih tidak ditemukan.', Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        if ($this->peminjamanInterface->countActiveByUser((int) $validated['id_user']) >= 3) {
            throw new RuntimeException(
                'Peminjam sudah mencapai batas maksimal 3 peminjaman aktif (menunggu/disetujui).',
                Response::HTTP_UNPROCESSABLE_ENTITY
            );
        }

        $validated['status'] = 'menunggu';
        $id = $this->peminjamanInterface->create($validated);

        return $this->peminjamanInterface->findStrukDetail($id) ?? [];
    }

    /**
     * @param array<string, mixed> $validated
     * @return array<string, mixed>
     */
    public function updatePeminjaman(int $id, array $validated): array
    {
        $existing = $this->peminjamanInterface->find($id);
        if ($existing === null) {
            throw new RuntimeException('Data peminjaman tidak ditemukan.', Response::HTTP_NOT_FOUND);
        }

        if (($existing['status'] ?? '') !== 'menunggu') {
            throw new RuntimeException(
                'Hanya peminjaman berstatus menunggu yang datanya dapat diubah.',
                Response::HTTP_UNPROCESSABLE_ENTITY
            );
        }

        $this->peminjamanInterface->update($id, $validated);
        $this->logAktivitasInterface->record(
            $this->auth->id(),
            'UBAH PEMINJAMAN',
            "Admin memperbarui data pengajuan peminjaman ID #{$id}"
        );

        return $this->peminjamanInterface->findStrukDetail($id) ?? [];
    }

    /** @return array<string, mixed> */
    public function approvePeminjaman(int $id): array
    {
        $idPetugas = $this->auth->id();
        if ($idPetugas === null) {
            throw new RuntimeException('Operator tidak terautentikasi.', Response::HTTP_UNAUTHORIZED);
        }

        $this->peminjamanInterface->approveAtomic($id, $idPetugas);
        $detail = $this->peminjamanInterface->findStrukDetail($id) ?? [];
        if (!empty($detail['id_barang']) && !empty($detail['jumlah'])) {
            $this->barangUnitInterface->markUnitsLoaned((int) $detail['id_barang'], (int) $detail['jumlah']);
        }
        return $detail;
    }

    /** @return array<string, mixed> */
    public function rejectPeminjaman(int $id, ?string $catatan): array
    {
        $idPetugas = $this->auth->id();
        if ($idPetugas === null) {
            throw new RuntimeException('Operator tidak terautentikasi.', Response::HTTP_UNAUTHORIZED);
        }

        $ok = $this->peminjamanInterface->rejectPending($id, $idPetugas, $catatan);
        if (!$ok) {
            throw new RuntimeException(
                'Peminjaman tidak ditemukan atau statusnya bukan menunggu.',
                Response::HTTP_UNPROCESSABLE_ENTITY
            );
        }

        return $this->peminjamanInterface->findStrukDetail($id) ?? [];
    }

    public function deletePeminjaman(int $id): void
    {
        $existing = $this->peminjamanInterface->findForUpdate($id);
        if ($existing === null) {
            throw new RuntimeException('Data peminjaman tidak ditemukan.', Response::HTTP_NOT_FOUND);
        }

        $status = (string) ($existing['status'] ?? '');
        if ($status === 'dikembalikan') {
            throw new RuntimeException(
                'Peminjaman yang sudah memiliki data pengembalian tidak dapat dihapus langsung. Hapus data pengembalian terlebih dahulu.',
                Response::HTTP_CONFLICT
            );
        }

        if ($status === 'disetujui') {
            // Kembalikan stok barang karena transaksi aktif dibatalkan/dihapus
            $this->peminjamanInterface->adjustBarangStock(
                (int) $existing['id_barang'],
                (int) $existing['jumlah']
            );
        }

        try {
            $this->peminjamanInterface->delete($id);
        } catch (DatabaseException $e) {
            if ($e->isForeignKeyRestricted()) {
                throw new RuntimeException(
                    'Peminjaman tidak dapat dihapus karena masih terhubung ke data pengembalian.',
                    Response::HTTP_CONFLICT
                );
            }
            throw $e;
        }

        $this->logAktivitasInterface->record(
            $this->auth->id(),
            'HAPUS PEMINJAMAN',
            "Admin menghapus peminjaman ID #{$id} (status sebelumnya: {$status})"
        );
    }

    /**
     * @param array<string, mixed> $validated
     * @return array<string, mixed>
     */
    public function createPengembalian(array $validated): array
    {
        $idPetugas = $this->auth->id();
        if ($idPetugas === null) {
            throw new RuntimeException('Operator tidak terautentikasi.', Response::HTTP_UNAUTHORIZED);
        }

        $idPeminjaman = (int) $validated['id_peminjaman'];
        $pinjam = $this->peminjamanInterface->findForUpdate($idPeminjaman);
        if ($pinjam === null) {
            throw new RuntimeException('Transaksi peminjaman tidak ditemukan.', Response::HTTP_NOT_FOUND);
        }

        if (($pinjam['status'] ?? '') !== 'disetujui') {
            throw new RuntimeException(
                'Pengembalian hanya dapat diproses untuk peminjaman berstatus disetujui.',
                Response::HTTP_UNPROCESSABLE_ENTITY
            );
        }

        [$hariTerlambat, $denda] = $this->applyReturnFinePolicy(
            (string) $pinjam['tgl_kembali_rencana'],
            (string) $validated['tgl_kembali'],
            (int) $pinjam['jumlah'],
            $validated
        );

        $validated['id_petugas'] = $idPetugas;
        $validated['hari_terlambat'] = $hariTerlambat;
        $validated['denda'] = $denda;
        $validated['status_denda'] = $denda > 0 ? 'belum_lunas' : 'lunas';
        $validated['tgl_bayar_denda'] = $denda > 0 ? null : date('Y-m-d H:i:s');

        // Trigger trg_pengembalian_ai otomatis menambah stok barang & mengubah status peminjaman -> dikembalikan
        $idPengembalian = $this->pengembalianInterface->create($validated);
        $this->barangUnitInterface->markUnitsReturned((int) $pinjam['id_barang'], (int) $pinjam['jumlah']);

        return $this->pengembalianInterface->find($idPengembalian) ?? [];
    }

    /**
     * @param array<string, mixed> $validated
     * @return array<string, mixed>
     */
    public function updatePengembalian(int $id, array $validated): array
    {
        $existing = $this->pengembalianInterface->find($id);
        if ($existing === null) {
            throw new RuntimeException('Data pengembalian tidak ditemukan.', Response::HTTP_NOT_FOUND);
        }

        $pinjam = $this->peminjamanInterface->find((int) $existing['id_peminjaman']);
        if ($pinjam === null) {
            throw new RuntimeException('Data peminjaman terkait tidak ditemukan.', Response::HTTP_NOT_FOUND);
        }

        [$hariTerlambat, $denda] = $this->applyReturnFinePolicy(
            (string) $pinjam['tgl_kembali_rencana'],
            (string) $validated['tgl_kembali'],
            (int) $pinjam['jumlah'],
            $validated
        );

        $validated['hari_terlambat'] = $hariTerlambat;
        $validated['denda'] = $denda;
        if ($denda <= 0) {
            $validated['status_denda'] = 'lunas';
            $validated['tgl_bayar_denda'] = date('Y-m-d H:i:s');
        } elseif (($existing['status_denda'] ?? 'lunas') === 'lunas' && (float) ($existing['denda'] ?? 0) <= 0) {
            $validated['status_denda'] = 'belum_lunas';
            $validated['tgl_bayar_denda'] = null;
        }

        $this->pengembalianInterface->update($id, $validated);
        $this->logAktivitasInterface->record(
            $this->auth->id(),
            'UBAH PENGEMBALIAN',
            "Admin memperbarui pengembalian ID #{$id} (terlambat {$hariTerlambat} hari, total denda Rp{$denda})"
        );

        return $this->pengembalianInterface->find($id) ?? [];
    }

    public function deletePengembalian(int $id): void
    {
        $existing = $this->pengembalianInterface->find($id);
        if ($existing === null) {
            throw new RuntimeException('Data pengembalian tidak ditemukan.', Response::HTTP_NOT_FOUND);
        }

        $pinjam = $this->peminjamanInterface->findForUpdate((int) $existing['id_peminjaman']);
        if ($pinjam === null) {
            throw new RuntimeException('Data peminjaman terkait tidak ditemukan.', Response::HTTP_NOT_FOUND);
        }

        $this->pengembalianInterface->delete($id);
        $this->peminjamanInterface->setStatus((int) $pinjam['id_peminjaman'], 'disetujui');
        $this->peminjamanInterface->adjustBarangStock((int) $pinjam['id_barang'], -(int) $pinjam['jumlah']);

        $this->logAktivitasInterface->record(
            $this->auth->id(),
            'HAPUS PENGEMBALIAN',
            "Admin menghapus pengembalian ID #{$id} (peminjaman #{$pinjam['id_peminjaman']} kembali ke status disetujui)"
        );
    }

    /**
     * Proses pelunasan / penyesuaian denda.
     *
     * @param array<string, mixed> $validated
     * @return array<string, mixed>
     */
    public function payDenda(int $idPengembalian, array $validated): array
    {
        $existing = $this->pengembalianInterface->find($idPengembalian);
        if ($existing === null) {
            throw new RuntimeException('Data pengembalian/denda tidak ditemukan.', Response::HTTP_NOT_FOUND);
        }

        $statusDenda = (string) $validated['status_denda'];
        $denda = array_key_exists('denda', $validated) && $validated['denda'] !== null
            ? (float) $validated['denda']
            : (float) ($existing['denda'] ?? 0);

        if ($denda <= 0) {
            $statusDenda = 'lunas';
        }

        $updateData = [
            'denda' => $denda,
            'status_denda' => $statusDenda,
            'tgl_bayar_denda' => $statusDenda === 'lunas' ? date('Y-m-d H:i:s') : null,
        ];

        if (array_key_exists('catatan', $validated)) {
            $updateData['catatan'] = $validated['catatan'];
        }

        $this->pengembalianInterface->update($idPengembalian, $updateData);

        $label = $statusDenda === 'lunas' ? 'PELUNASAN DENDA' : 'BATAL LUNAS DENDA';
        $this->logAktivitasInterface->record(
            $this->auth->id(),
            $label,
            "Admin memperbarui denda pengembalian #{$idPengembalian} menjadi Rp{$denda} ({$statusDenda})"
        );

        return $this->pengembalianInterface->find($idPengembalian) ?? [];
    }

    /**
     * Ambil detail struk peminjaman/pengembalian (Opsi B: Reprint Struk oleh Admin).
     *
     * @return array<string, mixed>
     */
    public function getStrukDetail(int $idPeminjaman): array
    {
        $detail = $this->peminjamanInterface->findStrukDetail($idPeminjaman);
        if ($detail === null) {
            throw new RuntimeException('Transaksi peminjaman tidak ditemukan.', Response::HTTP_NOT_FOUND);
        }

        $detail['tarif_denda_per_hari'] = 2000;
        $detail['dicetak_oleh'] = $this->auth->user()['nama_lengkap'] ?? 'Administrator';
        $detail['waktu_cetak'] = date('Y-m-d H:i:s');

        $this->logAktivitasInterface->record(
            $this->auth->id(),
            'CETAK STRUK TRANSAKSI',
            "Admin membuka/mencetak ulang struk peminjaman ID #{$idPeminjaman}"
        );

        return $detail;
    }

    public function exportExcel(PeminjamanFilter $filter): never
    {
        $rows = $this->peminjamanInterface->getLaporanForExport($filter);
        $this->logAktivitasInterface->record(
            $this->auth->id(),
            'EXPORT LAPORAN EXCEL',
            'Admin mengekspor laporan peminjaman ke Excel (' . count($rows) . ' baris)'
        );
        Excel::download(
            new LaporanPeminjamanExport($rows, $filter->dateFrom, $filter->dateTo),
            'laporan-peminjaman-' . date('Ymd-His') . '.xlsx'
        );
    }

    public function exportPdf(PeminjamanFilter $filter): never
    {
        $rows = $this->peminjamanInterface->getLaporanForExport($filter);
        $this->logAktivitasInterface->record(
            $this->auth->id(),
            'EXPORT LAPORAN PDF',
            'Admin mengekspor laporan peminjaman ke PDF (' . count($rows) . ' baris)'
        );
        $export = new LaporanPeminjamanExport($rows, $filter->dateFrom, $filter->dateTo);
        Pdf::download($export, 'laporan-peminjaman-' . date('Ymd-His') . '.pdf', $export->title());
    }

    /**
     * Menghitung denda keterlambatan + kebijakan denda kerusakan (bisa didenda atau bebas fasilitas sekolah).
     *
     * @param array<string, mixed> $validated
     * @return array{0: int, 1: float}
     */
    private function applyReturnFinePolicy(string $tglRencana, string $tglKembali, int $jumlah, array &$validated): array
    {
        [$hariTerlambat, $dendaTerlambat] = $this->calculateLateFee($tglRencana, $tglKembali, $jumlah);

        $kondisi = (string) ($validated['kondisi_kembali'] ?? 'baik');
        $isDamaged = $kondisi !== 'baik';
        $waivedFacility = filter_var($validated['bebas_denda_kerusakan'] ?? false, FILTER_VALIDATE_BOOL);
        $dendaKerusakan = ($isDamaged && !$waivedFacility)
            ? max(0.0, (float) ($validated['denda_kerusakan'] ?? 0))
            : 0.0;

        unset($validated['denda_kerusakan'], $validated['bebas_denda_kerusakan']);

        $rawNote = trim((string) ($validated['catatan'] ?? ''));
        $tag = '';
        if ($isDamaged && $waivedFacility) {
            $tag = 'Fasilitas sekolah: barang rusak tidak didenda';
        } elseif ($isDamaged && $dendaKerusakan > 0) {
            $tag = 'Denda kerusakan Rp ' . number_format($dendaKerusakan, 0, ',', '.');
        }

        if ($tag !== '' && !str_contains($rawNote, $tag)) {
            $combined = $rawNote === '' ? "[{$tag}]" : "{$rawNote} [{$tag}]";
            $validated['catatan'] = mb_substr($combined, 0, 255);
        }

        return [$hariTerlambat, $dendaTerlambat + $dendaKerusakan];
    }

    /** @return array{0: int, 1: float} */
    private function calculateLateFee(string $tglRencana, string $tglKembali, int $jumlah): array
    {
        $rencana = new \DateTimeImmutable($tglRencana);
        $kembali = new \DateTimeImmutable($tglKembali);
        $diff = (int) $rencana->diff($kembali)->format('%r%a');
        $hari = max(0, $diff);
        $denda = (float) ($hari * $jumlah * 2000);
        return [$hari, $denda];
    }
}
