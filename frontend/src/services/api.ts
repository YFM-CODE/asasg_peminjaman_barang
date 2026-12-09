import type {
  ApiResponse,
  Barang,
  BarangUnitItem,
  BarangRiwayatItem,
  DashboardOverview,
  DendaSummary,
  Kategori,
  LogAktivitas,
  PeminjamDashboardOverview,
  PeminjamDendaResponse,
  PeminjamanReportItem,
  PengembalianItem,
  StrukTransaksi,
  User,
} from '../types';

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;

  constructor(message: string, status: number, errors?: Record<string, string[]>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}

async function request<T>(url: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
  const isFormData = options.body instanceof FormData;
  const headers: HeadersInit = {
    Accept: 'application/json',
    ...(options.body && !isFormData ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(url, {
    ...options,
    credentials: 'include',
    headers,
  });

  const payload = (await response.json().catch(() => ({
    success: false,
    message: 'Respon server tidak valid.',
    data: null,
  }))) as ApiResponse<T>;

  if (!response.ok || !payload.success) {
    throw new ApiError(payload.message || 'Permintaan gagal.', response.status, payload.errors);
  }

  return payload;
}

export function buildQueryString(params: Record<string, string | number | boolean | undefined | null>): string {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      qs.set(key, String(value));
    }
  });
  const encoded = qs.toString();
  return encoded ? `?${encoded}` : '';
}

export const authApi = {
  health: () => request<{ status: string; timestamp: string }>('/api/health'),
  login: (username: string, password: string) =>
    request<User>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  logout: () => request<null>('/api/auth/logout', { method: 'POST' }),
  me: () => request<User>('/api/auth/me'),
};

