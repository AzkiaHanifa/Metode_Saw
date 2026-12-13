import { useEffect, useMemo, useState } from 'react';
import { FaSave, FaCheckCircle, FaExclamationCircle, FaInfoCircle } from 'react-icons/fa';
import { api, pesanError } from '../api';
import { API_URL } from '../config';

function BobotPage() {
  const [kriteria, setKriteria] = useState([]);
  const [draft, setDraft] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState(null);

  const load = async () => {
    try {
      setLoading(true);
      const res = await api.get(`${API_URL}/kriteria`);
      const rows = res.data.data || [];
      setKriteria(rows);
      setDraft(
        Object.fromEntries(
          rows.map((row) => [
            row.id,
            { bobot: Number(row.bobot).toFixed(2), aktif: Number(row.is_active) === 1 },
          ])
        )
      );
    } catch (err) {
      setAlert({ type: 'error', text: pesanError(err, 'Gagal memuat bobot kriteria.') });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const aktif = useMemo(
    () => kriteria.filter((row) => draft[row.id]?.aktif),
    [kriteria, draft]
  );

  const total = useMemo(
    () =>
      aktif.reduce((sum, row) => {
        const nilai = Number(draft[row.id]?.bobot);
        return sum + (Number.isFinite(nilai) ? nilai : 0);
      }, 0),
    [aktif, draft]
  );

  const adaBobotNol = aktif.some((row) => Number(draft[row.id]?.bobot) <= 0);
  const isValid = aktif.length > 0 && Math.abs(total - 1) <= 0.0001 && !adaBobotNol;

  const ubah = (id, patch) =>
    setDraft((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));

  const simpan = async (event) => {
    event.preventDefault();
    if (!isValid) return;
    try {
      setSaving(true);
      const res = await api.put(`${API_URL}/kriteria`, {
        kriteria: kriteria.map((row) => ({
          id: row.id,
          bobot: Number(draft[row.id]?.bobot) || 0,
          is_active: Boolean(draft[row.id]?.aktif),
        })),
      });
      setAlert({ type: 'success', text: res.data.message });
      await load();
    } catch (err) {
      setAlert({ type: 'error', text: pesanError(err, 'Gagal menyimpan bobot.') });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="page-head__eyebrow">SAW · Bobot</span>
          <h1 style={{ fontSize: '1.5rem' }}>Pengaturan Bobot Kriteria</h1>
          <p>Total bobot kriteria aktif wajib tepat 1.00 sebelum perhitungan dijalankan.</p>
        </div>
        <div className="legend">
          <span className="badge badge--cost">Cost: makin kecil makin baik</span>
          <span className="badge badge--benefit">Benefit: makin besar makin baik</span>
        </div>
      </div>

      {alert && (
        <div className={`alert alert--${alert.type}`}>
          {alert.type === 'success' ? <FaCheckCircle /> : <FaExclamationCircle />}
          <span>{alert.text}</span>
        </div>
      )}

      <form className="card" onSubmit={simpan}>
        <div className="card__head">
          <div>
            <h2 className="card__title"><FaInfoCircle /> Bobot &amp; Status Kriteria</h2>
            <p className="card__desc">
              Centang kriteria yang dipakai. Bobot dan status disimpan sekaligus dalam satu transaksi.
            </p>
          </div>
          <span className="badge badge--rank">{aktif.length} aktif</span>
        </div>

        {loading ? (
          <div className="loading-box"><span className="spinner"></span> Memuat data...</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ textAlign: 'center' }}>Aktif</th>
                  <th>Kode</th>
                  <th>Nama Kriteria</th>
                  <th>Atribut</th>
                  <th style={{ textAlign: 'right' }}>Bobot (0–1)</th>
                </tr>
              </thead>
              <tbody>
                {kriteria.map((row) => {
                  const nilai = draft[row.id] || { bobot: '0', aktif: false };
                  return (
                    <tr key={row.id}>
                      <td style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          checked={Boolean(nilai.aktif)}
                          onChange={(e) => ubah(row.id, { aktif: e.target.checked })}
                          aria-label={`Aktifkan ${row.kode}`}
                          style={{ width: 18, height: 18, accentColor: '#2e7d32' }}
                        />
                      </td>
                      <td className="cell-kode">{row.kode}</td>
                      <td className={nilai.aktif ? 'strong' : ''}>{row.nama_kriteria}</td>
                      <td><span className={`badge badge--${row.atribut}`}>{row.atribut}</span></td>
                      <td>
                        <div className="weight-input">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            max="1"
                            value={nilai.bobot}
                            onChange={(e) => ubah(row.id, { bobot: e.target.value })}
                            aria-label={`Bobot ${row.kode}`}
                          />
                          <span>{Math.round((Number(nilai.bobot) || 0) * 100)}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="card__footer">
          <div className="total-row">
            <span className={`total-badge ${isValid ? 'total-badge--ok' : 'total-badge--bad'}`}>
              Total aktif: {total.toFixed(2)} <small>/ 1.00</small>
            </span>
            <span className="legend">
              {isValid
                ? 'Bobot valid, siap disimpan.'
                : adaBobotNol
                  ? 'Kriteria aktif harus memiliki bobot lebih dari 0.'
                  : 'Total bobot kriteria aktif harus tepat 100%.'}
            </span>
          </div>
          <button type="submit" className="btn btn--primary" disabled={!isValid || saving || loading}>
            <FaSave /> {saving ? 'Menyimpan...' : 'Simpan Bobot'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default BobotPage;
