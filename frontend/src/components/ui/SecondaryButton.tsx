import React from 'react';

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  size?: 'sm' | 'md';
};

export const SecondaryButton: React.FC<ButtonProps> = ({ size = 'md', className = '', children, ...props }) => (
  <button
    type="button"
    {...props}
    className={`btn btn-secondary ${size === 'sm' ? 'btn-sm' : ''} ${className}`.trim()}
  >
    {children}
  </button>
);
