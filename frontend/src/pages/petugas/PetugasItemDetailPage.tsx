import React from 'react';
import { useParams } from 'react-router-dom';
import { AuthenticatedLayout } from '../../layouts/AuthenticatedLayout';
import { petugasApi } from '../../services/api';
import { BarangDetailView } from '../../components/ui/BarangDetailView';

export const PetugasItemDetailPage: React.FC = () => {
  const { id } = useParams();

  return (
    <AuthenticatedLayout title="Detail Barang">
      <BarangDetailView
        idBarang={Number(id)}
        backTo="/petugas/barang"
        backLabel="Kembali ke Daftar Barang"
        fetchDetail={petugasApi.getBarangDetail}
        fetchUnits={petugasApi.getBarangUnits}
        fetchRiwayat={petugasApi.getBarangRiwayat}
      />
    </AuthenticatedLayout>
  );
};
