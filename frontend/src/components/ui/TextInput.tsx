import React from 'react';

export const TextInput = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className = '', ...props }, ref) => (
  <input ref={ref} {...props} className={`form-input ${className}`.trim()} />
));

TextInput.displayName = 'TextInput';
