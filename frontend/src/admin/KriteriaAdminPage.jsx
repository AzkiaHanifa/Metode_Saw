import { useEffect, useState } from 'react';
import {
  FaPlus,
  FaEdit,
  FaTrashAlt,
  FaSave,
  FaCheckCircle,
  FaExclamationCircle,
  FaLock,
} from 'react-icons/fa';
import { api, pesanError } from '../api';
import { API_URL } from '../config';
import Modal from './Modal';

const KRITERIA_INTI = ['C1', 'C2', 'C3', 'C4', 'C5'];
const formKosong = { kode: '', nama_kriteria: '', atribut: 'benefit' };

function KriteriaAdminPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState(formKosong);
  const [saving, setSaving] = useState(false);
  const [baru, setBaru] = useState(formKosong);
  const [showBaru, setShowBaru] = useState(false);

  const load = async () => {
    try {
      setLoading(true);
      const res = await api.get(`${API_URL}/kriteria`);
      setRows(res.data.data || []);
    } catch (err) {
      setAlert({ type: 'error', text: pesanError(err, 'Gagal memuat kriteria.') });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const totalAktif = rows
    .filter((row) => Number(row.is_active) === 1)
    .reduce((sum, row) => sum + Number(row.bobot), 0);

  const bukaEdit = (row) => {
    setEditing(row);
    setEditForm({
      kode: row.kode,
      nama_kriteria: row.nama_kriteria,
      atribut: row.atribut,
      is_active: Number(row.is_active) === 1,
    });
  };

  const simpanEdit = async (event) => {
    event.preventDefault();
    try {
      setSaving(true);
      const res = await api.put(`${API_URL}/kriteria/${editing.id}`, {
        kode: editForm.kode,
        nama_kriteria: editForm.nama_kriteria,
        atribut: editForm.atribut,
        is_active: editForm.is_active,
      });
      setRows(res.data.data || []);
      setEditing(null);
      setAlert({ type: 'success', text: res.data.message });
    } catch (err) {
      setAlert({ type: 'error', text: pesanError(err, 'Gagal menyimpan kriteria.') });
    } finally {
      setSaving(false);
    }
  };

  const tambah = async (event) => {
    event.preventDefault();
    try {
      setSaving(true);
      const res = await api.post(`${API_URL}/kriteria`, baru);
      setRows(res.data.data || []);
      setBaru(formKosong);
      setShowBaru(false);
      setAlert({ type: 'success', text: res.data.message });
    } catch (err) {
      setAlert({ type: 'error', text: pesanError(err, 'Gagal menambah kriteria.') });
    } finally {
      setSaving(false);
    }
  };

  const hapus = async (row) => {
    if (!window.confirm(`Hapus kriteria ${row.kode} — ${row.nama_kriteria}?`)) return;
    try {
      const res = await api.delete(`${API_URL}/kriteria/${row.id}`);
      setRows(res.data.data || []);
      setAlert({ type: 'success', text: res.data.message });
    } catch (err) {
      setAlert({ type: 'error', text: pesanError(err, 'Gagal menghapus kriteria.') });
    }
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="page-head__eyebrow">Admin · Kriteria</span>
          <h1 style={{ fontSize: '1.5rem' }}>Manajemen Kriteria</h1>
          <p>
            Kelola nama, kode, atribut, dan status kriteria. Bobot diatur di menu Bobot Kriteria.
          </p>
        </div>
        <button type="button" className="btn btn--primary" onClick={() => setShowBaru(true)}>
          <FaPlus /> Tambah Kriteria
        </button>
      </div>

      {alert && (
        <div className={`alert alert--${alert.type}`}>
          {alert.type === 'success' ? <FaCheckCircle /> : <FaExclamationCircle />}
          <span>{alert.text}</span>
        </div>
      )}

      <div className="note-bar">
        <FaLock />
        <span>
          Kriteria inti C1–C5 terhubung langsung ke data pemohon. Total bobot aktif saat ini:{' '}
          <strong>{totalAktif.toFixed(2)}</strong>. Setiap perubahan status harus menjaga total 1.00.
        </span>
      </div>

      <section className="card">
        <div className="card__head">
          <div>
            <h2 className="card__title">Daftar Kriteria</h2>
            <p className="card__desc">Kriteria nonaktif tidak dipakai dalam perhitungan SAW.</p>
          </div>
          <span className="badge badge--rank">{rows.length} kriteria</span>
        </div>

        {loading ? (
          <div className="loading-box"><span className="spinner"></span> Memuat data...</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Nama Kriteria</th>
                  <th>Atribut</th>
                  <th style={{ textAlign: 'right' }}>Bobot</th>
                  <th style={{ textAlign: 'center' }}>Status</th>
                  <th style={{ textAlign: 'right' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td className="cell-kode">{row.kode}</td>
                    <td className="strong">{row.nama_kriteria}</td>
                    <td><span className={`badge badge--${row.atribut}`}>{row.atribut}</span></td>
                    <td className="num">{Number(row.bobot).toFixed(2)}</td>
                    <td style={{ textAlign: 'center' }}>
                      <span className={`badge ${Number(row.is_active) === 1 ? 'badge--high' : 'badge--low'}`}>
                        {Number(row.is_active) === 1 ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions" style={{ gap: 6 }}>
                        <button type="button" className="btn btn--outline" onClick={() => bukaEdit(row)}>
                          <FaEdit /> Ubah
                        </button>
                        {!KRITERIA_INTI.includes(row.kode) && (
                          <button type="button" className="btn btn--danger" onClick={() => hapus(row)}>
                            <FaTrashAlt /> Hapus
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editing && (
        <Modal title={`Ubah Kriteria ${editing.kode}`} onClose={() => setEditing(null)}>
          <form onSubmit={simpanEdit} className="form-grid">
            <div className="field">
              <label htmlFor="edit-kode">Kode</label>
              <input
                id="edit-kode"
                value={editForm.kode}
                maxLength="10"
                onChange={(e) => setEditForm((p) => ({ ...p, kode: e.target.value.toUpperCase() }))}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="edit-atribut">Atribut</label>
              <select
                id="edit-atribut"
                value={editForm.atribut}
                onChange={(e) => setEditForm((p) => ({ ...p, atribut: e.target.value }))}
              >
                <option value="benefit">Benefit</option>
                <option value="cost">Cost</option>
              </select>
            </div>
            <div className="field field--full">
              <label htmlFor="edit-nama">Nama Kriteria</label>
              <input
                id="edit-nama"
                value={editForm.nama_kriteria}
                maxLength="100"
                onChange={(e) => setEditForm((p) => ({ ...p, nama_kriteria: e.target.value }))}
                required
              />
            </div>
            <div className="field field--full">
              <span className="hint">
                Status aktif dan bobot diatur bersama di menu <strong>Bobot Kriteria</strong> agar
                total 1.00 tetap terjaga.
              </span>
            </div>
            <div className="field field--full" style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn--outline" onClick={() => setEditing(null)}>Batal</button>
              <button type="submit" className="btn btn--primary" disabled={saving}>
                <FaSave /> {saving ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showBaru && (
        <Modal title="Tambah Kriteria" onClose={() => setShowBaru(false)}>
          <form onSubmit={tambah} className="form-grid">
            <div className="field">
              <label htmlFor="baru-kode">Kode</label>
              <input
                id="baru-kode"
                value={baru.kode}
                maxLength="10"
                placeholder="C6"
                onChange={(e) => setBaru((p) => ({ ...p, kode: e.target.value.toUpperCase() }))}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="baru-atribut">Atribut</label>
              <select
                id="baru-atribut"
                value={baru.atribut}
                onChange={(e) => setBaru((p) => ({ ...p, atribut: e.target.value }))}
              >
                <option value="benefit">Benefit</option>
                <option value="cost">Cost</option>
              </select>
            </div>
            <div className="field field--full">
              <label htmlFor="baru-nama">Nama Kriteria</label>
              <input
                id="baru-nama"
                value={baru.nama_kriteria}
                maxLength="100"
                onChange={(e) => setBaru((p) => ({ ...p, nama_kriteria: e.target.value }))}
                required
              />
            </div>
            <div className="field field--full">
              <span className="hint">
                Kriteria baru dibuat nonaktif dengan bobot 0. Atur bobot dan nilai penilaiannya
                sebelum diaktifkan.
              </span>
            </div>
            <div className="field field--full" style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn--outline" onClick={() => setShowBaru(false)}>Batal</button>
              <button type="submit" className="btn btn--primary" disabled={saving}>
                <FaPlus /> Tambah
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default KriteriaAdminPage;
