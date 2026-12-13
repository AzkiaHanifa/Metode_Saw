import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FaTrophy,
  FaSyncAlt,
  FaSave,
  FaCheckCircle,
  FaExclamationCircle,
  FaUsers,
  FaListOl,
  FaBalanceScale,
  FaAward,
  FaWhatsapp,
} from 'react-icons/fa';
import { api, pesanError } from '../api';
import { API_URL, tanggalWaktu, whatsappPemohonUrl } from '../config';
import Modal from './Modal';

const badgeClass = (label) =>
  label === 'Sangat Layak' ? 'badge--high' : label === 'Layak' ? 'badge--mid' : 'badge--low';

const progressClass = (nilai) =>
  nilai >= 0.75 ? '' : nilai >= 0.5 ? ' progress__fill--mid' : ' progress__fill--low';

function HasilPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState(null);
  const [detail, setDetail] = useState(null);

  const load = async () => {
    try {
      setLoading(true);
      setAlert(null);
      const res = await api.get(`${API_URL}/hitung-saw`);
      setData(res.data);
    } catch (err) {
      setAlert({ type: 'error', text: pesanError(err, 'Gagal memuat hasil SAW.') });
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const simpan = async () => {
    try {
      setSaving(true);
      const res = await api.post(`${API_URL}/perhitungan`, { keterangan: 'Hasil perangkingan' });
      setAlert({ type: 'success', text: `${res.data.message} ${tanggalWaktu(res.data.waktu)}.` });
    } catch (err) {
      setAlert({ type: 'error', text: pesanError(err, 'Gagal menyimpan hasil.') });
    } finally {
      setSaving(false);
    }
  };

  const kriteria = data?.kriteria || [];
  const hasil = data?.hasil_perangkingan || [];
  const jumlah = (label) => hasil.filter((h) => h.label === label).length;

  const bukaDetail = (item) => {
    const x = data.matriks_x.find((row) => row.id === item.id)?.nilai || {};
    const r = data.matriks_r.find((row) => row.id === item.id)?.nilai || {};
    setDetail({ item, x, r });
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="page-head__eyebrow">SAW · Hasil</span>
          <h1 style={{ fontSize: '1.5rem' }}>Hasil Perangkingan</h1>
          <p>Hasil diurutkan dari nilai preferensi tertinggi. Hanya admin yang dapat mengakses.</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn--outline" onClick={load} disabled={loading}>
            <FaSyncAlt /> Hitung Ulang
          </button>
          <button type="button" className="btn btn--primary" onClick={simpan} disabled={saving || !data}>
            <FaSave /> {saving ? 'Menyimpan...' : 'Simpan Hasil'}
          </button>
        </div>
      </div>

      {alert && (
        <div className={`alert alert--${alert.type}`}>
          {alert.type === 'success' ? <FaCheckCircle /> : <FaExclamationCircle />}
          <span>{alert.text}</span>
          {alert.type === 'success' && <Link to="/admin/riwayat" style={{ marginLeft: 'auto', fontWeight: 700 }}>Riwayat</Link>}
        </div>
      )}

      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-card__icon"><FaUsers /></span>
          <div>
            <div className="kpi-card__value">{hasil.length}</div>
            <div className="kpi-card__label">Pemohon Dinilai</div>
          </div>
        </div>
        <div className="kpi-card">
          <span className="kpi-card__icon"><FaAward /></span>
          <div>
            <div className="kpi-card__value">{jumlah('Sangat Layak')}</div>
            <div className="kpi-card__label">Sangat Layak</div>
          </div>
        </div>
        <div className="kpi-card kpi-card--gold">
          <span className="kpi-card__icon"><FaTrophy /></span>
          <div>
            <div className="kpi-card__value">{jumlah('Layak')}</div>
            <div className="kpi-card__label">Layak</div>
          </div>
        </div>
        <div className="kpi-card kpi-card--warn">
          <span className="kpi-card__icon"><FaListOl /></span>
          <div>
            <div className="kpi-card__value">{jumlah('Kurang Layak')}</div>
            <div className="kpi-card__label">Kurang Layak</div>
          </div>
        </div>
      </div>

      {kriteria.length > 0 && (
        <div className="legend" style={{ marginBottom: '1rem' }}>
          <strong style={{ color: '#334155' }}>Bobot aktif:</strong>
          {kriteria.map((k) => (
            <span key={k.id} className={`badge badge--${k.atribut}`}>{k.kode} · {Number(k.bobot).toFixed(2)}</span>
          ))}
          <span className="badge badge--rank"><FaBalanceScale /> Total {Number(data?.total_bobot || 0).toFixed(2)}</span>
        </div>
      )}

      <section className="card">
        <div className="card__head">
          <div>
            <h2 className="card__title"><FaTrophy /> Tabel Perangkingan</h2>
            <p className="card__desc">
              {hasil.length} alternatif · waktu hitung {tanggalWaktu(data?.waktu)}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="loading-box"><span className="spinner"></span> Menghitung...</div>
        ) : hasil.length === 0 ? (
          <div className="empty-state">
            <FaTrophy />
            <h3>Belum ada hasil</h3>
            <p>Tambahkan pemohon dan pastikan bobot valid, lalu hitung ulang.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ textAlign: 'center' }}>Ranking</th>
                  <th>Nama Pemohon</th>
                  <th>Nomor Perkara</th>
                  <th>Nomor HP</th>
                  <th style={{ textAlign: 'right' }}>Nilai V</th>
                  <th>Visualisasi</th>
                  <th>Status Rekomendasi</th>
                  <th style={{ textAlign: 'right' }}>Detail</th>
                </tr>
              </thead>
              <tbody>
                {hasil.map((item) => (
                  <tr key={item.id}>
                    <td style={{ textAlign: 'center' }}>
                      <span className={`badge ${item.peringkat === 1 ? 'badge--high' : 'badge--rank'}`}>
                        {item.peringkat === 1 ? <FaAward /> : null} #{item.peringkat}
                      </span>
                    </td>
                    <td className="strong">{item.nama_pemohon}</td>
                    <td>{item.nik_atau_perkara}</td>
                    <td>
                      {item.nomor_hp ? (
                        <a
                          href={whatsappPemohonUrl(item.nomor_hp, item.nama_pemohon, item.label)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="wa-link"
                          title={`Chat WhatsApp ${item.nama_pemohon}`}
                        >
                          <FaWhatsapp /> {item.nomor_hp}
                        </a>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="num strong">{Number(item.nilai_v).toFixed(4)}</td>
                    <td style={{ minWidth: 140 }}>
                      <div className="progress">
                        <div
                          className={`progress__fill${progressClass(Number(item.nilai_v))}`}
                          style={{ width: `${Math.min(Number(item.nilai_v) * 100, 100)}%` }}
                        ></div>
                      </div>
                    </td>
                    <td><span className={`badge ${badgeClass(item.label)}`}>{item.label}</span></td>
                    <td>
                      <div className="row-actions">
                        <button type="button" className="btn btn--outline" onClick={() => bukaDetail(item)}>Lihat</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="card__footer">
          <div className="legend">
            <span className="badge badge--high">V ≥ 0.75 Sangat Layak</span>
            <span className="badge badge--mid">0.50–0.74 Layak</span>
            <span className="badge badge--low">V &lt; 0.50 Kurang Layak</span>
          </div>
          <span className="legend">Pembulatan hanya saat ditampilkan.</span>
        </div>
      </section>

      {detail && (() => {
        const waHref = whatsappPemohonUrl(
          detail.item.nomor_hp,
          detail.item.nama_pemohon,
          detail.item.label
        );
        return (
          <Modal
            title={`Detail — ${detail.item.nama_pemohon}`}
            onClose={() => setDetail(null)}
            wide
            footer={
              <>
                <button type="button" className="btn btn--outline" onClick={() => setDetail(null)}>
                  Tutup
                </button>
                {waHref && (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn--wa"
                  >
                    <FaWhatsapp /> Hubungi via WhatsApp
                  </a>
                )}
              </>
            }
          >
            <div className="detail-grid" style={{ marginBottom: '1rem' }}>
              <div className="detail-grid__item">
                <span>Nama Pemohon</span>
                <strong>{detail.item.nama_pemohon}</strong>
              </div>
              <div className="detail-grid__item">
                <span>NIK / Nomor Perkara</span>
                <strong>{detail.item.nik_atau_perkara}</strong>
              </div>
              <div className="detail-grid__item">
                <span>Nomor HP (Klik untuk WhatsApp)</span>
                {waHref ? (
                  <div style={{ marginTop: 4 }}>
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="wa-link"
                      title="Buka chat WhatsApp"
                    >
                      <FaWhatsapp /> {detail.item.nomor_hp}
                    </a>
                  </div>
                ) : (
                  <strong>-</strong>
                )}
              </div>
              <div className="detail-grid__item">
                <span>Peringkat &amp; Rekomendasi</span>
                <strong>#{detail.item.peringkat} · {detail.item.label}</strong>
              </div>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Kriteria</th>
                    <th style={{ textAlign: 'right' }}>Bobot</th>
                    <th style={{ textAlign: 'right' }}>X</th>
                    <th style={{ textAlign: 'right' }}>R</th>
                    <th style={{ textAlign: 'right' }}>Bobot × R</th>
                  </tr>
                </thead>
                <tbody>
                  {kriteria.map((k) => {
                    const b = Number(k.bobot);
                    const r = Number(detail.r[k.kode] || 0);
                    return (
                      <tr key={k.id}>
                        <td className="strong">{k.kode} · {k.nama_kriteria}</td>
                        <td className="num">{b.toFixed(2)}</td>
                        <td className="num">{Number(detail.x[k.kode] ?? 0)}</td>
                        <td className="num">{r.toFixed(4)}</td>
                        <td className="num strong">{(b * r).toFixed(4)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="note-bar note-bar--ok" style={{ marginTop: '1rem', marginBottom: 0 }}>
              <FaTrophy />
              <span>V = <strong>{Number(detail.item.nilai_v).toFixed(4)}</strong> · {detail.item.label}</span>
            </div>
          </Modal>
        );
      })()}
    </div>
  );
}

export default HasilPage;
