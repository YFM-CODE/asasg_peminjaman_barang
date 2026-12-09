<?php
namespace App\Repositories;

use App\Contracts\PeminjamanInterface;
use App\Filters\PeminjamanFilter;
use App\Models\Peminjaman;
use Core\Database;

final class PeminjamanRepository extends BaseRepository implements PeminjamanInterface
{
    public function __construct(Database $db, Peminjaman $model)
    {
        parent::__construct($db, $model);
    }

    public function paginateLaporan(PeminjamanFilter $filter): array
    {
        ['whereSql' => $whereSql, 'params' => $params] = $filter->buildWhere();

        $countRow = $this->db->fetchOne(
            "SELECT COUNT(*) AS total,
                    COALESCE(SUM(p.jumlah), 0) AS total_unit,
                    COALESCE(SUM(COALESCE(pg.denda, 0.00)), 0.00) AS total_denda
             FROM peminjaman p
             INNER JOIN users u ON u.id_user = p.id_user
             INNER JOIN barang b ON b.id_barang = p.id_barang
             INNER JOIN kategori k ON k.id_kategori = b.id_kategori
             LEFT JOIN pengembalian pg ON pg.id_peminjaman = p.id_peminjaman
             {$whereSql}",
            $params
        );
        $total = (int) ($countRow['total'] ?? 0);

        $orderSql = $filter->orderBySql();
        $items = $this->db->fetchAll(
            "SELECT p.id_peminjaman, p.id_user, u.nama_lengkap AS peminjam, u.username AS username_peminjam,
                    p.id_barang, b.kode_barang, b.barcode, b.nama_barang, k.nama_kategori,
                    p.id_petugas, ptg.nama_lengkap AS nama_petugas_penyetuju,
                    p.jumlah, p.tgl_pengajuan, p.tgl_pinjam, p.tgl_kembali_rencana, p.status, p.catatan,
                    pg.id_pengembalian, pg.tgl_kembali, pg.kondisi_kembali,
                    COALESCE(pg.hari_terlambat,
                        CASE
                            WHEN p.status = 'disetujui' AND p.tgl_kembali_rencana < CURDATE()
                            THEN DATEDIFF(CURDATE(), p.tgl_kembali_rencana)
                            ELSE 0
                        END
                    ) AS hari_terlambat,
                    COALESCE(pg.denda, 0.00) AS denda,
                    pg.catatan AS catatan_pengembalian,
                    p_terima.nama_lengkap AS nama_petugas_penerima
             FROM peminjaman p
             INNER JOIN users u ON u.id_user = p.id_user
             INNER JOIN barang b ON b.id_barang = p.id_barang
             INNER JOIN kategori k ON k.id_kategori = b.id_kategori
             LEFT JOIN users ptg ON ptg.id_user = p.id_petugas
             LEFT JOIN pengembalian pg ON pg.id_peminjaman = p.id_peminjaman
             LEFT JOIN users p_terima ON p_terima.id_user = pg.id_petugas
             {$whereSql}
             {$orderSql}
             LIMIT ? OFFSET ?",
            [...$params, $filter->perPage, $filter->offset()]
        );

        $meta = $this->buildPaginationMeta($total, $filter->page, $filter->perPage);
        $meta['summary'] = [
            'total_transaksi' => $total,
            'total_unit' => (int) ($countRow['total_unit'] ?? 0),
            'total_denda' => (float) ($countRow['total_denda'] ?? 0),
        ];

        return [
            'items' => $items,
            'meta' => $meta,
        ];
    }

