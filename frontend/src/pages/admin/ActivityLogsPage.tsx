import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Database, Upload } from 'lucide-react';
import { AuthenticatedLayout } from '../../layouts/AuthenticatedLayout';
import { adminApi, ApiError } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import type { LogAktivitas, PaginationMeta } from '../../types';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Pagination } from '../../components/ui/Pagination';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { InputLabel } from '../../components/ui/InputLabel';
import { SecondaryButton } from '../../components/ui/SecondaryButton';
import { DangerButton } from '../../components/ui/DangerButton';
import { TextInput } from '../../components/ui/TextInput';

export const ActivityLogsPage: React.FC = () => {
  const { notify } = useToast();
  const searchRef = useRef<HTMLInputElement | null>(null);

  const [logs, setLogs] = useState<LogAktivitas[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ total: 0, page: 1, per_page: 15, last_page: 1 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const [restoreOpen, setRestoreOpen] = useState(false);
  const [sqlFile, setSqlFile] = useState<File | null>(null);
  const [confirmWord, setConfirmWord] = useState('');
  const [restoring, setRestoring] = useState(false);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getLogs({
        search,
        date_from: dateFrom,
        date_to: dateTo,
        page,
        per_page: 15,
      });
      setLogs(res.data);
      if (res.meta) setMeta(res.meta);
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal memuat log aktivitas.');
    } finally {
      setLoading(false);
    }
  }, [search, dateFrom, dateTo, page, notify]);

  useEffect(() => {
    void fetchLogs();
  }, [fetchLogs]);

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

  const handleRestoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sqlFile || confirmWord.trim().toUpperCase() !== 'RESTORE') {
      return;
    }
    setRestoring(true);
    try {
      const res = await adminApi.restoreSql(sqlFile);
      notify('success', res.message);
      setRestoreOpen(false);
      setSqlFile(null);
      setConfirmWord('');
      setPage(1);
      await fetchLogs();
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal me-restore database.');
    } finally {
      setRestoring(false);
    }
  };

  const columns: Column<LogAktivitas>[] = [
    { key: 'id', header: 'ID', render: (l) => <code>#{l.id_log}</code> },
    { key: 'waktu', header: 'Waktu', render: (l) => <span style={{ whiteSpace: 'nowrap' }}>{l.waktu}</span> },
    {
      key: 'user',
      header: 'Operator / User',
      render: (l) => (
        <div>
          <strong>{l.nama_user}</strong>
          {l.role && (
            <span style={{ marginLeft: 6 }}>
              <Badge variant={l.role === 'admin' ? 'primary' : l.role === 'petugas' ? 'info' : 'neutral'}>
                {l.role}
              </Badge>
            </span>
          )}
        </div>
      ),
    },
    { key: 'aktivitas', header: 'Aktivitas', render: (l) => <Badge variant="info">{l.aktivitas}</Badge> },
    { key: 'keterangan', header: 'Keterangan', render: (l) => l.keterangan || '-' },
  ];

  return (
    <AuthenticatedLayout
      title="Log Aktivitas Sistem"
      shortcuts={[{ keyLabel: 'F2', desc: 'Fokus Pencarian Log' }]}
    >
      <div className="card">
        <div className="card-header">
          <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Audit Trail Aktivitas Backend &amp; Trigger SQL</div>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <SecondaryButton
              size="sm"
              onClick={() => {
                setSqlFile(null);
                setConfirmWord('');
                setRestoreOpen(true);
              }}
            >
              <Upload size={14} />
              Restore .sql
            </SecondaryButton>
            <a href={adminApi.backupSqlUrl()} className="btn btn-primary btn-sm">
              <Database size={14} />
              Unduh Backup .sql
            </a>
          </div>
        </div>

        <div className="card-body" style={{ padding: '0.85rem 1rem 0' }}>
          <div className="filter-bar">
            <TextInput
              ref={searchRef}
              style={{ maxWidth: 280 }}
              placeholder="Cari aktivitas, keterangan, user... [F2]"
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
          </div>
        </div>

        <DataTable columns={columns} data={logs} rowKey={(l) => l.id_log} loading={loading} />
        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      <Modal open={restoreOpen} title="Restore Database (.sql)" onClose={() => !restoring && setRestoreOpen(false)}>
        <form onSubmit={handleRestoreSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="alert alert-danger" style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem', marginBottom: 0 }}>
            <AlertTriangle size={20} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Peringatan:</strong> Proses restore akan menimpa tabel, data, view, function, stored procedure, dan trigger yang ada saat ini dengan isi file <code>.sql</code> yang dipilih. Pastikan Anda sudah mengunduh backup terbaru terlebih dahulu.
            </div>
          </div>

          <div className="form-group">
            <InputLabel required>Pilih File Backup (.sql, maks 10 MB)</InputLabel>
            <input
              type="file"
              accept=".sql,application/sql,text/plain"
              onChange={(e) => setSqlFile(e.target.files?.[0] ?? null)}
              required
              style={{ fontSize: '0.84rem' }}
            />
          </div>

          <div className="form-group">
            <InputLabel required>Ketik RESTORE untuk Konfirmasi</InputLabel>
            <TextInput
              value={confirmWord}
              onChange={(e) => setConfirmWord(e.target.value)}
              placeholder="Ketik RESTORE"
              required
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
            <SecondaryButton onClick={() => setRestoreOpen(false)} disabled={restoring}>
              Batal
            </SecondaryButton>
            <DangerButton
              type="submit"
              disabled={restoring || !sqlFile || confirmWord.trim().toUpperCase() !== 'RESTORE'}
            >
              {restoring ? 'Memproses Restore...' : 'Jalankan Restore'}
            </DangerButton>
          </div>
        </form>
      </Modal>
    </AuthenticatedLayout>
  );
};
