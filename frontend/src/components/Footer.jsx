import { Link } from 'react-router-dom';
import { FaBalanceScale, FaMapMarkerAlt, FaPhone, FaEnvelope, FaChevronRight, FaLock, FaWhatsapp } from 'react-icons/fa';
import { whatsappUrl } from '../config';
import './Footer.css';

const tahun = new Date().getFullYear();

function Footer() {
  return (
    <footer className="footer">
      <div className="footer__top-line"></div>

      <div className="container">
        <div className="footer__grid">
          <div className="footer__col">
            <div className="footer__brand">
              <span className="footer__brand-logo">
                <FaBalanceScale />
              </span>
              <div>
                <h3 className="footer__brand-title">Pengadilan Agama</h3>
                <p className="footer__brand-subtitle">Kota Cimahi Kelas IA</p>
              </div>
            </div>
            <p className="footer__desc">
              Sistem Pendukung Keputusan kelayakan layanan Prodeo memakai metode Simple Additive
              Weighting (SAW). Modul ini terpisah dari website utama satker.
            </p>
            <p className="footer__badge">Layanan Input Pemohon Prodeo</p>
          </div>

          <div className="footer__col">
            <h4 className="footer__col-title">Menu</h4>
            <ul className="footer__links">
              <li>
                <Link to="/">
                  <FaChevronRight className="footer__chevron" /> Input Pemohon Prodeo
                </Link>
              </li>
              <li>
                <Link to="/admin/login">
                  <FaChevronRight className="footer__chevron" /> Login Admin
                </Link>
              </li>
            </ul>
            <p className="footer__note">
              <FaLock /> Data pribadi pemohon hanya dapat dibuka admin berwenang.
            </p>
          </div>

          <div className="footer__col">
            <h4 className="footer__col-title">Ambang Rekomendasi</h4>
            <ul className="footer__threshold">
              <li>
                <span className="footer__dot footer__dot--high"></span>
                V &ge; 0.75 — Sangat Layak
              </li>
              <li>
                <span className="footer__dot footer__dot--mid"></span>
                0.50 – 0.74 — Layak
              </li>
              <li>
                <span className="footer__dot footer__dot--low"></span>
                V &lt; 0.50 — Kurang Layak
              </li>
            </ul>
          </div>

          <div className="footer__col">
            <h4 className="footer__col-title">Kontak Satker</h4>
            <ul className="footer__contact">
              <li>
                <FaMapMarkerAlt /> Jl. Alun-Alun Utara No. 1, Cimahi
              </li>
              <li>
                <FaPhone /> (022) 6652xxx
              </li>
              <li>
                <FaEnvelope /> ptsp@pa-cimahi.go.id
              </li>
              <li>
                <FaWhatsapp />{' '}
                <a href={whatsappUrl()} target="_blank" rel="noopener noreferrer">
                  WhatsApp PTSP PA Cimahi
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="footer__bottom">
          <p>
            &copy; {tahun} Pengadilan Agama Kota Cimahi Kelas IA. Hak Cipta Dilindungi.
          </p>
          <p className="footer__bottom-note">SPK Prodeo · Simple Additive Weighting (SAW)</p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
