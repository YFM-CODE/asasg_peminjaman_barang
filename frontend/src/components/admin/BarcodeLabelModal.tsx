import React, { useEffect, useState } from 'react';
import { FileText, Printer } from 'lucide-react';
import type { Barang, BarangUnitItem } from '../../types';
import { adminApi } from '../../services/api';
import { Modal } from '../ui/Modal';
import { BarcodeSvg } from '../ui/BarcodeSvg';
import { PrimaryButton } from '../ui/PrimaryButton';

interface BarcodeLabelModalProps {
  open: boolean;
  items: Barang[];
  onClose: () => void;
}

interface LabelEntry {
  key: string;
  code: string;
  nama_barang: string;
  nama_kategori: string;
}

export const BarcodeLabelModal: React.FC<BarcodeLabelModalProps> = ({ open, items, onClose }) => {
  const [labels, setLabels] = useState<LabelEntry[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || items.length === 0) {
      setLabels([]);
      return;
    }

    let cancelled = false;
    setLoading(true);

    Promise.all(
      items.map(async (item) => {
        try {
          const res = await adminApi.getBarangUnits(item.id_barang);
          const units: BarangUnitItem[] = res.data;
          if (units.length > 0) {
            return units.map((u) => ({
              key: `unit-${u.id_unit}`,
              code: u.barcode_unit || u.kode_unit,
              nama_barang: item.nama_barang,
              nama_kategori: item.nama_kategori,
            }));
          }
        } catch {
          // Fallback ke kode induk bila unit belum tersedia
        }

        return [
          {
            key: `item-${item.id_barang}`,
            code: item.barcode || item.kode_barang,
            nama_barang: item.nama_barang,
            nama_kategori: item.nama_kategori,
          },
        ];
      })
    )
      .then((groups) => {
        if (!cancelled) {
          setLabels(groups.flat());
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, items]);

  const handlePrint = () => {
    document.body.classList.add('printing-barcode');
    window.print();
    setTimeout(() => {
      document.body.classList.remove('printing-barcode');
    }, 300);
  };

  const pdfUrl = items.length > 0 ? `/api/barang/labels/pdf?ids=${items.map((i) => i.id_barang).join(',')}` : '#';

  return (
    <Modal open={open} title="Cetak Label Barcode Per Unit (Code 128)" onClose={onClose} size="lg">
      <div
        className="no-print"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
          marginBottom: '1rem',
        }}
      >
        <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
          Total stiker unik sesuai stok unit: <strong>{labels.length} label berbeda</strong>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {items.length > 0 && (
            <a href={pdfUrl} className="btn btn-secondary">
              <FileText size={16} />
              Unduh PDF
            </a>
          )}
          <PrimaryButton onClick={handlePrint} disabled={loading || labels.length === 0}>
            <Printer size={16} />
            Cetak Semua ({labels.length} stiker)
          </PrimaryButton>
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
          Memuat kode barcode unik per unit...
        </div>
      ) : (
        <div id="barcode-print-area" className="barcode-label-grid">
          {labels.map((lbl) => (
            <div key={lbl.key} className="barcode-sticker">
              <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#475569' }}>
                LAB RPL · SMK PGRI 2 PONOROGO
              </div>
              <div
                style={{
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  margin: '2px 0 4px',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
                title={lbl.nama_barang}
              >
                {lbl.nama_barang}
              </div>
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <BarcodeSvg value={lbl.code} width={1.5} height={44} fontSize={11} margin={2} />
              </div>
              <div style={{ fontSize: '0.68rem', color: '#64748b', marginTop: 2 }}>
                {lbl.nama_kategori}
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
};
