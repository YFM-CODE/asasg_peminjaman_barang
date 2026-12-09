import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Plus, ShieldAlert } from 'lucide-react';
import { AuthenticatedLayout } from '../../layouts/AuthenticatedLayout';
import { ApiError, peminjamApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import type { Barang, Kategori, PaginationMeta, PeminjamDashboardOverview } from '../../types';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { BarangThumb } from '../../components/ui/BarangThumb';
import { Pagination } from '../../components/ui/Pagination';
import { Badge } from '../../components/ui/Badge';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { SecondaryButton } from '../../components/ui/SecondaryButton';
import { Modal } from '../../components/ui/Modal';
import { InputLabel } from '../../components/ui/InputLabel';
import { TextInput } from '../../components/ui/TextInput';
import { SelectInput } from '../../components/ui/SelectInput';
import { InputError } from '../../components/ui/InputError';

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount);
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

export const PeminjamCatalogPage: React.FC = () => {
  const { notify } = useToast();
  const searchRef = useRef<HTMLInputElement | null>(null);

  const [statusInfo, setStatusInfo] = useState<PeminjamDashboardOverview | null>(null);
  const [items, setItems] = useState<Barang[]>([]);
  const [categories, setCategories] = useState<Kategori[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ total: 0, page: 1, per_page: 10, last_page: 1 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [kategoriFilter, setKategoriFilter] = useState('');
  const [page, setPage] = useState(1);

  const [selectedBarang, setSelectedBarang] = useState<Barang | null>(null);
  const [form, setForm] = useState({
    jumlah: '1',
    tgl_pinjam: todayStr(),
    tgl_kembali_rencana: todayStr(),
    catatan: '',
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [saving, setSaving] = useState(false);

  const fetchStatusAndCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const [dashRes, katRes] = await Promise.all([
        peminjamApi.dashboard(),
        peminjamApi.getKatalog({
          search,
          id_kategori: kategoriFilter,
          stok_tersedia: 1,
          page,
          per_page: 10,
        }),
      ]);
      setStatusInfo(dashRes.data);
      setItems(katRes.data);
      if (katRes.meta) setMeta(katRes.meta);
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal memuat katalog barang.');
    } finally {
      setLoading(false);
    }
  }, [search, kategoriFilter, page, notify]);

  useEffect(() => {
    void fetchStatusAndCatalog();
  }, [fetchStatusAndCatalog]);

  useEffect(() => {
    peminjamApi.getAllKategori().then((r) => setCategories(r.data)).catch(() => {});
  }, []);

  const openBorrowModal = (b: Barang) => {
    setSelectedBarang(b);
    setForm({
      jumlah: '1',
      tgl_pinjam: todayStr(),
      tgl_kembali_rencana: todayStr(),
      catatan: '',
    });
    setFieldErrors({});
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBarang) return;
    setSaving(true);
    setFieldErrors({});

    try {
      await peminjamApi.ajukanPeminjaman({
        id_barang: selectedBarang.id_barang,
        jumlah: Number(form.jumlah),
        tgl_pinjam: form.tgl_pinjam,
        tgl_kembali_rencana: form.tgl_kembali_rencana,
        catatan: form.catatan.trim() || null,
      });
      notify('success', `Pengajuan pinjam ${selectedBarang.nama_barang} berhasil dikirim!`);
      setSelectedBarang(null);
      await fetchStatusAndCatalog();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.errors) setFieldErrors(err.errors);
        else notify('danger', err.message);
      }
    } finally {
      setSaving(false);
    }
  };

  const blocked = statusInfo ? !statusInfo.can_borrow : false;

  const columns: Column<Barang>[] = [
    { key: 'kode', header: 'Kode', render: (b) => <code>{b.kode_barang}</code> },
    {
      key: 'nama',
      header: 'Nama Barang',
      render: (b) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <BarangThumb src={b.gambar} alt={b.nama_barang} size={42} to={`/peminjam/katalog/${b.id_barang}`} />
          <Link to={`/peminjam/katalog/${b.id_barang}`} className="detail-link" title="Lihat detail alat">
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
    { key: 'stok', header: 'Stok Tersedia', render: (b) => <strong>{b.stok} unit</strong> },
    {
      key: 'actions',
      header: 'Aksi',
      render: (b) => (
        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
          <Link
            to={`/peminjam/katalog/${b.id_barang}`}
            className="btn btn-secondary btn-sm"
            title="Lihat Detail Alat"
          >
            <Eye size={13} />
            Detail
          </Link>
          <PrimaryButton
            size="sm"
            disabled={blocked || b.stok <= 0}
            onClick={() => openBorrowModal(b)}
            title={blocked ? 'Pengajuan terkunci (denda belum lunas atau kuota 3/3 penuh)' : 'Ajukan Peminjaman'}
          >
            <Plus size={14} />
            Ajukan Pinjam
          </PrimaryButton>
        </div>
      ),
    },
  ];

  return (
    <AuthenticatedLayout title="Katalog & Ajukan Peminjaman">
      {statusInfo?.is_blocked_by_fine && (
        <div className="alert alert-danger" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <ShieldAlert size={20} />
          <span>
            <strong>Pengajuan Diblokir:</strong> Anda masih memiliki tunggakan denda{' '}
            <strong>{formatRupiah(Number(statusInfo.denda.total_belum_lunas))}</strong>. Lunasi di loket Petugas terlebih dahulu.
          </span>
        </div>
      )}

      {statusInfo && !statusInfo.is_blocked_by_fine && statusInfo.stats.aktif_kuota >= statusInfo.stats.maks_kuota && (
        <div className="alert alert-danger">
          Kuota peminjaman aktif Anda sudah penuh ({statusInfo.stats.aktif_kuota}/{statusInfo.stats.maks_kuota}). Kembalikan alat atau batalkan pengajuan menunggu terlebih dahulu.
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>
            Alat Praktikum Tersedia{' '}
            {statusInfo && (
              <span style={{ fontWeight: 500, color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                (Kuota Anda: {statusInfo.stats.aktif_kuota}/{statusInfo.stats.maks_kuota})
              </span>
            )}
          </div>
        </div>

        <div className="card-body" style={{ padding: '0.85rem 1rem 0' }}>
          <div className="filter-bar">
            <TextInput
              ref={searchRef}
              style={{ maxWidth: 250 }}
              placeholder="Cari nama atau kode alat..."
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

      <Modal
        open={selectedBarang !== null}
        title={`Ajukan Pinjam: ${selectedBarang?.nama_barang ?? ''}`}
        onClose={() => setSelectedBarang(null)}
      >
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            <BarangThumb src={selectedBarang?.gambar} alt={selectedBarang?.nama_barang ?? 'Barang'} size={54} />
            <div>
              Kode: <code>{selectedBarang?.kode_barang}</code> · Stok tersedia:{' '}
              <strong>{selectedBarang?.stok} unit</strong>
            </div>
          </div>
          <div className="form-grid">
            <div className="form-group">
              <InputLabel required>Jumlah Unit</InputLabel>
              <TextInput
                type="number"
                min={1}
                max={selectedBarang?.stok ?? 1}
                value={form.jumlah}
                onChange={(e) => setForm({ ...form, jumlah: e.target.value })}
                required
              />
              <InputError message={fieldErrors.jumlah} />
            </div>
            <div className="form-group">
              <InputLabel required>Tanggal Pinjam</InputLabel>
              <TextInput
                type="date"
                value={form.tgl_pinjam}
                onChange={(e) => setForm({ ...form, tgl_pinjam: e.target.value })}
                required
              />
              <InputError message={fieldErrors.tgl_pinjam} />
            </div>
            <div className="form-group">
              <InputLabel required>Tanggal Rencana Kembali</InputLabel>
              <TextInput
                type="date"
                value={form.tgl_kembali_rencana}
                onChange={(e) => setForm({ ...form, tgl_kembali_rencana: e.target.value })}
                required
              />
              <InputError message={fieldErrors.tgl_kembali_rencana} />
            </div>
            <div className="form-group">
              <InputLabel>Catatan / Keperluan</InputLabel>
              <TextInput
                value={form.catatan}
                onChange={(e) => setForm({ ...form, catatan: e.target.value })}
                placeholder="Mis. Praktikum Jaringan XII RPL 2"
              />
              <InputError message={fieldErrors.catatan} />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
            <SecondaryButton onClick={() => setSelectedBarang(null)}>Batal</SecondaryButton>
            <PrimaryButton type="submit" disabled={saving}>
              {saving ? 'Mengirim...' : 'Kirim Pengajuan'}
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </AuthenticatedLayout>
  );
};
