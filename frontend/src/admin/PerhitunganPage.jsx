import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FaCalculator,
  FaSyncAlt,
  FaSave,
  FaTable,
  FaCheckCircle,
  FaExclamationCircle,
  FaTrophy,
  FaBalanceScale,
  FaUsers,
  FaListOl,
  FaWhatsapp,
} from 'react-icons/fa';
import { api, pesanError } from '../api';
import { API_URL, rupiah, tanggalWaktu, whatsappPemohonUrl } from '../config';
import Modal from './Modal';

const badgeClass = (label) =>
  label === 'Sangat Layak' ? 'badge--high' : label === 'Layak' ? 'badge--mid' : 'badge--low';

const formatNilai = (kode, value) => (kode === 'C1' ? rupiah(value) : Number(value));

function PerhitunganPage() {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('x');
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
      setAlert({ type: 'error', text: pesanError(err, 'Gagal menghitung SAW.') });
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
      const res = await api.post(`${API_URL}/perhitungan`, { keterangan: 'Perhitungan dari admin panel' });
      setAlert({
        type: 'success',
        text: `${res.data.message} Waktu: ${tanggalWaktu(res.data.waktu)}.`,
      });
    } catch (err) {
      setAlert({ type: 'error', text: pesanError(err, 'Gagal menyimpan perhitungan.') });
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
          <span className="page-head__eyebrow">SAW · Perhitungan</span>
          <h1 style={{ fontSize: '1.5rem' }}>Perhitungan SAW</h1>
          <p>Matriks keputusan (X), normalisasi (R), nilai preferensi (V), lalu perangkingan.</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn--outline" onClick={load} disabled={loading}>
            <FaSyncAlt /> Hitung Ulang
          </button>
          <button type="button" className="btn btn--primary" onClick={simpan} disabled={saving || loading || !data}>
            <FaSave /> {saving ? 'Menyimpan...' : 'Simpan Hasil'}
          </button>
        </div>
      </div>

      {alert && (
        <div className={`alert alert--${alert.type}`}>
          {alert.type === 'success' ? <FaCheckCircle /> : <FaExclamationCircle />}
          <span>{alert.text}</span>
          {alert.type === 'success' && <Link to="/admin/riwayat" style={{ marginLeft: 'auto', fontWeight: 700 }}>Lihat riwayat</Link>}
        </div>
      )}

      {data && (
        <>
          <div className="stat-grid">
            <div className="stat-card">
              <span className="stat-card__icon"><FaUsers /></span>
              <div>
                <div className="stat-card__value">{hasil.length}</div>
                <div className="stat-card__label">Pemohon Dinilai</div>
              </div>
            </div>
            <div className="stat-card stat-card--gold">
              <span className="stat-card__icon"><FaBalanceScale /></span>
              <div>
                <div className="stat-card__value">{kriteria.length}</div>
                <div className="stat-card__label">Kriteria Aktif</div>
              </div>
            </div>
            <div className="stat-card">
              <span className="stat-card__icon"><FaTrophy /></span>
              <div>
                <div className="stat-card__value">{jumlah('Sangat Layak') + jumlah('Layak')}</div>
                <div className="stat-card__label">Direkomendasikan</div>
              </div>
            </div>
            <div className="stat-card">
              <span className="stat-card__icon"><FaListOl /></span>
              <div>
                <div className="stat-card__value">{jumlah('Kurang Layak')}</div>
                <div className="stat-card__label">Kurang Layak</div>
              </div>
            </div>
          </div>

          <div className="legend" style={{ marginBottom: '1rem' }}>
            <strong style={{ color: '#334155' }}>Bobot aktif:</strong>
            {kriteria.map((k) => (
              <span key={k.id} className={`badge badge--${k.atribut}`}>{k.kode} · {Number(k.bobot).toFixed(2)}</span>
            ))}
            <span className="badge badge--rank">Total {Number(data.total_bobot).toFixed(2)}</span>
          </div>

          <section className="card">
            <div className="card__head">
              <div>
                <h2 className="card__title"><FaTable /> Tahapan Perhitungan</h2>
                <p className="card__desc">Waktu hitung: {tanggalWaktu(data.waktu)}</p>
              </div>
              <div className="tabs" role="tablist">
                {['x', 'r', 'v'].map((key) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={tab === key}
                    className={`tab${tab === key ? ' tab--active' : ''}`}
                    onClick={() => setTab(key)}
                  >
                    {key === 'x' ? 'Matriks X' : key === 'r' ? 'Matriks R' : 'Hasil V'}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="loading-box"><span className="spinner"></span> Menghitung...</div>
            ) : hasil.length === 0 ? (
              <div className="empty-state">
                <FaCalculator />
                <h3>Belum ada data untuk dihitung</h3>
                <p>Tambahkan pemohon terlebih dahulu.</p>
              </div>
            ) : tab === 'v' ? (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ textAlign: 'center' }}>Ranking</th>
                      <th>Pemohon</th>
                      <th>Nomor Perkara</th>
                      <th style={{ textAlign: 'right' }}>Nilai V</th>
                      <th>Rekomendasi</th>
                      <th style={{ textAlign: 'right' }}>Detail</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hasil.map((item) => (
                      <tr key={item.id}>
                        <td style={{ textAlign: 'center' }}>
                          <span className={`badge ${item.peringkat === 1 ? 'badge--high' : 'badge--rank'}`}>
                            {item.peringkat === 1 ? <FaTrophy /> : null} #{item.peringkat}
                          </span>
                        </td>
                        <td className="strong">{item.nama_pemohon}</td>
                        <td>{item.nik_atau_perkara}</td>
                        <td className="num strong">{Number(item.nilai_v).toFixed(4)}</td>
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
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Alternatif</th>
                      {kriteria.map((k) => (
                        <th key={k.kode} style={{ textAlign: 'right' }}>
                          {k.kode}
                          <small>{tab === 'x' ? `${k.nama_kriteria} · ${k.atribut}` : `${k.atribut} · bobot ${Number(k.bobot).toFixed(2)}`}</small>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(tab === 'x' ? data.matriks_x : data.matriks_r).map((row, index) => (
                      <tr key={row.id}>
                        <td>
                          <div className="name-cell">
                            <span className="name-cell__avatar">A{index + 1}</span>
                            <div>
                              <span className="strong">{row.nama_pemohon}</span>
                              <small>{row.nik_atau_perkara}</small>
                            </div>
                          </div>
                        </td>
                        {kriteria.map((k) => (
                          <td key={k.kode} className="num">
                            {tab === 'x'
                              ? formatNilai(k.kode, row.nilai[k.kode])
                              : Number(row.nilai[k.kode]).toFixed(4)}
                          </td>
                        ))}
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
              <span className="legend">Pembulatan hanya untuk tampilan.</span>
            </div>
          </section>
        </>
      )}

      {!data && !loading && !alert && (
        <div className="empty-state"><FaCalculator /><h3>Tidak ada data</h3></div>
      )}

      {detail && (() => {
        const waHref = whatsappPemohonUrl(
          detail.item.nomor_hp,
          detail.item.nama_pemohon,
          detail.item.label
        );
        return (
          <Modal
            title={`Detail Perhitungan — ${detail.item.nama_pemohon}`}
            onClose={() => setDetail(null)}
            wide
            footer={
              <>
                <button type="button" className="btn btn--outline" onClick={() => setDetail(null)}>
                  Tutup
                </button>
                {waHref && (
                  <a href={waHref} target="_blank" rel="noopener noreferrer" className="btn btn--wa">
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
                  <th>Atribut</th>
                  <th style={{ textAlign: 'right' }}>Bobot</th>
                  <th style={{ textAlign: 'right' }}>Nilai X</th>
                  <th style={{ textAlign: 'right' }}>Normalisasi R</th>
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
                      <td><span className={`badge badge--${k.atribut}`}>{k.atribut}</span></td>
                      <td className="num">{b.toFixed(2)}</td>
                      <td className="num">{formatNilai(k.kode, detail.x[k.kode])}</td>
                      <td className="num">{r.toFixed(4)}</td>
                      <td className="num strong">{(b * r).toFixed(4)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="note-bar note-bar--ok" style={{ marginTop: '1rem', marginBottom: 0 }}>
            <FaBalanceScale />
            <span>
              Nilai preferensi V = <strong>{Number(detail.item.nilai_v).toFixed(4)}</strong> ·
              Rekomendasi: <strong>{detail.item.label}</strong>
            </span>
          </div>
          </Modal>
        );
      })()}
    </div>
  );
}

export default PerhitunganPage;