    public function getLaporanForExport(PeminjamanFilter $filter): array
    {
        ['whereSql' => $whereSql, 'params' => $params] = $filter->buildWhere();
        $orderSql = $filter->orderBySql();

        return $this->db->fetchAll(
            "SELECT p.id_peminjaman, u.nama_lengkap AS peminjam, b.kode_barang, b.nama_barang,
                    k.nama_kategori, p.jumlah, p.tgl_pinjam, p.tgl_kembali_rencana,
                    pg.tgl_kembali, COALESCE(pg.hari_terlambat, 0) AS hari_terlambat,
                    COALESCE(pg.denda, 0.00) AS denda,
                    COALESCE(ptg.nama_lengkap, '-') AS petugas_penyetuju,
                    p.status
             FROM peminjaman p
             INNER JOIN users u ON u.id_user = p.id_user
             INNER JOIN barang b ON b.id_barang = p.id_barang
             INNER JOIN kategori k ON k.id_kategori = b.id_kategori
             LEFT JOIN users ptg ON ptg.id_user = p.id_petugas
             LEFT JOIN pengembalian pg ON pg.id_peminjaman = p.id_peminjaman
             {$whereSql}
             {$orderSql}",
            $params
        );
    }

    public function getLaporanForExportByUser(int $idUser, PeminjamanFilter $filter): array
    {
        ['whereSql' => $whereSql, 'params' => $params] = $filter->buildWhere();
        $userClause = $whereSql === '' ? 'WHERE p.id_user = ?' : "{$whereSql} AND p.id_user = ?";
        $orderSql = $filter->orderBySql();

        return $this->db->fetchAll(
            "SELECT p.id_peminjaman, u.nama_lengkap AS peminjam, b.kode_barang, b.nama_barang,
                    k.nama_kategori, p.jumlah, p.tgl_pinjam, p.tgl_kembali_rencana,
                    pg.tgl_kembali, COALESCE(pg.hari_terlambat, 0) AS hari_terlambat,
                    COALESCE(pg.denda, 0.00) AS denda,
                    COALESCE(ptg.nama_lengkap, '-') AS petugas_penyetuju,
                    p.status
             FROM peminjaman p
             INNER JOIN users u ON u.id_user = p.id_user
             INNER JOIN barang b ON b.id_barang = p.id_barang
             INNER JOIN kategori k ON k.id_kategori = b.id_kategori
             LEFT JOIN users ptg ON ptg.id_user = p.id_petugas
             LEFT JOIN pengembalian pg ON pg.id_peminjaman = p.id_peminjaman
             {$userClause}
             {$orderSql}",
            [...$params, $idUser]
        );
    }

    public function getRecentByBarang(int $idBarang, int $limit = 10): array
    {
        return $this->db->fetchAll(
            "SELECT p.id_peminjaman, u.nama_lengkap AS peminjam, p.jumlah, p.tgl_pinjam,
                    p.tgl_kembali_rencana, p.status, pg.tgl_kembali,
                    COALESCE(pg.hari_terlambat, 0) AS hari_terlambat,
                    COALESCE(pg.denda, 0) AS denda
             FROM peminjaman p
             INNER JOIN users u ON u.id_user = p.id_user
             LEFT JOIN pengembalian pg ON pg.id_peminjaman = p.id_peminjaman
             WHERE p.id_barang = ?
             ORDER BY p.tgl_pengajuan DESC, p.id_peminjaman DESC
             LIMIT ?",
            [$idBarang, $limit]
        );
    }

    public function findStrukDetail(int $idPeminjaman): ?array
    {
        return $this->db->fetchOne(
            "SELECT p.id_peminjaman, p.jumlah, p.tgl_pengajuan, p.tgl_pinjam, p.tgl_kembali_rencana,
                    p.status, p.catatan,
                    u.id_user AS id_peminjam, u.nama_lengkap AS nama_peminjam, u.username AS username_peminjam, u.no_telp AS telp_peminjam,
                    b.id_barang, b.kode_barang, b.barcode, b.nama_barang, k.nama_kategori,
                    ptg.nama_lengkap AS nama_petugas_penyetuju,
                    pg.id_pengembalian, pg.tgl_kembali, pg.kondisi_kembali, pg.hari_terlambat, pg.denda,
                    pg.status_denda, pg.tgl_bayar_denda,
                    pg.catatan AS catatan_pengembalian,
                    p_terima.nama_lengkap AS nama_petugas_penerima
             FROM peminjaman p
             INNER JOIN users u ON u.id_user = p.id_user
             INNER JOIN barang b ON b.id_barang = p.id_barang
             INNER JOIN kategori k ON k.id_kategori = b.id_kategori
             LEFT JOIN users ptg ON ptg.id_user = p.id_petugas
             LEFT JOIN pengembalian pg ON pg.id_peminjaman = p.id_peminjaman
             LEFT JOIN users p_terima ON p_terima.id_user = pg.id_petugas
             WHERE p.id_peminjaman = ?
             LIMIT 1",
            [$idPeminjaman]
        );
    }

