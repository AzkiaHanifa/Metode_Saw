import { useCallback, useEffect, useState } from 'react';
import {
  FaSearch,
  FaSyncAlt,
  FaEye,
  FaEdit,
  FaTrashAlt,
  FaSave,
  FaCheckCircle,
  FaExclamationCircle,
  FaImage,
  FaWhatsapp,
} from 'react-icons/fa';
import { api, pesanError } from '../api';
import { API_URL, fotoUrl, sktmUrl, rupiah, tanggal, tanggalWaktu, whatsappPemohonUrl } from '../config';
import Modal from './Modal';
import Toggle from '../components/Toggle';

const emptyEdit = {
  nama_pemohon: '',
  nik_atau_perkara: '',
  nomor_hp: '',
  penghasilan: '',
  jumlah_tanggungan: '0',
  id_pekerjaan: '',
  punya_kartu_bansos: false,
  dokumen_lengkap: false,
};

function PemohonAdminPage() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total_pages: 1, total: 0 });
  const [filters, setFilters] = useState({ q: '', verifikasi: '', dari: '', sampai: '', limit: 10 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);
  const [detail, setDetail] = useState(null);
  const [verifyDraft, setVerifyDraft] = useState({ punya_kartu_bansos: false, dokumen_lengkap: false });
  const [verifying, setVerifying] = useState(false);
  const [edit, setEdit] = useState(null);
  const [editForm, setEditForm] = useState(emptyEdit);
  const [fotoBaru, setFotoBaru] = useState(null);
  const [sktmBaru, setSktmBaru] = useState(null);
  const [pekerjaan, setPekerjaan] = useState([]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get(`${API_URL}/pemohon`, {
        params: { ...filters, page, limit: filters.limit },
      });
      setRows(res.data.data || []);
      setPagination(res.data.pagination);
    } catch (err) {
      setAlert({ type: 'error', text: pesanError(err, 'Gagal memuat data pemohon.') });
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api
      .get(`${API_URL}/pekerjaan`)
      .then((res) => setPekerjaan(res.data.data || []))
      .catch(() => {});
  }, []);

  const cari = (event) => {
    event.preventDefault();
    setPage(1);
    load();
  };

  const resetFilter = () => {
    setFilters({ q: '', verifikasi: '', dari: '', sampai: '', limit: 10 });
    setPage(1);
  };

  const bukaDetail = async (row) => {
    try {
      const res = await api.get(`${API_URL}/pemohon/${row.id}`);
      const d = res.data.data;
      setDetail(d);
      setVerifyDraft({
        punya_kartu_bansos: Boolean(Number(d.punya_kartu_bansos)),
        dokumen_lengkap: Boolean(Number(d.dokumen_lengkap)),
      });
    } catch (err) {
      setAlert({ type: 'error', text: pesanError(err, 'Gagal memuat detail.') });
    }
  };

  const simpanVerifikasi = async () => {
    if (!detail) return;
    try {
      setVerifying(true);
      const res = await api.patch(`${API_URL}/pemohon/${detail.id}/verifikasi`, verifyDraft);
      setDetail(res.data.data);
      setAlert({ type: 'success', text: res.data.message });
      load();
    } catch (err) {
      setAlert({ type: 'error', text: pesanError(err, 'Gagal memperbarui verifikasi.') });
    } finally {
      setVerifying(false);
    }
  };

  const bukaEdit = (row) => {
    setEdit(row);
    setFotoBaru(null);
    setSktmBaru(null);
    setEditForm({
      nama_pemohon: row.nama_pemohon,
      nik_atau_perkara: row.nik_atau_perkara,
      nomor_hp: row.nomor_hp || '',
      penghasilan: String(row.penghasilan),
      jumlah_tanggungan: String(row.jumlah_tanggungan),
      id_pekerjaan: String(row.id_pekerjaan),
      punya_kartu_bansos: Boolean(Number(row.punya_kartu_bansos)),
      dokumen_lengkap: Boolean(Number(row.dokumen_lengkap)),
    });
  };

  const simpanEdit = async (event) => {
    event.preventDefault();
    try {
      setSaving(true);
      const body = new FormData();
      Object.entries(editForm).forEach(([key, value]) => body.append(key, String(value)));
      if (fotoBaru) body.append('foto_kartu', fotoBaru);
      if (sktmBaru) body.append('foto_sktm', sktmBaru);
      const res = await api.put(`${API_URL}/pemohon/${edit.id}`, body);
      setAlert({ type: 'success', text: res.data.message });
      setEdit(null);
      setDetail(null);
      load();
    } catch (err) {
      setAlert({ type: 'error', text: pesanError(err, 'Gagal menyimpan perubahan.') });
    } finally {
      setSaving(false);
    }
  };

  const hapus = async (row) => {
    const yakin = window.confirm(
      `Hapus data pemohon "${row.nama_pemohon}"? Snapshot perhitungan lama tetap tersimpan.`
    );
    if (!yakin) return;
    try {
      const res = await api.delete(`${API_URL}/pemohon/${row.id}`);
      setAlert({ type: 'success', text: res.data.message });
      setDetail(null);
      load();
    } catch (err) {
      setAlert({ type: 'error', text: pesanError(err, 'Gagal menghapus data.') });
    }
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="page-head__eyebrow">Admin · Pemohon</span>
          <h1 style={{ fontSize: '1.5rem' }}>Manajemen Data Pemohon</h1>
          <p>Cari, periksa, ubah, atau hapus data pemohon prodeo beserta dokumennya.</p>
        </div>
        <button type="button" className="btn btn--outline" onClick={load} disabled={loading}>
          <FaSyncAlt /> Muat Ulang
        </button>
      </div>

      {alert && (
        <div className={`alert alert--${alert.type}`}>
          {alert.type === 'success' ? <FaCheckCircle /> : <FaExclamationCircle />}
          <span>{alert.text}</span>
        </div>
      )}

      <section className="card">
        <form className="filter-bar" onSubmit={cari}>
          <input
            className="filter-search"
            type="search"
            placeholder="Cari nama, NIK, nomor perkara, atau nomor HP..."
            value={filters.q}
            onChange={(e) => setFilters((p) => ({ ...p, q: e.target.value }))}
          />
          <select
            value={filters.verifikasi}
            onChange={(e) => { setPage(1); setFilters((p) => ({ ...p, verifikasi: e.target.value })); }}
            aria-label="Filter verifikasi"
          >
            <option value="">Semua verifikasi</option>
            <option value="lengkap">Lengkap (kartu + SKTM)</option>
            <option value="belum">Belum lengkap</option>
            <option value="kartu">Kartu valid</option>
            <option value="sktm">SKTM lengkap</option>
          </select>
          <input
            type="date"
            value={filters.dari}
            onChange={(e) => setFilters((p) => ({ ...p, dari: e.target.value }))}
            aria-label="Dari tanggal"
          />
          <input
            type="date"
            value={filters.sampai}
            onChange={(e) => setFilters((p) => ({ ...p, sampai: e.target.value }))}
            aria-label="Sampai tanggal"
          />
          <button type="submit" className="btn btn--primary"><FaSearch /> Cari</button>
          <button type="button" className="btn btn--outline" onClick={resetFilter}>Reset</button>
        </form>

        {loading ? (
          <div className="loading-box"><span className="spinner"></span> Memuat data...</div>
        ) : rows.length === 0 ? (
          <div className="empty-state">
            <FaSearch />
            <h3>Tidak ada data</h3>
            <p>Ubah kata kunci atau filter pencarian.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Nama Pemohon</th>
                  <th>NIK / Perkara</th>
                  <th>Nomor HP</th>
                  <th style={{ textAlign: 'right' }}>Penghasilan</th>
                  <th style={{ textAlign: 'center' }}>Tanggungan</th>
                  <th>Pekerjaan</th>
                  <th style={{ textAlign: 'center' }}>Kartu</th>
                  <th style={{ textAlign: 'center' }}>SKTM</th>
                  <th>Tanggal Input</th>
                  <th style={{ textAlign: 'right' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={row.id}>
                    <td>{(pagination.page - 1) * pagination.limit + index + 1}</td>
                    <td className="strong">{row.nama_pemohon}</td>
                    <td>{row.nik_atau_perkara}</td>
                    <td>
                      {row.nomor_hp ? (
                        <a
                          href={whatsappPemohonUrl(row.nomor_hp, row.nama_pemohon)}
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
                    <td className="num">{rupiah(row.penghasilan)}</td>
                    <td style={{ textAlign: 'center' }}>{row.jumlah_tanggungan}</td>
                    <td>{row.nama_pekerjaan}</td>
                    <td style={{ textAlign: 'center' }}>
                      <span className={`badge ${row.punya_kartu_bansos ? 'badge--high' : 'badge--low'}`}>
                        {row.punya_kartu_bansos ? 'Valid' : 'Tidak'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <span className={`badge ${row.dokumen_lengkap ? 'badge--high' : 'badge--low'}`}>
                        {row.dokumen_lengkap ? 'Lengkap' : 'Belum'}
                      </span>
                    </td>
                    <td>{tanggal(row.created_at)}</td>
                    <td>
                      <div className="row-actions" style={{ gap: 6 }}>
                        <button type="button" className="btn btn--outline" onClick={() => bukaDetail(row)}>
                          <FaEye /> Detail
                        </button>
                        <button type="button" className="btn btn--outline" onClick={() => bukaEdit(row)}>
                          <FaEdit /> Edit
                        </button>
                        <button type="button" className="btn btn--danger" onClick={() => hapus(row)}>
                          <FaTrashAlt /> Hapus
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
          <span>
            Halaman {pagination.page} dari {pagination.total_pages} · {pagination.total} data
          </span>
          <div className="pagination__buttons">
            <button
              type="button"
              className="btn btn--outline"
              disabled={pagination.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Sebelumnya
            </button>
            <button
              type="button"
              className="btn btn--outline"
              disabled={pagination.page >= pagination.total_pages}
              onClick={() => setPage((p) => p + 1)}
            >
              Berikutnya
            </button>
          </div>
        </div>
      </section>

      {detail && (
        <Modal
          title={`Detail Pemohon — ${detail.nama_pemohon}`}
          onClose={() => setDetail(null)}
          footer={
            <>
              <button type="button" className="btn btn--outline" onClick={() => setDetail(null)}>Tutup</button>
              <button type="button" className="btn btn--primary" onClick={() => bukaEdit(detail)}>
                <FaEdit /> Edit Data
              </button>
            </>
          }
        >
          <div className="detail-grid">
            <div className="detail-grid__item"><span>Nama</span><strong>{detail.nama_pemohon}</strong></div>
            <div className="detail-grid__item"><span>NIK</span><strong>{detail.nik_atau_perkara}</strong></div>
            <div className="detail-grid__item">
              <span>Nomor HP (Klik untuk WhatsApp)</span>
              {detail.nomor_hp ? (
                <div style={{ marginTop: 4 }}>
                  <a
                    href={whatsappPemohonUrl(detail.nomor_hp, detail.nama_pemohon)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="wa-link"
                  >
                    <FaWhatsapp /> {detail.nomor_hp}
                  </a>
                </div>
              ) : (
                <strong>-</strong>
              )}
            </div>
            <div className="detail-grid__item"><span>Penghasilan / Bulan</span><strong>{rupiah(detail.penghasilan)}</strong></div>
            <div className="detail-grid__item"><span>Jumlah Tanggungan</span><strong>{detail.jumlah_tanggungan} orang</strong></div>
            <div className="detail-grid__item"><span>Status Pekerjaan</span><strong>{detail.nama_pekerjaan}</strong></div>
            <div className="detail-grid__item"><span>Verifikasi Kartu</span><strong>{detail.punya_kartu_bansos ? 'Valid' : 'Belum Diverifikasi'}</strong></div>
            <div className="detail-grid__item"><span>Dokumen SKTM</span><strong>{detail.dokumen_lengkap ? 'Lengkap & Sah' : 'Belum Diverifikasi'}</strong></div>
            <div className="detail-grid__item"><span>Tanggal Input</span><strong>{tanggalWaktu(detail.created_at)}</strong></div>
            <div className="detail-grid__item"><span>Terakhir Diubah</span><strong>{tanggalWaktu(detail.updated_at)}</strong></div>
          </div>

          <div className="detail-attachments">
            <figure className="detail-foto">
              {detail.foto_kartu_path ? (
                <>
                  <img src={fotoUrl(detail.id)} alt={`Kartu bantuan sosial ${detail.nama_pemohon}`} />
                  <figcaption><FaImage /> Lampiran Kartu Bantuan Sosial (privat).</figcaption>
                </>
              ) : (
                <figcaption><FaImage /> Tidak ada lampiran kartu bantuan sosial.</figcaption>
              )}
            </figure>

            <figure className="detail-foto">
              {detail.foto_sktm_path ? (
                <>
                  <img src={sktmUrl(detail.id)} alt={`Dokumen SKTM ${detail.nama_pemohon}`} />
                  <figcaption><FaImage /> Lampiran Dokumen SKTM (privat).</figcaption>
                </>
              ) : (
                <figcaption><FaImage /> Tidak ada lampiran dokumen SKTM.</figcaption>
              )}
            </figure>
          </div>

          <div className="detail-verify">
            <div className="detail-verify__head">
              <strong>Verifikasi Petugas / Admin</strong>
              <button
                type="button"
                className="btn btn--primary"
                onClick={simpanVerifikasi}
                disabled={verifying}
              >
                <FaCheckCircle /> {verifying ? 'Menyimpan...' : 'Simpan Verifikasi'}
              </button>
            </div>
            <div className="switch-row">
              <div className="switch-row__text">
                <strong>Kartu Bantuan Sosial</strong>
                <span>Periksa lampiran kartu lalu ubah status jika valid.</span>
              </div>
              <Toggle
                checked={verifyDraft.punya_kartu_bansos}
                onChange={(val) => setVerifyDraft((p) => ({ ...p, punya_kartu_bansos: val }))}
                onLabel="Valid"
                offLabel="Belum Valid"
                label="Verifikasi kartu bantuan sosial"
              />
            </div>
            <div className="switch-row">
              <div className="switch-row__text">
                <strong>Dokumen SKTM</strong>
                <span>Periksa lampiran SKTM lalu ubah status jika lengkap &amp; sah.</span>
              </div>
              <Toggle
                checked={verifyDraft.dokumen_lengkap}
                onChange={(val) => setVerifyDraft((p) => ({ ...p, dokumen_lengkap: val }))}
                onLabel="Lengkap & Sah"
                offLabel="Belum Lengkap"
                label="Verifikasi kelengkapan SKTM"
              />
            </div>
          </div>
        </Modal>
      )}

      {edit && (
        <Modal title={`Edit Pemohon — ${edit.nama_pemohon}`} onClose={() => setEdit(null)}>
          <form onSubmit={simpanEdit} className="form-grid">
            <div className="field">
              <label htmlFor="e-nama">Nama Pemohon</label>
              <input
                id="e-nama"
                value={editForm.nama_pemohon}
                maxLength="100"
                onChange={(e) => setEditForm((p) => ({ ...p, nama_pemohon: e.target.value }))}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="e-nik">NIK (16 Digit)</label>
              <input
                id="e-nik"
                inputMode="numeric"
                minLength={16}
                maxLength={16}
                pattern="\d{16}"
                value={editForm.nik_atau_perkara}
                onChange={(e) =>
                  setEditForm((p) => ({
                    ...p,
                    nik_atau_perkara: e.target.value.replace(/\D/g, '').slice(0, 16),
                  }))
                }
                required
              />
            </div>
            <div className="field">
              <label htmlFor="e-hp">Nomor HP (10–13 Digit)</label>
              <input
                id="e-hp"
                type="tel"
                minLength={10}
                maxLength={16}
                value={editForm.nomor_hp}
                onChange={(e) => setEditForm((p) => ({ ...p, nomor_hp: e.target.value }))}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="e-penghasilan">Penghasilan (Rupiah)</label>
              <input
                id="e-penghasilan"
                type="number"
                min="0"
                step="10000"
                value={editForm.penghasilan}
                onChange={(e) => setEditForm((p) => ({ ...p, penghasilan: e.target.value }))}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="e-tanggungan">Jumlah Tanggungan</label>
              <input
                id="e-tanggungan"
                type="number"
                min="0"
                value={editForm.jumlah_tanggungan}
                onChange={(e) => setEditForm((p) => ({ ...p, jumlah_tanggungan: e.target.value }))}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="e-pekerjaan">Status Pekerjaan</label>
              <select
                id="e-pekerjaan"
                value={editForm.id_pekerjaan}
                onChange={(e) => setEditForm((p) => ({ ...p, id_pekerjaan: e.target.value }))}
                required
              >
                <option value="">— Pilih —</option>
                {pekerjaan.map((item) => (
                  <option key={item.id} value={item.id}>{item.nama_pekerjaan}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="e-kartu">
                <input
                  id="e-kartu"
                  type="checkbox"
                  style={{ width: 'auto', marginRight: 8 }}
                  checked={editForm.punya_kartu_bansos}
                  onChange={(e) => setEditForm((p) => ({ ...p, punya_kartu_bansos: e.target.checked }))}
                />
                Kartu bantuan sosial valid
              </label>
            </div>
            <div className="field">
              <label htmlFor="e-sktm">
                <input
                  id="e-sktm"
                  type="checkbox"
                  style={{ width: 'auto', marginRight: 8 }}
                  checked={editForm.dokumen_lengkap}
                  onChange={(e) => setEditForm((p) => ({ ...p, dokumen_lengkap: e.target.checked }))}
                />
                Dokumen SKTM lengkap
              </label>
            </div>
            <div className="field">
              <label htmlFor="e-foto">Ganti Foto Kartu Bansos (opsional)</label>
              <input
                id="e-foto"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setFotoBaru(e.target.files?.[0] || null)}
              />
              <span className="hint">Kosongkan bila tidak diubah. Maksimal 2 MB.</span>
            </div>
            <div className="field">
              <label htmlFor="e-foto-sktm">Ganti Foto Dokumen SKTM (opsional)</label>
              <input
                id="e-foto-sktm"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setSktmBaru(e.target.files?.[0] || null)}
              />
              <span className="hint">Kosongkan bila tidak diubah. Maksimal 2 MB.</span>
            </div>
            <div className="field field--full" style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn--outline" onClick={() => setEdit(null)}>Batal</button>
              <button type="submit" className="btn btn--primary" disabled={saving}>
                <FaSave /> {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default PemohonAdminPage;
