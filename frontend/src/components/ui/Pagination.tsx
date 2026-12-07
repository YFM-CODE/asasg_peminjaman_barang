import React from 'react';
import type { PaginationMeta } from '../../types';
import { SecondaryButton } from './SecondaryButton';

interface PaginationProps {
  meta: PaginationMeta;
  onPageChange: (page: number) => void;
}

export const Pagination: React.FC<PaginationProps> = ({ meta, onPageChange }) => {
  if (meta.total === 0) return null;

  return (
    <div className="pagination">
      <span>
        Menampilkan halaman <strong>{meta.page}</strong> dari <strong>{meta.last_page}</strong> ({meta.total} total data)
      </span>
      <div style={{ display: 'flex', gap: '0.45rem' }}>
        <SecondaryButton
          size="sm"
          disabled={meta.page <= 1}
          onClick={() => onPageChange(meta.page - 1)}
        >
          Sebelumnya
        </SecondaryButton>
        <SecondaryButton
          size="sm"
          disabled={meta.page >= meta.last_page}
          onClick={() => onPageChange(meta.page + 1)}
        >
          Berikutnya
        </SecondaryButton>
      </div>
    </div>
  );
};
