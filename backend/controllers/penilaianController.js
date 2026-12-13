const { pool } = require('../config/db');
const { catatAudit } = require('../services/auditService');

const KRITERIA_INTI = ['C1', 'C2', 'C3', 'C4', 'C5'];

// Nilai kriteria inti berasal dari data pemohon, bukan input manual.
async function getPenilaian(_req, res, next) {
  try {
    const [kriteria] = await pool.query(
      'SELECT id, kode, nama_kriteria, atribut, bobot, is_active FROM kriteria ORDER BY urutan ASC'
    );
    const [pemohon] = await pool.query(
      `SELECT p.id, p.nama_pemohon, p.nik_atau_perkara, p.nomor_hp, p.penghasilan,
              p.jumlah_tanggungan, p.punya_kartu_bansos, p.dokumen_lengkap,
              k.nilai_skor AS nilai_skor_pekerjaan
       FROM pemohon_prodeo p JOIN sub_kriteria_pekerjaan k ON k.id = p.id_pekerjaan
       ORDER BY p.id ASC`
    );
    const [nilai] = await pool.query(
      'SELECT pemohon_id, kriteria_id, nilai FROM penilaian_pemohon'
    );
    res.json({ success: true, kriteria, pemohon, penilaian: nilai });
  } catch (err) {
    next(err);
  }
}

async function simpanPenilaian(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const pemohonId = Number(req.params.pemohonId);
    const items = req.body?.nilai;
    if (!Number.isInteger(pemohonId) || !Array.isArray(items)) {
      res.status(400).json({ success: false, message: 'Data penilaian tidak valid.' });
      return;
    }

    await conn.beginTransaction();
    const [pemohonRows] = await conn.query('SELECT id FROM pemohon_prodeo WHERE id = ?', [pemohonId]);
    if (pemohonRows.length === 0) {
      await conn.rollback();
      res.status(404).json({ success: false, message: 'Pemohon tidak ditemukan.' });
      return;
    }

    const [kriteria] = await conn.query('SELECT id, kode FROM kriteria');
    const mapKriteria = new Map(kriteria.map((row) => [Number(row.id), row]));
    const tercatat = [];

    for (const item of items) {
      const kriteriaId = Number(item.kriteria_id);
      const nilai = Number(item.nilai);
      const k = mapKriteria.get(kriteriaId);
      if (!k) {
        await conn.rollback();
        res.status(400).json({ success: false, message: 'Kriteria tidak ditemukan.' });
        return;
      }
      if (KRITERIA_INTI.includes(k.kode)) {
        await conn.rollback();
        res.status(400).json({
          success: false,
          message: `${k.kode} dihitung otomatis dari data pemohon dan tidak boleh diisi manual.`,
        });
        return;
      }
      if (!Number.isFinite(nilai) || nilai < 0 || nilai > 1000000) {
        await conn.rollback();
        res.status(400).json({ success: false, message: 'Nilai penilaian harus 0 sampai 1.000.000.' });
        return;
      }
      await conn.query(
        `INSERT INTO penilaian_pemohon (pemohon_id, kriteria_id, nilai) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE nilai = VALUES(nilai)`,
        [pemohonId, kriteriaId, nilai]
      );
      tercatat.push({ kriteria_id: kriteriaId, nilai });
    }

    await conn.commit();
    await catatAudit(req, {
      aksi: 'UBAH_PENILAIAN',
      entitas: 'penilaian',
      entitasId: pemohonId,
      detail: { jumlah_nilai: tercatat.length, kriteria_id: tercatat.map((row) => row.kriteria_id) },
    });
    res.json({ success: true, message: 'Penilaian berhasil disimpan.' });
  } catch (err) {
    await conn.rollback().catch(() => {});
    next(err);
  } finally {
    conn.release();
  }
}

module.exports = { getPenilaian, simpanPenilaian };
