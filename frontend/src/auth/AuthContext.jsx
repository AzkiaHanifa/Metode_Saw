import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setCsrfToken, pastikanCsrf } from '../api';
import { AUTH_URL } from '../config';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const muatSession = useCallback(async () => {
    try {
      const res = await api.get(`${AUTH_URL}/session`);
      setCsrfToken(res.data.csrfToken);
      setUser(res.data.user);
    } catch {
      setUser(null);
      // Pengunjung tanpa login tetap bisa memakai form publik.
      await pastikanCsrf().catch(() => {});
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    muatSession();
    const onExpired = () => {
      setUser(null);
    };
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, [muatSession]);

  const login = useCallback(async (username, password) => {
    const res = await api.post(`${AUTH_URL}/login`, { username, password });
    setCsrfToken(res.data.csrfToken);
    setUser(res.data.user);
    return res.data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post(`${AUTH_URL}/logout`);
    } finally {
      setUser(null);
      // Sesi dihancurkan; ambil token baru untuk form publik.
      await pastikanCsrf().catch(() => {});
    }
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, logout, refresh: muatSession }),
    [user, loading, login, logout, muatSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus dipakai di dalam AuthProvider.');
  return ctx;
}
