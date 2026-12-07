import React from 'react';

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  size?: 'sm' | 'md';
};

export const PrimaryButton: React.FC<ButtonProps> = ({ size = 'md', className = '', children, ...props }) => (
  <button
    {...props}
    className={`btn btn-primary ${size === 'sm' ? 'btn-sm' : ''} ${className}`.trim()}
  >
    {children}
  </button>
);
