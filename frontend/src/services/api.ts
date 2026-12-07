import type {
  ApiResponse,
  Barang,
  BarangUnitItem,
  DashboardOverview,
  DendaSummary,
  Kategori,
  LogAktivitas,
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
  const headers: HeadersInit = {
    Accept: 'application/json',
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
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
  dashboard: () => request<DashboardOverview>('/api/admin/dashboard'),

  // Users
  getUsers: (params: Record<string, string | number | undefined>) =>
    request<User[]>(`/api/admin/users${buildQueryString(params)}`),
  createUser: (payload: Record<string, unknown>) =>
    request<User>('/api/admin/users', { method: 'POST', body: JSON.stringify(payload) }),
  updateUser: (id: number, payload: Record<string, unknown>) =>
    request<User>(`/api/admin/users/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteUser: (id: number) =>
    request<null>(`/api/admin/users/${id}`, { method: 'DELETE' }),

  // Kategori
  getKategori: (params: Record<string, string | number | undefined>) =>
    request<Kategori[]>(`/api/admin/kategori${buildQueryString(params)}`),
  getAllKategori: () => request<Kategori[]>('/api/admin/kategori?all=1'),
  createKategori: (payload: Record<string, unknown>) =>
    request<Kategori>('/api/admin/kategori', { method: 'POST', body: JSON.stringify(payload) }),
  updateKategori: (id: number, payload: Record<string, unknown>) =>
    request<Kategori>(`/api/admin/kategori/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteKategori: (id: number) =>
    request<null>(`/api/admin/kategori/${id}`, { method: 'DELETE' }),

  // Barang
  getBarang: (params: Record<string, string | number | boolean | undefined>) =>
    request<Barang[]>(`/api/admin/barang${buildQueryString(params)}`),
  getBarangUnits: (idBarang: number) =>
    request<BarangUnitItem[]>(`/api/admin/barang/${idBarang}/units`),
  deleteBarangUnit: (idUnit: number) =>
    request<null>(`/api/admin/barang/units/${idUnit}`, { method: 'DELETE' }),
  getNextBarangCode: () =>
    request<{ kode_barang: string; barcode: string }>('/api/admin/barang/next-code'),
  lookupBarang: (code: string) =>
    request<Barang>(`/api/admin/barang/lookup${buildQueryString({ code })}`),
  createBarang: (payload: Record<string, unknown>) =>
    request<Barang>('/api/admin/barang', { method: 'POST', body: JSON.stringify(payload) }),
  updateBarang: (id: number, payload: Record<string, unknown>) =>
    request<Barang>(`/api/admin/barang/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteBarang: (id: number) =>
    request<null>(`/api/admin/barang/${id}`, { method: 'DELETE' }),
  exportBarangUrl: (format: 'excel' | 'pdf', params: Record<string, string | number | boolean | undefined>) =>
    `/api/admin/barang/export/${format}${buildQueryString(params)}`,

  // Transaksi Peminjaman & Cetak Struk (Opsi B + Full CRUD)
  getTransaksi: (params: Record<string, string | number | boolean | undefined>) =>
    request<PeminjamanReportItem[]>(`/api/admin/transaksi${buildQueryString(params)}`),
  createTransaksi: (payload: Record<string, unknown>) =>
    request<PeminjamanReportItem>('/api/admin/transaksi', { method: 'POST', body: JSON.stringify(payload) }),
  updateTransaksi: (id: number, payload: Record<string, unknown>) =>
    request<PeminjamanReportItem>(`/api/admin/transaksi/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  approveTransaksi: (id: number) =>
    request<PeminjamanReportItem>(`/api/admin/transaksi/${id}/approve`, { method: 'POST' }),
  rejectTransaksi: (id: number, catatan: string | null) =>
    request<PeminjamanReportItem>(`/api/admin/transaksi/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ catatan }),
    }),
  deleteTransaksi: (id: number) =>
    request<null>(`/api/admin/transaksi/${id}`, { method: 'DELETE' }),
  getStruk: (idPeminjaman: number) =>
    request<StrukTransaksi>(`/api/admin/transaksi/${idPeminjaman}/struk`),
  exportTransaksiUrl: (format: 'excel' | 'pdf', params: Record<string, string | number | boolean | undefined>) =>
    `/api/admin/transaksi/export/${format}${buildQueryString(params)}`,

  // Pengembalian & Sistem Denda
  getPengembalian: (params: Record<string, string | number | boolean | undefined>) =>
    request<PengembalianItem[]>(`/api/admin/pengembalian${buildQueryString(params)}`),
  createPengembalian: (payload: Record<string, unknown>) =>
    request<PengembalianItem>('/api/admin/pengembalian', { method: 'POST', body: JSON.stringify(payload) }),
  updatePengembalian: (id: number, payload: Record<string, unknown>) =>
    request<PengembalianItem>(`/api/admin/pengembalian/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deletePengembalian: (id: number) =>
    request<null>(`/api/admin/pengembalian/${id}`, { method: 'DELETE' }),
  getDendaSummary: () => request<DendaSummary>('/api/admin/denda/summary'),
  payDenda: (idPengembalian: number, payload: Record<string, unknown>) =>
    request<PengembalianItem>(`/api/admin/denda/${idPengembalian}/bayar`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Log Aktivitas
  getLogs: (params: Record<string, string | number | undefined>) =>
    request<LogAktivitas[]>(`/api/admin/log-aktivitas${buildQueryString(params)}`),
};
