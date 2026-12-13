import { useState } from 'react';
import { FaLock, FaSave, FaCheckCircle, FaExclamationCircle, FaShieldAlt, FaEye, FaEyeSlash } from 'react-icons/fa';
import { api, pesanError, setCsrfToken } from '../api';
import { AUTH_URL, tanggalWaktu } from '../config';
import { useAuth } from '../auth/AuthContext';
import '../pages/login.css';

function PengaturanPage() {
  const { user } = useAuth();
  const [form, setForm] = useState({ current_password: '', new_password: '', konfirmasi: '' });
  const [show, setShow] = useState({ current: false, next: false });
  const [alert, setAlert] = useState(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setAlert(null);
    if (form.new_password.length < 10 || !/[A-Za-z]/.test(form.new_password) || !/[0-9]/.test(form.new_password)) {
      setAlert({ type: 'error', text: 'Password baru minimal 10 karakter dan memuat huruf serta angka.' });
      return;
    }
    if (form.new_password !== form.konfirmasi) {
      setAlert({ type: 'error', text: 'Konfirmasi password tidak sama.' });
      return;
    }
    try {
      setSaving(true);
      const res = await api.post(`${AUTH_URL}/change-password`, {
        current_password: form.current_password,
        new_password: form.new_password,
      });
      if (res.data.csrfToken) setCsrfToken(res.data.csrfToken);
      setAlert({ type: 'success', text: res.data.message });
      setForm({ current_password: '', new_password: '', konfirmasi: '' });
    } catch (err) {
      setAlert({ type: 'error', text: pesanError(err, 'Gagal mengubah password.') });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="page-head__eyebrow">Admin · Pengaturan</span>
          <h1 style={{ fontSize: '1.5rem' }}>Pengaturan Akun Admin</h1>
          <p>Kelola kredensial dan tinjau kebijakan keamanan aplikasi.</p>
        </div>
      </div>

      <div className="admin-grid-2">
        <section className="card">
          <div className="card__head">
            <div>
              <h2 className="card__title"><FaShieldAlt /> Identitas Akun</h2>
              <p className="card__desc">Hak akses ditentukan oleh peran di database.</p>
            </div>
          </div>
          <div className="card__body">
            <div className="detail-grid" style={{ gridTemplateColumns: '1fr' }}>
              <div className="detail-grid__item"><span>Nama Lengkap</span><strong>{user?.nama_lengkap}</strong></div>
              <div className="detail-grid__item"><span>Username</span><strong>{user?.username}</strong></div>
              <div className="detail-grid__item"><span>Peran</span><strong>{user?.role}</strong></div>
              <div className="detail-grid__item"><span>Login Terakhir</span><strong>{tanggalWaktu(user?.last_login_at)}</strong></div>
            </div>
            <div className="formula" style={{ marginTop: '1rem' }}>
              <div><strong>Session:</strong> cookie HttpOnly, SameSite Strict, berlaku 120 menit.</div>
              <div><strong>Password:</strong> hash bcrypt (12 rounds), tidak pernah disimpan sebagai teks.</div>
              <div><strong>Proteksi:</strong> rate limit login, token CSRF, dan pemeriksaan peran di backend.</div>
            </div>
          </div>
        </section>

        <section className="card">
          <div className="card__head">
            <div>
              <h2 className="card__title"><FaLock /> Ubah Password</h2>
              <p className="card__desc">Gunakan password unik, minimal 10 karakter.</p>
            </div>
          </div>
          <form className="card__body" onSubmit={submit}>
            {alert && (
              <div className={`alert alert--${alert.type}`}>
                {alert.type === 'success' ? <FaCheckCircle /> : <FaExclamationCircle />}
                <span>{alert.text}</span>
              </div>
            )}

            <div className="field" style={{ marginBottom: '0.9rem' }}>
              <label htmlFor="cur">Password Saat Ini</label>
              <div className="login-input">
                <FaLock />
                <input
                  id="cur"
                  type={show.current ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={form.current_password}
                  onChange={(e) => setForm((p) => ({ ...p, current_password: e.target.value }))}
                  required
                />
                <button type="button" className="login-eye" onClick={() => setShow((s) => ({ ...s, current: !s.current }))} aria-label="Tampilkan password">
                  {show.current ? <FaEyeSlash /> : <FaEye />}
                </button>
              </div>
            </div>

            <div className="field" style={{ marginBottom: '0.9rem' }}>
              <label htmlFor="new">Password Baru</label>
              <div className="login-input">
                <FaLock />
                <input
                  id="new"
                  type={show.next ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={form.new_password}
                  onChange={(e) => setForm((p) => ({ ...p, new_password: e.target.value }))}
                  required
                />
                <button type="button" className="login-eye" onClick={() => setShow((s) => ({ ...s, next: !s.next }))} aria-label="Tampilkan password">
                  {show.next ? <FaEyeSlash /> : <FaEye />}
                </button>
              </div>
            </div>

            <div className="field" style={{ marginBottom: '1rem' }}>
              <label htmlFor="konf">Konfirmasi Password Baru</label>
              <input
                id="konf"
                type="password"
                autoComplete="new-password"
                value={form.konfirmasi}
                onChange={(e) => setForm((p) => ({ ...p, konfirmasi: e.target.value }))}
                required
              />
            </div>

            <button type="submit" className="btn btn--primary" disabled={saving}>
              <FaSave /> {saving ? 'Menyimpan...' : 'Simpan Password'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}

export default PengaturanPage;
