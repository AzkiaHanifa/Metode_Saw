const { pool } = require('../config/db');
const { hitungSAW } = require('../services/sawService');
const { catatAudit } = require('../services/auditService');

const TOLERANSI_BOBOT = 0.0001;

function totalBobot(kriteria) {
  return Math.round(kriteria.reduce((sum, k) => sum + Number(k.bobot), 0) * 10000) / 10000;
}

// Muat kriteria aktif, pemohon, dan nilai manual kriteria tambahan.
async function muatData() {
  const [kriteria] = await pool.query(
    'SELECT id, kode, nama_kriteria, atribut, bobot, urutan FROM kriteria WHERE is_active = 1 ORDER BY urutan ASC, kode ASC'
  );
  if (kriteria.length === 0) {
    const err = new Error('Tidak ada kriteria aktif. Aktifkan kriteria terlebih dahulu.');
    err.status = 400;
    throw err;
  }
  const total = totalBobot(kriteria);
  if (Math.abs(total - 1) > TOLERANSI_BOBOT) {
    const err = new Error(
      `Total bobot kriteria aktif harus 1.00 sebelum perhitungan. Total saat ini: ${total.toFixed(4)}.`
    );
    err.status = 400;
    throw err;
  }

  const [pemohonList] = await pool.query(`
    SELECT
      p.id,
      p.nama_pemohon,
      p.nik_atau_perkara,
      p.nomor_hp,
      p.penghasilan,
      p.jumlah_tanggungan,
      p.id_pekerjaan,
      p.punya_kartu_bansos,
      p.foto_kartu_path,
      p.dokumen_lengkap,
      p.created_at,
      k.nama_pekerjaan,
      k.nilai_skor AS nilai_skor_pekerjaan
    FROM pemohon_prodeo p
    JOIN sub_kriteria_pekerjaan k ON k.id = p.id_pekerjaan
    ORDER BY p.id ASC
  `);

  const [manualRows] = await pool.query(
    'SELECT pemohon_id, kriteria_id, nilai FROM penilaian_pemohon'
  );
  const mapKriteria = new Map(kriteria.map((row) => [Number(row.id), row.kode]));
  const penilaianMap = {};
  for (const row of manualRows) {
    const kode = mapKriteria.get(Number(row.kriteria_id));
    if (!kode) continue;
    if (!penilaianMap[row.pemohon_id]) penilaianMap[row.pemohon_id] = {};
    penilaianMap[row.pemohon_id][kode] = Number(row.nilai);
  }

  return { kriteria, pemohonList, penilaianMap };
}

async function hitungSaw(_req, res, next) {
  try {
    const { kriteria, pemohonList, penilaianMap } = await muatData();
    const hasil = hitungSAW(kriteria, pemohonList, penilaianMap);
    res.json({ success: true, waktu: new Date().toISOString(), ...hasil });
  } catch (err) {
    next(err);
  }
}

function hitungRingkasan(hasil) {
  const hitung = (label) => hasil.hasil_perangkingan.filter((item) => item.label === label).length;
  return {
    sangat: hitung('Sangat Layak'),
    layak: hitung('Layak'),
    kurang: hitung('Kurang Layak'),
  };
}

