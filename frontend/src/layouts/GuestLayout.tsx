import React from 'react';
import { Package } from 'lucide-react';

export const GuestLayout: React.FC<{ title: string; subtitle?: string; children: React.ReactNode }> = ({
  title,
  subtitle,
  children,
}) => (
  <div className="guest-shell">
    <div className="guest-card">
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
        <div className="sidebar-logo">
          <Package size={20} />
        </div>
        <div>
          <div style={{ fontWeight: 700, fontSize: '1rem' }}>Inventaris Lab RPL</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>SMK PGRI 2 Ponorogo</div>
        </div>
      </div>
      <h1 style={{ margin: '0 0 0.25rem', fontSize: '1.3rem', fontWeight: 700 }}>{title}</h1>
      {subtitle && (
        <p style={{ margin: '0 0 1.25rem', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
          {subtitle}
        </p>
      )}
      {children}
    </div>
  </div>
);
