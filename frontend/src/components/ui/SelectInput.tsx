import React from 'react';

export const SelectInput: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = ({
  className = '',
  children,
  ...props
}) => (
  <select {...props} className={`form-select ${className}`.trim()}>
    {children}
  </select>
);
