import React, { useState } from 'react';
import { LogIn } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GuestLayout } from '../layouts/GuestLayout';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../services/api';
import { InputLabel } from '../components/ui/InputLabel';
import { TextInput } from '../components/ui/TextInput';
import { InputError } from '../components/ui/InputError';
import { PrimaryButton } from '../components/ui/PrimaryButton';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setFieldErrors({});

    try {
      const loggedUser = await login(username, password);
      if (loggedUser.role === 'admin') {
        navigate('/admin', { replace: true });
      } else {
        setErrorMsg(
          `Login berhasil sebagai "${loggedUser.role}", namun saat ini antarmuka yang tersedia baru modul Role Admin.`
        );
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
        if (err.errors) setFieldErrors(err.errors);
      } else {
        setErrorMsg('Gagal terhubung ke server backend.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GuestLayout
      title="Masuk ke Sistem"
      subtitle="Gunakan akun administrator untuk mengelola inventaris, user, laporan, dan audit log."
    >
      {errorMsg && <div className="alert alert-danger">{errorMsg}</div>}

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div className="form-group">
          <InputLabel htmlFor="username" required>
            Username
          </InputLabel>
          <TextInput
            id="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Contoh: admin"
            autoComplete="username"
            required
          />
          <InputError message={fieldErrors.username} />
        </div>

        <div className="form-group">
          <InputLabel htmlFor="password" required>
            Password
          </InputLabel>
          <TextInput
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Masukkan password"
            autoComplete="current-password"
            required
          />
          <InputError message={fieldErrors.password} />
        </div>

        <PrimaryButton type="submit" disabled={submitting} style={{ width: '100%', padding: '0.65rem 1rem' }}>
          <LogIn size={16} />
          {submitting ? 'Memproses...' : 'Masuk'}
        </PrimaryButton>
      </form>

      <div
        style={{
          marginTop: '1.25rem',
          paddingTop: '0.9rem',
          borderTop: '1px solid var(--border)',
          fontSize: '0.78rem',
          color: 'var(--text-muted)',
        }}
      >
        Akun sampel SQL: <code>admin</code> / <code>admin123</code>
      </div>
    </GuestLayout>
  );
};
