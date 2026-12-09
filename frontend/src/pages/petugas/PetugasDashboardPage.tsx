import React, { useEffect, useState } from 'react';
import { AlertTriangle, Banknote, Box, ClipboardCheck, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AuthenticatedLayout } from '../../layouts/AuthenticatedLayout';
import { ApiError, petugasApi } from '../../services/api';
import type { DashboardOverview, DendaSummary } from '../../types';
import { Badge } from '../../components/ui/Badge';

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount);
}

export const PetugasDashboardPage: React.FC = () => {
  const [data, setData] = useState<(DashboardOverview & { denda_summary?: DendaSummary }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    petugasApi
      .dashboard()
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : 'Gagal memuat dashboard loket.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <AuthenticatedLayout title="Dashboard Loket Petugas">
      {error && <div className="alert alert-danger">{error}</div>}
      {loading ? (
        <div className="card">
          <div className="card-body" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
            Memuat data loket...
          </div>
        </div>
      ) : (
        data && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div className="grid-auto-4">
              <div className="stat-card">
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                    ANTREAN MENUNGGU
                  </div>
                  <div style={{ fontSize: '1.65rem', fontWeight: 700, color: 'var(--warning)' }}>
                    {data.summary.loans.menunggu}
                  </div>
                  <Link to="/petugas/transaksi" style={{ fontSize: '0.78rem', color: 'var(--primary)', fontWeight: 600 }}>
                    Proses persetujuan &rarr;
                  </Link>
                </div>
                <div className="stat-icon" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}>
                  <Clock size={20} />
                </div>
              </div>

              <div className="stat-card">
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                    SEDANG DIPINJAM
                  </div>
                  <div style={{ fontSize: '1.65rem', fontWeight: 700 }}>
                    {data.summary.loans.sedang_dipinjam_transaksi}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--danger)' }}>
                    {data.summary.loans.terlambat} terlambat jatuh tempo
                  </div>
                </div>
                <div className="stat-icon" style={{ background: 'var(--info-soft)', color: 'var(--info)' }}>
                  <ClipboardCheck size={20} />
                </div>
              </div>

              <div className="stat-card">
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                    STOK TERSEDIA
                  </div>
                  <div style={{ fontSize: '1.65rem', fontWeight: 700 }}>
                    {data.summary.inventory.total_stok_tersedia}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    {data.summary.inventory.total_jenis_barang} jenis barang
                  </div>
                </div>
                <div className="stat-icon" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
                  <Box size={20} />
                </div>
              </div>

              <div className="stat-card">
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                    DENDA BELUM LUNAS
                  </div>
                  <div style={{ fontSize: '1.45rem', fontWeight: 700, color: 'var(--danger)' }}>
                    {formatRupiah(Number(data.denda_summary?.total_belum_lunas ?? 0))}
                  </div>
                  <Link to="/petugas/denda" style={{ fontSize: '0.78rem', color: 'var(--primary)', fontWeight: 600 }}>
                    Buka loket denda &rarr;
                  </Link>
                </div>
                <div className="stat-icon" style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}>
                  <Banknote size={20} />
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700 }}>
                  <AlertTriangle size={18} color="var(--danger)" />
                  <span>Peminjaman Aktif Terlambat</span>
                </div>
                <Badge variant={data.overdue_loans.length > 0 ? 'danger' : 'success'}>
                  {data.overdue_loans.length} terlambat
                </Badge>
              </div>
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Peminjam</th>
                      <th>Barang</th>
                      <th>Rencana Kembali</th>
                      <th>Terlambat</th>
                      <th>Estimasi Denda</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.overdue_loans.length === 0 ? (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                          Tidak ada peminjaman terlambat saat ini.
                        </td>
                      </tr>
                    ) : (
                      data.overdue_loans.map((item) => (
                        <tr key={item.id_peminjaman}>
                          <td><strong>{item.peminjam}</strong></td>
                          <td>{item.nama_barang} ({item.jumlah} unit)</td>
                          <td>{item.tgl_kembali_rencana}</td>
                          <td><Badge variant="danger">{item.hari_terlambat} hari</Badge></td>
                          <td style={{ fontWeight: 700 }}>{formatRupiah(Number(item.estimasi_denda))}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )
      )}
    </AuthenticatedLayout>
  );
};
