import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { FaEye, FaEyeSlash, FaLock, FaUser, FaShieldAlt, FaBalanceScale } from 'react-icons/fa';
import { useAuth } from '../auth/AuthContext';
import { pesanError } from '../api';
import '../pages/login.css';
import './admin.css';

function AdminLoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', password: '' });
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user) {
    return <Navigate to={user.role === 'ADMIN' ? '/admin/dashboard' : '/'} replace />;
  }

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (!form.username.trim() || !form.password) {
      setError('Username dan password wajib diisi.');
      return;
    }
    try {
      setLoading(true);
      const next = await login(form.username.trim(), form.password);
      if (next.role !== 'ADMIN') {
        await window.fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
        setError('Akun ini bukan administrator. Halaman ini hanya untuk admin.');
        return;
      }
      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      setError(pesanError(err, 'Login gagal. Periksa username dan password.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-login-page">
      <div className="admin-login-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
          <span className="admin-brand__icon" style={{ width: 44, height: 44 }}>
            <FaBalanceScale />
          </span>
          <div>
            <span className="login-brand__small">PENGADILAN AGAMA KOTA CIMAHI</span>
            <span className="login-brand__app">SPK PRODEO · METODE SAW</span>
          </div>
        </div>

        <span className="admin-login-badge"><FaShieldAlt /> ADMIN PANEL</span>
        <h1>Login Administrator</h1>
        <p className="login-desc">
          Halaman khusus admin. Akses mencakup pengelolaan pemohon, kriteria, bobot, dan hasil
          perhitungan SAW.
        </p>

        {error && (
          <div className="alert alert--error" role="alert">
            <FaShieldAlt />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={submit} className="login-form">
          <div className="field">
            <label htmlFor="admin-username">Username</label>
            <div className="login-input">
              <FaUser />
              <input
                id="admin-username"
                type="text"
                autoComplete="username"
                value={form.username}
                onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))}
                required
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="admin-password">Password</label>
            <div className="login-input">
              <FaLock />
              <input
                id="admin-password"
                type={show ? 'text' : 'password'}
                autoComplete="current-password"
                value={form.password}
                onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                required
              />
              <button
                type="button"
                className="login-eye"
                onClick={() => setShow((v) => !v)}
                aria-label={show ? 'Sembunyikan password' : 'Tampilkan password'}
              >
                {show ? <FaEyeSlash /> : <FaEye />}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn--primary login-submit" disabled={loading}>
            {loading ? 'Memproses...' : 'Login Admin'}
          </button>
        </form>

        <div className="login-footer">
          <Link to="/">Buka Form Input Pemohon</Link>
          <span>Percobaan login dibatasi.</span>
        </div>
      </div>
    </div>
  );
}

export default AdminLoginPage;
