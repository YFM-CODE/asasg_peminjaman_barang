import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Printer, RotateCcw } from 'lucide-react';
import { AuthenticatedLayout } from '../../layouts/AuthenticatedLayout';
import { ApiError, petugasApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import type { DendaSummary, PaginationMeta, PengembalianItem, StatusDenda, StrukTransaksi } from '../../types';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Pagination } from '../../components/ui/Pagination';
import { Badge } from '../../components/ui/Badge';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { SecondaryButton } from '../../components/ui/SecondaryButton';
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

export const PetugasFinesPage: React.FC = () => {
  const { notify } = useToast();
  const searchRef = useRef<HTMLInputElement | null>(null);

  const [summary, setSummary] = useState<DendaSummary | null>(null);
  const [items, setItems] = useState<PengembalianItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ total: 0, page: 1, per_page: 10, last_page: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [strukData, setStrukData] = useState<StrukTransaksi | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [sumRes, listRes] = await Promise.all([
        petugasApi.getDendaSummary(),
        petugasApi.getPengembalian({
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
      notify('danger', err instanceof ApiError ? err.message : 'Gagal memuat data denda.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page, notify]);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  const handlePay = async (row: PengembalianItem, nextStatus: StatusDenda) => {
    if (!window.confirm(`Ubah status denda #${row.id_pengembalian} menjadi ${nextStatus}?`)) return;
    try {
      await petugasApi.payDenda(row.id_pengembalian, { status_denda: nextStatus });
      notify('success', `Denda #${row.id_pengembalian} diperbarui menjadi ${nextStatus}.`);
      await fetchAll();
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal memproses denda.');
    }
  };

  const handleOpenStruk = async (idPeminjaman: number) => {
    setReceiptOpen(true);
    setReceiptLoading(true);
    setStrukData(null);
    try {
      const res = await petugasApi.getStruk(idPeminjaman);
      setStrukData(res.data);
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal memuat struk.');
      setReceiptOpen(false);
    } finally {
      setReceiptLoading(false);
    }
  };

  const columns: Column<PengembalianItem>[] = [
    { key: 'id', header: 'ID', render: (r) => <code>#DND-{String(r.id_pengembalian).padStart(4, '0')}</code> },
    { key: 'peminjam', header: 'Peminjam', render: (r) => <strong>{r.peminjam}</strong> },
    { key: 'barang', header: 'Barang', render: (r) => `${r.nama_barang} (${r.jumlah} unit)` },
    { key: 'telat', header: 'Terlambat', render: (r) => <Badge variant="danger">{r.hari_terlambat} hari</Badge> },
    { key: 'denda', header: 'Nominal', render: (r) => <strong>{formatRupiah(Number(r.denda))}</strong> },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <Badge variant={r.status_denda === 'lunas' ? 'success' : 'danger'}>
          {r.status_denda === 'lunas' ? 'LUNAS' : 'BELUM LUNAS'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      render: (r) => (
        <div style={{ display: 'flex', gap: '0.35rem' }}>
          {r.status_denda === 'belum_lunas' ? (
            <PrimaryButton size="sm" onClick={() => handlePay(r, 'lunas')}>
              <CheckCircle2 size={13} />
              Lunasi
            </PrimaryButton>
          ) : (
            <SecondaryButton size="sm" onClick={() => handlePay(r, 'belum_lunas')} title="Batalkan Lunas">
              <RotateCcw size={13} />
            </SecondaryButton>
          )}
          <SecondaryButton size="sm" onClick={() => handleOpenStruk(r.id_peminjaman)} title="Cetak Bukti">
            <Printer size={13} />
          </SecondaryButton>
        </div>
      ),
    },
  ];

  return (
    <AuthenticatedLayout title="Loket Pembayaran Denda">
      <div className="kpi-strip">
        <div className="kpi-box" style={{ borderTopColor: 'var(--danger)' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>BELUM LUNAS</div>
          <div style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--danger)' }}>
            {formatRupiah(Number(summary?.total_belum_lunas ?? 0))}
          </div>
        </div>
        <div className="kpi-box" style={{ borderTopColor: 'var(--success)' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>SUDAH LUNAS</div>
          <div style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--success)' }}>
            {formatRupiah(Number(summary?.total_lunas ?? 0))}
          </div>
        </div>
        <div className="kpi-box" style={{ borderTopColor: 'var(--warning)' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>ESTIMASI BERJALAN</div>
          <div style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--warning)' }}>
            {formatRupiah(Number(summary?.estimasi_berjalan ?? 0))}
          </div>
        </div>
        <div className="kpi-box">
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>TOTAL TERCATAT</div>
          <div style={{ fontSize: '1.3rem', fontWeight: 700 }}>
            {formatRupiah(Number(summary?.total_denda ?? 0))}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Pelunasan Denda Peminjam</div>
        </div>
        <div className="card-body" style={{ padding: '0.85rem 1rem 0' }}>
          <div className="filter-bar">
            <TextInput
              ref={searchRef}
              style={{ maxWidth: 250 }}
              placeholder="Cari peminjam / barang..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            <SelectInput
              style={{ maxWidth: 180 }}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Semua Status</option>
              <option value="belum_lunas">Belum Lunas</option>
              <option value="lunas">Lunas</option>
            </SelectInput>
          </div>
        </div>
        <DataTable columns={columns} data={items} rowKey={(r) => r.id_pengembalian} loading={loading} />
        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      <ReceiptModal
        open={receiptOpen}
        loading={receiptLoading}
        struk={strukData}
        onClose={() => setReceiptOpen(false)}
      />
    </AuthenticatedLayout>
  );
};
