import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Barcode, Printer } from 'lucide-react';
import { AuthenticatedLayout } from '../../layouts/AuthenticatedLayout';
import { adminApi } from '../../services/api';
import type { Barang } from '../../types';
import { BarangDetailView } from '../../components/ui/BarangDetailView';
import { BarcodeLabelModal } from '../../components/admin/BarcodeLabelModal';
import { BarangUnitsModal } from '../../components/admin/BarangUnitsModal';
import { SecondaryButton } from '../../components/ui/SecondaryButton';

export const ItemDetailPage: React.FC = () => {
  const { id } = useParams();
  const idBarang = Number(id);
  const [labelItems, setLabelItems] = useState<Barang[] | null>(null);
  const [unitsBarang, setUnitsBarang] = useState<Barang | null>(null);
  const [reload, setReload] = useState<(() => void) | null>(null);

  return (
    <AuthenticatedLayout title="Detail Barang" shortcuts={[{ keyLabel: 'Esc', desc: 'Tutup Dialog' }]}>
      <BarangDetailView
        idBarang={idBarang}
        backTo="/admin/barang"
        backLabel="Kembali ke Master Barang"
        fetchDetail={adminApi.getBarangDetail}
        fetchUnits={adminApi.getBarangUnits}
        fetchRiwayat={adminApi.getBarangRiwayat}
        renderActions={(barang, reloadFn) => (
          <>
            <SecondaryButton
              size="sm"
              onClick={() => {
                setReload(() => reloadFn);
                setUnitsBarang(barang);
              }}
            >
              <Barcode size={14} />
              Kelola Unit
            </SecondaryButton>
            <SecondaryButton size="sm" onClick={() => setLabelItems([barang])}>
              <Printer size={14} />
              Cetak Label
            </SecondaryButton>
          </>
        )}
      />

      <BarcodeLabelModal open={labelItems !== null} items={labelItems ?? []} onClose={() => setLabelItems(null)} />
      <BarangUnitsModal
        barang={unitsBarang}
        onClose={() => setUnitsBarang(null)}
        onChanged={() => reload?.()}
        onPrintLabels={(b) => {
          setUnitsBarang(null);
          setLabelItems([b]);
        }}
      />
    </AuthenticatedLayout>
  );
};
