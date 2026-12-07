import React, { useEffect, useState } from 'react';
import {
  Activity,
  Banknote,
  ChevronDown,
  ClipboardList,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  RotateCcw,
  Server,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../services/api';
import { Badge } from '../components/ui/Badge';
import { Dropdown } from '../components/ui/Dropdown';
import { NavLink } from '../components/ui/NavLink';
import { ResponsiveNavLink } from '../components/ui/ResponsiveNavLink';

interface AuthenticatedLayoutProps {
  title: string;
  shortcuts?: Array<{ keyLabel: string; desc: string }>;
  children: React.ReactNode;
}

const navItems = [
  { to: '/admin', label: 'Dashboard', icon: <LayoutDashboard size={17} /> },
  { to: '/admin/users', label: 'Manajemen User', icon: <Users size={17} /> },
  { to: '/admin/kategori', label: 'Kategori Barang', icon: <FolderTree size={17} /> },
  { to: '/admin/barang', label: 'Inventaris & Scan', icon: <Package size={17} /> },
  { to: '/admin/transaksi', label: 'Peminjaman & Struk', icon: <ClipboardList size={17} /> },
  { to: '/admin/pengembalian', label: 'Pengembalian', icon: <RotateCcw size={17} /> },
  { to: '/admin/denda', label: 'Sistem Denda', icon: <Banknote size={17} /> },
  { to: '/admin/log-aktivitas', label: 'Log Aktivitas', icon: <Activity size={17} /> },
];

export const AuthenticatedLayout: React.FC<AuthenticatedLayoutProps> = ({
  title,
  shortcuts,
  children,
}) => {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [serverOnline, setServerOnline] = useState(true);
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  );

  useEffect(() => {
    const tick = setInterval(() => {
      setClockText(
        new Date().toLocaleString('id-ID', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    }, 1000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    let active = true;
    const ping = () => {
      authApi
        .health()
        .then(() => {
          if (active) setServerOnline(true);
        })
        .catch(() => {
          if (active) setServerOnline(false);
        });
    };
    ping();
    const timer = setInterval(ping, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const handleLogout = async () => {
    await logout();
  };

  const defaultShortcuts = shortcuts ?? [
    { keyLabel: 'F2', desc: 'Fokus Cari / Scan' },
    { keyLabel: 'Esc', desc: 'Tutup Dialog' },
  ];

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
            <div className="sidebar-logo">
              <Package size={19} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#ffffff', letterSpacing: '0.02em' }}>
                LAB RPL · BACKOFFICE
              </div>
              <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>SMK PGRI 2 Ponorogo</div>
            </div>
          </div>
          <button
            type="button"
            className="hamburger-btn"
            style={{ color: '#e2e8f0', borderColor: 'rgba(148,163,184,0.25)' }}
            onClick={() => setSidebarOpen(false)}
            aria-label="Tutup Menu"
          >
            <X size={16} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <React.Fragment key={item.to}>
              {sidebarOpen ? (
                <ResponsiveNavLink
                  to={item.to}
                  icon={item.icon}
                  label={item.label}
                  onNavigate={() => setSidebarOpen(false)}
                />
              ) : (
                <NavLink to={item.to} icon={item.icon} label={item.label} />
              )}
            </React.Fragment>
          ))}
        </nav>

        <div
          style={{
            padding: '0.75rem 1rem',
            borderTop: '1px solid rgba(148,163,184,0.16)',
            fontSize: '0.72rem',
            color: '#94a3b8',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span>Terminal #ADM-01</span>
          <span style={{ color: '#60a5fa', fontWeight: 700 }}>/yz-1</span>
        </div>
      </aside>

      <div className="main-wrapper">
        <div className="pos-status-strip no-print">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700 }}>
              <span className={`pos-dot ${serverOnline ? 'online' : 'offline'}`} />
              {serverOnline ? 'BACKEND ONLINE' : 'BACKEND TERPUTUS'}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#94a3b8' }}>
              <Server size={13} />
              DB: db_peminjaman_barang
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <span style={{ color: '#cbd5e1' }}>
              Operator: <strong>{user?.nama_lengkap}</strong> ({user?.role?.toUpperCase()})
            </span>
            <span style={{ fontFamily: 'monospace', color: '#fde047', fontWeight: 700 }}>{clockText}</span>
          </div>
        </div>

        <header className="topbar no-print">
          <div className="topbar-left">
            <button
              type="button"
              className="hamburger-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka Menu"
            >
              <Menu size={18} />
            </button>
            <h1 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, letterSpacing: '-0.01em' }}>
              {title}
            </h1>
          </div>

          <Dropdown
            trigger={
              <button type="button" className="btn btn-secondary btn-sm">
                <span>{user?.nama_lengkap}</span>
                <Badge variant="primary">{user?.role}</Badge>
                <ChevronDown size={14} />
              </button>
            }
          >
            <div
              style={{
                padding: '0.45rem 0.75rem',
                borderBottom: '1px solid var(--border-soft)',
                fontSize: '0.78rem',
                color: 'var(--text-muted)',
              }}
            >
              @{user?.username}
            </div>
            <button
              type="button"
              className="dropdown-item"
              onClick={handleLogout}
              style={{ color: 'var(--danger)' }}
            >
              <LogOut size={15} />
              <span>Keluar Sesi</span>
            </button>
          </Dropdown>
        </header>

        <main className="page-content">{children}</main>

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
