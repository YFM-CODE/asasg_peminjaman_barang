import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { AuthenticatedLayout } from '../../layouts/AuthenticatedLayout';
import { adminApi, ApiError } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import type { Kategori, PaginationMeta } from '../../types';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Pagination } from '../../components/ui/Pagination';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { SecondaryButton } from '../../components/ui/SecondaryButton';
import { DangerButton } from '../../components/ui/DangerButton';
import { Modal } from '../../components/ui/Modal';
import { InputLabel } from '../../components/ui/InputLabel';
import { TextInput } from '../../components/ui/TextInput';
import { InputError } from '../../components/ui/InputError';

export const CategoriesPage: React.FC = () => {
  const { notify } = useToast();
  const searchRef = useRef<HTMLInputElement | null>(null);

  const [items, setItems] = useState<Kategori[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ total: 0, page: 1, per_page: 10, last_page: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Kategori | null>(null);
  const [namaKategori, setNamaKategori] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [saving, setSaving] = useState(false);

  const fetchKategori = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getKategori({ search, page, per_page: 10 });
      setItems(res.data);
      if (res.meta) setMeta(res.meta);
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal memuat kategori.');
    } finally {
      setLoading(false);
    }
  }, [search, page, notify]);

  useEffect(() => {
    void fetchKategori();
  }, [fetchKategori]);

  const openCreate = useCallback(() => {
    setEditing(null);
    setNamaKategori('');
    setDeskripsi('');
    setFieldErrors({});
    setModalOpen(true);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === 'F4') {
        e.preventDefault();
        openCreate();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openCreate]);

  const openEdit = (kat: Kategori) => {
    setEditing(kat);
    setNamaKategori(kat.nama_kategori);
    setDeskripsi(kat.deskripsi ?? '');
    setFieldErrors({});
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFieldErrors({});

    try {
      const payload = { nama_kategori: namaKategori, deskripsi: deskripsi || null };
      if (editing) {
        await adminApi.updateKategori(editing.id_kategori, payload);
        notify('success', 'Kategori berhasil diperbarui.');
      } else {
        await adminApi.createKategori(payload);
        notify('success', 'Kategori berhasil ditambahkan.');
      }
      setModalOpen(false);
      await fetchKategori();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.errors) setFieldErrors(err.errors);
        else notify('danger', err.message);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (kat: Kategori) => {
    if (!window.confirm(`Hapus kategori "${kat.nama_kategori}"?`)) return;
    try {
      await adminApi.deleteKategori(kat.id_kategori);
      notify('success', 'Kategori berhasil dihapus.');
      await fetchKategori();
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal menghapus kategori.');
    }
  };

  const columns: Column<Kategori>[] = [
    { key: 'id', header: 'ID', render: (k) => `#${k.id_kategori}` },
    { key: 'nama', header: 'Nama Kategori', render: (k) => <strong>{k.nama_kategori}</strong> },
    { key: 'deskripsi', header: 'Deskripsi', render: (k) => k.deskripsi || '-' },
    { key: 'jumlah', header: 'Jenis Barang', render: (k) => `${k.jumlah_barang ?? 0} jenis` },
    { key: 'stok', header: 'Total Stok', render: (k) => `${k.total_stok ?? 0} unit` },
    {
      key: 'actions',
      header: 'Aksi',
      render: (k) => (
        <div style={{ display: 'flex', gap: '0.35rem' }}>
          <SecondaryButton size="sm" onClick={() => openEdit(k)} title="Edit Kategori">
            <Pencil size={13} />
          </SecondaryButton>
          <DangerButton size="sm" onClick={() => handleDelete(k)} title="Hapus Kategori">
            <Trash2 size={13} />
          </DangerButton>
        </div>
      ),
    },
  ];

  return (
    <AuthenticatedLayout
      title="Kategori Barang"
      shortcuts={[
        { keyLabel: 'F2', desc: 'Fokus Pencarian' },
        { keyLabel: 'F4', desc: 'Tambah Kategori' },
        { keyLabel: 'Esc', desc: 'Tutup Dialog' },
      ]}
    >
      <div className="card">
        <div className="card-header">
          <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Master Kategori Inventaris</div>
          <PrimaryButton size="sm" onClick={openCreate}>
            <Plus size={15} />
            Tambah Kategori [F4]
          </PrimaryButton>
        </div>

        <div className="card-body" style={{ padding: '0.85rem 1rem 0' }}>
          <div className="filter-bar">
            <TextInput
              ref={searchRef}
              style={{ maxWidth: 280 }}
              placeholder="Cari nama atau deskripsi kategori... [F2]"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>

        <DataTable columns={columns} data={items} rowKey={(k) => k.id_kategori} loading={loading} />
        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      <Modal
        open={modalOpen}
        title={editing ? 'Edit Kategori' : 'Tambah Kategori Baru'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="form-group">
            <InputLabel required>Nama Kategori</InputLabel>
            <TextInput
              value={namaKategori}
              onChange={(e) => setNamaKategori(e.target.value)}
              required
            />
            <InputError message={fieldErrors.nama_kategori} />
          </div>
          <div className="form-group">
            <InputLabel>Deskripsi</InputLabel>
            <TextInput
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              placeholder="Deskripsi singkat kategori (opsional)"
            />
            <InputError message={fieldErrors.deskripsi} />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
            <SecondaryButton onClick={() => setModalOpen(false)}>Batal</SecondaryButton>
            <PrimaryButton type="submit" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan'}
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </AuthenticatedLayout>
  );
};