export const adminApi = {
  dashboard: () => request<DashboardOverview>('/api/dashboard'),

  // Users
  getUsers: (params: Record<string, string | number | undefined>) =>
    request<User[]>(`/api/users${buildQueryString(params)}`),
  createUser: (payload: Record<string, unknown>) =>
    request<User>('/api/users', { method: 'POST', body: JSON.stringify(payload) }),
  updateUser: (id: number, payload: Record<string, unknown>) =>
    request<User>(`/api/users/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteUser: (id: number) =>
    request<null>(`/api/users/${id}`, { method: 'DELETE' }),

  // Kategori
  getKategori: (params: Record<string, string | number | undefined>) =>
    request<Kategori[]>(`/api/kategori${buildQueryString(params)}`),
  getAllKategori: () => request<Kategori[]>('/api/kategori?all=1'),
  createKategori: (payload: Record<string, unknown>) =>
    request<Kategori>('/api/kategori', { method: 'POST', body: JSON.stringify(payload) }),
  updateKategori: (id: number, payload: Record<string, unknown>) =>
    request<Kategori>(`/api/kategori/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteKategori: (id: number) =>
    request<null>(`/api/kategori/${id}`, { method: 'DELETE' }),

  // Barang & Unit Barcode
  getBarang: (params: Record<string, string | number | boolean | undefined>) =>
    request<Barang[]>(`/api/barang${buildQueryString(params)}`),
  getBarangUnits: (idBarang: number) =>
    request<BarangUnitItem[]>(`/api/barang/${idBarang}/units`),
  getBarangDetail: (id: number) => request<Barang>(`/api/barang/${id}`),
  getBarangRiwayat: (id: number) =>
    request<BarangRiwayatItem[]>(`/api/barang/${id}/riwayat`),
  deleteBarangUnit: (idUnit: number) =>
    request<null>(`/api/barang/units/${idUnit}`, { method: 'DELETE' }),
  getNextBarangCode: () =>
    request<{ kode_barang: string; barcode: string }>('/api/barang/next-code'),
  lookupBarang: (code: string) =>
    request<Barang>(`/api/barang/lookup${buildQueryString({ code })}`),
  createBarang: (payload: Record<string, unknown>) =>
    request<Barang>('/api/barang', { method: 'POST', body: JSON.stringify(payload) }),
  updateBarang: (id: number, payload: Record<string, unknown>) =>
    request<Barang>(`/api/barang/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteBarang: (id: number) =>
    request<null>(`/api/barang/${id}`, { method: 'DELETE' }),
  uploadBarangGambar: (id: number, file: File) => {
    const formData = new FormData();
    formData.append('gambar', file);
    return request<Barang>(`/api/barang/${id}/gambar`, {
      method: 'POST',
      body: formData,
    });
  },
  deleteBarangGambar: (id: number) =>
    request<Barang>(`/api/barang/${id}/gambar`, { method: 'DELETE' }),
  exportBarangUrl: (format: 'excel' | 'pdf', params: Record<string, string | number | boolean | undefined>) =>
    `/api/barang/export/${format}${buildQueryString(params)}`,

  // Transaksi Peminjaman & Struk
  getTransaksi: (params: Record<string, string | number | boolean | undefined>) =>
    request<PeminjamanReportItem[]>(`/api/transaksi${buildQueryString(params)}`),
  createTransaksi: (payload: Record<string, unknown>) =>
    request<PeminjamanReportItem>('/api/transaksi', { method: 'POST', body: JSON.stringify(payload) }),
  updateTransaksi: (id: number, payload: Record<string, unknown>) =>
    request<PeminjamanReportItem>(`/api/transaksi/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  approveTransaksi: (id: number) =>
    request<PeminjamanReportItem>(`/api/transaksi/${id}/approve`, { method: 'POST' }),
  rejectTransaksi: (id: number, catatan: string | null) =>
    request<PeminjamanReportItem>(`/api/transaksi/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ catatan }),
    }),
  deleteTransaksi: (id: number) =>
    request<null>(`/api/transaksi/${id}`, { method: 'DELETE' }),
  getStruk: (idPeminjaman: number) =>
    request<StrukTransaksi>(`/api/transaksi/${idPeminjaman}/struk`),
  exportTransaksiUrl: (format: 'excel' | 'pdf', params: Record<string, string | number | boolean | undefined>) =>
    `/api/transaksi/export/${format}${buildQueryString(params)}`,

  // Pengembalian & Sistem Denda
  getPengembalian: (params: Record<string, string | number | boolean | undefined>) =>
    request<PengembalianItem[]>(`/api/pengembalian${buildQueryString(params)}`),
  createPengembalian: (payload: Record<string, unknown>) =>
    request<PengembalianItem>('/api/pengembalian', { method: 'POST', body: JSON.stringify(payload) }),
  updatePengembalian: (id: number, payload: Record<string, unknown>) =>
    request<PengembalianItem>(`/api/pengembalian/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deletePengembalian: (id: number) =>
    request<null>(`/api/pengembalian/${id}`, { method: 'DELETE' }),
  getDendaSummary: () => request<DendaSummary>('/api/denda/summary'),
  payDenda: (idPengembalian: number, payload: Record<string, unknown>) =>
    request<PengembalianItem>(`/api/denda/${idPengembalian}/bayar`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Log Aktivitas & Backup/Restore SQL
  getLogs: (params: Record<string, string | number | undefined>) =>
    request<LogAktivitas[]>(`/api/log-aktivitas${buildQueryString(params)}`),
  backupSqlUrl: () => '/api/backup/sql',
  restoreSql: (file: File) => {
    const formData = new FormData();
    formData.append('sql_file', file);
    return request<{ filename: string; executed_statements: number }>('/api/backup/restore', {
      method: 'POST',
      body: formData,
    });
  },
};

export const petugasApi = {
  dashboard: () =>
    request<DashboardOverview & { denda_summary?: DendaSummary }>('/api/petugas/dashboard'),
  getAllKategori: () => request<Kategori[]>('/api/kategori?all=1'),
  getBarang: (params: Record<string, string | number | boolean | undefined>) =>
    request<Barang[]>(`/api/barang${buildQueryString(params)}`),
  lookupBarang: (code: string) =>
    request<Barang>(`/api/barang/lookup${buildQueryString({ code })}`),
  getBarangUnits: (idBarang: number) =>
    request<BarangUnitItem[]>(`/api/barang/${idBarang}/units`),
  getBarangDetail: (id: number) => request<Barang>(`/api/barang/${id}`),
  getBarangRiwayat: (id: number) =>
    request<BarangRiwayatItem[]>(`/api/barang/${id}/riwayat`),
  exportBarangUrl: (format: 'excel' | 'pdf', params: Record<string, string | number | boolean | undefined>) =>
    `/api/barang/export/${format}${buildQueryString(params)}`,
  getTransaksi: (params: Record<string, string | number | boolean | undefined>) =>
    request<PeminjamanReportItem[]>(`/api/transaksi${buildQueryString(params)}`),
  exportTransaksiUrl: (format: 'excel' | 'pdf', params: Record<string, string | number | boolean | undefined>) =>
    `/api/transaksi/export/${format}${buildQueryString(params)}`,
  approveTransaksi: (id: number) =>
    request<PeminjamanReportItem>(`/api/transaksi/${id}/approve`, { method: 'POST' }),
  rejectTransaksi: (id: number, catatan: string | null) =>
    request<PeminjamanReportItem>(`/api/transaksi/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ catatan }),
    }),
  getStruk: (idPeminjaman: number) =>
    request<StrukTransaksi>(`/api/transaksi/${idPeminjaman}/struk`),
  getPengembalian: (params: Record<string, string | number | boolean | undefined>) =>
    request<PengembalianItem[]>(`/api/pengembalian${buildQueryString(params)}`),
  createPengembalian: (payload: Record<string, unknown>) =>
    request<PengembalianItem>('/api/pengembalian', { method: 'POST', body: JSON.stringify(payload) }),
  getDendaSummary: () => request<DendaSummary>('/api/denda/summary'),
  payDenda: (idPengembalian: number, payload: Record<string, unknown>) =>
    request<PengembalianItem>(`/api/denda/${idPengembalian}/bayar`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const peminjamApi = {
  dashboard: () => request<PeminjamDashboardOverview>('/api/peminjam/dashboard'),
  getAllKategori: () => request<Kategori[]>('/api/kategori?all=1'),
  getKatalog: (params: Record<string, string | number | boolean | undefined>) =>
    request<Barang[]>(`/api/barang${buildQueryString(params)}`),
  getBarangDetail: (id: number) => request<Barang>(`/api/barang/${id}`),
  getBarangUnits: (idBarang: number) =>
    request<BarangUnitItem[]>(`/api/barang/${idBarang}/units`),
  getPeminjaman: (params: Record<string, string | number | undefined>) =>
    request<PeminjamanReportItem[]>(`/api/peminjam/peminjaman${buildQueryString(params)}`),
  exportPeminjamanUrl: (format: 'excel' | 'pdf', params: Record<string, string | number | undefined>) =>
    `/api/peminjam/peminjaman/export/${format}${buildQueryString(params)}`,
  ajukanPeminjaman: (payload: Record<string, unknown>) =>
    request<PeminjamanReportItem>('/api/peminjam/peminjaman', { method: 'POST', body: JSON.stringify(payload) }),
  batalkanPeminjaman: (id: number) =>
    request<null>(`/api/peminjam/peminjaman/${id}`, { method: 'DELETE' }),
  getStruk: (idPeminjaman: number) =>
    request<StrukTransaksi>(`/api/peminjam/peminjaman/${idPeminjaman}/struk`),
  getDenda: () => request<PeminjamDendaResponse>('/api/peminjam/denda'),
};