// Simpan snapshot: hasil historis tidak berubah saat bobot/data berubah.
async function simpanPerhitungan(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const { kriteria, pemohonList, penilaianMap } = await muatData();
    const hasil = hitungSAW(kriteria, pemohonList, penilaianMap);
    const ringkasan = hitungRingkasan(hasil);
    const waktu = new Date();

    await conn.beginTransaction();
    const [header] = await conn.query(
      `INSERT INTO perhitungan_saw
        (waktu, dihitung_oleh, nama_penghitung, total_bobot, jumlah_pemohon, jumlah_kriteria,
         snapshot_kriteria, snapshot_batas, jumlah_sangat_layak, jumlah_layak, jumlah_kurang_layak, keterangan)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        waktu,
        req.session.user.id,
        req.session.user.nama_lengkap,
        hasil.total_bobot,
        hasil.hasil_perangkingan.length,
        kriteria.length,
        JSON.stringify(kriteria),
        JSON.stringify(hasil.batas),
        ringkasan.sangat,
        ringkasan.layak,
        ringkasan.kurang,
        String(req.body?.keterangan || '').slice(0, 255) || null,
      ]
    );

    const xById = new Map(hasil.matriks_x.map((row) => [row.id, row.nilai]));
    const rById = new Map(hasil.matriks_r.map((row) => [row.id, row.nilai]));
    for (const item of hasil.hasil_perangkingan) {
      await conn.query(
        `INSERT INTO perhitungan_saw_detail
          (perhitungan_id, pemohon_id, nama_pemohon, nik_atau_perkara, nomor_hp, peringkat,
           nilai_v, label, nilai_x, nilai_r)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          header.insertId,
          item.id,
          item.nama_pemohon,
          item.nik_atau_perkara,
          item.nomor_hp || null,
          item.peringkat,
          Number(item.nilai_v.toFixed(6)),
          item.label,
          JSON.stringify(xById.get(item.id) || {}),
          JSON.stringify(rById.get(item.id) || {}),
        ]
      );
    }
    await conn.commit();

    await catatAudit(req, {
      aksi: 'HITUNG_SAW',
      entitas: 'perhitungan',
      entitasId: header.insertId,
      detail: { jumlah_pemohon: hasil.hasil_perangkingan.length, total_bobot: hasil.total_bobot },
    });

    res.status(201).json({
      success: true,
      message: 'Perhitungan SAW berhasil disimpan.',
      id: header.insertId,
      waktu: waktu.toISOString(),
      ringkasan,
    });
  } catch (err) {
    await conn.rollback().catch(() => {});
    next(err);
  } finally {
    conn.release();
  }
}

async function getPerhitungan(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(5, Number(req.query.limit) || 10));
    const offset = (page - 1) * limit;
    const [[countRow]] = await pool.query('SELECT COUNT(*) AS total FROM perhitungan_saw');
    const [rows] = await pool.query(
      `SELECT id, waktu, nama_penghitung, total_bobot, jumlah_pemohon, jumlah_kriteria,
              jumlah_sangat_layak, jumlah_layak, jumlah_kurang_layak, keterangan
       FROM perhitungan_saw ORDER BY waktu DESC, id DESC LIMIT ? OFFSET ?`,
      [limit, offset]
    );
    res.json({
      success: true,
      data: rows,
      pagination: { page, limit, total: countRow.total, total_pages: Math.ceil(countRow.total / limit) || 1 },
    });
  } catch (err) {
    next(err);
  }
}

async function getPerhitunganDetail(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ success: false, message: 'ID perhitungan tidak valid.' });
      return;
    }
    const [headerRows] = await pool.query('SELECT * FROM perhitungan_saw WHERE id = ?', [id]);
    const header = headerRows[0];
    if (!header) {
      res.status(404).json({ success: false, message: 'Riwayat perhitungan tidak ditemukan.' });
      return;
    }
    const [detail] = await pool.query(
      'SELECT * FROM perhitungan_saw_detail WHERE perhitungan_id = ? ORDER BY peringkat ASC',
      [id]
    );
    res.json({
      success: true,
      data: {
        ...header,
        snapshot_kriteria: header.snapshot_kriteria ? JSON.parse(header.snapshot_kriteria) : [],
        snapshot_batas: header.snapshot_batas ? JSON.parse(header.snapshot_batas) : {},
        detail: detail.map((row) => ({
          ...row,
          nilai_x: row.nilai_x ? JSON.parse(row.nilai_x) : {},
          nilai_r: row.nilai_r ? JSON.parse(row.nilai_r) : {},
        })),
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getAuditLog(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(5, Number(req.query.limit) || 20));
    const offset = (page - 1) * limit;
    const where = [];
    const params = [];
    if (req.query.entitas) {
      where.push('entitas = ?');
      params.push(String(req.query.entitas).slice(0, 50));
    }
    const sql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [[countRow]] = await pool.query(`SELECT COUNT(*) AS total FROM audit_log ${sql}`, params);
    const [rows] = await pool.query(
      `SELECT id, username, role, aksi, entitas, entitas_id, detail, ip_address, created_at
       FROM audit_log ${sql} ORDER BY id DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    res.json({
      success: true,
      data: rows,
      pagination: { page, limit, total: countRow.total, total_pages: Math.ceil(countRow.total / limit) || 1 },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  hitungSaw,
  simpanPerhitungan,
  getPerhitungan,
  getPerhitunganDetail,
  getAuditLog,
  muatData,
};
