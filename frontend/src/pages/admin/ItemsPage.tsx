import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Barcode, Eye, FileSpreadsheet, FileText, ImagePlus, Pencil, Plus, Printer, RefreshCw, ScanLine, Search, Trash2, X } from 'lucide-react';
import { AuthenticatedLayout } from '../../layouts/AuthenticatedLayout';
import { adminApi, ApiError } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { playScanBeep } from '../../utils/sound';
import type { Barang, BarangKondisi, Kategori, PaginationMeta } from '../../types';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Pagination } from '../../components/ui/Pagination';
import { Badge } from '../../components/ui/Badge';
import { BarcodeSvg } from '../../components/ui/BarcodeSvg';
import { BarangThumb } from '../../components/ui/BarangThumb';
import { BarcodeLabelModal } from '../../components/admin/BarcodeLabelModal';
import { BarcodeScannerModal } from '../../components/admin/BarcodeScannerModal';
import { BarangUnitsModal } from '../../components/admin/BarangUnitsModal';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { SecondaryButton } from '../../components/ui/SecondaryButton';
import { DangerButton } from '../../components/ui/DangerButton';
import { Modal } from '../../components/ui/Modal';
import { InputLabel } from '../../components/ui/InputLabel';
import { TextInput } from '../../components/ui/TextInput';
import { SelectInput } from '../../components/ui/SelectInput';
import { Checkbox } from '../../components/ui/Checkbox';
import { InputError } from '../../components/ui/InputError';

const emptyForm = {
  id_kategori: '',
  kode_barang: '',
  barcode: '',
  nama_barang: '',
  stok: '0',
  kondisi: 'baik' as BarangKondisi,
  keterangan: '',
};

