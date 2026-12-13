const { pool } = require('../config/db');

async function getPekerjaan(_req, res, next) {
  try {
    const [rows] = await pool.query(
      'SELECT id, nama_pekerjaan, nilai_skor FROM sub_kriteria_pekerjaan ORDER BY nilai_skor ASC'
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

module.exports = { getPekerjaan };
