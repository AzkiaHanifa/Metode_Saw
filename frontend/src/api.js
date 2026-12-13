import axios from 'axios';
import { AUTH_URL } from './config';

// Token CSRF disimpan di memori (bukan localStorage).
let csrfToken = null;
let permintaanToken = null;

export const setCsrfToken = (token) => {
  csrfToken = token || null;
};

export const api = axios.create({
  withCredentials: true,
  timeout: 20000,
});

// Ambil token CSRF untuk pengunjung tanpa login (form publik).
export const ambilCsrf = async () => {
  const res = await axios.get(`${AUTH_URL}/csrf`, { withCredentials: true });
  setCsrfToken(res.data.csrfToken);
  return res.data.csrfToken;
};

// Pastikan token tersedia sebelum mengirim permintaan tulis.
export const pastikanCsrf = () => {
  if (csrfToken) return Promise.resolve(csrfToken);
  if (!permintaanToken) {
    permintaanToken = ambilCsrf().finally(() => {
      permintaanToken = null;
    });
  }
  return permintaanToken;
};

api.interceptors.request.use(async (config) => {
  const method = (config.method || 'get').toLowerCase();
  if (method !== 'get' && !csrfToken && !config.url?.includes('/auth/login')) {
    await pastikanCsrf().catch(() => {});
  }
  if (csrfToken && method !== 'get') {
    config.headers['X-CSRF-Token'] = csrfToken;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || '';
    if (error.response?.status === 401 && !url.includes('/auth/login')) {
      window.dispatchEvent(new Event('auth:expired'));
    }
    return Promise.reject(error);
  }
);

export const pesanError = (err, fallback) =>
  err?.response?.data?.message || fallback || 'Terjadi kesalahan. Coba lagi.';