    public function getDashboardStats(): array
    {
        $row = $this->db->fetchOne(
            "SELECT
                COUNT(*) AS total_transaksi,
                SUM(CASE WHEN status = 'menunggu' THEN 1 ELSE 0 END) AS menunggu,
                SUM(CASE WHEN status = 'disetujui' THEN 1 ELSE 0 END) AS sedang_dipinjam_transaksi,
                COALESCE(SUM(CASE WHEN status = 'disetujui' THEN jumlah ELSE 0 END), 0) AS unit_sedang_dipinjam,
                SUM(CASE WHEN status = 'dikembalikan' THEN 1 ELSE 0 END) AS dikembalikan,
                SUM(CASE WHEN status = 'ditolak' THEN 1 ELSE 0 END) AS ditolak,
                SUM(CASE WHEN status = 'disetujui' AND tgl_kembali_rencana < CURDATE() THEN 1 ELSE 0 END) AS terlambat
             FROM peminjaman"
        );

        return [
            'total_transaksi' => (int) ($row['total_transaksi'] ?? 0),
            'menunggu' => (int) ($row['menunggu'] ?? 0),
            'sedang_dipinjam_transaksi' => (int) ($row['sedang_dipinjam_transaksi'] ?? 0),
            'unit_sedang_dipinjam' => (int) ($row['unit_sedang_dipinjam'] ?? 0),
            'dikembalikan' => (int) ($row['dikembalikan'] ?? 0),
            'ditolak' => (int) ($row['ditolak'] ?? 0),
            'terlambat' => (int) ($row['terlambat'] ?? 0),
        ];
    }

    public function getOverdueLoans(int $limit = 5): array
    {
        return $this->db->fetchAll(
            "SELECT p.id_peminjaman, u.nama_lengkap AS peminjam, b.kode_barang, b.nama_barang,
                    p.jumlah, p.tgl_pinjam, p.tgl_kembali_rencana,
                    DATEDIFF(CURDATE(), p.tgl_kembali_rencana) AS hari_terlambat,
                    fn_hitung_denda(p.tgl_kembali_rencana, CURDATE(), p.jumlah) AS estimasi_denda
             FROM peminjaman p
             INNER JOIN users u ON u.id_user = p.id_user
             INNER JOIN barang b ON b.id_barang = p.id_barang
             WHERE p.status = 'disetujui' AND p.tgl_kembali_rencana < CURDATE()
             ORDER BY hari_terlambat DESC
             LIMIT ?",
            [$limit]
        );
    }

    public function findForUpdate(int $id): ?array
    {
        return $this->db->fetchOne(
            'SELECT * FROM peminjaman WHERE id_peminjaman = ? LIMIT 1 FOR UPDATE',
            [$id]
        );
    }

    public function countActiveByUser(int $idUser): int
    {
        $row = $this->db->fetchOne('SELECT fn_pinjam_aktif(?) AS total', [$idUser]);
        return (int) ($row['total'] ?? 0);
    }

