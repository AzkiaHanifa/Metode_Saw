import { useEffect, useMemo, useState } from 'react';
import { FaSave, FaCheckCircle, FaExclamationCircle, FaInfoCircle } from 'react-icons/fa';
import { api, pesanError } from '../api';
import { API_URL } from '../config';

const KRITERIA_INTI = ['C1', 'C2', 'C3', 'C4', 'C5'];

function nilaiInti(kode, p) {
  switch (kode) {
    case 'C1': return Number(p.penghasilan) || 1;
    case 'C2': return Number(p.punya_kartu_bansos) ? 2 : 1;
    case 'C3': return Number(p.jumlah_tanggungan) || 1;
    case 'C4': return Number(p.nilai_skor_pekerjaan) || 1;
    case 'C5': return Number(p.dokumen_lengkap) ? 2 : 1;
    default: return null;
  }
}

function PenilaianPage() {
  const [kriteria, setKriteria] = useState([]);
  const [pemohon, setPemohon] = useState([]);
  const [nilai, setNilai] = useState({});
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);
  const [savingId, setSavingId] = useState(null);

  const load = async () => {
    try {
      setLoading(true);
      const res = await api.get(`${API_URL}/penilaian`);
      setKriteria(res.data.kriteria || []);
      setPemohon(res.data.pemohon || []);
      const map = {};
      (res.data.penilaian || []).forEach((row) => {
        map[row.pemohon_id] = { ...(map[row.pemohon_id] || {}), [row.kriteria_id]: row.nilai };
      });
      setNilai(map);
    } catch (err) {
      setAlert({ type: 'error', text: pesanError(err, 'Gagal memuat penilaian.') });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const tambahan = useMemo(
    () => kriteria.filter((k) => !KRITERIA_INTI.includes(k.kode)),
    [kriteria]
  );
  const inti = useMemo(
    () => kriteria.filter((k) => KRITERIA_INTI.includes(k.kode)),
    [kriteria]
  );

  const ubah = (pemohonId, kriteriaId, value) => {
    setNilai((prev) => ({
      ...prev,
      [pemohonId]: { ...(prev[pemohonId] || {}), [kriteriaId]: value },
    }));
  };

  const simpan = async (p) => {
    try {
      setSavingId(p.id);
      const items = tambahan.map((k) => ({
        kriteria_id: k.id,
        nilai: Number(nilai[p.id]?.[k.id] ?? 1),
      }));
      const res = await api.put(`${API_URL}/penilaian/${p.id}`, { nilai: items });
      setAlert({ type: 'success', text: `${p.nama_pemohon}: ${res.data.message}` });
    } catch (err) {
      setAlert({ type: 'error', text: pesanError(err, 'Gagal menyimpan penilaian.') });
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="page-head__eyebrow">Admin · Penilaian</span>
          <h1 style={{ fontSize: '1.5rem' }}>Manajemen Penilaian</h1>
          <p>
            Nilai C1–C5 dihitung otomatis dari data pemohon. Kolom tambahan diisi manual oleh admin.
          </p>
        </div>
      </div>

      {alert && (
        <div className={`alert alert--${alert.type}`}>
          {alert.type === 'success' ? <FaCheckCircle /> : <FaExclamationCircle />}
          <span>{alert.text}</span>
        </div>
      )}

      <div className="note-bar note-bar--ok">
        <FaInfoCircle />
        <span>
          Konversi tetap: kartu bansos dan SKTM true = 2, false = 1. Penghasilan 0 menjadi 1.
          Penilaian manual tidak mengubah nilai inti.
        </span>
      </div>

      <section className="card">
        <div className="card__head">
          <div>
            <h2 className="card__title">Matriks Penilaian</h2>
            <p className="card__desc">
              {inti.length} kriteria inti otomatis · {tambahan.length} kriteria tambahan manual
            </p>
          </div>
        </div>

        {loading ? (
          <div className="loading-box"><span className="spinner"></span> Memuat data...</div>
        ) : pemohon.length === 0 ? (
          <div className="empty-state">
            <h3>Belum ada pemohon</h3>
            <p>Input pemohon terlebih dahulu di halaman petugas.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Pemohon</th>
                  {inti.map((k) => (
                    <th key={k.id} style={{ textAlign: 'right' }} title={k.nama_kriteria}>
                      {k.kode}<small>{k.nama_kriteria}</small>
                    </th>
                  ))}
                  {tambahan.map((k) => (
                    <th key={k.id} style={{ textAlign: 'right' }} title={k.nama_kriteria}>
                      {k.kode}<small>{k.nama_kriteria}</small>
                    </th>
                  ))}
                  <th style={{ textAlign: 'right' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {pemohon.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <span className="strong">{p.nama_pemohon}</span>
                      <small style={{ display: 'block', color: 'var(--gray-500)' }}>{p.nik_atau_perkara}</small>
                    </td>
                    {inti.map((k) => (
                      <td key={k.id} className="num">{nilaiInti(k.kode, p)}</td>
                    ))}
                    {tambahan.map((k) => (
                      <td key={k.id} className="num">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={nilai[p.id]?.[k.id] ?? ''}
                          placeholder="1"
                          onChange={(e) => ubah(p.id, k.id, e.target.value)}
                          style={{
                            width: 90, padding: '6px 8px', textAlign: 'right',
                            border: '1.5px solid var(--gray-200)', borderRadius: 6,
                          }}
                          aria-label={`${k.kode} ${p.nama_pemohon}`}
                        />
                      </td>
                    ))}
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn btn--outline"
                          onClick={() => simpan(p)}
                          disabled={savingId === p.id || tambahan.length === 0}
                        >
                          <FaSave /> {savingId === p.id ? 'Menyimpan...' : 'Simpan'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default PenilaianPage;
