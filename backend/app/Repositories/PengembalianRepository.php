<?php
namespace App\Repositories;

use App\Contracts\PengembalianInterface;
use App\Filters\PengembalianFilter;
use App\Models\Pengembalian;
use Core\Database;

final class PengembalianRepository extends BaseRepository implements PengembalianInterface
{
    public function __construct(Database $db, Pengembalian $model)
    {
        parent::__construct($db, $model);
    }

    public function paginate(PengembalianFilter $filter): array
    {
        ['whereSql' => $whereSql, 'params' => $params] = $filter->buildWhere();

        $countRow = $this->db->fetchOne(
            "SELECT COUNT(*) AS total
             FROM pengembalian pg
             INNER JOIN peminjaman p ON p.id_peminjaman = pg.id_peminjaman
             INNER JOIN users u ON u.id_user = p.id_user
             INNER JOIN barang b ON b.id_barang = p.id_barang
             {$whereSql}",
            $params
        );
        $total = (int) ($countRow['total'] ?? 0);

        $orderSql = $filter->orderBySql();
        $items = $this->db->fetchAll(
            "SELECT pg.id_pengembalian, pg.id_peminjaman, pg.id_petugas, pg.tgl_kembali,
                    pg.kondisi_kembali, pg.hari_terlambat, pg.denda, pg.status_denda, pg.tgl_bayar_denda, pg.catatan,
                    p.jumlah, p.tgl_pinjam, p.tgl_kembali_rencana,
                    u.nama_lengkap AS peminjam, u.username AS username_peminjam,
                    b.kode_barang, b.nama_barang,
                    ptg.nama_lengkap AS nama_petugas_penerima
             FROM pengembalian pg
             INNER JOIN peminjaman p ON p.id_peminjaman = pg.id_peminjaman
             INNER JOIN users u ON u.id_user = p.id_user
             INNER JOIN barang b ON b.id_barang = p.id_barang
             INNER JOIN users ptg ON ptg.id_user = pg.id_petugas
             {$whereSql}
             {$orderSql}
             LIMIT ? OFFSET ?",
            [...$params, $filter->perPage, $filter->offset()]
        );

        return [
            'items' => $items,
            'meta' => $this->buildPaginationMeta($total, $filter->page, $filter->perPage),
        ];
    }

    public function findByPeminjaman(int $idPeminjaman): ?array
    {
        return $this->db->fetchOne(
            'SELECT pg.*, u.nama_lengkap AS nama_petugas_penerima
             FROM pengembalian pg
             INNER JOIN users u ON u.id_user = pg.id_petugas
             WHERE pg.id_peminjaman = ?
             LIMIT 1',
            [$idPeminjaman]
        );
    }

    public function getTotalDenda(): float
    {
        $row = $this->db->fetchOne('SELECT COALESCE(SUM(denda), 0) AS total_denda FROM pengembalian');
        return (float) ($row['total_denda'] ?? 0);
    }

    public function getDendaSummary(): array
    {
        $agg = $this->db->fetchOne(
            "SELECT
                COALESCE(SUM(denda), 0) AS total_denda,
                COALESCE(SUM(CASE WHEN denda > 0 AND status_denda = 'belum_lunas' THEN denda ELSE 0 END), 0) AS total_belum_lunas,
                COALESCE(SUM(CASE WHEN denda > 0 AND status_denda = 'lunas' THEN denda ELSE 0 END), 0) AS total_lunas,
                SUM(CASE WHEN denda > 0 AND status_denda = 'belum_lunas' THEN 1 ELSE 0 END) AS kasus_belum_lunas,
                SUM(CASE WHEN denda > 0 AND status_denda = 'lunas' THEN 1 ELSE 0 END) AS kasus_lunas
             FROM pengembalian"
        );

        $running = $this->db->fetchOne(
            "SELECT
                COUNT(*) AS kasus_berjalan,
                COALESCE(SUM(fn_hitung_denda(tgl_kembali_rencana, CURDATE(), jumlah)), 0) AS estimasi_berjalan
             FROM peminjaman
             WHERE status = 'disetujui' AND tgl_kembali_rencana < CURDATE()"
        );

        $rekapPeminjam = $this->db->fetchAll(
            "SELECT u.id_user, u.nama_lengkap, u.username, u.no_telp,
                    COUNT(pg.id_pengembalian) AS jumlah_kasus,
                    COALESCE(SUM(pg.denda), 0) AS total_denda,
                    COALESCE(SUM(CASE WHEN pg.status_denda = 'belum_lunas' THEN pg.denda ELSE 0 END), 0) AS belum_lunas,
                    COALESCE(SUM(CASE WHEN pg.status_denda = 'lunas' THEN pg.denda ELSE 0 END), 0) AS sudah_lunas
             FROM pengembalian pg
             INNER JOIN peminjaman p ON p.id_peminjaman = pg.id_peminjaman
             INNER JOIN users u ON u.id_user = p.id_user
             GROUP BY u.id_user, u.nama_lengkap, u.username, u.no_telp
             HAVING SUM(pg.denda) > 0
             ORDER BY belum_lunas DESC, total_denda DESC"
        );

        return [
            'tarif_per_hari' => 2000,
            'total_denda' => (float) ($agg['total_denda'] ?? 0),
            'total_belum_lunas' => (float) ($agg['total_belum_lunas'] ?? 0),
            'total_lunas' => (float) ($agg['total_lunas'] ?? 0),
            'kasus_belum_lunas' => (int) ($agg['kasus_belum_lunas'] ?? 0),
            'kasus_lunas' => (int) ($agg['kasus_lunas'] ?? 0),
            'kasus_berjalan' => (int) ($running['kasus_berjalan'] ?? 0),
            'estimasi_berjalan' => (float) ($running['estimasi_berjalan'] ?? 0),
            'rekap_per_peminjam' => $rekapPeminjam,
        ];
    }

    public function getUnpaidFineByUser(int $idUser): array
    {
        $row = $this->db->fetchOne(
            "SELECT
                COUNT(pg.id_pengembalian) AS kasus_belum_lunas,
                COALESCE(SUM(pg.denda), 0) AS total_belum_lunas
             FROM pengembalian pg
             INNER JOIN peminjaman p ON p.id_peminjaman = pg.id_peminjaman
             WHERE p.id_user = ?
               AND pg.denda > 0
               AND pg.status_denda = 'belum_lunas'",
            [$idUser]
        );

        return [
            'kasus_belum_lunas' => (int) ($row['kasus_belum_lunas'] ?? 0),
            'total_belum_lunas' => (float) ($row['total_belum_lunas'] ?? 0),
        ];
    }

    public function getByUser(int $idUser): array
    {
        return $this->db->fetchAll(
            "SELECT pg.id_pengembalian, pg.id_peminjaman, pg.tgl_kembali, pg.kondisi_kembali,
                    pg.hari_terlambat, pg.denda, pg.status_denda, pg.tgl_bayar_denda, pg.catatan,
                    p.jumlah, p.tgl_pinjam, p.tgl_kembali_rencana,
                    b.kode_barang, b.nama_barang,
                    ptg.nama_lengkap AS nama_petugas_penerima
             FROM pengembalian pg
             INNER JOIN peminjaman p ON p.id_peminjaman = pg.id_peminjaman
             INNER JOIN barang b ON b.id_barang = p.id_barang
             INNER JOIN users ptg ON ptg.id_user = pg.id_petugas
             WHERE p.id_user = ?
             ORDER BY pg.id_pengembalian DESC",
            [$idUser]
        );
    }
}
