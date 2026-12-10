import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import { AuthenticatedLayout } from '../../layouts/AuthenticatedLayout';
import { adminApi, ApiError } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import type {
  BarangKondisi,
  DendaSummary,
  PaginationMeta,
  PeminjamanReportItem,
  PengembalianItem,
  StrukTransaksi,
} from '../../types';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Pagination } from '../../components/ui/Pagination';
import { Badge } from '../../components/ui/Badge';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { SecondaryButton } from '../../components/ui/SecondaryButton';
import { DangerButton } from '../../components/ui/DangerButton';
import { Modal } from '../../components/ui/Modal';
import { InputLabel } from '../../components/ui/InputLabel';
import { TextInput } from '../../components/ui/TextInput';
import { SelectInput } from '../../components/ui/SelectInput';
import { InputError } from '../../components/ui/InputError';
import { ReceiptModal } from '../../components/admin/ReceiptModal';
import { ReturnFinePolicyBox } from '../../components/admin/ReturnFinePolicyBox';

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

export const ReturnsPage: React.FC = () => {
  const { notify } = useToast();
  const searchRef = useRef<HTMLInputElement | null>(null);

  const [items, setItems] = useState<PengembalianItem[]>([]);
  const [activeLoans, setActiveLoans] = useState<PeminjamanReportItem[]>([]);
  const [dendaSummary, setDendaSummary] = useState<DendaSummary | null>(null);
  const [meta, setMeta] = useState<PaginationMeta>({ total: 0, page: 1, per_page: 10, last_page: 1 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PengembalianItem | null>(null);
  const [form, setForm] = useState({
    id_peminjaman: '',
    tgl_kembali: todayStr(),
    kondisi_kembali: 'baik' as BarangKondisi,
    denda_kerusakan: '0',
    bebas_denda_kerusakan: false,
    catatan: '',
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [saving, setSaving] = useState(false);

  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [strukData, setStrukData] = useState<StrukTransaksi | null>(null);

  const fetchReturns = useCallback(async () => {
    setLoading(true);
    try {
      const [res, sumRes] = await Promise.all([
        adminApi.getPengembalian({
          search,
          date_from: dateFrom,
          date_to: dateTo,
          page,
          per_page: 10,
        }),
        adminApi.getDendaSummary(),
      ]);
      setItems(res.data);
      if (res.meta) setMeta(res.meta);
      setDendaSummary(sumRes.data);
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal memuat data pengembalian.');
    } finally {
      setLoading(false);
    }
  }, [search, dateFrom, dateTo, page, notify]);

  const fetchActiveLoans = useCallback(async () => {
    try {
      const res = await adminApi.getTransaksi({ status: 'disetujui', per_page: 100 });
      setActiveLoans(res.data);
    } catch {
      // Abaikan
    }
  }, []);

  useEffect(() => {
    void fetchReturns();
  }, [fetchReturns]);

  useEffect(() => {
    void fetchActiveLoans();
  }, [fetchActiveLoans]);

  const openCreate = useCallback(() => {
    setEditing(null);
    setForm({
      id_peminjaman: activeLoans[0] ? String(activeLoans[0].id_peminjaman) : '',
      tgl_kembali: todayStr(),
      kondisi_kembali: 'baik',
      denda_kerusakan: '0',
      bebas_denda_kerusakan: false,
      catatan: '',
    });
    setFieldErrors({});
    setModalOpen(true);
  }, [activeLoans]);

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

  const openEdit = (item: PengembalianItem) => {
    setEditing(item);
    const isFacilityWaived = (item.catatan ?? '').includes('Fasilitas sekolah');
    setForm({
      id_peminjaman: String(item.id_peminjaman),
      tgl_kembali: item.tgl_kembali,
      kondisi_kembali: item.kondisi_kembali,
      denda_kerusakan: String(Math.max(0, Number(item.denda ?? 0) - Number(item.hari_terlambat ?? 0) * Number(item.jumlah ?? 1) * 2000)),
      bebas_denda_kerusakan: isFacilityWaived,
      catatan: item.catatan ?? '',
    });
    setFieldErrors({});
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFieldErrors({});
    try {
      if (editing) {
        await adminApi.updatePengembalian(editing.id_pengembalian, {
          tgl_kembali: form.tgl_kembali,
          kondisi_kembali: form.kondisi_kembali,
          denda_kerusakan: form.kondisi_kembali !== 'baik' && !form.bebas_denda_kerusakan ? Number(form.denda_kerusakan) || 0 : 0,
          bebas_denda_kerusakan: form.kondisi_kembali !== 'baik' && form.bebas_denda_kerusakan,
          catatan: form.catatan.trim() || null,
        });
        notify('success', `Pengembalian #${editing.id_pengembalian} berhasil diperbarui.`);
      } else {
        await adminApi.createPengembalian({
          id_peminjaman: Number(form.id_peminjaman),
          tgl_kembali: form.tgl_kembali,
          kondisi_kembali: form.kondisi_kembali,
          denda_kerusakan: form.kondisi_kembali !== 'baik' && !form.bebas_denda_kerusakan ? Number(form.denda_kerusakan) || 0 : 0,
          bebas_denda_kerusakan: form.kondisi_kembali !== 'baik' && form.bebas_denda_kerusakan,
          catatan: form.catatan.trim() || null,
        });
        notify('success', 'Pengembalian berhasil diproses & stok barang bertambah.');
      }
      setModalOpen(false);
      await Promise.all([fetchReturns(), fetchActiveLoans()]);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.errors) setFieldErrors(err.errors);
        else notify('danger', err.message);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: PengembalianItem) => {
    if (
      !window.confirm(
        `Hapus pengembalian #${item.id_pengembalian}? Status peminjaman #${item.id_peminjaman} akan kembali menjadi disetujui.`
      )
    ) {
      return;
    }
    try {
      await adminApi.deletePengembalian(item.id_pengembalian);
      notify('success', `Pengembalian #${item.id_pengembalian} berhasil dihapus.`);
      await Promise.all([fetchReturns(), fetchActiveLoans()]);
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal menghapus pengembalian.');
    }
  };

  const handleOpenStruk = async (idPeminjaman: number) => {
    setReceiptOpen(true);
    setReceiptLoading(true);
    setStrukData(null);
    try {
      const res = await adminApi.getStruk(idPeminjaman);
      setStrukData(res.data);
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal memuat struk.');
      setReceiptOpen(false);
    } finally {
      setReceiptLoading(false);
    }
  };

  const columns: Column<PengembalianItem>[] = [
    { key: 'id', header: 'ID', render: (r) => <code>#{r.id_pengembalian}</code> },
    { key: 'pinjam', header: 'Ref Pinjam', render: (r) => <code>#INV-{String(r.id_peminjaman).padStart(4, '0')}</code> },
    {
      key: 'peminjam',
      header: 'Peminjam',
      render: (r) => (
        <div>
          <strong>{r.peminjam}</strong>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>@{r.username_peminjam}</div>
        </div>
      ),
    },
    {
      key: 'barang',
      header: 'Barang',
      render: (r) => (
        <div>
          <div>{r.nama_barang}</div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
            {r.kode_barang} · {r.jumlah} unit
          </div>
        </div>
      ),
    },
    {
      key: 'tgl',
      header: 'Tanggal Kembali',
      render: (r) => (
        <div style={{ fontSize: '0.78rem' }}>
          <div>Rencana: {r.tgl_kembali_rencana}</div>
          <div style={{ fontWeight: 700 }}>Kembali: {r.tgl_kembali}</div>
        </div>
      ),
    },
    {
      key: 'kondisi',
      header: 'Kondisi',
      render: (r) => (
        <Badge
          variant={
            r.kondisi_kembali === 'baik'
              ? 'success'
              : r.kondisi_kembali === 'rusak ringan'
                ? 'warning'
                : 'danger'
          }
        >
          {r.kondisi_kembali}
        </Badge>
      ),
    },
    {
      key: 'denda',
      header: 'Terlambat & Denda',
      render: (r) =>
        r.hari_terlambat > 0 ? (
          <div>
            <Badge variant="danger">{r.hari_terlambat} hari</Badge>
            <div style={{ fontWeight: 700, fontSize: '0.82rem', marginTop: 2 }}>
              {formatRupiah(Number(r.denda))}
            </div>
          </div>
        ) : (
          <span style={{ color: 'var(--text-muted)' }}>Rp 0</span>
        ),
    },
    { key: 'petugas', header: 'Penerima', render: (r) => r.nama_petugas_penerima },
    {
      key: 'actions',
      header: 'Aksi',
      render: (r) => (
        <div style={{ display: 'flex', gap: '0.35rem' }}>
          <SecondaryButton size="sm" onClick={() => handleOpenStruk(r.id_peminjaman)} title="Cetak Struk">
            <Printer size={13} />
          </SecondaryButton>
          <SecondaryButton size="sm" onClick={() => openEdit(r)} title="Edit Pengembalian">
            <Pencil size={13} />
          </SecondaryButton>
          <DangerButton size="sm" onClick={() => handleDelete(r)} title="Hapus Pengembalian">
            <Trash2 size={13} />
          </DangerButton>
        </div>
      ),
    },
  ];

  return (
    <AuthenticatedLayout
      title="Data Pengembalian Barang"
      shortcuts={[
        { keyLabel: 'F2', desc: 'Fokus Pencarian' },
        { keyLabel: 'F4', desc: 'Proses Pengembalian' },
        { keyLabel: 'Esc', desc: 'Tutup Dialog' },
      ]}
    >
      <div className="kpi-strip">
        <div className="kpi-box">
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>TOTAL PENGEMBALIAN</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 700 }}>{meta.total} data</div>
        </div>
        <div className="kpi-box" style={{ borderTopColor: 'var(--danger)' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>DENDA BELUM LUNAS</div>
          <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--danger)' }}>
            {formatRupiah(Number(dendaSummary?.total_belum_lunas ?? 0))}
          </div>
        </div>
        <div className="kpi-box" style={{ borderTopColor: 'var(--success)' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>DENDA SUDAH LUNAS</div>
          <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--success)' }}>
            {formatRupiah(Number(dendaSummary?.total_lunas ?? 0))}
          </div>
        </div>
        <div className="kpi-box" style={{ borderTopColor: 'var(--primary)' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>TOTAL KESELURUHAN DENDA</div>
          <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>
            {formatRupiah(
              Number(dendaSummary?.total_belum_lunas ?? 0) + Number(dendaSummary?.total_lunas ?? 0)
            )}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Kelola Pengembalian &amp; Denda</div>
          <PrimaryButton size="sm" onClick={openCreate}>
            <Plus size={15} />
            Proses Pengembalian [F4]
          </PrimaryButton>
        </div>

        <div className="card-body" style={{ padding: '0.85rem 1rem 0' }}>
          <div className="filter-bar">
            <TextInput
              ref={searchRef}
              style={{ maxWidth: 260 }}
              placeholder="Cari peminjam / barang... [F2]"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            <TextInput
              type="date"
              style={{ maxWidth: 160 }}
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
            />
            <TextInput
              type="date"
              style={{ maxWidth: 160 }}
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
            />
            <SecondaryButton
              size="sm"
              onClick={() => {
                const today = todayStr();
                setDateFrom(today);
                setDateTo(today);
                setPage(1);
              }}
            >
              Hari Ini
            </SecondaryButton>
            {(dateFrom || dateTo) && (
              <SecondaryButton
                size="sm"
                onClick={() => {
                  setDateFrom('');
                  setDateTo('');
                  setPage(1);
                }}
              >
                Reset Tanggal
              </SecondaryButton>
            )}
          </div>
        </div>

        <DataTable columns={columns} data={items} rowKey={(r) => r.id_pengembalian} loading={loading} />
        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      <Modal
        open={modalOpen}
        title={editing ? `Edit Pengembalian #${editing.id_pengembalian}` : 'Proses Pengembalian Barang'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {!editing && (
            <div className="form-group">
              <InputLabel required>Transaksi Peminjaman (Status Disetujui)</InputLabel>
              <SelectInput
                value={form.id_peminjaman}
                onChange={(e) => setForm({ ...form, id_peminjaman: e.target.value })}
                required
              >
                <option value="">-- Pilih Peminjaman Aktif --</option>
                {activeLoans.map((l) => (
                  <option key={l.id_peminjaman} value={l.id_peminjaman}>
                    #{l.id_peminjaman} · {l.peminjam} · {l.nama_barang} ({l.jumlah} unit) · Rencana: {l.tgl_kembali_rencana}
                  </option>
                ))}
              </SelectInput>
              <InputError message={fieldErrors.id_peminjaman} />
            </div>
          )}

          <div className="form-grid">
            <div className="form-group">
              <InputLabel required>Tanggal Kembali</InputLabel>
              <TextInput
                type="date"
                value={form.tgl_kembali}
                onChange={(e) => setForm({ ...form, tgl_kembali: e.target.value })}
                required
              />
              <InputError message={fieldErrors.tgl_kembali} />
            </div>
            <div className="form-group">
              <InputLabel required>Kondisi Kembali</InputLabel>
              <SelectInput
                value={form.kondisi_kembali}
                onChange={(e) => setForm({ ...form, kondisi_kembali: e.target.value as BarangKondisi })}
              >
                <option value="baik">Baik</option>
                <option value="rusak ringan">Rusak Ringan</option>
                <option value="rusak berat">Rusak Berat</option>
              </SelectInput>
              <InputError message={fieldErrors.kondisi_kembali} />
            </div>
          </div>
          {(() => {
            const refLoan = editing
              ? { tgl_kembali_rencana: editing.tgl_kembali_rencana, jumlah: editing.jumlah }
              : activeLoans.find((l) => String(l.id_peminjaman) === form.id_peminjaman);
            if (!refLoan || !form.tgl_kembali) return null;
            return (
              <ReturnFinePolicyBox
                tglRencana={refLoan.tgl_kembali_rencana}
                tglKembali={form.tgl_kembali}
                jumlah={refLoan.jumlah}
                kondisiKembali={form.kondisi_kembali}
                dendaKerusakan={form.denda_kerusakan}
                bebasDendaKerusakan={form.bebas_denda_kerusakan}
                onChangeKerusakan={(val) => setForm({ ...form, denda_kerusakan: val })}
                onToggleBebas={(checked) => setForm({ ...form, bebas_denda_kerusakan: checked })}
              />
            );
          })()}

          <div className="form-group">
            <InputLabel>Catatan</InputLabel>
            <TextInput
              value={form.catatan}
              onChange={(e) => setForm({ ...form, catatan: e.target.value })}
              placeholder="Catatan kondisi alat saat kembali (opsional)"
            />
            <InputError message={fieldErrors.catatan} />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
            <SecondaryButton onClick={() => setModalOpen(false)}>Batal</SecondaryButton>
            <PrimaryButton type="submit" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan'}
            </PrimaryButton>
          </div>
        </form>
      </Modal>

      <ReceiptModal
        open={receiptOpen}
        loading={receiptLoading}
        struk={strukData}
        onClose={() => setReceiptOpen(false)}
      />
    </AuthenticatedLayout>
  );
};
