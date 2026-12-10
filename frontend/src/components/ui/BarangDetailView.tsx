import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Download } from 'lucide-react';
import { ApiError } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { downloadBarcodeStickerPng } from '../../utils/barcodeDownload';
import type { ApiResponse, Barang, BarangRiwayatItem, BarangUnitItem } from '../../types';
import { Badge } from './Badge';
import { BarcodeSvg } from './BarcodeSvg';
import { DataTable, type Column } from './DataTable';
import { Modal } from './Modal';
import { Pagination } from './Pagination';
import { PrimaryButton } from './PrimaryButton';
import { SecondaryButton } from './SecondaryButton';

interface BarangDetailViewProps {
  idBarang: number;
  backTo: string;
  backLabel: string;
  fetchDetail: (id: number) => Promise<ApiResponse<Barang>>;
  fetchUnits?: (id: number) => Promise<ApiResponse<BarangUnitItem[]>>;
  fetchRiwayat?: (id: number) => Promise<ApiResponse<BarangRiwayatItem[]>>;
  renderActions?: (barang: Barang, reload: () => void) => React.ReactNode;
}

const kondisiVariant = (kondisi: string) =>
  kondisi === 'baik' ? 'success' : kondisi === 'rusak ringan' ? 'warning' : 'danger';

const unitVariant = (status: string) =>
  status === 'tersedia' ? 'success' : status === 'dipinjam' ? 'info' : 'danger';

const riwayatVariant = (status: string) =>
  status === 'disetujui' ? 'info' : status === 'dikembalikan' ? 'success' : status === 'ditolak' ? 'danger' : 'warning';

const formatTanggal = (value: string | null): string =>
  value ? new Date(value).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';

const formatRupiah = (value: number): string =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);

