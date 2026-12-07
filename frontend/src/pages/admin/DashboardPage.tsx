import React, { useEffect, useState } from 'react';
import { AlertTriangle, Banknote, Box, ClipboardCheck, Users } from 'lucide-react';
import { AuthenticatedLayout } from '../../layouts/AuthenticatedLayout';
import { adminApi, ApiError } from '../../services/api';
import type { DashboardOverview } from '../../types';
import { Badge } from '../../components/ui/Badge';

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount);
}

export const DashboardPage: React.FC = () => {
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    adminApi
      .dashboard()
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : 'Gagal memuat dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <AuthenticatedLayout title="Dashboard Admin">
      {error && <div className="alert alert-danger">{error}</div>}

      {loading ? (
        <div className="card">
          <div className="card-body" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
            Memuat ringkasan sistem...
          </div>
        </div>
      ) : (
        data && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div className="grid-auto-4">
              <div className="stat-card">
                <div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                    Total Pengguna
                  </div>
                  <div style={{ fontSize: '1.65rem', fontWeight: 700, marginTop: '0.25rem' }}>
                    {data.summary.users.total_users}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--success)', marginTop: '0.2rem' }}>
                    {data.summary.users.users_aktif} akun aktif
                  </div>
                </div>
                <div className="stat-icon" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
                  <Users size={20} />
                </div>
              </div>

              <div className="stat-card">
                <div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                    Stok Tersedia / Total Aset
                  </div>
                  <div style={{ fontSize: '1.65rem', fontWeight: 700, marginTop: '0.25rem' }}>
                    {data.summary.inventory.total_stok_tersedia}
                    <span style={{ fontSize: '0.95rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                      {' '}
                      / {data.summary.inventory.total_aset_unit} unit
                    </span>
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                    {data.summary.inventory.total_jenis_barang} jenis barang
                  </div>
                </div>
                <div className="stat-icon" style={{ background: 'var(--info-soft)', color: 'var(--info)' }}>
                  <Box size={20} />
                </div>
              </div>

              <div className="stat-card">
                <div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                    Peminjaman Aktif &amp; Menunggu
                  </div>
                  <div style={{ fontSize: '1.65rem', fontWeight: 700, marginTop: '0.25rem' }}>
                    {data.summary.loans.sedang_dipinjam_transaksi}
                    <span style={{ fontSize: '0.95rem', color: 'var(--warning)', fontWeight: 600 }}>
                      {' '}
                      (+{data.summary.loans.menunggu} menunggu)
                    </span>
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--danger)', marginTop: '0.2rem' }}>
                    {data.summary.loans.terlambat} transaksi terlambat
                  </div>
                </div>
                <div className="stat-icon" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}>
                  <ClipboardCheck size={20} />
                </div>
              </div>

              <div className="stat-card">
                <div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                    Total Denda Terkumpul
                  </div>
                  <div style={{ fontSize: '1.45rem', fontWeight: 700, marginTop: '0.25rem' }}>
                    {formatRupiah(Number(data.summary.total_denda))}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                    {data.summary.loans.dikembalikan} transaksi selesai
                  </div>
                </div>
                <div className="stat-icon" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
                  <Banknote size={20} />
                </div>
              </div>
            </div>

            <div className="grid-auto-2">
              <div className="card">
                <div className="card-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700 }}>
                    <AlertTriangle size={18} color="var(--danger)" />
                    <span>Peminjaman Terlambat</span>
                  </div>
                  <Badge variant={data.overdue_loans.length > 0 ? 'danger' : 'success'}>
                    {data.overdue_loans.length} aktif terlambat
                  </Badge>
                </div>
                <div className="table-responsive">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Peminjam</th>
                        <th>Barang</th>
                        <th>Terlambat</th>
                        <th>Estimasi Denda</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.overdue_loans.length === 0 ? (
                        <tr>
                          <td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                            Tidak ada peminjaman terlambat.
                          </td>
                        </tr>
                      ) : (
                        data.overdue_loans.map((item) => (
                          <tr key={item.id_peminjaman}>
                            <td>{item.peminjam}</td>
                            <td>
                              {item.nama_barang} ({item.jumlah}x)
                            </td>
                            <td>
                              <Badge variant="danger">{item.hari_terlambat} hari</Badge>
                            </td>
                            <td style={{ fontWeight: 600 }}>{formatRupiah(Number(item.estimasi_denda))}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <span style={{ fontWeight: 700 }}>Aktivitas Terbaru</span>
                  <Badge variant="neutral">{data.recent_logs.length} log terakhir</Badge>
                </div>
                <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {data.recent_logs.length === 0 ? (
                    <div style={{ color: 'var(--text-muted)', textAlign: 'center' }}>Belum ada log aktivitas.</div>
                  ) : (
                    data.recent_logs.map((log) => (
                      <div
                        key={log.id_log}
                        style={{
                          paddingBottom: '0.65rem',
                          borderBottom: '1px solid var(--border)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: '0.75rem',
                          alignItems: 'flex-start',
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>
                            {log.aktivitas}{' '}
                            <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>
                              oleh {log.nama_user}
                            </span>
                          </div>
                          {log.keterangan && (
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                              {log.keterangan}
                            </div>
                          )}
                        </div>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                          {log.waktu}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )
      )}
    </AuthenticatedLayout>
  );
};
