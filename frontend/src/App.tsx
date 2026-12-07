import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/admin/DashboardPage';
import { UsersPage } from './pages/admin/UsersPage';
import { CategoriesPage } from './pages/admin/CategoriesPage';
import { ItemsPage } from './pages/admin/ItemsPage';
import { TransactionsPage } from './pages/admin/TransactionsPage';
import { ReturnsPage } from './pages/admin/ReturnsPage';
import { FinesPage } from './pages/admin/FinesPage';
import { ActivityLogsPage } from './pages/admin/ActivityLogsPage';

const AdminRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="guest-shell">
        <div style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Memeriksa sesi pengguna...</div>
      </div>
    );
  }

  if (!user || user.role !== 'admin') {
    return <Navigate to="/login" replace />;
  }

  return children;
};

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

const GuestOnlyRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="guest-shell">
        <div style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Memeriksa sesi pengguna...</div>
      </div>
    );
  }
  if (user && user.role === 'admin') {
    return <Navigate to="/admin" replace />;
  }
  return children;
};

export const App: React.FC = () => (
  <AppErrorBoundary>
    <ToastProvider>
    <AuthProvider>
      <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={
            <GuestOnlyRoute>
              <LoginPage />
            </GuestOnlyRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <DashboardPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/users"
          element={
            <AdminRoute>
              <UsersPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/kategori"
          element={
            <AdminRoute>
              <CategoriesPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/barang"
          element={
            <AdminRoute>
              <ItemsPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/transaksi"
          element={
            <AdminRoute>
              <TransactionsPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/pengembalian"
          element={
            <AdminRoute>
              <ReturnsPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/denda"
          element={
            <AdminRoute>
              <FinesPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/log-aktivitas"
          element={
            <AdminRoute>
              <ActivityLogsPage />
            </AdminRoute>
          }
        />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </BrowserRouter>
  </AuthProvider>
  </ToastProvider>
  </AppErrorBoundary>
);

export default App;
