import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  FaUserPlus,
  FaCheckCircle,
  FaExclamationCircle,
  FaInfoCircle,
  FaImage,
  FaSave,
  FaShieldAlt,
  FaHandHoldingHeart,
  FaFileAlt,
  FaTimes,
} from 'react-icons/fa';
import { api, pesanError, pastikanCsrf } from '../api';
import { API_URL } from '../config';
import './pages.css';

const emptyForm = {
  nama_pemohon: '',
  nik_atau_perkara: '',
  nomor_hp: '',
  penghasilan: '',
  jumlah_tanggungan: '0',
  id_pekerjaan: '',
};

const emptyErrors = {
  nama_pemohon: '',
  nik_atau_perkara: '',
  nomor_hp: '',
  id_pekerjaan: '',
};

const validNik = (nilai) => /^\d{16}$/.test(String(nilai || '').trim());

// Samakan aturan dengan backend: 08xxxxxxxxxx atau +628xxxxxxxxxx (10–13 digit).
const normalisasiHp = (raw) => {
  let nilai = String(raw || '').replace(/[\s\-().]/g, '');
  if (nilai.startsWith('+62')) nilai = `0${nilai.slice(3)}`;
  else if (nilai.startsWith('62')) nilai = `0${nilai.slice(2)}`;
  return nilai;
};
const validHp = (nilai) => /^08[1-9][0-9]{7,10}$/.test(nilai);

