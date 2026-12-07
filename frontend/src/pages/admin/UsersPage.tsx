import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pencil, Plus, Power, Trash2 } from 'lucide-react';
import { AuthenticatedLayout } from '../../layouts/AuthenticatedLayout';
import { adminApi, ApiError } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import type { PaginationMeta, User, UserRole, UserStatus } from '../../types';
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

const emptyForm = {
  nama_lengkap: '',
  username: '',
  password: '',
  role: 'peminjam' as UserRole,
  no_telp: '',
  status: 'aktif' as UserStatus,
};

export const UsersPage: React.FC = () => {
  const { notify } = useToast();
  const searchRef = useRef<HTMLInputElement | null>(null);

  const [users, setUsers] = useState<User[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ total: 0, page: 1, per_page: 10, last_page: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [saving, setSaving] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getUsers({
        search,
        role: roleFilter,
        status: statusFilter,
        page,
        per_page: 10,
      });
      setUsers(res.data);
      if (res.meta) setMeta(res.meta);
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal memuat user.');
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, statusFilter, page, notify]);

  useEffect(() => {
    void fetchUsers();
  }, [fetchUsers]);

  const openCreate = useCallback(() => {
    setEditing(null);
    setForm(emptyForm);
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

  const openEdit = (user: User) => {
    setEditing(user);
    setForm({
      nama_lengkap: user.nama_lengkap,
      username: user.username,
      password: '',
      role: user.role,
      no_telp: user.no_telp ?? '',
      status: user.status,
    });
    setFieldErrors({});
    setModalOpen(true);
  };

  const handleQuickToggleStatus = async (user: User) => {
    const nextStatus: UserStatus = user.status === 'aktif' ? 'nonaktif' : 'aktif';
    try {
      await adminApi.updateUser(user.id_user, {
        nama_lengkap: user.nama_lengkap,
        username: user.username,
        role: user.role,
        no_telp: user.no_telp,
        status: nextStatus,
      });
      notify('success', `Status @${user.username} diubah menjadi ${nextStatus}.`);
      await fetchUsers();
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal mengubah status user.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFieldErrors({});

    const payload: Record<string, unknown> = {
      nama_lengkap: form.nama_lengkap,
      username: form.username,
      role: form.role,
      no_telp: form.no_telp || null,
      status: form.status,
    };
    if (form.password.trim() !== '') {
      payload.password = form.password;
    }

    try {
      if (editing) {
        await adminApi.updateUser(editing.id_user, payload);
        notify('success', `User ${form.username} berhasil diperbarui.`);
      } else {
        await adminApi.createUser(payload);
        notify('success', `User ${form.username} berhasil ditambahkan.`);
      }
      setModalOpen(false);
      await fetchUsers();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.errors) setFieldErrors(err.errors);
        else notify('danger', err.message);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (user: User) => {
    if (!window.confirm(`Yakin ingin menghapus user "${user.nama_lengkap}" (@${user.username})?`)) return;
    try {
      await adminApi.deleteUser(user.id_user);
      notify('success', `User ${user.username} berhasil dihapus.`);
      await fetchUsers();
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal menghapus user.');
    }
  };

  const columns: Column<User>[] = [
    { key: 'id', header: 'ID', render: (u) => `#${u.id_user}` },
    { key: 'nama', header: 'Nama Lengkap', render: (u) => <strong>{u.nama_lengkap}</strong> },
    { key: 'username', header: 'Username', render: (u) => <code>{u.username}</code> },
    {
      key: 'role',
      header: 'Role',
      render: (u) => (
        <Badge variant={u.role === 'admin' ? 'primary' : u.role === 'petugas' ? 'info' : 'neutral'}>
          {u.role}
        </Badge>
      ),
    },
    { key: 'telp', header: 'No. Telp', render: (u) => u.no_telp || '-' },
    {
      key: 'status',
      header: 'Status',
      render: (u) => <Badge variant={u.status === 'aktif' ? 'success' : 'danger'}>{u.status}</Badge>,
    },
    {
      key: 'actions',
      header: 'Aksi Cepat',
      render: (u) => (
        <div style={{ display: 'flex', gap: '0.35rem' }}>
          <SecondaryButton
            size="sm"
            onClick={() => handleQuickToggleStatus(u)}
            title={u.status === 'aktif' ? 'Nonaktifkan User' : 'Aktifkan User'}
          >
            <Power size={13} color={u.status === 'aktif' ? 'var(--warning)' : 'var(--success)'} />
          </SecondaryButton>
          <SecondaryButton size="sm" onClick={() => openEdit(u)} title="Edit User">
            <Pencil size={13} />
          </SecondaryButton>
          <DangerButton size="sm" onClick={() => handleDelete(u)} title="Hapus User">
            <Trash2 size={13} />
          </DangerButton>
        </div>
      ),
    },
  ];

  return (
    <AuthenticatedLayout
      title="Manajemen User"
      shortcuts={[
        { keyLabel: 'F2', desc: 'Fokus Pencarian' },
        { keyLabel: 'F4', desc: 'Tambah User' },
        { keyLabel: 'Esc', desc: 'Tutup Dialog' },
      ]}
    >
      <div className="card">
        <div className="card-header">
          <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Daftar Pengguna Sistem</div>
          <PrimaryButton size="sm" onClick={openCreate}>
            <Plus size={15} />
            Tambah User [F4]
          </PrimaryButton>
        </div>

        <div className="card-body" style={{ padding: '0.85rem 1rem 0' }}>
          <div className="filter-bar">
            <TextInput
              ref={searchRef}
              style={{ maxWidth: 260 }}
              placeholder="Cari nama, username, no telp... [F2]"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            <SelectInput
              style={{ maxWidth: 170 }}
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Semua Role</option>
              <option value="admin">Admin</option>
              <option value="petugas">Petugas</option>
              <option value="peminjam">Peminjam</option>
            </SelectInput>
            <SelectInput
              style={{ maxWidth: 150 }}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Semua Status</option>
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif</option>
            </SelectInput>
          </div>
        </div>

        <DataTable columns={columns} data={users} rowKey={(u) => u.id_user} loading={loading} />
        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      <Modal
        open={modalOpen}
        title={editing ? `Edit User: ${editing.username}` : 'Tambah User Baru'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="form-grid">
            <div className="form-group">
              <InputLabel required>Nama Lengkap</InputLabel>
              <TextInput
                value={form.nama_lengkap}
                onChange={(e) => setForm({ ...form, nama_lengkap: e.target.value })}
                required
              />
              <InputError message={fieldErrors.nama_lengkap} />
            </div>
            <div className="form-group">
              <InputLabel required>Username</InputLabel>
              <TextInput
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                required
              />
              <InputError message={fieldErrors.username} />
            </div>
            <div className="form-group">
              <InputLabel required={!editing}>
                Password {editing && <span style={{ fontWeight: 400 }}>(kosongkan jika tetap)</span>}
              </InputLabel>
              <TextInput
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required={!editing}
              />
              <InputError message={fieldErrors.password} />
            </div>
            <div className="form-group">
              <InputLabel>No. Telepon</InputLabel>
              <TextInput
                value={form.no_telp}
                onChange={(e) => setForm({ ...form, no_telp: e.target.value })}
                placeholder="0812xxxxxxxx"
              />
              <InputError message={fieldErrors.no_telp} />
            </div>
            <div className="form-group">
              <InputLabel required>Role</InputLabel>
              <SelectInput
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
              >
                <option value="admin">Admin</option>
                <option value="petugas">Petugas</option>
                <option value="peminjam">Peminjam</option>
              </SelectInput>
              <InputError message={fieldErrors.role} />
            </div>
            <div className="form-group">
              <InputLabel required>Status</InputLabel>
              <SelectInput
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as UserStatus })}
              >
                <option value="aktif">Aktif</option>
                <option value="nonaktif">Nonaktif</option>
              </SelectInput>
              <InputError message={fieldErrors.status} />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.5rem' }}>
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
