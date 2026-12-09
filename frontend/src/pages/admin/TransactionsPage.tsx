import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  FileSpreadsheet,
  FileText,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { AuthenticatedLayout } from '../../layouts/AuthenticatedLayout';
import { adminApi, ApiError } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import type {
  Barang,
  BarangKondisi,
  PaginationMeta,
  PeminjamanReportItem,
  StrukTransaksi,
  User,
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
import { Checkbox } from '../../components/ui/Checkbox';
import { InputError } from '../../components/ui/InputError';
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

export const TransactionsPage: React.FC = () => {
  const { notify } = useToast();
  const searchRef = useRef<HTMLInputElement | null>(null);

  const [rows, setRows] = useState<PeminjamanReportItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ total: 0, page: 1, per_page: 10, last_page: 1 });
  const [loading, setLoading] = useState(true);

  const [usersList, setUsersList] = useState<User[]>([]);
  const [barangList, setBarangList] = useState<Barang[]>([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const [loanModalOpen, setLoanModalOpen] = useState(false);
  const [editingLoan, setEditingLoan] = useState<PeminjamanReportItem | null>(null);
  const [loanForm, setLoanForm] = useState({
    id_user: '',
    id_barang: '',
    jumlah: '1',
    tgl_pinjam: todayStr(),
    tgl_kembali_rencana: todayStr(),
    catatan: '',
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [saving, setSaving] = useState(false);

  const [rejectTarget, setRejectTarget] = useState<PeminjamanReportItem | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const [returnTarget, setReturnTarget] = useState<PeminjamanReportItem | null>(null);
  const [returnForm, setReturnForm] = useState({
    tgl_kembali: todayStr(),
    kondisi_kembali: 'baik' as BarangKondisi,
    catatan: '',
  });

  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [strukData, setStrukData] = useState<StrukTransaksi | null>(null);

  const filterParams = {
    search,
    status: statusFilter,
    overdue_only: overdueOnly ? 1 : '',
    date_from: dateFrom,
    date_to: dateTo,
  };

  const fetchTransaksi = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getTransaksi({ ...filterParams, page, per_page: 10 });
      setRows(res.data);
      if (res.meta) setMeta(res.meta);
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal memuat laporan transaksi.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, overdueOnly, dateFrom, dateTo, page, notify]);

  useEffect(() => {
    void fetchTransaksi();
  }, [fetchTransaksi]);

  useEffect(() => {
    adminApi.getUsers({ status: 'aktif', per_page: 100 }).then((r) => setUsersList(r.data)).catch(() => {});
    adminApi.getBarang({ per_page: 100 }).then((r) => setBarangList(r.data)).catch(() => {});
  }, []);

  const openCreateLoan = useCallback(() => {
    const defaultUser = usersList.find((u) => u.role === 'peminjam') ?? usersList[0];
    const defaultBarang = barangList[0];
    setEditingLoan(null);
    setLoanForm({
      id_user: defaultUser ? String(defaultUser.id_user) : '',
      id_barang: defaultBarang ? String(defaultBarang.id_barang) : '',
      jumlah: '1',
      tgl_pinjam: todayStr(),
      tgl_kembali_rencana: todayStr(),
      catatan: '',
    });
    setFieldErrors({});
    setLoanModalOpen(true);
  }, [usersList, barangList]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === 'F4') {
        e.preventDefault();
        openCreateLoan();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openCreateLoan]);

  const kpi = useMemo(() => {
    const totalDenda = rows.reduce((sum, r) => sum + Number(r.denda || 0), 0);
    const totalUnit = rows.reduce((sum, r) => sum + Number(r.jumlah || 0), 0);
    const terlambat = rows.filter((r) => r.hari_terlambat > 0).length;
    return { totalDenda, totalUnit, terlambat };
  }, [rows]);

  const openEditLoan = (row: PeminjamanReportItem) => {
    setEditingLoan(row);
    setLoanForm({
      id_user: String(row.id_user),
      id_barang: String(row.id_barang),
      jumlah: String(row.jumlah),
      tgl_pinjam: row.tgl_pinjam,
      tgl_kembali_rencana: row.tgl_kembali_rencana,
      catatan: row.catatan ?? '',
    });
    setFieldErrors({});
    setLoanModalOpen(true);
  };

  const handleSaveLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFieldErrors({});
    const payload = {
      id_user: Number(loanForm.id_user),
      id_barang: Number(loanForm.id_barang),
      jumlah: Number(loanForm.jumlah),
      tgl_pinjam: loanForm.tgl_pinjam,
      tgl_kembali_rencana: loanForm.tgl_kembali_rencana,
      catatan: loanForm.catatan.trim() === '' ? null : loanForm.catatan.trim(),
    };

    try {
      if (editingLoan) {
        await adminApi.updateTransaksi(editingLoan.id_peminjaman, payload);
        notify('success', `Peminjaman #${editingLoan.id_peminjaman} berhasil diperbarui.`);
      } else {
        await adminApi.createTransaksi(payload);
        notify('success', 'Pengajuan peminjaman baru berhasil disimpan.');
      }
      setLoanModalOpen(false);
      await fetchTransaksi();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.errors) setFieldErrors(err.errors);
        else notify('danger', err.message);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async (row: PeminjamanReportItem) => {
    if (!window.confirm(`Setujui peminjaman #${row.id_peminjaman} (${row.nama_barang} × ${row.jumlah})?`)) return;
    try {
      await adminApi.approveTransaksi(row.id_peminjaman);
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
      await adminApi.rejectTransaksi(rejectTarget.id_peminjaman, rejectReason.trim() || null);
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
      await adminApi.createPengembalian({
        id_peminjaman: returnTarget.id_peminjaman,
        tgl_kembali: returnForm.tgl_kembali,
        kondisi_kembali: returnForm.kondisi_kembali,
        catatan: returnForm.catatan.trim() || null,
      });
      notify('success', `Pengembalian #${returnTarget.id_peminjaman} berhasil diproses & stok kembali.`);
      setReturnTarget(null);
      await fetchTransaksi();
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal memproses pengembalian.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLoan = async (row: PeminjamanReportItem) => {
    if (!window.confirm(`Hapus transaksi peminjaman #${row.id_peminjaman}?`)) return;
    try {
      await adminApi.deleteTransaksi(row.id_peminjaman);
      notify('success', `Peminjaman #${row.id_peminjaman} berhasil dihapus.`);
      await fetchTransaksi();
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal menghapus peminjaman.');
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
      notify('danger', err instanceof ApiError ? err.message : 'Gagal memuat struk transaksi.');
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
      header: 'Periode Pinjam',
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
      header: 'Terlambat & Denda',
      render: (r) =>
        r.hari_terlambat > 0 || Number(r.denda) > 0 ? (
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
    {
      key: 'actions',
      header: 'Aksi & Struk',
      render: (r) => (
        <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
          {r.status === 'menunggu' && (
            <>
              <SecondaryButton size="sm" onClick={() => handleApprove(r)} title="Setujui Peminjaman">
                <Check size={13} color="var(--success)" />
              </SecondaryButton>
              <SecondaryButton
                size="sm"
                onClick={() => {
                  setRejectTarget(r);
                  setRejectReason('');
                }}
                title="Tolak Peminjaman"
              >
                <X size={13} color="var(--danger)" />
              </SecondaryButton>
              <SecondaryButton size="sm" onClick={() => openEditLoan(r)} title="Edit Pengajuan">
                <Pencil size={13} />
              </SecondaryButton>
            </>
          )}
          {r.status === 'disetujui' && (
            <SecondaryButton
              size="sm"
              onClick={() => {
                setReturnTarget(r);
                setReturnForm({ tgl_kembali: todayStr(), kondisi_kembali: 'baik', catatan: '' });
              }}
              title="Proses Pengembalian"
            >
              <RotateCcw size={13} color="var(--primary)" />
            </SecondaryButton>
          )}
          <SecondaryButton size="sm" onClick={() => handleOpenStruk(r.id_peminjaman)} title="Cetak Struk">
            <Printer size={13} />
          </SecondaryButton>
          {r.status !== 'dikembalikan' && (
            <DangerButton size="sm" onClick={() => handleDeleteLoan(r)} title="Hapus Peminjaman">
              <Trash2 size={13} />
            </DangerButton>
          )}
        </div>
      ),
    },
  ];

  return (
    <AuthenticatedLayout
      title="Peminjaman, Laporan & Struk"
      shortcuts={[
        { keyLabel: 'F2', desc: 'Fokus Pencarian' },
        { keyLabel: 'F4', desc: 'Tambah Peminjaman' },
        { keyLabel: 'Esc', desc: 'Tutup Dialog' },
      ]}
    >
      <div className="kpi-strip">
        <div className="kpi-box">
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>TOTAL DATA FILTER</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 700 }}>{meta.total} transaksi</div>
        </div>
        <div className="kpi-box" style={{ borderTopColor: 'var(--info)' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>UNIT HALAMAN INI</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 700 }}>{kpi.totalUnit} unit</div>
        </div>
        <div className="kpi-box" style={{ borderTopColor: 'var(--danger)' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>TERLAMBAT (HALAMAN)</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 700, color: kpi.terlambat > 0 ? 'var(--danger)' : undefined }}>
            {kpi.terlambat} transaksi
          </div>
        </div>
        <div className="kpi-box" style={{ borderTopColor: 'var(--success)' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>
            TOTAL DENDA {dateFrom || dateTo ? 'PERIODE' : 'TERFILTER'}
          </div>
          <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>
            {formatRupiah(meta.summary?.total_denda ?? kpi.totalDenda)}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Kelola Peminjaman &amp; Cetak Struk</div>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <a href={adminApi.exportTransaksiUrl('excel', filterParams)} className="btn btn-secondary btn-sm">
              <FileSpreadsheet size={14} />
              Excel
            </a>
            <a href={adminApi.exportTransaksiUrl('pdf', filterParams)} className="btn btn-secondary btn-sm">
              <FileText size={14} />
              PDF
            </a>
            <PrimaryButton size="sm" onClick={openCreateLoan}>
              <Plus size={15} />
              Tambah Peminjaman [F4]
            </PrimaryButton>
          </div>
        </div>

        <div className="card-body" style={{ padding: '0.85rem 1rem 0' }}>
          <div className="filter-bar">
            <TextInput
              ref={searchRef}
              style={{ maxWidth: 230 }}
              placeholder="Cari peminjam / barang... [F2]"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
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
        </div>

        <DataTable columns={columns} data={rows} rowKey={(r) => r.id_peminjaman} loading={loading} />
        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      {/* Modal Tambah / Edit Peminjaman */}
      <Modal
        open={loanModalOpen}
        title={editingLoan ? `Edit Peminjaman #${editingLoan.id_peminjaman}` : 'Tambah Pengajuan Peminjaman'}
        onClose={() => setLoanModalOpen(false)}
      >
        <form onSubmit={handleSaveLoan} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="form-grid">
            <div className="form-group">
              <InputLabel required>Peminjam</InputLabel>
              <SelectInput
                value={loanForm.id_user}
                onChange={(e) => setLoanForm({ ...loanForm, id_user: e.target.value })}
                required
              >
                <option value="">-- Pilih User --</option>
                {usersList.map((u) => (
                  <option key={u.id_user} value={u.id_user}>
                    {u.nama_lengkap} ({u.role})
                  </option>
                ))}
              </SelectInput>
              <InputError message={fieldErrors.id_user} />
            </div>
            <div className="form-group">
              <InputLabel required>Barang</InputLabel>
              <SelectInput
                value={loanForm.id_barang}
                onChange={(e) => setLoanForm({ ...loanForm, id_barang: e.target.value })}
                required
              >
                <option value="">-- Pilih Barang --</option>
                {barangList.map((b) => (
                  <option key={b.id_barang} value={b.id_barang}>
                    {b.kode_barang} - {b.nama_barang} (Stok: {b.stok})
                  </option>
                ))}
              </SelectInput>
              <InputError message={fieldErrors.id_barang} />
            </div>
            <div className="form-group">
              <InputLabel required>Jumlah Unit</InputLabel>
              <TextInput
                type="number"
                min={1}
                value={loanForm.jumlah}
                onChange={(e) => setLoanForm({ ...loanForm, jumlah: e.target.value })}
                required
              />
              <InputError message={fieldErrors.jumlah} />
            </div>
            <div className="form-group">
              <InputLabel required>Tanggal Pinjam</InputLabel>
              <TextInput
                type="date"
                value={loanForm.tgl_pinjam}
                onChange={(e) => setLoanForm({ ...loanForm, tgl_pinjam: e.target.value })}
                required
              />
              <InputError message={fieldErrors.tgl_pinjam} />
            </div>
            <div className="form-group">
              <InputLabel required>Rencana Kembali</InputLabel>
              <TextInput
                type="date"
                value={loanForm.tgl_kembali_rencana}
                onChange={(e) => setLoanForm({ ...loanForm, tgl_kembali_rencana: e.target.value })}
                required
              />
              <InputError message={fieldErrors.tgl_kembali_rencana} />
            </div>
            <div className="form-group">
              <InputLabel>Catatan</InputLabel>
              <TextInput
                value={loanForm.catatan}
                onChange={(e) => setLoanForm({ ...loanForm, catatan: e.target.value })}
                placeholder="Keperluan praktikum (opsional)"
              />
              <InputError message={fieldErrors.catatan} />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
            <SecondaryButton onClick={() => setLoanModalOpen(false)}>Batal</SecondaryButton>
            <PrimaryButton type="submit" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan'}
            </PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* Modal Tolak Peminjaman */}
      <Modal
        open={rejectTarget !== null}
        title={`Tolak Peminjaman #${rejectTarget?.id_peminjaman ?? ''}`}
        onClose={() => setRejectTarget(null)}
      >
        <form onSubmit={handleRejectSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="form-group">
            <InputLabel>Alasan Penolakan</InputLabel>
            <TextInput
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Contoh: Stok sedang diperbaiki"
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

      {/* Modal Proses Pengembalian Cepat */}
      <Modal
        open={returnTarget !== null}
        title={`Proses Pengembalian #${returnTarget?.id_peminjaman ?? ''}`}
        onClose={() => setReturnTarget(null)}
      >
        <form onSubmit={handleReturnSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            Barang: <strong>{returnTarget?.nama_barang}</strong> ({returnTarget?.jumlah} unit) · Rencana kembali:{' '}
            <strong>{returnTarget?.tgl_kembali_rencana}</strong>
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
                  alignItems: 'center',
                }}
              >
                <span>
                  Kalkulasi Denda ({diffDays} hari × {returnTarget.jumlah} unit × Rp 2.000):
                </span>
                <strong style={{ color: estDenda > 0 ? 'var(--danger)' : 'var(--success)' }}>
                  {formatRupiah(estDenda)}
                </strong>
              </div>
            );
          })()}
          <div className="form-group">
            <InputLabel>Catatan Pengembalian</InputLabel>
            <TextInput
              value={returnForm.catatan}
              onChange={(e) => setReturnForm({ ...returnForm, catatan: e.target.value })}
              placeholder="Opsional"
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
            <SecondaryButton onClick={() => setReturnTarget(null)}>Batal</SecondaryButton>
            <PrimaryButton type="submit" disabled={saving}>
              {saving ? 'Memproses...' : 'Simpan Pengembalian'}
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
