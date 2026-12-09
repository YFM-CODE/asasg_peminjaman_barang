import React, { useEffect, useState } from 'react';
import { AlertTriangle, Banknote, ClipboardCheck, Package, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AuthenticatedLayout } from '../../layouts/AuthenticatedLayout';
import { ApiError, peminjamApi } from '../../services/api';
import type { PeminjamDashboardOverview } from '../../types';

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount);
}

export const PeminjamDashboardPage: React.FC = () => {
  const [data, setData] = useState<PeminjamDashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    peminjamApi
      .dashboard()
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : 'Gagal memuat dashboard peminjam.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <AuthenticatedLayout title="Dashboard Peminjam">
      {error && <div className="alert alert-danger">{error}</div>}
      {loading ? (
        <div className="card">
          <div className="card-body" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
            Memuat data peminjaman Anda...
          </div>
        </div>
      ) : (
        data && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            {data.is_blocked_by_fine && (
              <div className="alert alert-danger" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: 0 }}>
                <ShieldAlert size={22} />
                <div>
                  <strong>Akun Sementara Diblokir untuk Pengajuan Baru!</strong>
                  <div style={{ fontSize: '0.84rem' }}>
                    Anda memiliki {data.denda.kasus_belum_lunas} denda belum lunas sebesar{' '}
                    <strong>{formatRupiah(Number(data.denda.total_belum_lunas))}</strong>. Silakan lunasi di loket Petugas agar dapat meminjam kembali.
                  </div>
                </div>
              </div>
            )}

            <div className="grid-auto-4">
              <div className="stat-card">
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                    KUOTA AKTIF SAYA
                  </div>
                  <div style={{ fontSize: '1.65rem', fontWeight: 700 }}>
                    {data.stats.aktif_kuota} / {data.stats.maks_kuota}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: data.can_borrow ? 'var(--success)' : 'var(--danger)' }}>
                    {data.can_borrow ? 'Dapat mengajukan pinjaman' : 'Pengajuan terkunci'}
                  </div>
                </div>
                <div className="stat-icon" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
                  <Package size={20} />
                </div>
              </div>

              <div className="stat-card">
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                    SEDANG DIPINJAM
                  </div>
                  <div style={{ fontSize: '1.65rem', fontWeight: 700 }}>
                    {data.stats.sedang_dipinjam}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--warning)' }}>
                    +{data.stats.menunggu} menunggu persetujuan
                  </div>
                </div>
                <div className="stat-icon" style={{ background: 'var(--info-soft)', color: 'var(--info)' }}>
                  <ClipboardCheck size={20} />
                </div>
              </div>

              <div className="stat-card">
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                    TERLAMBAT AKTIF
                  </div>
                  <div style={{ fontSize: '1.65rem', fontWeight: 700, color: data.stats.terlambat > 0 ? 'var(--danger)' : undefined }}>
                    {data.stats.terlambat}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {data.stats.dikembalikan} sudah dikembalikan
                  </div>
                </div>
                <div className="stat-icon" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}>
                  <AlertTriangle size={20} />
                </div>
              </div>

              <div className="stat-card">
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                    TUNGGAKAN DENDA
                  </div>
                  <div style={{ fontSize: '1.45rem', fontWeight: 700, color: data.is_blocked_by_fine ? 'var(--danger)' : 'var(--success)' }}>
                    {formatRupiah(Number(data.denda.total_belum_lunas))}
                  </div>
                  <Link to="/peminjam/riwayat" style={{ fontSize: '0.78rem', color: 'var(--primary)', fontWeight: 600 }}>
                    Lihat rincian denda &rarr;
                  </Link>
                </div>
                <div className="stat-icon" style={{ background: data.is_blocked_by_fine ? 'var(--danger-soft)' : 'var(--success-soft)', color: data.is_blocked_by_fine ? 'var(--danger)' : 'var(--success)' }}>
                  <Banknote size={20} />
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>Butuh meminjam peralatan praktikum?</div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                    Buka katalog alat tersedia, pilih jumlah, dan ajukan peminjaman. Maksimal 3 peminjaman aktif per siswa.
                  </div>
                </div>
                <Link to="/peminjam/katalog" className="btn btn-primary">
                  Buka Katalog Alat
                </Link>
              </div>
            </div>
          </div>
        )
      )}
    </AuthenticatedLayout>
  );
};