function PemohonPage() {
  const [pekerjaan, setPekerjaan] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState(emptyErrors);
  const [foto, setFoto] = useState(null);
  const [preview, setPreview] = useState('');
  const [sktm, setSktm] = useState(null);
  const [sktmPreview, setSktmPreview] = useState('');
  const [saving, setSaving] = useState(false);
  const [popup, setPopup] = useState(null);
  const fileRef = useRef(null);
  const sktmRef = useRef(null);

  useEffect(() => {
    let aktif = true;
    pastikanCsrf().catch(() => {});
    api
      .get(`${API_URL}/pekerjaan`)
      .then((res) => {
        if (aktif) setPekerjaan(res.data.data || []);
      })
      .catch(() => {
        if (aktif) {
          setPopup({
            type: 'error',
            title: 'Koneksi Bermasalah',
            message: 'Gagal memuat daftar status pekerjaan. Periksa koneksi ke server.',
          });
        }
      });
    return () => {
      aktif = false;
    };
  }, []);

  useEffect(() => {
    if (!popup) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') setPopup(null);
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [popup]);

  const updateField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const pilihLampiran = (event, setFile, setPreviewUrl, previewLama, label) => {
    const file = event.target.files?.[0];
    if (previewLama) URL.revokeObjectURL(previewLama);
    if (!file) {
      setFile(null);
      setPreviewUrl('');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setPopup({
        type: 'error',
        title: 'Lampiran Terlalu Besar',
        message: `Ukuran lampiran ${label} maksimal 2 MB.`,
      });
      event.target.value = '';
      setFile(null);
      setPreviewUrl('');
      return;
    }
    setFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const resetForm = () => {
    setForm(emptyForm);
    setErrors(emptyErrors);
    setFoto(null);
    setSktm(null);
    if (preview) URL.revokeObjectURL(preview);
    if (sktmPreview) URL.revokeObjectURL(sktmPreview);
    setPreview('');
    setSktmPreview('');
    if (fileRef.current) fileRef.current.value = '';
    if (sktmRef.current) sktmRef.current.value = '';
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const nextErrors = { ...emptyErrors };
    const masalah = [];
    const nama = form.nama_pemohon.trim();
    const nik = form.nik_atau_perkara.trim();
    const hpNorm = normalisasiHp(form.nomor_hp);

    if (!nama) {
      nextErrors.nama_pemohon = 'Nama pemohon wajib diisi.';
      masalah.push('Nama pemohon wajib diisi.');
    } else if (nama.length < 2) {
      nextErrors.nama_pemohon = 'Nama pemohon minimal 2 karakter.';
      masalah.push('Nama pemohon minimal 2 karakter.');
    }

    if (!nik) {
      nextErrors.nik_atau_perkara = 'NIK wajib diisi.';
      masalah.push('NIK wajib diisi.');
    } else if (!validNik(nik)) {
      nextErrors.nik_atau_perkara = 'NIK wajib tepat 16 digit angka (tidak boleh kurang atau lebih).';
      masalah.push('NIK wajib tepat 16 digit angka.');
    }

    if (!form.nomor_hp.trim()) {
      nextErrors.nomor_hp = 'Nomor HP wajib diisi.';
      masalah.push('Nomor HP wajib diisi.');
    } else if (!validHp(hpNorm)) {
      nextErrors.nomor_hp = 'Nomor HP wajib 10–13 digit (contoh: 081234567890 atau +6281234567890).';
      masalah.push('Nomor HP wajib 10–13 digit (format 08… atau +628…).');
    }

    if (!form.id_pekerjaan) {
      nextErrors.id_pekerjaan = 'Status pekerjaan wajib dipilih.';
      masalah.push('Status pekerjaan wajib dipilih.');
    }

    const penghasilan = form.penghasilan === '' ? 0 : Number(form.penghasilan);
    if (!Number.isFinite(penghasilan) || penghasilan < 0) {
      masalah.push('Penghasilan harus berupa angka 0 atau lebih.');
    }

    const tanggungan = form.jumlah_tanggungan === '' ? 0 : Number(form.jumlah_tanggungan);
    if (!Number.isInteger(tanggungan) || tanggungan < 0) {
      masalah.push('Jumlah tanggungan keluarga harus bilangan bulat 0 atau lebih.');
    }

    setErrors(nextErrors);
    if (masalah.length > 0) {
      setPopup({
        type: 'error',
        title: 'Data Gagal Dikirim',
        message: 'Mohon lengkapi dan perbaiki data berikut sebelum mengirim:',
        details: masalah,
      });
      return;
    }

    try {
      setSaving(true);
      await pastikanCsrf();
      const body = new FormData();
      body.append('nama_pemohon', nama);
      body.append('nik_atau_perkara', nik);
      body.append('nomor_hp', hpNorm);
      body.append('penghasilan', String(penghasilan));
      body.append('jumlah_tanggungan', String(tanggungan));
      body.append('id_pekerjaan', String(form.id_pekerjaan));
      if (foto) body.append('foto_kartu', foto);
      if (sktm) body.append('foto_sktm', sktm);

      const res = await api.post(`${API_URL}/pemohon`, body);
      setPopup({
        type: 'success',
        title: 'Data Berhasil Dikirim',
        message:
          res.data.message ||
          'Data pemohon prodeo dan lampiran berhasil dikirim untuk diperiksa admin.',
        summary: {
          nama,
          nik,
          hp: hpNorm,
        },
      });
      resetForm();
    } catch (err) {
      setPopup({
        type: 'error',
        title: 'Data Gagal Dikirim',
        message: pesanError(err, 'Gagal mengirim data pemohon. Silakan periksa kembali data Anda.'),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pemohon-page page-transition-wrapper">
      <section className="pemohon-hero">
        <div className="pemohon-hero__bg" aria-hidden="true"></div>
        <div className="container pemohon-hero__inner">
          <div className="pemohon-hero__head">
            <div>
              <span className="pemohon-hero__eyebrow">Layanan Prodeo · Input &amp; Lampiran</span>
              <h1>Form Input Pemohon Prodeo</h1>
              <p>
                Masukkan data pemohon dan lampirkan foto Kartu Bantuan Sosial serta Dokumen SKTM.
                Berkas akan diperiksa dan diverifikasi oleh petugas/admin.
              </p>
              <div className="pemohon-hero__pills">
                <span className="pemohon-hero__pill">
                  <FaHandHoldingHeart /> Layanan Pembebasan Biaya Perkara
                </span>
                <span className="pemohon-hero__pill">
                  <FaFileAlt /> Lampiran Kartu Bansos &amp; SKTM
                </span>
                <span className="pemohon-hero__pill">
                  <FaShieldAlt /> Dokumen Privat Terlindungi
                </span>
              </div>
            </div>
            <span className="pemohon-hero__badge">
              <FaUserPlus /> Formulir Publik
            </span>
          </div>
        </div>
      </section>

      <div className="pemohon-body">
        <div className="container">
          <form className="card card--pemohon" onSubmit={handleSubmit} noValidate>
            <div className="card__head">
              <div>
                <h2 className="card__title">
                  <FaUserPlus /> Data Pemohon
                </h2>
                <p className="card__desc">
                  Kolom bertanda (*) wajib diisi (Nama, NIK 16 digit, Nomor HP, dan Status Pekerjaan).
                </p>
              </div>
            </div>

            <div className="card__body">
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="nama_pemohon">Nama Pemohon <span className="req">*</span></label>
                  <input
                    id="nama_pemohon"
                    type="text"
                    maxLength="100"
                    placeholder="Contoh: Siti Aminah"
                    value={form.nama_pemohon}
                    aria-invalid={Boolean(errors.nama_pemohon)}
                    onChange={(event) => updateField('nama_pemohon', event.target.value)}
                    onBlur={() => {
                      if (!form.nama_pemohon.trim()) {
                        setErrors((p) => ({ ...p, nama_pemohon: 'Nama pemohon wajib diisi.' }));
                      }
                    }}
                    required
                  />
                  {errors.nama_pemohon && <span className="hint hint--error">{errors.nama_pemohon}</span>}
                </div>

                <div className="field">
                  <label htmlFor="nik_atau_perkara">NIK (16 Digit) <span className="req">*</span></label>
                  <input
                    id="nik_atau_perkara"
                    type="text"
                    inputMode="numeric"
                    minLength={16}
                    maxLength={16}
                    pattern="\d{16}"
                    placeholder="Contoh: 3273010101900001"
                    value={form.nik_atau_perkara}
                    onChange={(event) => {
                      const angka = event.target.value.replace(/\D/g, '').slice(0, 16);
                      updateField('nik_atau_perkara', angka);
                    }}
                    aria-invalid={Boolean(errors.nik_atau_perkara)}
                    onBlur={() => {
                      if (!form.nik_atau_perkara.trim()) {
                        setErrors((p) => ({ ...p, nik_atau_perkara: 'NIK wajib diisi.' }));
                      } else if (!validNik(form.nik_atau_perkara)) {
                        setErrors((p) => ({
                          ...p,
                          nik_atau_perkara: 'NIK wajib tepat 16 digit angka (tidak boleh kurang atau lebih).',
                        }));
                      }
                    }}
                    required
                  />
                  {errors.nik_atau_perkara ? (
                    <span className="hint hint--error">{errors.nik_atau_perkara}</span>
                  ) : (
                    <span className="hint">
                      Wajib tepat 16 digit angka ({form.nik_atau_perkara.length}/16 digit).
                    </span>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="nomor_hp">Nomor HP / Nomor Telepon <span className="req">*</span></label>
                  <input
                    id="nomor_hp"
                    type="tel"
                    inputMode="tel"
                    minLength={10}
                    maxLength={16}
                    placeholder="08xxxxxxxxxx atau +628xxxxxxxxxx"
                    value={form.nomor_hp}
                    onChange={(event) => updateField('nomor_hp', event.target.value)}
                    aria-invalid={Boolean(errors.nomor_hp)}
                    onBlur={() => {
                      if (!form.nomor_hp.trim()) {
                        setErrors((p) => ({ ...p, nomor_hp: 'Nomor HP wajib diisi.' }));
                      } else if (!validHp(normalisasiHp(form.nomor_hp))) {
                        setErrors((p) => ({
                          ...p,
                          nomor_hp: 'Nomor HP wajib 10–13 digit (contoh: 081234567890 atau +6281234567890).',
                        }));
                      }
                    }}
                    required
                  />
                  {errors.nomor_hp ? (
                    <span className="hint hint--error">{errors.nomor_hp}</span>
                  ) : (
                    <span className="hint">Wajib diisi, minimal 10 dan maksimal 13 digit (format 08… atau +628…).</span>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="penghasilan">Penghasilan per Bulan (Rupiah)</label>
                  <div className="input-prefix">
                    <span>Rp</span>
                    <input
                      id="penghasilan"
                      type="number"
                      min="0"
                      step="10000"
                      placeholder="0"
                      value={form.penghasilan}
                      onChange={(event) => updateField('penghasilan', event.target.value)}
                    />
                  </div>
                  <span className="hint">Isi 0 atau kosongkan bila pemohon tidak berpenghasilan.</span>
                </div>

                <div className="field">
                  <label htmlFor="jumlah_tanggungan">Jumlah Tanggungan Keluarga</label>
                  <input
                    id="jumlah_tanggungan"
                    type="number"
                    min="0"
                    step="1"
                    placeholder="0"
                    value={form.jumlah_tanggungan}
                    onChange={(event) => updateField('jumlah_tanggungan', event.target.value)}
                  />
                  <span className="hint">Tidak ada batas minimal; isi 0 jika tidak ada tanggungan.</span>
                </div>

                <div className="field">
                  <label htmlFor="id_pekerjaan">Status Pekerjaan <span className="req">*</span></label>
                  <select
                    id="id_pekerjaan"
                    value={form.id_pekerjaan}
                    aria-invalid={Boolean(errors.id_pekerjaan)}
                    onChange={(event) => updateField('id_pekerjaan', event.target.value)}
                    onBlur={() => {
                      if (!form.id_pekerjaan) {
                        setErrors((p) => ({ ...p, id_pekerjaan: 'Status pekerjaan wajib dipilih.' }));
                      }
                    }}
                    required
                  >
                    <option value="">— Pilih status pekerjaan —</option>
                    {pekerjaan.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.nama_pekerjaan} (skor {item.nilai_skor})
                      </option>
                    ))}
                  </select>
                  {errors.id_pekerjaan && <span className="hint hint--error">{errors.id_pekerjaan}</span>}
                </div>

                <div className="field">
                  <label htmlFor="foto_kartu">Lampiran Kartu Bantuan Sosial</label>
                  <input
                    id="foto_kartu"
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) =>
                      pilihLampiran(event, setFoto, setPreview, preview, 'Kartu Bantuan Sosial')
                    }
                  />
                  <span className="hint">Format JPG, PNG, atau WEBP. Maksimal 2 MB.</span>
                  {preview && (
                    <div className="upload-preview">
                      <img src={preview} alt="Pratinjau kartu bantuan sosial" />
                      <p>
                        <strong>{foto?.name}</strong>
                        Siap dilampirkan untuk pemeriksaan admin.
                      </p>
                    </div>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="foto_sktm">Lampiran Dokumen SKTM</label>
                  <input
                    id="foto_sktm"
                    ref={sktmRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) =>
                      pilihLampiran(event, setSktm, setSktmPreview, sktmPreview, 'Dokumen SKTM')
                    }
                  />
                  <span className="hint">Format JPG, PNG, atau WEBP. Maksimal 2 MB.</span>
                  {sktmPreview && (
                    <div className="upload-preview">
                      <img src={sktmPreview} alt="Pratinjau dokumen SKTM" />
                      <p>
                        <strong>{sktm?.name}</strong>
                        Siap dilampirkan untuk pemeriksaan admin.
                      </p>
                    </div>
                  )}
                </div>

                <div className="field field--full">
                  <div className="alert alert--info" style={{ marginBottom: 0 }}>
                    <FaInfoCircle />
                    <span>
                      <strong>Status Verifikasi:</strong> Kartu bantuan sosial dan dokumen SKTM yang
                      dilampirkan berstatus <strong>belum diverifikasi</strong> dan akan diperiksa
                      terlebih dahulu oleh admin/petugas.
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="card__footer">
              <span className="legend">
                <FaImage /> Lampiran disimpan di penyimpanan privat dan hanya dapat dibuka admin.
              </span>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" className="btn btn--outline" onClick={resetForm} disabled={saving}>
                  Bersihkan
                </button>
                <button type="submit" className="btn btn--primary" disabled={saving}>
                  <FaSave /> {saving ? 'Mengirim...' : 'Kirim'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      {popup &&
        createPortal(
          <div
            className="modal-overlay modal-overlay--center"
            role="dialog"
            aria-modal="true"
            aria-labelledby="popup-status-title"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setPopup(null);
            }}
          >
            <div className="modal modal--status">
              <div className="modal__head">
                <h2 id="popup-status-title">{popup.title}</h2>
                <button
                  type="button"
                  className="modal__close"
                  onClick={() => setPopup(null)}
                  aria-label="Tutup"
                >
                  <FaTimes />
                </button>
              </div>
              <div className="modal__body">
                <div className="status-popup">
                  <div
                    className={`status-popup__icon ${
                      popup.type === 'success'
                        ? 'status-popup__icon--success'
                        : 'status-popup__icon--error'
                    }`}
                  >
                    {popup.type === 'success' ? <FaCheckCircle /> : <FaExclamationCircle />}
                  </div>
                  <h3>{popup.title}</h3>
                  <p>{popup.message}</p>

                  {popup.details && popup.details.length > 0 && (
                    <ul className="status-popup__list">
                      {popup.details.map((item, idx) => (
                        <li key={idx}>• {item}</li>
                      ))}
                    </ul>
                  )}

                  {popup.summary && (
                    <div className="status-popup__summary">
                      <div><strong>Nama Pemohon:</strong> {popup.summary.nama}</div>
                      <div><strong>NIK:</strong> {popup.summary.nik}</div>
                      <div><strong>Nomor HP:</strong> {popup.summary.hp}</div>
                    </div>
                  )}
                </div>
              </div>
              <div className="modal__footer">
                <button type="button" className="btn btn--primary" onClick={() => setPopup(null)}>
                  {popup.type === 'success' ? 'Selesai' : 'Perbaiki Data'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

export default PemohonPage;