    public function approveAtomic(int $idPeminjaman, int $idPetugas): void
    {
        $pinjam = $this->findForUpdate($idPeminjaman);
        if ($pinjam === null) {
            throw new \RuntimeException('Transaksi peminjaman tidak ditemukan.', \Core\Response::HTTP_NOT_FOUND);
        }

        if (($pinjam['status'] ?? '') !== 'menunggu') {
            throw new \RuntimeException('Hanya pengajuan berstatus menunggu yang dapat disetujui.', \Core\Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $barang = $this->db->fetchOne(
            'SELECT id_barang, stok FROM barang WHERE id_barang = ? LIMIT 1 FOR UPDATE',
            [(int) $pinjam['id_barang']]
        );
        if ($barang === null) {
            throw new \RuntimeException('Data barang tidak ditemukan.', \Core\Response::HTTP_NOT_FOUND);
        }

        $jumlah = (int) $pinjam['jumlah'];
        if ((int) $barang['stok'] < $jumlah) {
            throw new \RuntimeException(
                "Stok barang tidak mencukupi (tersedia: {$barang['stok']}, diminta: {$jumlah}).",
                \Core\Response::HTTP_UNPROCESSABLE_ENTITY
            );
        }

        $this->db->execute(
            'UPDATE barang SET stok = stok - ? WHERE id_barang = ?',
            [$jumlah, (int) $pinjam['id_barang']]
        );

        $this->db->execute(
            "UPDATE peminjaman SET status = 'disetujui', id_petugas = ? WHERE id_peminjaman = ?",
            [$idPetugas, $idPeminjaman]
        );
    }

    public function rejectPending(int $idPeminjaman, int $idPetugas, ?string $catatan): bool
    {
        return $this->db->execute(
            "UPDATE peminjaman SET status = 'ditolak', id_petugas = ?, catatan = ? WHERE id_peminjaman = ? AND status = 'menunggu'",
            [$idPetugas, $catatan, $idPeminjaman]
        ) > 0;
    }

    public function adjustBarangStock(int $idBarang, int $delta): void
    {
        $this->db->execute(
            'UPDATE barang SET stok = stok + ? WHERE id_barang = ?',
            [$delta, $idBarang]
        );
    }

    public function setStatus(int $idPeminjaman, string $status): void
    {
        $this->db->execute(
            'UPDATE peminjaman SET status = ? WHERE id_peminjaman = ?',
            [$status, $idPeminjaman]
        );
    }

    public function paginateByUser(int $idUser, PeminjamanFilter $filter): array
    {
        ['whereSql' => $whereSql, 'params' => $params] = $filter->buildWhere();
        $userClause = $whereSql === '' ? 'WHERE p.id_user = ?' : "{$whereSql} AND p.id_user = ?";
        $allParams = [...$params, $idUser];

        $countRow = $this->db->fetchOne(
            "SELECT COUNT(*) AS total,
                    COALESCE(SUM(p.jumlah), 0) AS total_unit,
                    COALESCE(SUM(COALESCE(pg.denda, 0.00)), 0.00) AS total_denda
             FROM peminjaman p
             INNER JOIN users u ON u.id_user = p.id_user
             INNER JOIN barang b ON b.id_barang = p.id_barang
             INNER JOIN kategori k ON k.id_kategori = b.id_kategori
             LEFT JOIN pengembalian pg ON pg.id_peminjaman = p.id_peminjaman
             {$userClause}",
            $allParams
        );
        $total = (int) ($countRow['total'] ?? 0);

        $orderSql = $filter->orderBySql();
        $items = $this->db->fetchAll(
            "SELECT p.id_peminjaman, p.id_user, u.nama_lengkap AS peminjam, u.username AS username_peminjam,
                    p.id_barang, b.kode_barang, b.barcode, b.nama_barang, k.nama_kategori,
                    p.id_petugas, ptg.nama_lengkap AS nama_petugas_penyetuju,
                    p.jumlah, p.tgl_pengajuan, p.tgl_pinjam, p.tgl_kembali_rencana, p.status, p.catatan,
                    pg.id_pengembalian, pg.tgl_kembali, pg.kondisi_kembali, pg.status_denda, pg.tgl_bayar_denda,
                    COALESCE(pg.hari_terlambat,
                        CASE
                            WHEN p.status = 'disetujui' AND p.tgl_kembali_rencana < CURDATE()
                            THEN DATEDIFF(CURDATE(), p.tgl_kembali_rencana)
                            ELSE 0
                        END
                    ) AS hari_terlambat,
                    COALESCE(pg.denda, 0.00) AS denda,
                    pg.catatan AS catatan_pengembalian,
                    p_terima.nama_lengkap AS nama_petugas_penerima
             FROM peminjaman p
             INNER JOIN users u ON u.id_user = p.id_user
             INNER JOIN barang b ON b.id_barang = p.id_barang
             INNER JOIN kategori k ON k.id_kategori = b.id_kategori
             LEFT JOIN users ptg ON ptg.id_user = p.id_petugas
             LEFT JOIN pengembalian pg ON pg.id_peminjaman = p.id_peminjaman
             LEFT JOIN users p_terima ON p_terima.id_user = pg.id_petugas
             {$userClause}
             {$orderSql}
             LIMIT ? OFFSET ?",
            [...$allParams, $filter->perPage, $filter->offset()]
        );

        $meta = $this->buildPaginationMeta($total, $filter->page, $filter->perPage);
        $meta['summary'] = [
            'total_transaksi' => $total,
            'total_unit' => (int) ($countRow['total_unit'] ?? 0),
            'total_denda' => (float) ($countRow['total_denda'] ?? 0),
        ];

        return [
            'items' => $items,
            'meta' => $meta,
        ];
    }

    public function findStrukDetailForUser(int $idPeminjaman, int $idUser): ?array
    {
        return $this->db->fetchOne(
            "SELECT p.id_peminjaman, p.jumlah, p.tgl_pengajuan, p.tgl_pinjam, p.tgl_kembali_rencana,
                    p.status, p.catatan,
                    u.id_user AS id_peminjam, u.nama_lengkap AS nama_peminjam, u.username AS username_peminjam, u.no_telp AS telp_peminjam,
                    b.id_barang, b.kode_barang, b.barcode, b.nama_barang, k.nama_kategori,
                    ptg.nama_lengkap AS nama_petugas_penyetuju,
                    pg.id_pengembalian, pg.tgl_kembali, pg.kondisi_kembali, pg.hari_terlambat, pg.denda,
                    pg.status_denda, pg.tgl_bayar_denda,
                    pg.catatan AS catatan_pengembalian,
                    p_terima.nama_lengkap AS nama_petugas_penerima
             FROM peminjaman p
             INNER JOIN users u ON u.id_user = p.id_user
             INNER JOIN barang b ON b.id_barang = p.id_barang
             INNER JOIN kategori k ON k.id_kategori = b.id_kategori
             LEFT JOIN users ptg ON ptg.id_user = p.id_petugas
             LEFT JOIN pengembalian pg ON pg.id_peminjaman = p.id_peminjaman
             LEFT JOIN users p_terima ON p_terima.id_user = pg.id_petugas
             WHERE p.id_peminjaman = ? AND p.id_user = ?
             LIMIT 1",
            [$idPeminjaman, $idUser]
        );
    }

    public function getUserDashboardStats(int $idUser): array
    {
        $row = $this->db->fetchOne(
            "SELECT
                COUNT(*) AS total_transaksi,
                SUM(CASE WHEN status IN ('menunggu', 'disetujui') THEN 1 ELSE 0 END) AS aktif_kuota,
                SUM(CASE WHEN status = 'menunggu' THEN 1 ELSE 0 END) AS menunggu,
                SUM(CASE WHEN status = 'disetujui' THEN 1 ELSE 0 END) AS sedang_dipinjam,
                SUM(CASE WHEN status = 'dikembalikan' THEN 1 ELSE 0 END) AS dikembalikan,
                SUM(CASE WHEN status = 'ditolak' THEN 1 ELSE 0 END) AS ditolak,
                SUM(CASE WHEN status = 'disetujui' AND tgl_kembali_rencana < CURDATE() THEN 1 ELSE 0 END) AS terlambat
             FROM peminjaman
             WHERE id_user = ?",
            [$idUser]
        );

        return [
            'total_transaksi' => (int) ($row['total_transaksi'] ?? 0),
            'aktif_kuota' => (int) ($row['aktif_kuota'] ?? 0),
            'maks_kuota' => 3,
            'menunggu' => (int) ($row['menunggu'] ?? 0),
            'sedang_dipinjam' => (int) ($row['sedang_dipinjam'] ?? 0),
            'dikembalikan' => (int) ($row['dikembalikan'] ?? 0),
            'ditolak' => (int) ($row['ditolak'] ?? 0),
            'terlambat' => (int) ($row['terlambat'] ?? 0),
        ];
    }
}
