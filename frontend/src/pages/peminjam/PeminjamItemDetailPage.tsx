import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { AuthenticatedLayout } from '../../layouts/AuthenticatedLayout';
import { peminjamApi } from '../../services/api';
import { BarangDetailView } from '../../components/ui/BarangDetailView';

export const PeminjamItemDetailPage: React.FC = () => {
  const { id } = useParams();

  return (
    <AuthenticatedLayout title="Detail Alat">
      <BarangDetailView
        idBarang={Number(id)}
        backTo="/peminjam/katalog"
        backLabel="Kembali ke Katalog"
        fetchDetail={peminjamApi.getBarangDetail}
        fetchUnits={peminjamApi.getBarangUnits}
        renderActions={(barang) =>
          barang.stok > 0 ? (
            <Link to="/peminjam/katalog" className="btn btn-primary btn-sm">
              <Plus size={14} />
              Ajukan Pinjam di Katalog
            </Link>
          ) : null
        }
      />
    </AuthenticatedLayout>
  );
};
