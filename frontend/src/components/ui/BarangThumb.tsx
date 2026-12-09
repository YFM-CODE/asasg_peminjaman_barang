import React from 'react';
import { Link } from 'react-router-dom';
import { Package } from 'lucide-react';

interface BarangThumbProps {
  src?: string | null;
  alt: string;
  size?: number;
  to?: string;
}

export const BarangThumb: React.FC<BarangThumbProps> = ({ src, alt, size = 44, to }) => {
  const inner = src ? (
    <img src={src} alt={alt} className="barang-thumb-img" loading="lazy" />
  ) : (
    <Package size={Math.round(size * 0.45)} />
  );

  const className = src ? 'barang-thumb-link' : 'barang-thumb-placeholder';

  if (to) {
    return (
      <Link
        to={to}
        title={`Lihat detail ${alt}`}
        className={className}
        style={{ width: size, height: size }}
      >
        {inner}
      </Link>
    );
  }

  if (!src) {
    return (
      <div
        className={className}
        style={{ width: size, height: size }}
        title="Belum ada foto"
        aria-label={`Tidak ada foto untuk ${alt}`}
      >
        {inner}
      </div>
    );
  }

  return (
    <a
      href={src}
      target="_blank"
      rel="noreferrer"
      title={`Lihat foto ${alt}`}
      className={className}
      style={{ width: size, height: size }}
    >
      {inner}
    </a>
  );
};
