export type UserRole = 'admin' | 'petugas' | 'peminjam';
export type UserStatus = 'aktif' | 'nonaktif';
export type BarangKondisi = 'baik' | 'rusak ringan' | 'rusak berat';
export type PeminjamanStatus = 'menunggu' | 'disetujui' | 'ditolak' | 'dikembalikan';
export type StatusDenda = 'belum_lunas' | 'lunas';

export interface PaginationMeta {
  total: number;
  page: number;
  per_page: number;
  last_page: number;
  summary?: {
    total_transaksi: number;
    total_unit: number;
    total_denda: number;
  };
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  meta?: PaginationMeta;
  errors?: Record<string, string[]>;
}

export interface User {
  id_user: number;
  nama_lengkap: string;
  username: string;
  role: UserRole;
  no_telp: string | null;
  status: UserStatus;
  created_at?: string;
}

export interface Kategori {
  id_kategori: number;
  nama_kategori: string;
  deskripsi: string | null;
  jumlah_barang?: number;
  total_stok?: number;
}

export interface Barang {
  id_barang: number;
  id_kategori: number;
  nama_kategori: string;
  kode_barang: string;
  barcode: string | null;
  nama_barang: string;
  stok: number;
  kondisi: BarangKondisi;
  keterangan: string | null;
  gambar?: string | null;
  sedang_dipinjam?: number;
  total_aset?: number;
  matched_unit?: {
    id_unit: number;
    id_barang: number;
    kode_unit: string;
    barcode_unit: string;
    kondisi_unit: BarangKondisi;
    status_unit: 'tersedia' | 'dipinjam' | 'rusak';
  };
}

export interface BarangRiwayatItem {
  id_peminjaman: number;
  peminjam: string;
  jumlah: number;
  tgl_pinjam: string;
  tgl_kembali_rencana: string;
  tgl_kembali: string | null;
  status: PeminjamanStatus;
  hari_terlambat: number;
  denda: number;
}

export interface BarangUnitItem {
  id_unit: number;
  id_barang: number;
  kode_unit: string;
  barcode_unit: string;
  kondisi: BarangKondisi;
  status: 'tersedia' | 'dipinjam' | 'rusak';
  kode_barang: string;
  nama_barang: string;
  nama_kategori: string;
}

export interface PeminjamanReportItem {
  id_peminjaman: number;
  id_user: number;
  peminjam: string;
  username_peminjam: string;
  id_barang: number;
  kode_barang: string;
  barcode: string | null;
  nama_barang: string;
  nama_kategori: string;
  id_petugas: number | null;
  nama_petugas_penyetuju: string | null;
  jumlah: number;
  tgl_pengajuan: string;
  tgl_pinjam: string;
  tgl_kembali_rencana: string;
  status: PeminjamanStatus;
  catatan: string | null;
  id_pengembalian: number | null;
  tgl_kembali: string | null;
  kondisi_kembali: BarangKondisi | null;
  hari_terlambat: number;
  denda: number;
  catatan_pengembalian: string | null;
  nama_petugas_penerima: string | null;
}

export interface StrukTransaksi {
  id_peminjaman: number;
  jumlah: number;
  tgl_pengajuan: string;
  tgl_pinjam: string;
  tgl_kembali_rencana: string;
  status: PeminjamanStatus;
  catatan: string | null;
  id_peminjam: number;
  nama_peminjam: string;
  username_peminjam: string;
  telp_peminjam: string | null;
  id_barang: number;
  kode_barang: string;
  barcode: string | null;
  nama_barang: string;
  nama_kategori: string;
  nama_petugas_penyetuju: string | null;
  id_pengembalian: number | null;
  tgl_kembali: string | null;
  kondisi_kembali: BarangKondisi | null;
  hari_terlambat: number | null;
  denda: number | null;
  status_denda?: StatusDenda | null;
  tgl_bayar_denda?: string | null;
  catatan_pengembalian: string | null;
  nama_petugas_penerima: string | null;
  tarif_denda_per_hari: number;
  dicetak_oleh: string;
  waktu_cetak: string;
}

export interface LogAktivitas {
  id_log: number;
  id_user: number | null;
  nama_user: string;
  username: string;
  role: UserRole | null;
  aktivitas: string;
  keterangan: string | null;
  waktu: string;
}

export interface PengembalianItem {
  id_pengembalian: number;
  id_peminjaman: number;
  id_petugas: number;
  tgl_kembali: string;
  kondisi_kembali: BarangKondisi;
  hari_terlambat: number;
  denda: number;
  status_denda: StatusDenda;
  tgl_bayar_denda: string | null;
  catatan: string | null;
  jumlah: number;
  tgl_pinjam: string;
  tgl_kembali_rencana: string;
  peminjam: string;
  username_peminjam: string;
  kode_barang: string;
  nama_barang: string;
  nama_petugas_penerima: string;
}

export interface DendaSummary {
  tarif_per_hari: number;
  total_denda: number;
  total_belum_lunas: number;
  total_lunas: number;
  kasus_belum_lunas: number;
  kasus_lunas: number;
  kasus_berjalan: number;
  estimasi_berjalan: number;
  rekap_per_peminjam: Array<{
    id_user: number;
    nama_lengkap: string;
    username: string;
    no_telp: string | null;
    jumlah_kasus: number;
    total_denda: number;
    belum_lunas: number;
    sudah_lunas: number;
  }>;
}

export interface PeminjamDashboardOverview {
  stats: {
    total_transaksi: number;
    aktif_kuota: number;
    maks_kuota: number;
    menunggu: number;
    sedang_dipinjam: number;
    dikembalikan: number;
    ditolak: number;
    terlambat: number;
  };
  denda: {
    kasus_belum_lunas: number;
    total_belum_lunas: number;
  };
  is_blocked_by_fine: boolean;
  can_borrow: boolean;
}

export interface PeminjamDendaResponse {
  summary: {
    kasus_belum_lunas: number;
    total_belum_lunas: number;
  };
  items: Array<{
    id_pengembalian: number;
    id_peminjaman: number;
    tgl_kembali: string;
    kondisi_kembali: BarangKondisi;
    hari_terlambat: number;
    denda: number;
    status_denda: StatusDenda;
    tgl_bayar_denda: string | null;
    catatan: string | null;
    jumlah: number;
    tgl_pinjam: string;
    tgl_kembali_rencana: string;
    kode_barang: string;
    nama_barang: string;
    nama_petugas_penerima: string;
  }>;
}

export interface DashboardOverview {
  summary: {
    users: {
      total_users: number;
      users_aktif: number;
      total_admin: number;
      total_petugas: number;
      total_peminjam: number;
    };
    inventory: {
      total_jenis_barang: number;
      total_stok_tersedia: number;
      kondisi_baik: number;
      kondisi_rusak_ringan: number;
      kondisi_rusak_berat: number;
      sedang_dipinjam_unit: number;
      total_aset_unit: number;
    };
    loans: {
      total_transaksi: number;
      menunggu: number;
      sedang_dipinjam_transaksi: number;
      unit_sedang_dipinjam: number;
      dikembalikan: number;
      ditolak: number;
      terlambat: number;
    };
    total_denda: number;
  };
  overdue_loans: Array<{
    id_peminjaman: number;
    peminjam: string;
    kode_barang: string;
    nama_barang: string;
    jumlah: number;
    tgl_pinjam: string;
    tgl_kembali_rencana: string;
    hari_terlambat: number;
    estimasi_denda: number;
  }>;
  recent_logs: LogAktivitas[];
}
