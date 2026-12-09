import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Database } from 'lucide-react';
import { AuthenticatedLayout } from '../../layouts/AuthenticatedLayout';
import { adminApi, ApiError } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import type { LogAktivitas, PaginationMeta } from '../../types';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Pagination } from '../../components/ui/Pagination';
import { Badge } from '../../components/ui/Badge';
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
          <a href={adminApi.backupSqlUrl()} className="btn btn-primary btn-sm">
            <Database size={14} />
            Unduh Backup .sql
          </a>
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
    </AuthenticatedLayout>
  );
};
