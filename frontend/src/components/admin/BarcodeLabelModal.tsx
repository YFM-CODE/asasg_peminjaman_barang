import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, FileText, Printer } from 'lucide-react';
import type { Barang, BarangUnitItem } from '../../types';
import { adminApi } from '../../services/api';
import { downloadBarcodeStickerPng } from '../../utils/barcodeDownload';
import { Modal } from '../ui/Modal';
import { BarcodeSvg } from '../ui/BarcodeSvg';
import { PrimaryButton } from '../ui/PrimaryButton';
import { SecondaryButton } from '../ui/SecondaryButton';
import { SelectInput } from '../ui/SelectInput';

interface BarcodeLabelModalProps {
  open: boolean;
  items: Barang[];
  onClose: () => void;
}

interface LabelEntry {
  key: string;
  id_barang: number;
  code: string;
  nama_barang: string;
  nama_kategori: string;
}

export const BarcodeLabelModal: React.FC<BarcodeLabelModalProps> = ({ open, items, onClose }) => {
  const navigate = useNavigate();
  const [selectedBarangId, setSelectedBarangId] = useState<string>('all');
  const [labels, setLabels] = useState<LabelEntry[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setSelectedBarangId(items.length === 1 ? String(items[0].id_barang) : 'all');
    }
  }, [open, items]);

  const activeItems = useMemo(() => {
    if (selectedBarangId === 'all') return items;
    const id = Number(selectedBarangId);
    return items.filter((item) => item.id_barang === id);
  }, [items, selectedBarangId]);

  useEffect(() => {
    if (!open || activeItems.length === 0) {
      setLabels([]);
      return;
    }

    let cancelled = false;
    setLoading(true);

    Promise.all(
      activeItems.map(async (item) => {
        try {
          const res = await adminApi.getBarangUnits(item.id_barang);
          const units: BarangUnitItem[] = res.data;
          if (units.length > 0) {
            return units.map((u) => ({
              key: `unit-${u.id_unit}`,
              id_barang: item.id_barang,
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
            id_barang: item.id_barang,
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
  }, [open, activeItems]);

  const handlePrint = () => {
    document.body.classList.add('printing-barcode');
    window.print();
    setTimeout(() => {
      document.body.classList.remove('printing-barcode');
    }, 300);
  };

  const pdfUrl =
    activeItems.length > 0
      ? `/api/barang/labels/pdf?ids=${activeItems.map((i) => i.id_barang).join(',')}`
      : '#';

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
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            Total stiker: <strong>{labels.length} label</strong>
          </div>
          {items.length > 1 && (
            <SelectInput
              style={{ maxWidth: 240, padding: '0.35rem 0.6rem', fontSize: '0.82rem' }}
              value={selectedBarangId}
              onChange={(e) => setSelectedBarangId(e.target.value)}
            >
              <option value="all">Semua Barang di Halaman ({items.length} jenis)</option>
              {items.map((item) => (
                <option key={item.id_barang} value={item.id_barang}>
                  {item.kode_barang} · {item.nama_barang} ({item.stok} unit)
                </option>
              ))}
            </SelectInput>
          )}
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {activeItems.length > 0 && (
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
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate(`/admin/barang/${lbl.id_barang}`);
                }}
                title={`Klik kode batang untuk membuka detail ${lbl.nama_barang}`}
                style={{
                  background: 'transparent',
                  border: 'none',
                  padding: 0,
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'center',
                  width: '100%',
                }}
              >
                <BarcodeSvg value={lbl.code} width={1.5} height={44} fontSize={11} margin={2} />
              </button>
              <div style={{ fontSize: '0.68rem', color: '#64748b', marginTop: 2 }}>
                {lbl.nama_kategori}
              </div>
              <div className="no-print" style={{ marginTop: 6, display: 'flex', justifyContent: 'center' }}>
                <SecondaryButton
                  size="sm"
                  onClick={() =>
                    downloadBarcodeStickerPng({
                      code: lbl.code,
                      namaBarang: lbl.nama_barang,
                      namaKategori: lbl.nama_kategori,
                    })
                  }
                  title={`Unduh stiker ${lbl.code}.png siap tempel`}
                >
                  <Download size={12} />
                  Unduh PNG
                </SecondaryButton>
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
};
