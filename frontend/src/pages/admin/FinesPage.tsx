import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Banknote, CheckCircle2, Pencil, Printer, RotateCcw } from 'lucide-react';
import { AuthenticatedLayout } from '../../layouts/AuthenticatedLayout';
import { adminApi, ApiError } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import type {
  DendaSummary,
  PaginationMeta,
  PengembalianItem,
  StatusDenda,
  StrukTransaksi,
} from '../../types';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Pagination } from '../../components/ui/Pagination';
import { Badge } from '../../components/ui/Badge';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { SecondaryButton } from '../../components/ui/SecondaryButton';
import { Modal } from '../../components/ui/Modal';
import { InputLabel } from '../../components/ui/InputLabel';
import { TextInput } from '../../components/ui/TextInput';
import { SelectInput } from '../../components/ui/SelectInput';
import { ReceiptModal } from '../../components/admin/ReceiptModal';

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount);
}

export const FinesPage: React.FC = () => {
  const { notify } = useToast();
  const searchRef = useRef<HTMLInputElement | null>(null);

  const [summary, setSummary] = useState<DendaSummary | null>(null);
  const [items, setItems] = useState<PengembalianItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ total: 0, page: 1, per_page: 10, last_page: 1 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [adjustTarget, setAdjustTarget] = useState<PengembalianItem | null>(null);
  const [adjustForm, setAdjustForm] = useState({
    denda: '0',
    status_denda: 'lunas' as StatusDenda,
    catatan: '',
  });
  const [saving, setSaving] = useState(false);

  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [strukData, setStrukData] = useState<StrukTransaksi | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [sumRes, listRes] = await Promise.all([
        adminApi.getDendaSummary(),
        adminApi.getPengembalian({
          only_denda: 1,
          search,
          status_denda: statusFilter,
          page,
          per_page: 10,
        }),
      ]);
      setSummary(sumRes.data);
      setItems(listRes.data);
      if (listRes.meta) setMeta(listRes.meta);
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal memuat data sistem denda.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page, notify]);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleQuickPay = async (row: PengembalianItem, nextStatus: StatusDenda) => {
    const actionLabel = nextStatus === 'lunas' ? 'melunasi' : 'membatalkan status lunas';
    if (!window.confirm(`Yakin ingin ${actionLabel} denda #${row.id_pengembalian} (${formatRupiah(Number(row.denda))})?`)) {
      return;
    }
    try {
      await adminApi.payDenda(row.id_pengembalian, { status_denda: nextStatus });
      notify(
        'success',
        nextStatus === 'lunas'
          ? `Denda #${row.id_pengembalian} berhasil dilunasi.`
          : `Status denda #${row.id_pengembalian} dikembalikan ke belum lunas.`
      );
      await fetchAll();
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal memperbarui status denda.');
    }
  };

  const openAdjustModal = (row: PengembalianItem) => {
    setAdjustTarget(row);
    setAdjustForm({
      denda: String(row.denda),
      status_denda: row.status_denda,
      catatan: row.catatan ?? '',
    });
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    setSaving(true);
    try {
      await adminApi.payDenda(adjustTarget.id_pengembalian, {
        denda: Number(adjustForm.denda),
        status_denda: adjustForm.status_denda,
        catatan: adjustForm.catatan.trim() || null,
      });
      notify('success', `Denda #${adjustTarget.id_pengembalian} berhasil diperbarui.`);
      setAdjustTarget(null);
      await fetchAll();
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal menyimpan penyesuaian denda.');
    } finally {
      setSaving(false);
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
      notify('danger', err instanceof ApiError ? err.message : 'Gagal memuat struk denda.');
      setReceiptOpen(false);
    } finally {
      setReceiptLoading(false);
    }
  };

  const columns: Column<PengembalianItem>[] = [
    { key: 'id', header: 'ID', render: (r) => <code>#DND-{String(r.id_pengembalian).padStart(4, '0')}</code> },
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
      key: 'telat',
      header: 'Keterlambatan',
      render: (r) => (
        <div>
          <Badge variant="danger">{r.hari_terlambat} hari</Badge>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>
            Kembali: {r.tgl_kembali}
          </div>
        </div>
      ),
    },
    {
      key: 'denda',
      header: 'Nominal Denda',
      render: (r) => <strong style={{ fontSize: '0.88rem' }}>{formatRupiah(Number(r.denda))}</strong>,
    },
    {
      key: 'status',
      header: 'Status Pembayaran',
      render: (r) => (
        <div>
          <Badge variant={r.status_denda === 'lunas' ? 'success' : 'danger'}>
            {r.status_denda === 'lunas' ? 'LUNAS' : 'BELUM LUNAS'}
          </Badge>
          {r.tgl_bayar_denda && (
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>
              {r.tgl_bayar_denda}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi Pembayaran',
      render: (r) => (
        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
          {r.status_denda === 'belum_lunas' ? (
            <PrimaryButton size="sm" onClick={() => handleQuickPay(r, 'lunas')}>
              <CheckCircle2 size={13} />
              Lunasi
            </PrimaryButton>
          ) : (
            <SecondaryButton size="sm" onClick={() => handleQuickPay(r, 'belum_lunas')} title="Batalkan Lunas">
              <RotateCcw size={13} />
            </SecondaryButton>
          )}
          <SecondaryButton size="sm" onClick={() => openAdjustModal(r)} title="Sesuaikan Nominal / Catatan">
            <Pencil size={13} />
          </SecondaryButton>
          <SecondaryButton size="sm" onClick={() => handleOpenStruk(r.id_peminjaman)} title="Cetak Bukti Denda">
            <Printer size={13} />
          </SecondaryButton>
        </div>
      ),
    },
  ];

  return (
    <AuthenticatedLayout
      title="Sistem Denda & Pelunasan"
      shortcuts={[
        { keyLabel: 'F2', desc: 'Fokus Pencarian Denda' },
        { keyLabel: 'Esc', desc: 'Tutup Dialog' },
      ]}
    >
      <div className="kpi-strip">
        <div className="kpi-box" style={{ borderTopColor: 'var(--danger)' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>
            BELUM LUNAS ({summary?.kasus_belum_lunas ?? 0} KASUS)
          </div>
          <div style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--danger)' }}>
            {formatRupiah(Number(summary?.total_belum_lunas ?? 0))}
          </div>
        </div>
        <div className="kpi-box" style={{ borderTopColor: 'var(--success)' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>
            SUDAH LUNAS ({summary?.kasus_lunas ?? 0} KASUS)
          </div>
          <div style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--success)' }}>
            {formatRupiah(Number(summary?.total_lunas ?? 0))}
          </div>
        </div>
        <div className="kpi-box" style={{ borderTopColor: 'var(--warning)' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>
            ESTIMASI BERJALAN ({summary?.kasus_berjalan ?? 0} AKTIF)
          </div>
          <div style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--warning)' }}>
            {formatRupiah(Number(summary?.estimasi_berjalan ?? 0))}
          </div>
        </div>
        <div className="kpi-box">
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>
            TOTAL DENDA TERCATAT
          </div>
          <div style={{ fontSize: '1.3rem', fontWeight: 700 }}>
            {formatRupiah(Number(summary?.total_denda ?? 0))}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            Tarif standar: Rp 2.000 / hari / unit
          </div>
        </div>
      </div>

      {summary && summary.rekap_per_peminjam.length > 0 && (
        <div className="card" style={{ marginBottom: '1rem' }}>
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, fontSize: '0.9rem' }}>
              <Banknote size={16} color="var(--primary)" />
              <span>Rekap Denda per Peminjam</span>
            </div>
          </div>
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Peminjam</th>
                  <th>No. Telp</th>
                  <th>Jumlah Kasus</th>
                  <th>Belum Lunas</th>
                  <th>Sudah Lunas</th>
                  <th>Total Denda</th>
                </tr>
              </thead>
              <tbody>
                {summary.rekap_per_peminjam.map((r) => (
                  <tr key={r.id_user}>
                    <td>
                      <strong>{r.nama_lengkap}</strong> <span style={{ color: 'var(--text-muted)' }}>@{r.username}</span>
                    </td>
                    <td>{r.no_telp || '-'}</td>
                    <td>{r.jumlah_kasus}x</td>
                    <td style={{ color: Number(r.belum_lunas) > 0 ? 'var(--danger)' : 'var(--text-muted)', fontWeight: 700 }}>
                      {formatRupiah(Number(r.belum_lunas))}
                    </td>
                    <td style={{ color: 'var(--success)', fontWeight: 600 }}>
                      {formatRupiah(Number(r.sudah_lunas))}
                    </td>
                    <td style={{ fontWeight: 700 }}>{formatRupiah(Number(r.total_denda))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Daftar Tagihan &amp; Pembayaran Denda</div>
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
            <SelectInput
              style={{ maxWidth: 190 }}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Semua Status Denda</option>
              <option value="belum_lunas">Belum Lunas</option>
              <option value="lunas">Lunas</option>
            </SelectInput>
          </div>
        </div>

        <DataTable
          columns={columns}
          data={items}
          rowKey={(r) => r.id_pengembalian}
          loading={loading}
          emptyMessage="Tidak ada catatan denda."
        />
        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      <Modal
        open={adjustTarget !== null}
        title={`Penyesuaian Denda #${adjustTarget?.id_pengembalian ?? ''}`}
        onClose={() => setAdjustTarget(null)}
      >
        <form onSubmit={handleAdjustSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            Peminjam: <strong>{adjustTarget?.peminjam}</strong> · Barang: <strong>{adjustTarget?.nama_barang}</strong>
          </div>
          <div className="form-grid">
            <div className="form-group">
              <InputLabel required>Nominal Denda (Rp)</InputLabel>
              <TextInput
                type="number"
                min={0}
                value={adjustForm.denda}
                onChange={(e) => setAdjustForm({ ...adjustForm, denda: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <InputLabel required>Status Pembayaran</InputLabel>
              <SelectInput
                value={adjustForm.status_denda}
                onChange={(e) => setAdjustForm({ ...adjustForm, status_denda: e.target.value as StatusDenda })}
              >
                <option value="belum_lunas">Belum Lunas</option>
                <option value="lunas">Lunas</option>
              </SelectInput>
            </div>
          </div>
          <div className="form-group">
            <InputLabel>Catatan Denda / Kerusakan</InputLabel>
            <TextInput
              value={adjustForm.catatan}
              onChange={(e) => setAdjustForm({ ...adjustForm, catatan: e.target.value })}
              placeholder="Misal: Tambahan denda kerusakan ringan atau fasilitas sekolah"
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
            <SecondaryButton
              size="sm"
              onClick={() =>
                setAdjustForm({
                  denda: '0',
                  status_denda: 'lunas',
                  catatan: 'Fasilitas sekolah: barang rusak tidak didenda',
                })
              }
              title="Bebaskan denda kerusakan karena barang merupakan fasilitas sekolah"
            >
              Bebaskan Denda (Fasilitas Sekolah)
            </SecondaryButton>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <SecondaryButton onClick={() => setAdjustTarget(null)}>Batal</SecondaryButton>
              <PrimaryButton type="submit" disabled={saving}>
                {saving ? 'Menyimpan...' : 'Simpan'}
              </PrimaryButton>
            </div>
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
