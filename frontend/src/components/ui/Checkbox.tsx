import React from 'react';

export const Checkbox: React.FC<
  React.InputHTMLAttributes<HTMLInputElement> & { label?: string }
> = ({ label, className = '', ...props }) => (
  <label
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: '0.45rem',
      fontSize: '0.875rem',
      color: 'var(--text-secondary)',
      cursor: 'pointer',
    }}
  >
    <input type="checkbox" {...props} className={className} />
    {label && <span>{label}</span>}
  </label>
);
