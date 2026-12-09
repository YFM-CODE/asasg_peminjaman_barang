import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import type { UserRole } from './types';

const WelcomePage = lazy(() => import('./pages/WelcomePage').then((m) => ({ default: m.WelcomePage })));
const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const DashboardPage = lazy(() => import('./pages/admin/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const UsersPage = lazy(() => import('./pages/admin/UsersPage').then((m) => ({ default: m.UsersPage })));
const CategoriesPage = lazy(() => import('./pages/admin/CategoriesPage').then((m) => ({ default: m.CategoriesPage })));
const ItemsPage = lazy(() => import('./pages/admin/ItemsPage').then((m) => ({ default: m.ItemsPage })));
const ItemDetailPage = lazy(() => import('./pages/admin/ItemDetailPage').then((m) => ({ default: m.ItemDetailPage })));
const TransactionsPage = lazy(() => import('./pages/admin/TransactionsPage').then((m) => ({ default: m.TransactionsPage })));
const ReturnsPage = lazy(() => import('./pages/admin/ReturnsPage').then((m) => ({ default: m.ReturnsPage })));
const FinesPage = lazy(() => import('./pages/admin/FinesPage').then((m) => ({ default: m.FinesPage })));
const ActivityLogsPage = lazy(() => import('./pages/admin/ActivityLogsPage').then((m) => ({ default: m.ActivityLogsPage })));
const PetugasDashboardPage = lazy(() => import('./pages/petugas/PetugasDashboardPage').then((m) => ({ default: m.PetugasDashboardPage })));
const PetugasLoansPage = lazy(() => import('./pages/petugas/PetugasLoansPage').then((m) => ({ default: m.PetugasLoansPage })));
const PetugasFinesPage = lazy(() => import('./pages/petugas/PetugasFinesPage').then((m) => ({ default: m.PetugasFinesPage })));
const PetugasInventoryPage = lazy(() => import('./pages/petugas/PetugasInventoryPage').then((m) => ({ default: m.PetugasInventoryPage })));
const PetugasItemDetailPage = lazy(() => import('./pages/petugas/PetugasItemDetailPage').then((m) => ({ default: m.PetugasItemDetailPage })));
const PeminjamDashboardPage = lazy(() => import('./pages/peminjam/PeminjamDashboardPage').then((m) => ({ default: m.PeminjamDashboardPage })));
const PeminjamCatalogPage = lazy(() => import('./pages/peminjam/PeminjamCatalogPage').then((m) => ({ default: m.PeminjamCatalogPage })));
const PeminjamItemDetailPage = lazy(() => import('./pages/peminjam/PeminjamItemDetailPage').then((m) => ({ default: m.PeminjamItemDetailPage })));
const PeminjamHistoryPage = lazy(() => import('./pages/peminjam/PeminjamHistoryPage').then((m) => ({ default: m.PeminjamHistoryPage })));

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Terjadi kesalahan pada tampilan.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="guest-shell">
          <div className="guest-card">
            <h2 style={{ marginTop: 0, color: 'var(--danger)' }}>Terjadi Kesalahan Tampilan</h2>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>{this.state.message}</p>
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function homePathForRole(role: UserRole): string {
  if (role === 'admin') return '/admin';
  if (role === 'petugas') return '/petugas';
  return '/peminjam';
}

const RoleRoute: React.FC<{ allowed: UserRole[]; children: React.ReactElement }> = ({
  allowed,
  children,
}) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="guest-shell">
        <div style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Memeriksa sesi pengguna...</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowed.includes(user.role)) {
    return <Navigate to={homePathForRole(user.role)} replace />;
  }

  return children;
};

const GuestOnlyRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="guest-shell">
        <div style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Memeriksa sesi pengguna...</div>
      </div>
    );
  }
  if (user) {
    return <Navigate to={homePathForRole(user.role)} replace />;
  }
  return children;
};

const RoleRedirect: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="guest-shell">
        <div style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Memeriksa sesi pengguna...</div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={homePathForRole(user.role)} replace />;
};

export const App: React.FC = () => (
  <AppErrorBoundary>
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Suspense
            fallback={
              <div className="guest-shell">
                <div style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Memuat halaman...</div>
              </div>
            }
          >
            <Routes>
            <Route path="/" element={<WelcomePage />} />
            <Route
              path="/login"
              element={
                <GuestOnlyRoute>
                  <LoginPage />
                </GuestOnlyRoute>
              }
            />

            {/* Role Admin */}
            <Route path="/admin" element={<RoleRoute allowed={['admin']}><DashboardPage /></RoleRoute>} />
            <Route path="/admin/users" element={<RoleRoute allowed={['admin']}><UsersPage /></RoleRoute>} />
            <Route path="/admin/kategori" element={<RoleRoute allowed={['admin']}><CategoriesPage /></RoleRoute>} />
            <Route path="/admin/barang" element={<RoleRoute allowed={['admin']}><ItemsPage /></RoleRoute>} />
            <Route path="/admin/barang/:id" element={<RoleRoute allowed={['admin']}><ItemDetailPage /></RoleRoute>} />
            <Route path="/admin/transaksi" element={<RoleRoute allowed={['admin']}><TransactionsPage /></RoleRoute>} />
            <Route path="/admin/pengembalian" element={<RoleRoute allowed={['admin']}><ReturnsPage /></RoleRoute>} />
            <Route path="/admin/denda" element={<RoleRoute allowed={['admin']}><FinesPage /></RoleRoute>} />
            <Route path="/admin/log-aktivitas" element={<RoleRoute allowed={['admin']}><ActivityLogsPage /></RoleRoute>} />

            {/* Role Petugas */}
            <Route path="/petugas" element={<RoleRoute allowed={['petugas', 'admin']}><PetugasDashboardPage /></RoleRoute>} />
            <Route path="/petugas/transaksi" element={<RoleRoute allowed={['petugas', 'admin']}><PetugasLoansPage /></RoleRoute>} />
            <Route path="/petugas/denda" element={<RoleRoute allowed={['petugas', 'admin']}><PetugasFinesPage /></RoleRoute>} />
            <Route path="/petugas/barang" element={<RoleRoute allowed={['petugas', 'admin']}><PetugasInventoryPage /></RoleRoute>} />
            <Route path="/petugas/barang/:id" element={<RoleRoute allowed={['petugas', 'admin']}><PetugasItemDetailPage /></RoleRoute>} />

            {/* Role Peminjam */}
            <Route path="/peminjam" element={<RoleRoute allowed={['peminjam']}><PeminjamDashboardPage /></RoleRoute>} />
            <Route path="/peminjam/katalog" element={<RoleRoute allowed={['peminjam']}><PeminjamCatalogPage /></RoleRoute>} />
            <Route path="/peminjam/katalog/:id" element={<RoleRoute allowed={['peminjam']}><PeminjamItemDetailPage /></RoleRoute>} />
            <Route path="/peminjam/riwayat" element={<RoleRoute allowed={['peminjam']}><PeminjamHistoryPage /></RoleRoute>} />

            <Route path="*" element={<RoleRedirect />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  </AppErrorBoundary>
);

export default App;
