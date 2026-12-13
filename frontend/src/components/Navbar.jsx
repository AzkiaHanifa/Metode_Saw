import { NavLink } from 'react-router-dom';
import { FaBalanceScale } from 'react-icons/fa';
import './Navbar.css';

// Navigasi publik: hanya form input pemohon, tanpa menu admin atau login petugas.
function Navbar() {
  return (
    <header className="navbar">
      <div className="navbar__container">
        <NavLink to="/" className="navbar__logo">
          <span className="navbar__logo-icon">
            <FaBalanceScale />
          </span>
          <span className="navbar__logo-text">
            <span className="navbar__logo-title">MAHKAMAH AGUNG REPUBLIK INDONESIA</span>
            <span className="navbar__logo-subtitle">PENGADILAN AGAMA KOTA CIMAHI KELAS IA</span>
            <span className="navbar__logo-app">SPK PRODEO · METODE SAW</span>
          </span>
        </NavLink>

        <nav className="navbar__menu">
          <NavLink
            to="/"
            end
            className={({ isActive }) => `navbar__link${isActive ? ' navbar__link--active' : ''}`}
          >
            Input Pemohon
          </NavLink>
        </nav>
      </div>
    </header>
  );
}

export default Navbar;
