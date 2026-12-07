import React from 'react';

export const InputError: React.FC<{ message?: string | string[] }> = ({ message }) => {
  if (!message || (Array.isArray(message) && message.length === 0)) {
    return null;
  }
  const text = Array.isArray(message) ? message[0] : message;
  return <span className="form-error">{text}</span>;
};
