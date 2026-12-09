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
          <div style={{ fontWeight: 800, fontSize: '1.02rem', color: 'var(--saas-text)' }}>
            Lab RPL Inv
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--saas-muted)' }}>SMK PGRI 2 Ponorogo</div>
        </div>
      </div>
      <h1 style={{ margin: '0 0 0.25rem', fontSize: '1.28rem', fontWeight: 800, color: 'var(--text-primary)' }}>
        {title}
      </h1>
      {subtitle && (
        <p style={{ margin: '0 0 1.25rem', fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
          {subtitle}
        </p>
      )}
      {children}
    </div>
  </div>
);
