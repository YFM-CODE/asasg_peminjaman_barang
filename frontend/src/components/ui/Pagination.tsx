import React from 'react';
import type { PaginationMeta } from '../../types';
import { SecondaryButton } from './SecondaryButton';

interface PaginationProps {
  meta: PaginationMeta;
  onPageChange: (page: number) => void;
}

function buildPageNumbers(current: number, last: number): Array<number | 'dots'> {
  if (last <= 7) {
    return Array.from({ length: last }, (_, i) => i + 1);
  }
  const pages: Array<number | 'dots'> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(last - 1, current + 1);

  if (start > 2) pages.push('dots');
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < last - 1) pages.push('dots');
  pages.push(last);
  return pages;
}

export const Pagination: React.FC<PaginationProps> = ({ meta, onPageChange }) => {
  if (meta.total === 0) return null;

  const from = (meta.page - 1) * meta.per_page + 1;
  const to = Math.min(meta.total, meta.page * meta.per_page);
  const pageNumbers = buildPageNumbers(meta.page, meta.last_page);

  return (
    <div className="pagination">
      <span>
        Menampilkan <strong>{from}–{to}</strong> dari <strong>{meta.total}</strong> data (Hal.{' '}
        <strong>{meta.page}</strong>/{meta.last_page})
      </span>
      <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <SecondaryButton
          size="sm"
          disabled={meta.page <= 1}
          onClick={() => onPageChange(meta.page - 1)}
        >
          Sebelumnya
        </SecondaryButton>
        {pageNumbers.map((item, idx) =>
          item === 'dots' ? (
            <span key={`dots-${idx}`} style={{ padding: '0 0.3rem', color: 'var(--text-muted)' }}>
              ...
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              className={`btn btn-sm ${item === meta.page ? 'btn-primary' : 'btn-secondary'}`}
              style={{ minWidth: 32, padding: '0.32rem 0.55rem' }}
            >
              {item}
            </button>
          )
        )}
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
