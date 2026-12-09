import React, { useEffect, useState } from 'react';
import { NavLink as RouterNavLink } from 'react-router-dom';
import { Package } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface AuthenticatedLayoutProps {
  title: string;
  shortcuts?: Array<{ keyLabel: string; desc: string }>;
  children: React.ReactNode;
}

interface SidebarItem {
  to: string;
  label: string;
  caption: string;
}

const adminNavItems: SidebarItem[] = [
  { to: '/admin', label: 'Dashboard', caption: 'Ringkasan stok & audit' },
  { to: '/admin/barang', label: 'Master Barang', caption: 'Kode, unit barcode & scan' },
  { to: '/admin/kategori', label: 'Kategori Barang', caption: 'Klasifikasi alat praktikum' },
  { to: '/admin/transaksi', label: 'Peminjaman & Struk', caption: 'Verifikasi, cetak & ekspor' },
  { to: '/admin/pengembalian', label: 'Pengembalian', caption: 'Proses kembali & kondisi' },
  { to: '/admin/denda', label: 'Sistem Denda', caption: 'Tagihan & pelunasan denda' },
  { to: '/admin/users', label: 'Kelola Pengguna', caption: 'Akun & hak akses role' },
  { to: '/admin/log-aktivitas', label: 'Log & Backup SQL', caption: 'Audit trail & unduh .sql' },
];

const petugasNavItems: SidebarItem[] = [
  { to: '/petugas', label: 'Dashboard Loket', caption: 'Pantau antrean & terlambat' },
  { to: '/petugas/transaksi', label: 'Loket Transaksi', caption: 'Setujui, kembali & struk' },
  { to: '/petugas/denda', label: 'Loket Denda', caption: 'Pelunasan & bukti bayar' },
  { to: '/petugas/barang', label: 'Daftar Barang', caption: 'Cek stok & scan barcode' },
];

const peminjamNavItems: SidebarItem[] = [
  { to: '/peminjam', label: 'Dashboard Saya', caption: 'Kuota aktif & status denda' },
  { to: '/peminjam/katalog', label: 'Katalog Alat', caption: 'Pilih & ajukan peminjaman' },
  { to: '/peminjam/riwayat', label: 'Riwayat & Denda', caption: 'Pantau status & cetak bukti' },
];

export const AuthenticatedLayout: React.FC<AuthenticatedLayoutProps> = ({
  title,
  shortcuts,
  children,
}) => {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && sidebarOpen) {
        setSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen]);

  const navItems =
    user?.role === 'petugas'
      ? petugasNavItems
      : user?.role === 'peminjam'
        ? peminjamNavItems
        : adminNavItems;

  const roleLabel = user?.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : 'User';

  const defaultShortcuts = shortcuts ?? [
    { keyLabel: 'F2', desc: 'Fokus Cari / Scan' },
    { keyLabel: 'Esc', desc: 'Tutup Dialog' },
  ];

  const handleLogout = async () => {
    await logout();
  };

  return (
    <div className="app-shell">
      <div
        className={`app-sidebar-backdrop ${sidebarOpen ? 'is-open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`app-sidebar ${sidebarOpen ? 'is-open' : ''}`} aria-label="Navigasi Utama">
        <div className="sidebar-brand-box">
          <div className="sidebar-brand-top">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div className="sidebar-logo">
                <Package size={19} />
              </div>
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.96rem', color: 'var(--saas-text)', lineHeight: 1.2 }}>
                  Lab RPL Inv
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--saas-muted)' }}>SMK PGRI 2 Ponorogo</div>
              </div>
            </div>
            <button
              type="button"
              className="sidebar-close-btn"
              aria-label="Tutup Menu"
              onClick={() => setSidebarOpen(false)}
            >
              ×
            </button>
          </div>
          <div className="sidebar-live-pill">
            {/* <span className={`live-dot ${serverOnline ? '' : 'offline'}`} /> */}
            <span>
               {roleLabel}
            </span>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item, idx) => (
            <RouterNavLink
              key={item.to}
              to={item.to}
              end={item.to === '/admin' || item.to === '/petugas' || item.to === '/peminjam'}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => `sidebar-nav-item ${isActive ? 'is-active' : ''}`}
            >
              <div className="sidebar-item-left">
                <span className="sidebar-item-index">{String(idx + 1).padStart(2, '0')}</span>
                <div className="sidebar-item-text">
                  <div className="sidebar-item-label">{item.label}</div>
                  <div className="sidebar-item-caption">{item.caption}</div>
                </div>
              </div>
            </RouterNavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user-card">
            <div className="sidebar-user-name">{user?.nama_lengkap || 'Pengguna'}</div>
            <div className="sidebar-user-meta">
              @{user?.username || 'user'} • {roleLabel}
            </div>
          </div>
          <button type="button" className="sidebar-logout-btn" onClick={handleLogout}>
            <span>Keluar (Log Out)</span>
          </button>
        </div>
      </aside>

      <div className="app-workspace">
        <header className="breeze-header no-print">
          <div className="breeze-header-inner">
            <div className="header-left-group">
              <button
                type="button"
                className="sidebar-mobile-trigger"
                aria-label="Buka Menu Navigasi"
                onClick={() => setSidebarOpen(true)}
              >
                <span className="menu-bars" aria-hidden="true">
                  <span className="bar" />
                  <span className="bar" />
                </span>
                <span>MENU</span>
              </button>
              <h1 className="breeze-header-title">{title}</h1>
            </div>
            <span className={`role-badge role-${user?.role || 'peminjam'}`}>
              Hak Akses: {roleLabel}
            </span>
          </div>
        </header>

        <main className="breeze-main">{children}</main>

        <footer className="pos-shortcut-bar no-print">
          {defaultShortcuts.map((s) => (
            <span key={s.keyLabel}>
              <span className="kbd">{s.keyLabel}</span>
              {s.desc}
            </span>
          ))}
        </footer>
      </div>
    </div>
  );
};
