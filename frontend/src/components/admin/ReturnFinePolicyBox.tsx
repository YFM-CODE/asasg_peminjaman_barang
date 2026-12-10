import React from 'react';
import type { BarangKondisi } from '../../types';
import { Checkbox } from '../ui/Checkbox';
import { InputLabel } from '../ui/InputLabel';
import { SecondaryButton } from '../ui/SecondaryButton';
import { TextInput } from '../ui/TextInput';

interface ReturnFinePolicyBoxProps {
  tglRencana: string;
  tglKembali: string;
  jumlah: number;
  kondisiKembali: BarangKondisi;
  dendaKerusakan: string;
  bebasDendaKerusakan: boolean;
  onChangeKerusakan: (val: string) => void;
  onToggleBebas: (checked: boolean) => void;
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount);
}

export const ReturnFinePolicyBox: React.FC<ReturnFinePolicyBoxProps> = ({
  tglRencana,
  tglKembali,
  jumlah,
  kondisiKembali,
  dendaKerusakan,
  bebasDendaKerusakan,
  onChangeKerusakan,
  onToggleBebas,
}) => {
  if (!tglKembali || !tglRencana) return null;

  const diffDays = Math.max(
    0,
    Math.floor((new Date(tglKembali).getTime() - new Date(tglRencana).getTime()) / 86400000)
  );
  const lateFine = diffDays * jumlah * 2000;
  const isDamaged = kondisiKembali !== 'baik';
  const damageFine = isDamaged && !bebasDendaKerusakan ? Math.max(0, Number(dendaKerusakan) || 0) : 0;
  const totalFine = lateFine + damageFine;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      {isDamaged && (
        <div
          style={{
            padding: '0.75rem 0.9rem',
            borderRadius: '8px',
            border: '1px solid #fde68a',
            background: '#fffbeb',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.6rem',
          }}
        >
          <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#92400e' }}>
            Kebijakan Denda Kerusakan ({kondisiKembali})
          </div>
          <Checkbox
            label="Ditanggung Fasilitas Sekolah (Barang rusak tidak didenda)"
            checked={bebasDendaKerusakan}
            onChange={(e) => onToggleBebas(e.target.checked)}
          />
          {!bebasDendaKerusakan ? (
            <div className="form-group">
              <InputLabel>Nominal Denda Kerusakan (Rp)</InputLabel>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <TextInput
                  type="number"
                  min={0}
                  style={{ maxWidth: 180 }}
                  value={dendaKerusakan}
                  onChange={(e) => onChangeKerusakan(e.target.value)}
                  placeholder="0"
                />
                {[25000, 50000, 100000].map((preset) => (
                  <SecondaryButton
                    key={preset}
                    size="sm"
                    onClick={() => onChangeKerusakan(String(preset))}
                  >
                    {formatRupiah(preset)}
                  </SecondaryButton>
                ))}
              </div>
            </div>
          ) : (
            <div style={{ fontSize: '0.78rem', color: '#0f766e', fontWeight: 600 }}>
              Denda kerusakan dibebaskan (Rp 0) karena ditanggung sebagai fasilitas sekolah.
            </div>
          )}
        </div>
      )}

      <div
        style={{
          padding: '0.65rem 0.85rem',
          borderRadius: '6px',
          background: totalFine > 0 ? 'var(--danger-soft)' : 'var(--success-soft)',
          border: `1px solid ${totalFine > 0 ? '#fecaca' : '#bbf7d0'}`,
          fontSize: '0.82rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.5rem',
        }}
      >
        <span>
          Terlambat: {diffDays} hari × {jumlah} unit ({formatRupiah(lateFine)})
          {isDamaged && (
            <>
              {' '}
              + Kerusakan:{' '}
              {bebasDendaKerusakan ? 'Rp 0 (Fasilitas Sekolah)' : formatRupiah(damageFine)}
            </>
          )}
        </span>
        <strong style={{ color: totalFine > 0 ? 'var(--danger)' : 'var(--success)' }}>
          Total Denda: {formatRupiah(totalFine)}
        </strong>
      </div>
    </div>
  );
};
