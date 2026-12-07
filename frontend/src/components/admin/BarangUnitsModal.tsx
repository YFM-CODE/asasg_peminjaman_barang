import React, { useCallback, useEffect, useState } from 'react';
import { Printer, Trash2 } from 'lucide-react';
import type { Barang, BarangUnitItem } from '../../types';
import { adminApi, ApiError } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Modal } from '../ui/Modal';
import { BarcodeSvg } from '../ui/BarcodeSvg';
import { Badge } from '../ui/Badge';
import { DangerButton } from '../ui/DangerButton';
import { PrimaryButton } from '../ui/PrimaryButton';

interface BarangUnitsModalProps {
  barang: Barang | null;
  onClose: () => void;
  onChanged: () => void;
  onPrintLabels: (barang: Barang) => void;
}

export const BarangUnitsModal: React.FC<BarangUnitsModalProps> = ({
  barang,
  onClose,
  onChanged,
  onPrintLabels,
}) => {
  const { notify } = useToast();
  const [units, setUnits] = useState<BarangUnitItem[]>([]);
  const [loading, setLoading] = useState(false);

  const loadUnits = useCallback(async () => {
    if (!barang) return;
    setLoading(true);
    try {
      const res = await adminApi.getBarangUnits(barang.id_barang);
      setUnits(res.data);
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal memuat unit barcode.');
    } finally {
      setLoading(false);
    }
  }, [barang, notify]);

  useEffect(() => {
    if (barang) {
      void loadUnits();
    } else {
      setUnits([]);
    }
  }, [barang, loadUnits]);

  const handleDeleteUnit = async (u: BarangUnitItem) => {
    if (!window.confirm(`Hapus unit ${u.kode_unit}? Stok barang akan berkurang 1.`)) return;
    try {
      await adminApi.deleteBarangUnit(u.id_unit);
      notify('success', `Unit ${u.kode_unit} dihapus. Nomor ini siap dipakai ulang jika stok ditambah.`);
      await loadUnits();
      onChanged();
    } catch (err) {
      notify('danger', err instanceof ApiError ? err.message : 'Gagal menghapus unit.');
    }
  };

  return (
    <Modal
      open={barang !== null}
      title={barang ? `Daftar Barcode Unit: ${barang.nama_barang} (${barang.kode_barang})` : ''}
      onClose={onClose}
      size="lg"
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
          Total unit terdaftar: <strong>{units.length} unit</strong> (masing-masing memiliki barcode unik)
        </div>
        {barang && (
          <PrimaryButton size="sm" onClick={() => onPrintLabels(barang)}>
            <Printer size={14} />
            Cetak Semua Label ({units.length})
          </PrimaryButton>
        )}
      </div>

      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th>Kode Unit</th>
              <th>Barcode Batang (Code 128)</th>
              <th>Kondisi</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-muted)' }}>
                  Memuat unit barcode...
                </td>
              </tr>
            ) : units.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-muted)' }}>
                  Belum ada unit (stok 0).
                </td>
              </tr>
            ) : (
              units.map((u) => (
                <tr key={u.id_unit}>
                  <td>
                    <code>{u.kode_unit}</code>
                  </td>
                  <td>
                    <BarcodeSvg value={u.barcode_unit} width={1.15} height={28} fontSize={10} margin={2} />
                  </td>
                  <td>
                    <Badge variant={u.kondisi === 'baik' ? 'success' : u.kondisi === 'rusak ringan' ? 'warning' : 'danger'}>
                      {u.kondisi}
                    </Badge>
                  </td>
                  <td>
                    <Badge variant={u.status === 'tersedia' ? 'success' : u.status === 'dipinjam' ? 'info' : 'danger'}>
                      {u.status}
                    </Badge>
                  </td>
                  <td>
                    <DangerButton
                      size="sm"
                      disabled={u.status === 'dipinjam'}
                      onClick={() => handleDeleteUnit(u)}
                      title="Hapus Unit"
                    >
                      <Trash2 size={13} />
                    </DangerButton>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Modal>
  );
};
