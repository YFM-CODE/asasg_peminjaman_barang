import React from 'react';

export const InputLabel: React.FC<React.LabelHTMLAttributes<HTMLLabelElement> & { required?: boolean }> = ({
  children,
  required,
  className = '',
  ...props
}) => (
  <label {...props} className={`form-label ${className}`.trim()}>
    {children}
    {required && <span style={{ color: 'var(--danger)', marginLeft: 4 }}>*</span>}
  </label>
);
