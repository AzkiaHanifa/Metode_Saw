import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  FaBars,
  FaBalanceScale,
  FaChartPie,
  FaUsers,
  FaSlidersH,
  FaPercent,
  FaClipboardList,
  FaCalculator,
  FaTrophy,
  FaHistory,
  FaCog,
  FaSignOutAlt,
  FaTimes,
  FaHome,
} from 'react-icons/fa';
import { useAuth } from '../auth/AuthContext';
import './admin.css';
import '../pages/pages.css';

const menu = [
  { to: '/admin', label: 'Dashboard', icon: <FaChartPie />, end: true },
  { to: '/admin/pemohon', label: 'Data Pemohon', icon: <FaUsers /> },
  { to: '/admin/kriteria', label: 'Kriteria', icon: <FaSlidersH /> },
  { to: '/admin/bobot', label: 'Bobot Kriteria', icon: <FaPercent /> },
  { to: '/admin/penilaian', label: 'Penilaian', icon: <FaClipboardList /> },
  { to: '/admin/perhitungan', label: 'Perhitungan SAW', icon: <FaCalculator /> },
  { to: '/admin/hasil', label: 'Hasil Perangkingan', icon: <FaTrophy /> },
  { to: '/admin/riwayat', label: 'Riwayat', icon: <FaHistory /> },
  { to: '/admin/pengaturan', label: 'Pengaturan Admin', icon: <FaCog /> },
];

const judulHalaman = {
  '/admin': ['Dashboard', 'Ringkasan data dan aktivitas'],
  '/admin/pemohon': ['Manajemen Data Pemohon', 'Kelola data dan dokumen pemohon'],
  '/admin/kriteria': ['Manajemen Kriteria', 'Atur nama, atribut, status, dan bobot'],
  '/admin/bobot': ['Pengaturan Bobot Kriteria', 'Total bobot wajib 1.00'],
  '/admin/penilaian': ['Manajemen Penilaian', 'Nilai kriteria tambahan per pemohon'],
  '/admin/perhitungan': ['Perhitungan SAW', 'Matriks X, R, dan nilai preferensi'],
  '/admin/hasil': ['Hasil Perangkingan', 'Rekomendasi kelayakan pemohon'],
  '/admin/riwayat': ['Riwayat', 'Snapshot perhitungan dan audit log'],
  '/admin/pengaturan': ['Pengaturan Admin', 'Akun dan keamanan'],
};

function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  const [judul, sub] = judulHalaman[location.pathname] || ['Admin Panel', ''];

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="admin-shell">
      <aside className={`admin-sidebar${open ? ' admin-sidebar--open' : ''}`}>
        <div className="admin-brand">
          <span className="admin-brand__icon"><FaBalanceScale /></span>
          <div>
            <span className="admin-brand__small">MAHKAMAH AGUNG RI</span>
            <strong>PA KOTA CIMAHI</strong>
            <span className="admin-brand__app">ADMIN PANEL · SPK SAW</span>
          </div>
        </div>

        <nav className="admin-nav">
          <span className="admin-nav__section">Menu Utama</span>
          {menu.slice(0, 5).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setOpen(false)}
              className={({ isActive }) => `admin-nav__link${isActive ? ' admin-nav__link--active' : ''}`}
            >
              {item.icon} {item.label}
            </NavLink>
          ))}
          <span className="admin-nav__section">SAW</span>
          {menu.slice(5, 8).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setOpen(false)}
              className={({ isActive }) => `admin-nav__link${isActive ? ' admin-nav__link--active' : ''}`}
            >
              {item.icon} {item.label}
            </NavLink>
          ))}
          <span className="admin-nav__section">Akun</span>
          <NavLink
            to={menu[8].to}
            onClick={() => setOpen(false)}
            className={({ isActive }) => `admin-nav__link${isActive ? ' admin-nav__link--active' : ''}`}
          >
            {menu[8].icon} {menu[8].label}
          </NavLink>
          <button type="button" className="admin-nav__link" onClick={handleLogout}>
            <FaSignOutAlt /> Logout
          </button>
        </nav>

        <div className="admin-sidebar__footer">
          <FaHome />{' '}
          <NavLink to="/" style={{ color: 'inherit' }}>Buka form input pemohon</NavLink>
        </div>
      </aside>

      <div
        className={`admin-backdrop${open ? ' admin-backdrop--open' : ''}`}
        onClick={() => setOpen(false)}
      ></div>

      <div className="admin-main">
        <header className="admin-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              className="admin-mobile-btn"
              onClick={() => setOpen((v) => !v)}
              aria-label={open ? 'Tutup menu' : 'Buka menu'}
            >
              {open ? <FaTimes /> : <FaBars />}
            </button>
            <div className="admin-topbar__title">
              {judul} <small>{sub}</small>
            </div>
          </div>

          <div className="admin-topbar__right">
            <div className="admin-user">
              <span className="admin-user__avatar">
                {user?.nama_lengkap?.charAt(0)?.toUpperCase() || 'A'}
              </span>
              <div>
                <div className="admin-user__name">{user?.nama_lengkap}</div>
                <div className="admin-user__role">{user?.role}</div>
              </div>
            </div>
            <button type="button" className="btn btn--outline" onClick={handleLogout}>
              <FaSignOutAlt /> Logout
            </button>
          </div>
        </header>

        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;