export const BarangDetailView: React.FC<BarangDetailViewProps> = ({
  idBarang,
  backTo,
  backLabel,
  fetchDetail,
  fetchUnits,
  fetchRiwayat,
  renderActions,
}) => {
  const { notify } = useToast();
  const [barang, setBarang] = useState<Barang | null>(null);
  const [units, setUnits] = useState<BarangUnitItem[]>([]);
  const [riwayat, setRiwayat] = useState<BarangRiwayatItem[]>([]);
  const [unitPage, setUnitPage] = useState(1);
  const [riwayatPage, setRiwayatPage] = useState(1);
  const [focusedUnit, setFocusedUnit] = useState<BarangUnitItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const [detailRes, unitsRes, riwayatRes] = await Promise.all([
          fetchDetail(idBarang),
          fetchUnits ? fetchUnits(idBarang) : Promise.resolve(null),
          fetchRiwayat ? fetchRiwayat(idBarang) : Promise.resolve(null),
        ]);
        if (!active) return;
        setBarang(detailRes.data);
        setUnits(unitsRes?.data ?? []);
        setRiwayat(riwayatRes?.data ?? []);
        setUnitPage(1);
        setRiwayatPage(1);
      } catch (err) {
        if (active) {
          setBarang(null);
          notify('danger', err instanceof ApiError ? err.message : 'Gagal memuat detail barang.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idBarang, reloadKey]);

  const unitColumns: Column<BarangUnitItem>[] = [
    { key: 'kode', header: 'Kode Unit', render: (u) => <code style={{ fontWeight: 700 }}>{u.kode_unit}</code> },
    {
      key: 'barcode',
      header: 'Barcode (Klik untuk Fokus)',
      render: (u) => (
        <button
          type="button"
          onClick={() => setFocusedUnit(u)}
          title="Klik untuk memperbesar 1 barcode ini (mudah di-scan)"
          style={{
            background: '#ffffff',
            border: '1px solid var(--border-soft)',
            borderRadius: '4px',
            padding: '2px 5px',
            cursor: 'pointer',
          }}
        >
          <BarcodeSvg value={u.barcode_unit} width={1} height={22} fontSize={8} margin={1} />
        </button>
      ),
    },
    { key: 'kondisi', header: 'Kondisi', render: (u) => <Badge variant={kondisiVariant(u.kondisi)}>{u.kondisi}</Badge> },
    { key: 'status', header: 'Status', render: (u) => <Badge variant={unitVariant(u.status)}>{u.status}</Badge> },
    {
      key: 'unduh',
      header: 'Stiker',
      render: (u) => (
        <SecondaryButton
          size="sm"
          title={`Unduh stiker ${u.barcode_unit}.png siap tempel`}
          onClick={() =>
            downloadBarcodeStickerPng({
              code: u.barcode_unit || u.kode_unit,
              namaBarang: barang?.nama_barang || u.nama_barang,
              namaKategori: barang?.nama_kategori || u.nama_kategori,
            })
          }
        >
          <Download size={13} />
          Unduh PNG
        </SecondaryButton>
      ),
    },
  ];

  const riwayatColumns: Column<BarangRiwayatItem>[] = [
    { key: 'peminjam', header: 'Peminjam', render: (r) => <strong>{r.peminjam}</strong> },
    { key: 'jumlah', header: 'Jumlah', render: (r) => `${r.jumlah} unit` },
    { key: 'pinjam', header: 'Tgl Pinjam', render: (r) => formatTanggal(r.tgl_pinjam) },
    { key: 'rencana', header: 'Rencana Kembali', render: (r) => formatTanggal(r.tgl_kembali_rencana) },
    { key: 'kembali', header: 'Dikembalikan', render: (r) => formatTanggal(r.tgl_kembali) },
    {
      key: 'denda',
      header: 'Denda',
      render: (r) => (r.denda > 0 ? `${formatRupiah(r.denda)} (${r.hari_terlambat} hari)` : '-'),
    },
    { key: 'status', header: 'Status', render: (r) => <Badge variant={riwayatVariant(r.status)}>{r.status}</Badge> },
  ];

  if (loading && !barang) {
    return <div className="card"><div className="card-body">Memuat detail barang...</div></div>;
  }

  if (!barang) {
    return (
      <div className="card">
        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <span>Barang tidak ditemukan atau tidak dapat dimuat.</span>
          <Link to={backTo} className="btn btn-secondary btn-sm" style={{ width: 'fit-content' }}>
            <ArrowLeft size={14} />
            {backLabel}
          </Link>
        </div>
      </div>
    );
  }

  const tersedia = barang.stok;
  const dipinjam = barang.sedang_dipinjam ?? 0;
  const totalAset = barang.total_aset ?? tersedia + dipinjam;

  const unitPerPage = 10;
  const pagedUnits = units.slice((unitPage - 1) * unitPerPage, unitPage * unitPerPage);
  const riwayatPerPage = 5;
  const pagedRiwayat = riwayat.slice((riwayatPage - 1) * riwayatPerPage, riwayatPage * riwayatPerPage);
  const totalDendaBarang = riwayat.reduce((sum, r) => sum + Number(r.denda ?? 0), 0);

  return (
    <div className="detail-page">
      <div className="detail-toolbar">
        <Link to={backTo} className="btn btn-secondary btn-sm">
          <ArrowLeft size={14} />
          {backLabel}
        </Link>
        <div className="detail-actions">{renderActions?.(barang, () => setReloadKey((k) => k + 1))}</div>
      </div>

      <div className="card">
        <div className="card-body detail-hero">
          <div className="detail-photo">
            {barang.gambar ? (
              <img src={barang.gambar} alt={barang.nama_barang} />
            ) : (
              <span className="detail-photo-empty">Belum ada foto</span>
            )}
          </div>

          <div className="detail-info">
            <div className="detail-badges">
              <Badge variant="primary">{barang.nama_kategori}</Badge>
              <Badge variant={kondisiVariant(barang.kondisi)}>{barang.kondisi}</Badge>
              <Badge variant={tersedia > 0 ? 'success' : 'danger'}>{tersedia > 0 ? 'Tersedia' : 'Stok Habis'}</Badge>
            </div>
            <h2 className="detail-title">{barang.nama_barang}</h2>
            <div className="detail-code">
              Kode: <code>{barang.kode_barang}</code>
            </div>
            <p className="detail-desc">{barang.keterangan || 'Tidak ada keterangan tambahan.'}</p>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <div className="detail-barcode">
                <BarcodeSvg value={barang.barcode || barang.kode_barang} width={1.4} height={38} fontSize={11} margin={2} />
              </div>
              <SecondaryButton
                size="sm"
                onClick={() =>
                  downloadBarcodeStickerPng({
                    code: barang.barcode || barang.kode_barang,
                    namaBarang: barang.nama_barang,
                    namaKategori: barang.nama_kategori,
                  })
                }
                title="Unduh gambar stiker kode batang induk siap tempel"
              >
                <Download size={14} />
                Unduh Stiker PNG
              </SecondaryButton>
            </div>
          </div>
        </div>
      </div>

      <div className="detail-stats">
        <div className="kpi-box">
          <div className="detail-stat-label">Tersedia</div>
          <div className="detail-stat-value" style={{ color: 'var(--success)' }}>{tersedia}</div>
        </div>
        <div className="kpi-box">
          <div className="detail-stat-label">Sedang Dipinjam</div>
          <div className="detail-stat-value">{dipinjam}</div>
        </div>
        <div className="kpi-box">
          <div className="detail-stat-label">Total Aset</div>
          <div className="detail-stat-value">{totalAset}</div>
        </div>
      </div>

      {fetchUnits && (
        <div className="card">
          <div className="card-header">
            <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Unit Barcode ({units.length})</div>
          </div>
          <DataTable columns={unitColumns} data={pagedUnits} rowKey={(u) => u.id_unit} loading={loading} />
          <Pagination
            meta={{
              total: units.length,
              page: unitPage,
              per_page: unitPerPage,
              last_page: Math.max(1, Math.ceil(units.length / unitPerPage)),
            }}
            onPageChange={setUnitPage}
          />
        </div>
      )}

      {fetchRiwayat && (
        <div className="card">
          <div className="card-header">
            <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Riwayat Peminjaman Terbaru</div>
            <Badge variant={totalDendaBarang > 0 ? 'danger' : 'success'}>
              Total Denda: {formatRupiah(totalDendaBarang)}
            </Badge>
          </div>
          <DataTable columns={riwayatColumns} data={pagedRiwayat} rowKey={(r) => r.id_peminjaman} loading={loading} />
          <Pagination
            meta={{
              total: riwayat.length,
              page: riwayatPage,
              per_page: riwayatPerPage,
              last_page: Math.max(1, Math.ceil(riwayat.length / riwayatPerPage)),
            }}
            onPageChange={setRiwayatPage}
          />
        </div>
      )}

      <Modal
        open={focusedUnit !== null}
        title={`Stiker Unit: ${focusedUnit?.kode_unit ?? ''}`}
        onClose={() => setFocusedUnit(null)}
      >
        {focusedUnit && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
            <div className="barcode-sticker" style={{ width: '100%', maxWidth: 340, padding: '1rem' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569' }}>
                LAB RPL · SMK PGRI 2 PONOROGO
              </div>
              <div style={{ fontSize: '0.95rem', fontWeight: 800, margin: '4px 0 8px' }}>
                {barang.nama_barang}
              </div>
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <BarcodeSvg value={focusedUnit.barcode_unit} width={2.1} height={64} fontSize={14} margin={6} />
              </div>
              <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 4 }}>
                {barang.nama_kategori}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', width: '100%' }}>
              <SecondaryButton onClick={() => setFocusedUnit(null)}>Tutup</SecondaryButton>
              <PrimaryButton
                onClick={() =>
                  downloadBarcodeStickerPng({
                    code: focusedUnit.barcode_unit || focusedUnit.kode_unit,
                    namaBarang: barang.nama_barang,
                    namaKategori: barang.nama_kategori,
                  })
                }
              >
                <Download size={15} />
                Unduh Stiker PNG
              </PrimaryButton>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
