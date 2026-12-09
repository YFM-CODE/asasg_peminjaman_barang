import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, FileSpreadsheet, FileText, Printer, RotateCcw, X } from 'lucide-react';
import { AuthenticatedLayout } from '../../layouts/AuthenticatedLayout';
import { ApiError, petugasApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import type { BarangKondisi, PaginationMeta, PeminjamanReportItem, StrukTransaksi } from '../../types';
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
import { Checkbox } from '../../components/ui/Checkbox';
import { ReceiptModal } from '../../components/admin/ReceiptModal';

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

export const PetugasLoansPage: React.FC = () => {
  const { notify } = useToast();
  const searchRef = useRef<HTMLInputElement | null>(null);

  const [rows, setRows] = useState<PeminjamanReportItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ total: 0, page: 1, per_page: 10, last_page: 1 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [page, setPage] = useState(1);

  const [rejectTarget, setRejectTarget] = useState<PeminjamanReportItem | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const [returnTarget, setReturnTarget] = useState<PeminjamanReportItem | null>(null);
  const [returnForm, setReturnForm] = useState({
    tgl_kembali: todayStr(),
    kondisi_kembali: 'baik' as BarangKondisi,
    catatan: '',
  });
  const [saving, setSaving] = useState(false);

  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [strukData, setStrukData] = useState<StrukTransaksi | null>(null);

  const filterParams = {
    search,
    status: statusFilter,
    date_from: dateFrom,
    date_to: dateTo,
    overdue_only: overdueOnly ? 1 : '',
  };

  const fetchTransaksi = useCallback(async () => {
    setLoading(true);
    try {
      const res = await petugasApi.getTransaksi({
        ...filterParams,
        page,
        per_page: 10,
      });
      setRows(res.data);
      if (res.meta) setMeta(res.meta);
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal memuat transaksi loket.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, dateFrom, dateTo, overdueOnly, page, notify]);

  useEffect(() => {
    void fetchTransaksi();
  }, [fetchTransaksi]);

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

  const handleApprove = async (row: PeminjamanReportItem) => {
    if (!window.confirm(`Setujui peminjaman #${row.id_peminjaman} (${row.nama_barang} × ${row.jumlah})?`)) return;
    try {
      await petugasApi.approveTransaksi(row.id_peminjaman);
      notify('success', `Peminjaman #${row.id_peminjaman} disetujui & stok berkurang.`);
      await fetchTransaksi();
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal menyetujui peminjaman.');
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setSaving(true);
    try {
      await petugasApi.rejectTransaksi(rejectTarget.id_peminjaman, rejectReason.trim() || null);
      notify('success', `Peminjaman #${rejectTarget.id_peminjaman} ditolak.`);
      setRejectTarget(null);
      setRejectReason('');
      await fetchTransaksi();
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal menolak peminjaman.');
    } finally {
      setSaving(false);
    }
  };

  const handleReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnTarget) return;
    setSaving(true);
    try {
      await petugasApi.createPengembalian({
        id_peminjaman: returnTarget.id_peminjaman,
        tgl_kembali: returnForm.tgl_kembali,
        kondisi_kembali: returnForm.kondisi_kembali,
        catatan: returnForm.catatan.trim() || null,
      });
      notify('success', `Pengembalian #${returnTarget.id_peminjaman} selesai diproses & stok kembali.`);
      const idForStruk = returnTarget.id_peminjaman;
      setReturnTarget(null);
      await fetchTransaksi();
      void handleOpenStruk(idForStruk);
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal memproses pengembalian.');
    } finally {
      setSaving(false);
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

  const statusBadge = (status: PeminjamanReportItem['status']) => {
    const map: Record<PeminjamanReportItem['status'], 'warning' | 'info' | 'danger' | 'success'> = {
      menunggu: 'warning',
      disetujui: 'info',
      ditolak: 'danger',
      dikembalikan: 'success',
    };
    return <Badge variant={map[status]}>{status}</Badge>;
  };

  const columns: Column<PeminjamanReportItem>[] = [
    { key: 'id', header: 'ID', render: (r) => <code>#{r.id_peminjaman}</code> },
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
      key: 'tanggal',
      header: 'Jadwal',
      render: (r) => (
        <div style={{ fontSize: '0.78rem' }}>
          <div>Pinjam: {r.tgl_pinjam}</div>
          <div>Rencana: {r.tgl_kembali_rencana}</div>
          {r.tgl_kembali && <div style={{ color: 'var(--success)' }}>Kembali: {r.tgl_kembali}</div>}
        </div>
      ),
    },
    { key: 'status', header: 'Status', render: (r) => statusBadge(r.status) },
    {
      key: 'denda',
      header: 'Denda',
      render: (r) =>
        Number(r.denda) > 0 ? (
          <strong>{formatRupiah(Number(r.denda))}</strong>
        ) : (
          <span style={{ color: 'var(--text-muted)' }}>Rp 0</span>
        ),
    },
    {
      key: 'actions',
      header: 'Aksi Loket',
      render: (r) => (
        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
          {r.status === 'menunggu' && (
            <>
              <PrimaryButton size="sm" onClick={() => handleApprove(r)}>
                <Check size={13} />
                Setujui
              </PrimaryButton>
              <DangerButton
                size="sm"
                onClick={() => {
                  setRejectTarget(r);
                  setRejectReason('');
                }}
              >
                <X size={13} />
                Tolak
              </DangerButton>
            </>
          )}
          {r.status === 'disetujui' && (
            <PrimaryButton
              size="sm"
              onClick={() => {
                setReturnTarget(r);
                setReturnForm({ tgl_kembali: todayStr(), kondisi_kembali: 'baik', catatan: '' });
              }}
            >
              <RotateCcw size={13} />
              Kembali
            </PrimaryButton>
          )}
          <SecondaryButton size="sm" onClick={() => handleOpenStruk(r.id_peminjaman)} title="Cetak Struk">
            <Printer size={13} />
            Struk
          </SecondaryButton>
        </div>
      ),
    },
  ];

  return (
    <AuthenticatedLayout
      title="Loket Peminjaman & Pengembalian"
      shortcuts={[
        { keyLabel: 'F2', desc: 'Fokus Pencarian' },
        { keyLabel: 'Esc', desc: 'Tutup Dialog' },
      ]}
    >
      <div className="card">
        <div className="card-header">
          <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Daftar Pengajuan &amp; Serah-Terima Barang</div>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <a
              href={petugasApi.exportTransaksiUrl('excel', filterParams)}
              className="btn btn-secondary btn-sm"
            >
              <FileSpreadsheet size={14} />
              Excel
            </a>
            <a
              href={petugasApi.exportTransaksiUrl('pdf', filterParams)}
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
              ref={searchRef}
              style={{ maxWidth: 220 }}
              placeholder="Cari peminjam / barang... [F2]"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            <SelectInput
              style={{ maxWidth: 160 }}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Semua Status</option>
              <option value="menunggu">Menunggu</option>
              <option value="disetujui">Disetujui</option>
              <option value="dikembalikan">Dikembalikan</option>
              <option value="ditolak">Ditolak</option>
            </SelectInput>
            <TextInput
              type="date"
              style={{ maxWidth: 150 }}
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              title="Tanggal Pinjam Dari"
            />
            <TextInput
              type="date"
              style={{ maxWidth: 150 }}
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              title="Tanggal Pinjam Sampai"
            />
            <SecondaryButton
              size="sm"
              onClick={() => {
                const today = todayStr();
                setDateFrom(today);
                setDateTo(today);
                setPage(1);
              }}
              title="Filter & cetak transaksi hari ini"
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
            <Checkbox
              label="Terlambat saja"
              checked={overdueOnly}
              onChange={(e) => {
                setOverdueOnly(e.target.checked);
                setPage(1);
              }}
            />
          </div>

          <div className="period-summary-strip">
            <span>
              Total Transaksi: <strong>{meta.summary?.total_transaksi ?? meta.total}</strong>
            </span>
            <span>
              Total Unit: <strong>{meta.summary?.total_unit ?? 0}</strong>
            </span>
            <span>
              Total Denda {dateFrom || dateTo ? 'Periode' : 'Terfilter'}:{' '}
              <strong style={{ color: (meta.summary?.total_denda ?? 0) > 0 ? 'var(--danger)' : 'var(--success)' }}>
                {formatRupiah(meta.summary?.total_denda ?? 0)}
              </strong>
            </span>
          </div>
        </div>

        <DataTable columns={columns} data={rows} rowKey={(r) => r.id_peminjaman} loading={loading} />
        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      <Modal
        open={rejectTarget !== null}
        title={`Tolak Peminjaman #${rejectTarget?.id_peminjaman ?? ''}`}
        onClose={() => setRejectTarget(null)}
      >
        <form onSubmit={handleRejectSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="form-group">
            <InputLabel required>Alasan Penolakan</InputLabel>
            <TextInput
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Contoh: Stok sedang dipakai kelas lain"
              required
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
            <SecondaryButton onClick={() => setRejectTarget(null)}>Batal</SecondaryButton>
            <DangerButton type="submit" disabled={saving}>
              {saving ? 'Memproses...' : 'Tolak Pengajuan'}
            </DangerButton>
          </div>
        </form>
      </Modal>

      <Modal
        open={returnTarget !== null}
        title={`Proses Pengembalian #${returnTarget?.id_peminjaman ?? ''}`}
        onClose={() => setReturnTarget(null)}
      >
        <form onSubmit={handleReturnSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            Peminjam: <strong>{returnTarget?.peminjam}</strong> · Barang: <strong>{returnTarget?.nama_barang}</strong> (
            {returnTarget?.jumlah} unit) · Rencana kembali: <strong>{returnTarget?.tgl_kembali_rencana}</strong>
          </div>
          <div className="form-grid">
            <div className="form-group">
              <InputLabel required>Tanggal Kembali</InputLabel>
              <TextInput
                type="date"
                value={returnForm.tgl_kembali}
                onChange={(e) => setReturnForm({ ...returnForm, tgl_kembali: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <InputLabel required>Kondisi Kembali</InputLabel>
              <SelectInput
                value={returnForm.kondisi_kembali}
                onChange={(e) => setReturnForm({ ...returnForm, kondisi_kembali: e.target.value as BarangKondisi })}
              >
                <option value="baik">Baik</option>
                <option value="rusak ringan">Rusak Ringan</option>
                <option value="rusak berat">Rusak Berat</option>
              </SelectInput>
            </div>
          </div>
          {returnTarget && (() => {
            const diffDays = Math.max(
              0,
              Math.floor(
                (new Date(returnForm.tgl_kembali).getTime() - new Date(returnTarget.tgl_kembali_rencana).getTime()) /
                  86400000
              )
            );
            const estDenda = diffDays * returnTarget.jumlah * 2000;
            return (
              <div
                style={{
                  padding: '0.65rem 0.85rem',
                  borderRadius: '6px',
                  background: estDenda > 0 ? 'var(--danger-soft)' : 'var(--success-soft)',
                  border: `1px solid ${estDenda > 0 ? '#fecaca' : '#bbf7d0'}`,
                  fontSize: '0.82rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                }}
              >
                <span>Kalkulasi Denda ({diffDays} hari × {returnTarget.jumlah} unit × Rp 2.000):</span>
                <strong style={{ color: estDenda > 0 ? 'var(--danger)' : 'var(--success)' }}>
                  {formatRupiah(estDenda)}
                </strong>
              </div>
            );
          })()}
          <div className="form-group">
            <InputLabel>Catatan</InputLabel>
            <TextInput
              value={returnForm.catatan}
              onChange={(e) => setReturnForm({ ...returnForm, catatan: e.target.value })}
              placeholder="Catatan kondisi alat (opsional)"
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
            <SecondaryButton onClick={() => setReturnTarget(null)}>Batal</SecondaryButton>
            <PrimaryButton type="submit" disabled={saving}>
              {saving ? 'Memproses...' : 'Simpan & Cetak Struk'}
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