export const ItemsPage: React.FC = () => {
  const { notify } = useToast();
  const quickScanRef = useRef<HTMLInputElement | null>(null);

  const [items, setItems] = useState<Barang[]>([]);
  const [categories, setCategories] = useState<Kategori[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ total: 0, page: 1, per_page: 10, last_page: 1 });
  const [loading, setLoading] = useState(true);

  const [quickCode, setQuickCode] = useState('');
  const [quickResult, setQuickResult] = useState<Barang | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);

  const [search, setSearch] = useState('');
  const [kategoriFilter, setKategoriFilter] = useState('');
  const [kondisiFilter, setKondisiFilter] = useState('');
  const [stokTersedia, setStokTersedia] = useState(false);
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Barang | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [saving, setSaving] = useState(false);

  const [labelModalItems, setLabelModalItems] = useState<Barang[] | null>(null);
  const [unitsModalBarang, setUnitsModalBarang] = useState<Barang | null>(null);
  const [scannerTarget, setScannerTarget] = useState<'lookup' | 'form' | null>(null);

  const filterParams = {
    search,
    id_kategori: kategoriFilter,
    kondisi: kondisiFilter,
    stok_tersedia: stokTersedia ? 1 : '',
  };

  const fetchBarang = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getBarang({ ...filterParams, page, per_page: 10 });
      setItems(res.data);
      if (res.meta) setMeta(res.meta);
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal memuat data barang.');
    } finally {
      setLoading(false);
    }
  }, [search, kategoriFilter, kondisiFilter, stokTersedia, page, notify]);

  useEffect(() => {
    void fetchBarang();
  }, [fetchBarang]);

  useEffect(() => {
    adminApi.getAllKategori().then((res) => setCategories(res.data)).catch(() => {});
  }, []);

  const loadNextCode = useCallback(async () => {
    try {
      const res = await adminApi.getNextBarangCode();
      setForm((prev) => ({
        ...prev,
        kode_barang: res.data.kode_barang,
        barcode: res.data.barcode,
      }));
    } catch {
      // Abaikan jika gagal mengambil kode otomatis
    }
  }, []);

  const openCreate = useCallback(() => {
    setEditing(null);
    setForm({
      ...emptyForm,
      id_kategori: categories[0] ? String(categories[0].id_kategori) : '',
    });
    setImageFile(null);
    setImagePreview(null);
    setRemoveImage(false);
    setFieldErrors({});
    setModalOpen(true);
    void loadNextCode();
  }, [categories, loadNextCode]);

  // Keyboard shortcuts ala mesin POS (F2 fokus scan, F4 tambah barang)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        quickScanRef.current?.focus();
        quickScanRef.current?.select();
      } else if (e.key === 'F4') {
        e.preventDefault();
        openCreate();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openCreate]);

  const performLookup = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim();
      if (!code) return;
      setLookupLoading(true);
      try {
        const res = await adminApi.lookupBarang(code);
        setQuickResult(res.data);
        playScanBeep(true);
        notify('success', `Ditemukan: ${res.data.nama_barang} (Stok: ${res.data.stok})`);
      } catch (err) {
        setQuickResult(null);
        playScanBeep(false);
        notify('danger', err instanceof ApiError ? err.message : 'Barang tidak ditemukan.');
      } finally {
        setLookupLoading(false);
      }
    },
    [notify]
  );

  const openEdit = (item: Barang) => {
    setEditing(item);
    setForm({
      id_kategori: String(item.id_kategori),
      kode_barang: item.kode_barang,
      barcode: item.barcode ?? '',
      nama_barang: item.nama_barang,
      stok: String(item.stok),
      kondisi: item.kondisi,
      keterangan: item.keterangan ?? '',
    });
    setImageFile(null);
    setImagePreview(item.gambar ?? null);
    setRemoveImage(false);
    setFieldErrors({});
    setModalOpen(true);
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      notify('danger', 'Ukuran foto barang maksimal 2 MB.');
      e.target.value = '';
      return;
    }
    if (imagePreview && imagePreview.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreview);
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setRemoveImage(false);
  };

  const handleClearImage = () => {
    if (imagePreview && imagePreview.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreview);
    }
    setImageFile(null);
    setImagePreview(null);
    if (editing?.gambar) {
      setRemoveImage(true);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFieldErrors({});

    const payload = {
      id_kategori: Number(form.id_kategori),
      kode_barang: form.kode_barang,
      barcode: form.barcode.trim() === '' ? null : form.barcode.trim(),
      nama_barang: form.nama_barang,
      stok: Number(form.stok),
      kondisi: form.kondisi,
      keterangan: form.keterangan.trim() === '' ? null : form.keterangan.trim(),
    };

    try {
      let savedBarang: Barang;
      if (editing) {
        const res = await adminApi.updateBarang(editing.id_barang, payload);
        savedBarang = res.data;
        if (imageFile) {
          const uploadRes = await adminApi.uploadBarangGambar(editing.id_barang, imageFile);
          savedBarang = uploadRes.data;
        } else if (removeImage) {
          const delRes = await adminApi.deleteBarangGambar(editing.id_barang);
          savedBarang = delRes.data;
        }
        notify('success', `Barang ${form.kode_barang} berhasil diperbarui.`);
        if (quickResult?.id_barang === editing.id_barang) {
          setQuickResult(savedBarang);
        }
      } else {
        const res = await adminApi.createBarang(payload);
        savedBarang = res.data;
        if (imageFile && savedBarang.id_barang) {
          await adminApi.uploadBarangGambar(savedBarang.id_barang, imageFile);
        }
        notify('success', `Barang ${form.kode_barang} berhasil ditambahkan.`);
      }
      setModalOpen(false);
      await fetchBarang();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.errors) setFieldErrors(err.errors);
        else notify('danger', err.message);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: Barang) => {
    if (!window.confirm(`Hapus barang "${item.nama_barang}" (${item.kode_barang})?`)) return;
    try {
      await adminApi.deleteBarang(item.id_barang);
      notify('success', `Barang ${item.kode_barang} berhasil dihapus.`);
      if (quickResult?.id_barang === item.id_barang) setQuickResult(null);
      await fetchBarang();
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal menghapus barang.');
    }
  };

  const columns: Column<Barang>[] = [
    {
      key: 'kode',
      header: 'Kode & Barcode',
      render: (b) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <code style={{ fontWeight: 700, fontSize: '0.78rem' }}>{b.kode_barang}</code>
          <Link
            to={`/admin/barang/${b.id_barang}`}
            title="Klik kode batang untuk membuka detail barang & unit barcode"
            style={{
              display: 'inline-block',
              background: '#ffffff',
              border: '1px solid var(--border-soft)',
              borderRadius: '4px',
              padding: '2px 5px',
              width: 'fit-content',
            }}
          >
            <BarcodeSvg value={b.barcode || b.kode_barang} width={1.05} height={24} fontSize={9} margin={1} />
          </Link>
        </div>
      ),
    },
    {
      key: 'nama',
      header: 'Nama Barang',
      render: (b) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <BarangThumb src={b.gambar} alt={b.nama_barang} size={42} to={`/admin/barang/${b.id_barang}`} />
          <Link to={`/admin/barang/${b.id_barang}`} className="detail-link" title="Lihat detail barang">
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
        <div style={{ display: 'flex', gap: '0.35rem' }}>
          <Link
            to={`/admin/barang/${b.id_barang}`}
            className="btn btn-secondary btn-sm"
            title="Lihat Detail Barang"
          >
            <Eye size={13} />
          </Link>
          <SecondaryButton size="sm" onClick={() => setUnitsModalBarang(b)} title="Lihat Semua Barcode Unit">
            <Barcode size={13} />
            <span>{b.stok} Unit</span>
          </SecondaryButton>
          <SecondaryButton size="sm" onClick={() => setLabelModalItems([b])} title="Cetak Label Barcode">
            <Printer size={13} />
          </SecondaryButton>
          <SecondaryButton size="sm" onClick={() => openEdit(b)} title="Edit Barang">
            <Pencil size={13} />
          </SecondaryButton>
          <DangerButton size="sm" onClick={() => handleDelete(b)} title="Hapus Barang">
            <Trash2 size={13} />
          </DangerButton>
        </div>
      ),
    },
  ];

  return (
    <AuthenticatedLayout
      title="Inventaris & Scan Cepat"
      shortcuts={[
        { keyLabel: 'F2', desc: 'Fokus Scan Barcode' },
        { keyLabel: 'F4', desc: 'Tambah Barang' },
        { keyLabel: 'Esc', desc: 'Tutup Dialog' },
      ]}
    >
      {/* Quick Scan / Exact Lookup Banner ala POS Backoffice */}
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
            <span>CEK BARCODE [F2]:</span>
          </div>
          <TextInput
            ref={quickScanRef}
            style={{ maxWidth: 300, background: '#ffffff', fontFamily: 'monospace', fontWeight: 600 }}
            placeholder="Scan USB atau ketik kode (mis. BRG-001) + Enter"
            value={quickCode}
            onChange={(e) => setQuickCode(e.target.value)}
          />
          <PrimaryButton type="submit" size="sm" disabled={lookupLoading}>
            <Search size={14} />
            {lookupLoading ? 'Mencari...' : 'Cek Stok'}
          </PrimaryButton>
          <SecondaryButton size="sm" onClick={() => setScannerTarget('lookup')}>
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
                size={54}
                to={`/admin/barang/${quickResult.id_barang}`}
              />
              <Link
                to={`/admin/barang/${quickResult.id_barang}`}
                title="Klik kode batang untuk membuka detail barang"
                style={{ display: 'inline-block' }}
              >
                <BarcodeSvg
                  value={quickResult.matched_unit?.barcode_unit || quickResult.barcode || quickResult.kode_barang}
                  width={1.25}
                  height={34}
                  fontSize={10}
                  margin={2}
                />
              </Link>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                  <Link to={`/admin/barang/${quickResult.id_barang}`} className="detail-link">
                    {quickResult.nama_barang}
                  </Link>{' '}
                  <code style={{ fontSize: '0.8rem', color: 'var(--primary)' }}>
                    [{quickResult.kode_barang}]
                  </code>
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                  Kategori: <strong>{quickResult.nama_kategori}</strong> · Kondisi:{' '}
                  <strong>{quickResult.kondisi}</strong> · Tersedia:{' '}
                  <strong style={{ color: 'var(--success)' }}>{quickResult.stok}</strong> · Dipinjam:{' '}
                  <strong>{quickResult.sedang_dipinjam ?? 0}</strong> · Total Aset:{' '}
                  <strong>{quickResult.total_aset ?? quickResult.stok}</strong>
                </div>
                {quickResult.matched_unit && (
                  <div style={{ marginTop: 4 }}>
                    <Badge variant="primary">
                      Unit Terdeteksi: {quickResult.matched_unit.kode_unit} ({quickResult.matched_unit.status_unit})
                    </Badge>
                  </div>
                )}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              <SecondaryButton size="sm" onClick={() => openEdit(quickResult)}>
                <Pencil size={13} />
                Edit Cepat
              </SecondaryButton>
              <SecondaryButton size="sm" onClick={() => setLabelModalItems([quickResult])}>
                <Printer size={13} />
                Label
              </SecondaryButton>
              <SecondaryButton size="sm" onClick={() => setQuickResult(null)} title="Tutup hasil cek">
                <X size={13} />
              </SecondaryButton>
            </div>
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Master Data Inventaris Barang</div>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <SecondaryButton size="sm" onClick={() => setLabelModalItems(items)} disabled={items.length === 0}>
              <Barcode size={14} />
              Cetak Label
            </SecondaryButton>
            <a href={adminApi.exportBarangUrl('excel', filterParams)} className="btn btn-secondary btn-sm">
              <FileSpreadsheet size={14} />
              Excel
            </a>
            <a href={adminApi.exportBarangUrl('pdf', filterParams)} className="btn btn-secondary btn-sm">
              <FileText size={14} />
              PDF
            </a>
            <PrimaryButton size="sm" onClick={openCreate}>
              <Plus size={15} />
              Tambah [F4]
            </PrimaryButton>
          </div>
        </div>

        <div className="card-body" style={{ padding: '0.85rem 1rem 0' }}>
          <div className="filter-bar">
            <TextInput
              style={{ maxWidth: 250 }}
              placeholder="Filter kode, barcode, nama..."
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
            <SelectInput
              style={{ maxWidth: 170 }}
              value={kondisiFilter}
              onChange={(e) => {
                setKondisiFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Semua Kondisi</option>
              <option value="baik">Baik</option>
              <option value="rusak ringan">Rusak Ringan</option>
              <option value="rusak berat">Rusak Berat</option>
            </SelectInput>
            <Checkbox
              label="Stok > 0 saja"
              checked={stokTersedia}
              onChange={(e) => {
                setStokTersedia(e.target.checked);
                setPage(1);
              }}
            />
          </div>
        </div>

        <DataTable columns={columns} data={items} rowKey={(b) => b.id_barang} loading={loading} />
        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      <Modal
        open={modalOpen}
        title={editing ? `Edit Barang: ${editing.kode_barang}` : 'Tambah Barang Baru'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="form-grid">
            <div className="form-group">
              <InputLabel required>Kategori</InputLabel>
              <SelectInput
                value={form.id_kategori}
                onChange={(e) => setForm({ ...form, id_kategori: e.target.value })}
                required
              >
                <option value="">-- Pilih Kategori --</option>
                {categories.map((k) => (
                  <option key={k.id_kategori} value={k.id_kategori}>
                    {k.nama_kategori}
                  </option>
                ))}
              </SelectInput>
              <InputError message={fieldErrors.id_kategori} />
            </div>
            <div className="form-group">
              <InputLabel required>Kode Barang (Otomatis / Urut)</InputLabel>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <TextInput
                  value={form.kode_barang}
                  onChange={(e) => {
                    const nextKode = e.target.value;
                    setForm((prev) => ({
                      ...prev,
                      kode_barang: nextKode,
                      barcode: !editing && (prev.barcode === '' || prev.barcode === prev.kode_barang) ? nextKode : prev.barcode,
                    }));
                  }}
                  placeholder="Otomatis mis. BRG-009"
                />
                {!editing && (
                  <SecondaryButton onClick={() => void loadNextCode()} title="Generate kode urut berikutnya">
                    <RefreshCw size={14} />
                  </SecondaryButton>
                )}
              </div>
              <InputError message={fieldErrors.kode_barang} />
            </div>
            <div className="form-group">
              <InputLabel>Barcode (Opsional)</InputLabel>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <TextInput
                  value={form.barcode}
                  onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                  placeholder="Kosongkan untuk auto-isi dari kode"
                />
                <SecondaryButton onClick={() => setScannerTarget('form')} title="Scan Barcode">
                  <ScanLine size={15} />
                </SecondaryButton>
              </div>
              <InputError message={fieldErrors.barcode} />
            </div>
            <div className="form-group">
              <InputLabel required>Nama Barang</InputLabel>
              <TextInput
                value={form.nama_barang}
                onChange={(e) => setForm({ ...form, nama_barang: e.target.value })}
                required
              />
              <InputError message={fieldErrors.nama_barang} />
            </div>
            <div className="form-group">
              <InputLabel required>Stok</InputLabel>
              <TextInput
                type="number"
                min={0}
                value={form.stok}
                onChange={(e) => setForm({ ...form, stok: e.target.value })}
                required
              />
              <InputError message={fieldErrors.stok} />
            </div>
            <div className="form-group">
              <InputLabel required>Kondisi</InputLabel>
              <SelectInput
                value={form.kondisi}
                onChange={(e) => setForm({ ...form, kondisi: e.target.value as BarangKondisi })}
              >
                <option value="baik">Baik</option>
                <option value="rusak ringan">Rusak Ringan</option>
                <option value="rusak berat">Rusak Berat</option>
              </SelectInput>
              <InputError message={fieldErrors.kondisi} />
            </div>
          </div>

          <div className="form-group">
            <InputLabel>Keterangan</InputLabel>
            <TextInput
              value={form.keterangan}
              onChange={(e) => setForm({ ...form, keterangan: e.target.value })}
              placeholder="Catatan kondisi atau lokasi penyimpanan (opsional)"
            />
            <InputError message={fieldErrors.keterangan} />
          </div>

          <div className="form-group">
            <InputLabel>Foto Barang (Opsional · JPG/PNG/WebP maks 2 MB)</InputLabel>
            <div className="barang-upload-box">
              <div className="barang-upload-preview">
                {imagePreview ? (
                  <img src={imagePreview} alt="Preview foto barang" />
                ) : (
                  <ImagePlus size={24} />
                )}
              </div>
              <div style={{ flex: 1, minWidth: 180, display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageChange}
                  style={{ fontSize: '0.82rem' }}
                />
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {imageFile ? imageFile.name : imagePreview ? 'Foto tersimpan' : 'Belum ada foto dipilih'}
                  </span>
                  {imagePreview && (
                    <SecondaryButton size="sm" onClick={handleClearImage}>
                      <Trash2 size={13} />
                      Hapus Foto
                    </SecondaryButton>
                  )}
                </div>
              </div>
            </div>
          </div>

          {(form.barcode || form.kode_barang) && (
            <div
              style={{
                padding: '0.6rem 0.75rem',
                border: '1px dashed var(--border)',
                borderRadius: '6px',
                background: '#f8fafc',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
              }}
            >
              <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                Preview Barcode Batang (Code 128):
              </span>
              <BarcodeSvg value={form.barcode || form.kode_barang} width={1.3} height={32} fontSize={10} />
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
            <SecondaryButton onClick={() => setModalOpen(false)}>Batal</SecondaryButton>
            <PrimaryButton type="submit" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan'}
            </PrimaryButton>
          </div>
        </form>
      </Modal>

      <BarcodeLabelModal
        open={labelModalItems !== null}
        items={labelModalItems ?? []}
        onClose={() => setLabelModalItems(null)}
      />

      <BarangUnitsModal
        barang={unitsModalBarang}
        onClose={() => setUnitsModalBarang(null)}
        onChanged={() => void fetchBarang()}
        onPrintLabels={(b) => {
          setUnitsModalBarang(null);
          setLabelModalItems([b]);
        }}
      />

      <BarcodeScannerModal
        open={scannerTarget !== null}
        onDetected={(code) => {
          if (scannerTarget === 'lookup') {
            setQuickCode(code);
            void performLookup(code);
          } else if (scannerTarget === 'form') {
            setForm((prev) => ({ ...prev, barcode: code }));
          }
        }}
        onClose={() => setScannerTarget(null)}
      />
    </AuthenticatedLayout>
  );
};
