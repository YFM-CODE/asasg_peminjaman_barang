import React, { useCallback, useEffect, useState } from 'react';
import { FileSpreadsheet, FileText, Printer, Trash2 } from 'lucide-react';
import { AuthenticatedLayout } from '../../layouts/AuthenticatedLayout';
import { ApiError, peminjamApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import type { PaginationMeta, PeminjamDendaResponse, PeminjamanReportItem, StrukTransaksi } from '../../types';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Pagination } from '../../components/ui/Pagination';
import { Badge } from '../../components/ui/Badge';
import { SecondaryButton } from '../../components/ui/SecondaryButton';
import { DangerButton } from '../../components/ui/DangerButton';
import { SelectInput } from '../../components/ui/SelectInput';
import { TextInput } from '../../components/ui/TextInput';
import { ReceiptModal } from '../../components/admin/ReceiptModal';

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount);
}

export const PeminjamHistoryPage: React.FC = () => {
  const { notify } = useToast();

  const [rows, setRows] = useState<PeminjamanReportItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ total: 0, page: 1, per_page: 10, last_page: 1 });
  const [dendaData, setDendaData] = useState<PeminjamDendaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [strukData, setStrukData] = useState<StrukTransaksi | null>(null);

  const filterParams = {
    status: statusFilter,
    date_from: dateFrom,
    date_to: dateTo,
  };

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [loanRes, fineRes] = await Promise.all([
        peminjamApi.getPeminjaman({ ...filterParams, page, per_page: 10 }),
        peminjamApi.getDenda(),
      ]);
      setRows(loanRes.data);
      if (loanRes.meta) setMeta(loanRes.meta);
      setDendaData(fineRes.data);
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal memuat riwayat Anda.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, dateFrom, dateTo, page, notify]);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  const handleCancel = async (row: PeminjamanReportItem) => {
    if (!window.confirm(`Batalkan pengajuan peminjaman #${row.id_peminjaman} (${row.nama_barang})?`)) return;
    try {
      await peminjamApi.batalkanPeminjaman(row.id_peminjaman);
      notify('success', `Pengajuan #${row.id_peminjaman} berhasil dibatalkan.`);
      await fetchAll();
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal membatalkan pengajuan.');
    }
  };

  const handleOpenStruk = async (idPeminjaman: number) => {
    setReceiptOpen(true);
    setReceiptLoading(true);
    setStrukData(null);
    try {
      const res = await peminjamApi.getStruk(idPeminjaman);
      setStrukData(res.data);
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal memuat bukti transaksi.');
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
      key: 'barang',
      header: 'Barang',
      render: (r) => (
        <div>
          <strong>{r.nama_barang}</strong>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
            {r.kode_barang} · {r.jumlah} unit
          </div>
        </div>
      ),
    },
    {
      key: 'jadwal',
      header: 'Periode Pinjam',
      render: (r) => (
        <div style={{ fontSize: '0.78rem' }}>
          <div>Pinjam: {r.tgl_pinjam}</div>
          <div>Rencana: {r.tgl_kembali_rencana}</div>
          {r.tgl_kembali && <div style={{ color: 'var(--success)' }}>Kembali: {r.tgl_kembali}</div>}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status & Catatan',
      render: (r) => (
        <div>
          {statusBadge(r.status)}
          {r.catatan && (
            <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: 2 }}>
              {r.catatan}
            </div>
          )}
        </div>
      ),
    },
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
      header: 'Aksi',
      render: (r) => (
        <div style={{ display: 'flex', gap: '0.35rem' }}>
          <SecondaryButton size="sm" onClick={() => handleOpenStruk(r.id_peminjaman)} title="Lihat/Cetak Bukti">
            <Printer size={13} />
            Bukti
          </SecondaryButton>
          {r.status === 'menunggu' && (
            <DangerButton size="sm" onClick={() => handleCancel(r)} title="Batalkan Pengajuan">
              <Trash2 size={13} />
              Batal
            </DangerButton>
          )}
        </div>
      ),
    },
  ];

  return (
    <AuthenticatedLayout title="Riwayat Peminjaman & Denda Saya">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
        <div className="card">
          <div className="card-header">
            <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Riwayat Peminjaman Pribadi</div>
            <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <a
                href={peminjamApi.exportPeminjamanUrl('excel', filterParams)}
                className="btn btn-secondary btn-sm"
              >
                <FileSpreadsheet size={14} />
                Excel
              </a>
              <a
                href={peminjamApi.exportPeminjamanUrl('pdf', filterParams)}
                className="btn btn-secondary btn-sm"
              >
                <FileText size={14} />
                PDF
              </a>
            </div>
          </div>
          <div className="card-body" style={{ padding: '0.85rem 1rem 0' }}>
            <div className="filter-bar">
              <SelectInput
                style={{ maxWidth: 165 }}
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
                  const today = new Date().toISOString().slice(0, 10);
                  setDateFrom(today);
                  setDateTo(today);
                  setPage(1);
                }}
                title="Filter & cetak riwayat hari ini"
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
          <DataTable
            columns={columns}
            data={rows}
            rowKey={(r) => r.id_peminjaman}
            loading={loading}
            emptyMessage="Anda belum memiliki riwayat peminjaman."
          />
          <Pagination meta={meta} onPageChange={setPage} />
        </div>

        {dendaData && dendaData.items.some((i) => Number(i.denda) > 0) && (
          <div className="card">
            <div className="card-header">
              <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Catatan Denda Pribadi</div>
              <Badge variant={dendaData.summary.total_belum_lunas > 0 ? 'danger' : 'success'}>
                Tunggakan: {formatRupiah(Number(dendaData.summary.total_belum_lunas))}
              </Badge>
            </div>
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Barang</th>
                    <th>Tgl Kembali</th>
                    <th>Terlambat</th>
                    <th>Nominal Denda</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {dendaData.items
                    .filter((i) => Number(i.denda) > 0)
                    .map((i) => (
                      <tr key={i.id_pengembalian}>
                        <td>{i.nama_barang} ({i.jumlah} unit)</td>
                        <td>{i.tgl_kembali}</td>
                        <td><Badge variant="danger">{i.hari_terlambat} hari</Badge></td>
                        <td><strong>{formatRupiah(Number(i.denda))}</strong></td>
                        <td>
                          <Badge variant={i.status_denda === 'lunas' ? 'success' : 'danger'}>
                            {i.status_denda === 'lunas' ? 'LUNAS' : 'BELUM LUNAS'}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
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
