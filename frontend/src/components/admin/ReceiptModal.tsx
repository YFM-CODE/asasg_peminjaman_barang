import React, { useState } from 'react';
import { FileText, Printer } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { StrukTransaksi } from '../../types';
import { Modal } from '../ui/Modal';
import { BarcodeSvg } from '../ui/BarcodeSvg';
import { PrimaryButton } from '../ui/PrimaryButton';
import { SecondaryButton } from '../ui/SecondaryButton';

interface ReceiptModalProps {
  open: boolean;
  struk: StrukTransaksi | null;
  loading: boolean;
  onClose: () => void;
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount);
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ open, struk, loading, onClose }) => {
  const { user } = useAuth();
  const [paperMode, setPaperMode] = useState<'80mm' | 'a5'>('80mm');

  const pdfUrl = struk
    ? user?.role === 'peminjam'
      ? `/api/peminjam/peminjaman/${struk.id_peminjaman}/struk/pdf?mode=${paperMode}`
      : `/api/transaksi/${struk.id_peminjaman}/struk/pdf?mode=${paperMode}`
    : '#';

  const handlePrint = () => {
    document.body.classList.add('printing-receipt');
    window.print();
    setTimeout(() => {
      document.body.classList.remove('printing-receipt');
    }, 300);
  };

  return (
    <Modal open={open} title="Cetak Ulang Struk Transaksi" onClose={onClose} size="lg">
      {loading ? (
        <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
          Menyiapkan struk transaksi...
        </div>
      ) : !struk ? (
        <div className="alert alert-danger">Data struk tidak tersedia.</div>
      ) : (
        <>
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
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <SecondaryButton
                size="sm"
                onClick={() => setPaperMode('80mm')}
                style={paperMode === '80mm' ? { borderColor: 'var(--primary)', color: 'var(--primary)' } : undefined}
              >
                Thermal 80mm
              </SecondaryButton>
              <SecondaryButton
                size="sm"
                onClick={() => setPaperMode('a5')}
                style={paperMode === 'a5' ? { borderColor: 'var(--primary)', color: 'var(--primary)' } : undefined}
              >
                Format A5 / Surat
              </SecondaryButton>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <a href={pdfUrl} className="btn btn-secondary">
                <FileText size={16} />
                Unduh PDF
              </a>
              <PrimaryButton onClick={handlePrint}>
                <Printer size={16} />
                Cetak Struk
              </PrimaryButton>
            </div>
          </div>

          <div id="receipt-print-area" className={`receipt-sheet mode-${paperMode}`}>
            <div style={{ textAlign: 'center', marginBottom: '0.75rem' }}>
              <div style={{ fontWeight: 700, fontSize: '1rem' }}>LAB RPL · SMK PGRI 2 PONOROGO</div>
              <div style={{ fontSize: '0.75rem', color: '#475569' }}>
                BUKTI PEMINJAMAN & PENGEMBALIAN ALAT
              </div>
              <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                No. Transaksi: #INV-{String(struk.id_peminjaman).padStart(5, '0')}
              </div>
            </div>

            <hr className="receipt-divider" />

            <div className="receipt-row">
              <span>Status</span>
              <strong style={{ textTransform: 'uppercase' }}>{struk.status}</strong>
            </div>
            <div className="receipt-row">
              <span>Peminjam</span>
              <span>{struk.nama_peminjam} ({struk.username_peminjam})</span>
            </div>
            {struk.telp_peminjam && (
              <div className="receipt-row">
                <span>No. Telp</span>
                <span>{struk.telp_peminjam}</span>
              </div>
            )}
            <div className="receipt-row">
              <span>Tgl Pinjam</span>
              <span>{struk.tgl_pinjam}</span>
            </div>
            <div className="receipt-row">
              <span>Rencana Kembali</span>
              <span>{struk.tgl_kembali_rencana}</span>
            </div>
            <div className="receipt-row">
              <span>Petugas Penyetuju</span>
              <span>{struk.nama_petugas_penyetuju || '-'}</span>
            </div>

            <hr className="receipt-divider" />

            <div style={{ fontWeight: 700, marginBottom: '0.35rem' }}>Rincian Barang:</div>
            <div className="receipt-row">
              <span>
                {struk.nama_barang} [{struk.kode_barang}]
              </span>
              <strong>{struk.jumlah} unit</strong>
            </div>
            <div className="receipt-row" style={{ fontSize: '0.75rem', color: '#475569' }}>
              <span>Kategori: {struk.nama_kategori}</span>
              <span>Barcode: {struk.barcode || struk.kode_barang}</span>
            </div>
            {struk.catatan && (
              <div style={{ fontSize: '0.75rem', marginTop: '0.25rem', color: '#475569' }}>
                Catatan: {struk.catatan}
              </div>
            )}

            {struk.id_pengembalian !== null && (
              <>
                <hr className="receipt-divider" />
                <div style={{ fontWeight: 700, marginBottom: '0.35rem' }}>Data Pengembalian:</div>
                <div className="receipt-row">
                  <span>Tgl Kembali</span>
                  <span>{struk.tgl_kembali}</span>
                </div>
                <div className="receipt-row">
                  <span>Kondisi Kembali</span>
                  <span>{struk.kondisi_kembali}</span>
                </div>
                <div className="receipt-row">
                  <span>Petugas Penerima</span>
                  <span>{struk.nama_petugas_penerima || '-'}</span>
                </div>
                <div className="receipt-row">
                  <span>Keterlambatan</span>
                  <span>{struk.hari_terlambat ?? 0} hari</span>
                </div>
                <div className="receipt-row" style={{ fontWeight: 700, fontSize: '0.92rem', marginTop: '0.25rem' }}>
                  <span>TOTAL DENDA</span>
                  <span>{formatRupiah(Number(struk.denda ?? 0))}</span>
                </div>
                {Number(struk.denda ?? 0) > 0 && (
                  <>
                    <div className="receipt-row">
                      <span>Status Denda</span>
                      <strong>
                        {struk.status_denda === 'lunas' ? 'LUNAS' : 'BELUM LUNAS'}
                      </strong>
                    </div>
                    {struk.tgl_bayar_denda && (
                      <div className="receipt-row" style={{ fontSize: '0.75rem', color: '#475569' }}>
                        <span>Tgl Pelunasan</span>
                        <span>{struk.tgl_bayar_denda}</span>
                      </div>
                    )}
                  </>
                )}
              </>
            )}

            <hr className="receipt-divider" />
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.5rem' }}>
              <BarcodeSvg value={struk.barcode || struk.kode_barang} width={1.4} height={36} fontSize={11} />
            </div>
            <div style={{ textAlign: 'center', fontSize: '0.72rem', color: '#64748b' }}>
              <div>Tarif denda keterlambatan: {formatRupiah(struk.tarif_denda_per_hari)}/hari/unit</div>
              <div>Dicetak ulang oleh: {struk.dicetak_oleh}</div>
              <div>Waktu cetak: {struk.waktu_cetak}</div>
            </div>
          </div>
        </>
      )}
    </Modal>
  );
};
