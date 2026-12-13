const { pool } = require('../config/db');

// Catat aktivitas penting. Jangan pernah menulis password, token, atau isi dokumen.
async function catatAudit(req, { aksi, entitas, entitasId = null, detail = null }) {
  const user = req.session?.user || {};
  const ip = (req.ip || '').replace(/^::ffff:/, '').slice(0, 45);
  try {
    await pool.query(
      `INSERT INTO audit_log (user_id, username, role, aksi, entitas, entitas_id, detail, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        user.id || null,
        user.username || null,
        user.role || null,
        String(aksi).slice(0, 50),
        String(entitas).slice(0, 50),
        entitasId === null ? null : String(entitasId).slice(0, 50),
        detail === null ? null : JSON.stringify(detail),
        ip || null,
      ]
    );
  } catch (err) {
    // Audit tidak boleh menggagalkan operasi utama, tetapi tetap dicatat di server.
    console.error('[AUDIT] gagal mencatat log:', err.message);
  }
}

module.exports = { catatAudit };
