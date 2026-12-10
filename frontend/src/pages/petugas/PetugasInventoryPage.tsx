import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, FileSpreadsheet, FileText, ScanLine, Search, X } from 'lucide-react';
import { AuthenticatedLayout } from '../../layouts/AuthenticatedLayout';
import { ApiError, petugasApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { playScanBeep } from '../../utils/sound';
import type { Barang, Kategori, PaginationMeta } from '../../types';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Pagination } from '../../components/ui/Pagination';
import { Badge } from '../../components/ui/Badge';
import { BarcodeSvg } from '../../components/ui/BarcodeSvg';
import { BarangThumb } from '../../components/ui/BarangThumb';
import { BarcodeScannerModal } from '../../components/admin/BarcodeScannerModal';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { SecondaryButton } from '../../components/ui/SecondaryButton';
import { TextInput } from '../../components/ui/TextInput';
import { SelectInput } from '../../components/ui/SelectInput';

export const PetugasInventoryPage: React.FC = () => {
  const { notify } = useToast();
  const quickScanRef = useRef<HTMLInputElement | null>(null);

  const [items, setItems] = useState<Barang[]>([]);
  const [categories, setCategories] = useState<Kategori[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ total: 0, page: 1, per_page: 10, last_page: 1 });
  const [loading, setLoading] = useState(true);

  const [quickCode, setQuickCode] = useState('');
  const [quickResult, setQuickResult] = useState<Barang | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);

  const [search, setSearch] = useState('');
  const [kategoriFilter, setKategoriFilter] = useState('');
  const [page, setPage] = useState(1);

  const fetchBarang = useCallback(async () => {
    setLoading(true);
    try {
      const res = await petugasApi.getBarang({ search, id_kategori: kategoriFilter, page, per_page: 10 });
      setItems(res.data);
      if (res.meta) setMeta(res.meta);
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal memuat stok barang.');
    } finally {
      setLoading(false);
    }
  }, [search, kategoriFilter, page, notify]);

  useEffect(() => {
    void fetchBarang();
  }, [fetchBarang]);

  useEffect(() => {
    petugasApi.getAllKategori().then((r) => setCategories(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        quickScanRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const performLookup = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim();
      if (!code) return;
      try {
        const res = await petugasApi.lookupBarang(code);
        setQuickResult(res.data);
        playScanBeep(true);
        notify('success', `Ditemukan: ${res.data.nama_barang} (Stok: ${res.data.stok})`);
      } catch (err) {
        setQuickResult(null);
        playScanBeep(false);
        notify('danger', err instanceof ApiError ? err.message : 'Barang tidak ditemukan.');
      }
    },
    [notify]
  );

  const columns: Column<Barang>[] = [
    { key: 'kode', header: 'Kode', render: (b) => <code>{b.kode_barang}</code> },
    {
      key: 'nama',
      header: 'Nama Barang',
      render: (b) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <BarangThumb src={b.gambar} alt={b.nama_barang} size={40} to={`/petugas/barang/${b.id_barang}`} />
          <Link to={`/petugas/barang/${b.id_barang}`} className="detail-link" title="Lihat detail barang">
            {b.nama_barang}
          </Link>
        </div>
      ),
    },
    { key: 'kategori', header: 'Kategori', render: (b) => b.nama_kategori },
    {
      key: 'kondisi',
      header: 'Kondisi',
      render: (b) => (
        <Badge variant={b.kondisi === 'baik' ? 'success' : b.kondisi === 'rusak ringan' ? 'warning' : 'danger'}>
          {b.kondisi}
        </Badge>
      ),
    },
    { key: 'stok', header: 'Tersedia', render: (b) => <strong>{b.stok}</strong> },
    { key: 'dipinjam', header: 'Dipinjam', render: (b) => b.sedang_dipinjam ?? 0 },
    { key: 'aset', header: 'Total Aset', render: (b) => b.total_aset ?? b.stok },
    {
      key: 'actions',
      header: 'Aksi',
      render: (b) => (
        <Link
          to={`/petugas/barang/${b.id_barang}`}
          className="btn btn-secondary btn-sm"
          title="Lihat Detail Barang"
        >
          <Eye size={13} />
          Detail
        </Link>
      ),
    },
  ];

  return (
    <AuthenticatedLayout
      title="Cek Stok & Scan Barcode"
      shortcuts={[{ keyLabel: 'F2', desc: 'Fokus Scan Barcode' }]}
    >
      <div className="pos-lookup-banner">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void performLookup(quickCode);
          }}
          style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, fontSize: '0.85rem' }}>
            <ScanLine size={17} color="#fde047" />
            <span>SCAN / CEK BARCODE [F2]:</span>
          </div>
          <TextInput
            ref={quickScanRef}
            style={{ maxWidth: 300, background: '#ffffff', fontFamily: 'monospace', fontWeight: 600 }}
            placeholder="Scan USB atau ketik BRG-001-01 + Enter"
            value={quickCode}
            onChange={(e) => setQuickCode(e.target.value)}
          />
          <PrimaryButton type="submit" size="sm">
            <Search size={14} />
            Cek
          </PrimaryButton>
          <SecondaryButton size="sm" onClick={() => setScannerOpen(true)}>
            <ScanLine size={14} />
            Kamera
          </SecondaryButton>
        </form>

        {quickResult && (
          <div className="pos-lookup-result">
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              <BarangThumb
                src={quickResult.gambar}
                alt={quickResult.nama_barang}
                size={52}
                to={`/petugas/barang/${quickResult.id_barang}`}
              />
              <Link to={`/petugas/barang/${quickResult.id_barang}`} title="Klik untuk melihat detail barang">
                <BarcodeSvg
                  value={quickResult.matched_unit?.barcode_unit || quickResult.barcode || quickResult.kode_barang}
                  width={1.2}
                  height={32}
                  fontSize={10}
                  margin={2}
                />
              </Link>
              <div>
                <div style={{ fontWeight: 700 }}>
                  <Link to={`/petugas/barang/${quickResult.id_barang}`} className="detail-link">
                    {quickResult.nama_barang}
                  </Link>{' '}
                  [{quickResult.kode_barang}]
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Tersedia: <strong>{quickResult.stok}</strong> · Dipinjam: <strong>{quickResult.sedang_dipinjam ?? 0}</strong> · Kondisi: <strong>{quickResult.kondisi}</strong>
                </div>
                {quickResult.matched_unit && (
                  <div style={{ marginTop: 4 }}>
                    <Badge variant="primary">
                      Unit: {quickResult.matched_unit.kode_unit} ({quickResult.matched_unit.status_unit})
                    </Badge>
                  </div>
                )}
              </div>
            </div>
            <SecondaryButton size="sm" onClick={() => setQuickResult(null)}>
              <X size={13} />
            </SecondaryButton>
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Daftar Stok Inventaris (Read-Only Loket)</div>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <a
              href={petugasApi.exportBarangUrl('excel', { search, id_kategori: kategoriFilter })}
              className="btn btn-secondary btn-sm"
            >
              <FileSpreadsheet size={14} />
              Excel
            </a>
            <a
              href={petugasApi.exportBarangUrl('pdf', { search, id_kategori: kategoriFilter })}
              className="btn btn-secondary btn-sm"
            >
              <FileText size={14} />
              PDF
            </a>
          </div>
        </div>
        <div className="card-body" style={{ padding: '0.85rem 1rem 0' }}>
          <div className="filter-bar">
            <TextInput
              style={{ maxWidth: 250 }}
              placeholder="Cari kode / nama barang..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            <SelectInput
              style={{ maxWidth: 180 }}
              value={kategoriFilter}
              onChange={(e) => {
                setKategoriFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Semua Kategori</option>
              {categories.map((k) => (
                <option key={k.id_kategori} value={k.id_kategori}>
                  {k.nama_kategori}
                </option>
              ))}
            </SelectInput>
          </div>
        </div>
        <DataTable columns={columns} data={items} rowKey={(b) => b.id_barang} loading={loading} />
        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      <BarcodeScannerModal
        open={scannerOpen}
        onDetected={(code) => {
          setQuickCode(code);
          void performLookup(code);
        }}
        onClose={() => setScannerOpen(false)}
      />
    </AuthenticatedLayout>
  );
};
