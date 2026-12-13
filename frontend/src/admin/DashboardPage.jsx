import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FaUsers,
  FaCheckCircle,
  FaExclamationTriangle,
  FaSlidersH,
  FaCalculator,
  FaSyncAlt,
  FaArrowRight,
  FaPercent,
} from 'react-icons/fa';
import { api, pesanError } from '../api';
import { API_URL, tanggalWaktu } from '../config';

function DashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get(`${API_URL}/dashboard`);
      setData(res.data);
    } catch (err) {
      setError(pesanError(err, 'Gagal memuat dashboard.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const s = data?.statistik;
  const dist = data?.distribusi_terakhir;

  const totalDist = dist
    ? Number(dist.jumlah_sangat_layak) + Number(dist.jumlah_layak) + Number(dist.jumlah_kurang_layak)
    : 0;
  const persen = (n) => (totalDist ? Math.round((Number(n) / totalDist) * 100) : 0);

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="page-head__eyebrow">Admin Panel</span>
          <h1 style={{ fontSize: '1.5rem' }}>Ringkasan Sistem</h1>
          <p>Status data pemohon, kriteria aktif, dan perhitungan SAW terakhir.</p>
        </div>
        <button type="button" className="btn btn--outline" onClick={load} disabled={loading}>
          <FaSyncAlt /> Muat Ulang
        </button>
      </div>

      {error && <div className="alert alert--error"><FaExclamationTriangle /><span>{error}</span></div>}

      {s?.perlu_hitung_ulang ? (
        <div className="note-bar">
          <FaExclamationTriangle />
          <span>
            Data atau bobot berubah setelah perhitungan terakhir. Jalankan ulang perhitungan SAW
            agar hasil terbaru tersimpan.
          </span>
          <Link to="/admin/perhitungan" className="btn btn--gold" style={{ marginLeft: 'auto' }}>
            Hitung SAW <FaArrowRight />
          </Link>
        </div>
      ) : (
        s && (
          <div className="note-bar note-bar--ok">
            <FaCheckCircle />
            <span>
              Hasil perhitungan terakhir sudah mencakup data terbaru
              {s.perhitungan_terakhir ? ` (${tanggalWaktu(s.perhitungan_terakhir)})` : ''}.
            </span>
          </div>
        )
      )}

      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-card__icon"><FaUsers /></span>
          <div>
            <div className="kpi-card__value">{s?.total_pemohon ?? '—'}</div>
            <div className="kpi-card__label">Total Pemohon</div>
          </div>
        </div>
        <div className="kpi-card">
          <span className="kpi-card__icon"><FaCheckCircle /></span>
          <div>
            <div className="kpi-card__value">{s?.terverifikasi ?? '—'}</div>
            <div className="kpi-card__label">Terverifikasi</div>
          </div>
        </div>
        <div className="kpi-card kpi-card--warn">
          <span className="kpi-card__icon"><FaExclamationTriangle /></span>
          <div>
            <div className="kpi-card__value">{s?.belum_verifikasi ?? '—'}</div>
            <div className="kpi-card__label">Belum Verifikasi</div>
          </div>
        </div>
        <div className="kpi-card kpi-card--gold">
          <span className="kpi-card__icon"><FaSlidersH /></span>
          <div>
            <div className="kpi-card__value">{s?.kriteria_aktif ?? '—'}</div>
            <div className="kpi-card__label">Kriteria Aktif</div>
          </div>
        </div>
        <div className="kpi-card kpi-card--info">
          <span className="kpi-card__icon"><FaCalculator /></span>
          <div>
            <div className="kpi-card__value">{s?.total_perhitungan ?? '—'}</div>
            <div className="kpi-card__label">Hasil Perhitungan</div>
          </div>
        </div>
        <div className="kpi-card">
          <span className="kpi-card__icon"><FaPercent /></span>
          <div>
            <div className="kpi-card__value">{Number(s?.total_bobot || 0).toFixed(2)}</div>
            <div className="kpi-card__label">Total Bobot Aktif</div>
          </div>
        </div>
      </div>

      <div className="admin-grid-2">
        <section className="card">
          <div className="card__head">
            <div>
              <h2 className="card__title"><FaCalculator /> Distribusi Hasil Terakhir</h2>
              <p className="card__desc">
                {dist ? `Dihitung ${tanggalWaktu(dist.waktu)}` : 'Belum ada perhitungan tersimpan.'}
              </p>
            </div>
          </div>
          <div className="card__body">
            {!dist ? (
              <div className="empty-state" style={{ padding: '1.5rem 0' }}>
                <FaCalculator />
                <h3>Belum ada snapshot</h3>
                <p>Jalankan perhitungan SAW untuk menyimpan hasil.</p>
              </div>
            ) : (
              <div className="distribusi">
                <div className="distribusi__row">
                  <span>Sangat Layak</span>
                  <div className="distribusi__bar"><i style={{ width: `${persen(dist.jumlah_sangat_layak)}%` }}></i></div>
                  <strong>{dist.jumlah_sangat_layak}</strong>
                </div>
                <div className="distribusi__row">
                  <span>Layak</span>
                  <div className="distribusi__bar"><i className="mid" style={{ width: `${persen(dist.jumlah_layak)}%` }}></i></div>
                  <strong>{dist.jumlah_layak}</strong>
                </div>
                <div className="distribusi__row">
                  <span>Kurang Layak</span>
                  <div className="distribusi__bar"><i className="low" style={{ width: `${persen(dist.jumlah_kurang_layak)}%` }}></i></div>
                  <strong>{dist.jumlah_kurang_layak}</strong>
                </div>
              </div>
            )}
            <div className="legend" style={{ marginTop: '1.25rem', gap: 8 }}>
              <Link to="/admin/pemohon" className="btn btn--outline"><FaUsers /> Data Pemohon</Link>
              <Link to="/admin/hasil" className="btn btn--outline"><FaArrowRight /> Lihat Hasil</Link>
            </div>
          </div>
        </section>

        <section className="card">
          <div className="card__head">
            <div>
              <h2 className="card__title"><FaSyncAlt /> Aktivitas Terbaru</h2>
              <p className="card__desc">Audit log perubahan terakhir.</p>
            </div>
            <Link to="/admin/riwayat" className="btn btn--outline">Semua Riwayat</Link>
          </div>
          <div className="card__body">
            {(data?.aktivitas || []).length === 0 ? (
              <p className="hint">Belum ada aktivitas.</p>
            ) : (
              <div className="activity-list">
                {data.aktivitas.map((a) => (
                  <div className="activity-item" key={a.id}>
                    <span className="activity-item__dot"></span>
                    <div>
                      <strong>{a.aksi.replaceAll('_', ' ')}</strong>{' '}
                      <span className="activity-item__meta">
                        {a.entitas} #{a.entitas_id || '-'} · {a.username || 'system'} ({a.role || '-'})
                      </span>
                      <div className="activity-item__meta">{tanggalWaktu(a.created_at)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default DashboardPage;
