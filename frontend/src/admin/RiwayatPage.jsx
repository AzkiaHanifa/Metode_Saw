import { useCallback, useEffect, useState } from 'react';
import { FaHistory, FaClipboardList, FaSyncAlt, FaEye, FaCheckCircle, FaExclamationCircle, FaWhatsapp } from 'react-icons/fa';
import { api, pesanError } from '../api';
import { API_URL, tanggalWaktu, whatsappPemohonUrl } from '../config';
import Modal from './Modal';

function RiwayatPage() {
  const [tab, setTab] = useState('perhitungan');
  const [snapshots, setSnapshots] = useState([]);
  const [snapPagination, setSnapPagination] = useState({ page: 1, total_pages: 1, total: 0 });
  const [snapPage, setSnapPage] = useState(1);
  const [audit, setAudit] = useState([]);
  const [auditPagination, setAuditPagination] = useState({ page: 1, total_pages: 1, total: 0 });
  const [auditPage, setAuditPage] = useState(1);
  const [entitas, setEntitas] = useState('');
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);
  const [detail, setDetail] = useState(null);

  const loadSnapshots = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get(`${API_URL}/perhitungan`, { params: { page: snapPage, limit: 10 } });
      setSnapshots(res.data.data || []);
      setSnapPagination(res.data.pagination);
    } catch (err) {
      setAlert({ type: 'error', text: pesanError(err, 'Gagal memuat riwayat perhitungan.') });
    } finally {
      setLoading(false);
    }
  }, [snapPage]);

  const loadAudit = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get(`${API_URL}/audit-log`, {
        params: { page: auditPage, limit: 20, entitas: entitas || undefined },
      });
      setAudit(res.data.data || []);
      setAuditPagination(res.data.pagination);
    } catch (err) {
      setAlert({ type: 'error', text: pesanError(err, 'Gagal memuat audit log.') });
    } finally {
      setLoading(false);
    }
  }, [auditPage, entitas]);

  useEffect(() => {
    if (tab === 'perhitungan') loadSnapshots();
    else loadAudit();
  }, [tab, loadSnapshots, loadAudit]);

  const bukaDetail = async (row) => {
    try {
      const res = await api.get(`${API_URL}/perhitungan/${row.id}`);
      setDetail(res.data.data);
    } catch (err) {
      setAlert({ type: 'error', text: pesanError(err, 'Gagal memuat detail snapshot.') });
    }
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="page-head__eyebrow">Admin · Riwayat</span>
          <h1 style={{ fontSize: '1.5rem' }}>Riwayat &amp; Audit Log</h1>
          <p>Snapshot perhitungan tidak berubah saat bobot atau data pemohon berubah.</p>
        </div>
        <button
          type="button"
          className="btn btn--outline"
          onClick={() => (tab === 'perhitungan' ? loadSnapshots() : loadAudit())}
          disabled={loading}
        >
          <FaSyncAlt /> Muat Ulang
        </button>
      </div>

      {alert && (
        <div className={`alert alert--${alert.type}`}>
          {alert.type === 'success' ? <FaCheckCircle /> : <FaExclamationCircle />}
          <span>{alert.text}</span>
        </div>
      )}

      <div className="tabs" style={{ display: 'inline-flex', marginBottom: '1rem' }}>
        <button
          type="button"
          className={`tab${tab === 'perhitungan' ? ' tab--active' : ''}`}
          onClick={() => setTab('perhitungan')}
        >
          <FaClipboardList /> Snapshot Perhitungan
        </button>
        <button
          type="button"
          className={`tab${tab === 'audit' ? ' tab--active' : ''}`}
          onClick={() => setTab('audit')}
        >
          <FaHistory /> Audit Log
        </button>
      </div>

      {tab === 'perhitungan' ? (
        <section className="card">
          <div className="card__head">
            <div>
              <h2 className="card__title">Snapshot Perhitungan SAW</h2>
              <p className="card__desc">Kriteria, bobot, dan nilai disimpan saat tombol simpan ditekan.</p>
            </div>
            <span className="badge badge--rank">{snapPagination.total} snapshot</span>
          </div>

          {loading ? (
            <div className="loading-box"><span className="spinner"></span> Memuat...</div>
          ) : snapshots.length === 0 ? (
            <div className="empty-state">
              <FaClipboardList />
              <h3>Belum ada snapshot</h3>
              <p>Jalankan perhitungan dan tekan Simpan Hasil.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Waktu</th>
                    <th>Dihitung Oleh</th>
                    <th style={{ textAlign: 'right' }}>Total Bobot</th>
                    <th style={{ textAlign: 'center' }}>Pemohon</th>
                    <th style={{ textAlign: 'center' }}>Kriteria</th>
                    <th>Sangat / Layak / Kurang</th>
                    <th>Keterangan</th>
                    <th style={{ textAlign: 'right' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshots.map((row) => (
                    <tr key={row.id}>
                      <td>{tanggalWaktu(row.waktu)}</td>
                      <td>{row.nama_penghitung || '-'}</td>
                      <td className="num">{Number(row.total_bobot).toFixed(2)}</td>
                      <td style={{ textAlign: 'center' }}>{row.jumlah_pemohon}</td>
                      <td style={{ textAlign: 'center' }}>{row.jumlah_kriteria}</td>
                      <td>
                        <span className="badge badge--high">{row.jumlah_sangat_layak}</span>{' '}
                        <span className="badge badge--mid">{row.jumlah_layak}</span>{' '}
                        <span className="badge badge--low">{row.jumlah_kurang_layak}</span>
                      </td>
                      <td>{row.keterangan || '-'}</td>
                      <td>
                        <div className="row-actions">
                          <button type="button" className="btn btn--outline" onClick={() => bukaDetail(row)}>
                            <FaEye /> Lihat
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="pagination">
            <span>Halaman {snapPagination.page} dari {snapPagination.total_pages}</span>
            <div className="pagination__buttons">
              <button type="button" className="btn btn--outline" disabled={snapPage <= 1} onClick={() => setSnapPage((p) => p - 1)}>Sebelumnya</button>
              <button type="button" className="btn btn--outline" disabled={snapPage >= snapPagination.total_pages} onClick={() => setSnapPage((p) => p + 1)}>Berikutnya</button>
            </div>
          </div>
        </section>
      ) : (
        <section className="card">
          <div className="card__head">
            <div>
              <h2 className="card__title">Audit Log</h2>
              <p className="card__desc">Catatan perubahan, login, dan perhitungan. Tidak dapat diubah dari aplikasi.</p>
            </div>
            <select
              value={entitas}
              onChange={(e) => { setAuditPage(1); setEntitas(e.target.value); }}
              aria-label="Filter entitas"
              style={{ padding: '8px 11px', borderRadius: 6, border: '1.5px solid var(--gray-200)' }}
            >
              <option value="">Semua entitas</option>
              <option value="pemohon">Pemohon</option>
              <option value="kriteria">Kriteria</option>
              <option value="penilaian">Penilaian</option>
              <option value="perhitungan">Perhitungan</option>
              <option value="auth">Autentikasi</option>
              <option value="app_user">Akun</option>
            </select>
          </div>

          {loading ? (
            <div className="loading-box"><span className="spinner"></span> Memuat...</div>
          ) : audit.length === 0 ? (
            <div className="empty-state"><FaHistory /><h3>Belum ada log</h3></div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Waktu</th>
                    <th>Pengguna</th>
                    <th>Aksi</th>
                    <th>Entitas</th>
                    <th>Detail</th>
                    <th>IP</th>
                  </tr>
                </thead>
                <tbody>
                  {audit.map((row) => (
                    <tr key={row.id}>
                      <td>{tanggalWaktu(row.created_at)}</td>
                      <td>
                        <span className="strong">{row.username || 'system'}</span>
                        <small style={{ display: 'block', color: 'var(--gray-500)' }}>{row.role || '-'}</small>
                      </td>
                      <td><span className="badge badge--rank">{row.aksi.replaceAll('_', ' ')}</span></td>
                      <td>{row.entitas}{row.entitas_id ? ` #${row.entitas_id}` : ''}</td>
                      <td style={{ maxWidth: 320 }}>
                        <code style={{ fontSize: '0.7rem', color: 'var(--gray-500)', wordBreak: 'break-all' }}>
                          {row.detail || '-'}
                        </code>
                      </td>
                      <td>{row.ip_address || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="pagination">
            <span>Halaman {auditPagination.page} dari {auditPagination.total_pages} · {auditPagination.total} log</span>
            <div className="pagination__buttons">
              <button type="button" className="btn btn--outline" disabled={auditPage <= 1} onClick={() => setAuditPage((p) => p - 1)}>Sebelumnya</button>
              <button type="button" className="btn btn--outline" disabled={auditPage >= auditPagination.total_pages} onClick={() => setAuditPage((p) => p + 1)}>Berikutnya</button>
            </div>
          </div>
        </section>
      )}

      {detail && (
        <Modal title={`Snapshot #${detail.id} — ${tanggalWaktu(detail.waktu)}`} onClose={() => setDetail(null)} wide>
          <div className="detail-grid" style={{ marginBottom: '1rem' }}>
            <div className="detail-grid__item"><span>Dihitung Oleh</span><strong>{detail.nama_penghitung || '-'}</strong></div>
            <div className="detail-grid__item"><span>Total Bobot</span><strong>{Number(detail.total_bobot).toFixed(4)}</strong></div>
            <div className="detail-grid__item"><span>Jumlah Pemohon</span><strong>{detail.jumlah_pemohon}</strong></div>
            <div className="detail-grid__item"><span>Jumlah Kriteria</span><strong>{detail.jumlah_kriteria}</strong></div>
          </div>

          <h3 className="card__title" style={{ marginBottom: '0.5rem' }}>Kriteria &amp; Bobot Saat Itu</h3>
          <div className="table-wrap" style={{ marginBottom: '1rem' }}>
            <table className="data-table">
              <thead>
                <tr><th>Kode</th><th>Nama</th><th>Atribut</th><th style={{ textAlign: 'right' }}>Bobot</th></tr>
              </thead>
              <tbody>
                {(detail.snapshot_kriteria || []).map((k) => (
                  <tr key={k.kode}>
                    <td className="cell-kode">{k.kode}</td>
                    <td>{k.nama_kriteria}</td>
                    <td>{k.atribut}</td>
                    <td className="num">{Number(k.bobot).toFixed(4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3 className="card__title" style={{ marginBottom: '0.5rem' }}>Perangkingan Tersimpan</h3>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ textAlign: 'center' }}>Rank</th>
                  <th>Nama</th>
                  <th>NIK / Perkara</th>
                  <th>Nomor HP</th>
                  <th style={{ textAlign: 'right' }}>Nilai V</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {detail.detail.map((row) => (
                  <tr key={row.id}>
                    <td style={{ textAlign: 'center' }}>#{row.peringkat}</td>
                    <td className="strong">{row.nama_pemohon}</td>
                    <td>{row.nik_atau_perkara}</td>
                    <td>
                      {row.nomor_hp ? (
                        <a
                          href={whatsappPemohonUrl(row.nomor_hp, row.nama_pemohon, row.label)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="wa-link"
                          title={`Chat WhatsApp ${row.nama_pemohon}`}
                        >
                          <FaWhatsapp /> {row.nomor_hp}
                        </a>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="num">{Number(row.nilai_v).toFixed(4)}</td>
                    <td>
                      <span className={`badge ${row.label === 'Sangat Layak' ? 'badge--high' : row.label === 'Layak' ? 'badge--mid' : 'badge--low'}`}>
                        {row.label}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default RiwayatPage;
