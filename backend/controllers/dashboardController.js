const { pool } = require('../config/db');

async function getDashboard(_req, res, next) {
  try {
    const [[pemohon]] = await pool.query(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN punya_kartu_bansos = 1 AND dokumen_lengkap = 1 THEN 1 ELSE 0 END) AS terverifikasi,
        SUM(CASE WHEN punya_kartu_bansos = 0 OR dokumen_lengkap = 0 THEN 1 ELSE 0 END) AS belum
      FROM pemohon_prodeo
    `);
    const [[kriteria]] = await pool.query(`
      SELECT COUNT(*) AS aktif, COALESCE(SUM(bobot), 0) AS total_bobot
      FROM kriteria WHERE is_active = 1
    `);
    const [[perhitungan]] = await pool.query(
      'SELECT COUNT(*) AS total, MAX(waktu) AS terakhir FROM perhitungan_saw'
    );
    const [[dataTerakhir]] = await pool.query(
      'SELECT MAX(updated_at) AS terakhir FROM pemohon_prodeo'
    );
    const [[kriteriaTerakhir]] = await pool.query(
      "SELECT MAX(created_at) AS terakhir FROM audit_log WHERE entitas IN ('kriteria','penilaian')"
    );

    const [aktivitas] = await pool.query(
      `SELECT id, username, role, aksi, entitas, entitas_id, created_at
       FROM audit_log ORDER BY id DESC LIMIT 8`
    );

    const [snapshotTerakhir] = await pool.query(
      `SELECT id, waktu, jumlah_sangat_layak, jumlah_layak, jumlah_kurang_layak
       FROM perhitungan_saw ORDER BY waktu DESC, id DESC LIMIT 1`
    );

    const perubahanData = [dataTerakhir.terakhir, kriteriaTerakhir.terakhir]
      .filter(Boolean)
      .sort()
      .pop();
    const perluHitungUlang = Boolean(
      !perhitungan.terakhir ||
        (perubahanData && new Date(perubahanData) > new Date(perhitungan.terakhir))
    );

    res.json({
      success: true,
      statistik: {
        total_pemohon: Number(pemohon.total || 0),
        terverifikasi: Number(pemohon.terverifikasi || 0),
        belum_verifikasi: Number(pemohon.belum || 0),
        kriteria_aktif: Number(kriteria.aktif || 0),
        total_bobot: Number(kriteria.total_bobot || 0),
        total_perhitungan: Number(perhitungan.total || 0),
        perhitungan_terakhir: perhitungan.terakhir,
        perlu_hitung_ulang: perluHitungUlang,
        data_terakhir_berubah: perubahanData || null,
      },
      distribusi_terakhir: snapshotTerakhir[0] || null,
      aktivitas,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getDashboard };
