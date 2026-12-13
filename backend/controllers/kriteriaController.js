const { pool } = require('../config/db');
const { catatAudit } = require('../services/auditService');

// DECIMAL(6,4): bandingkan dengan toleransi kecil, bukan floating-point longgar.
const TOLERANSI_BOBOT = 0.0001;
const KRITERIA_INTI = ['C1', 'C2', 'C3', 'C4', 'C5'];

const bulatkan = (value) => Math.round(Number(value) * 10000) / 10000;
const totalDari = (rows) => bulatkan(rows.reduce((sum, row) => sum + Number(row.bobot), 0));

async function ambilSemua(conn = pool) {
  const [rows] = await conn.query(
    'SELECT id, kode, nama_kriteria, atribut, bobot, is_active, urutan FROM kriteria ORDER BY urutan ASC, kode ASC'
  );
  return rows;
}

async function getKriteria(_req, res, next) {
  try {
    const rows = await ambilSemua();
    const aktif = rows.filter((row) => Number(row.is_active) === 1);
    res.json({
      success: true,
      data: rows,
      total_bobot: totalDari(aktif),
      total_aktif: aktif.length,
    });
  } catch (err) {
    next(err);
  }
}

async function updateKriteria(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const payload = Array.isArray(req.body) ? req.body : req.body?.kriteria;
    if (!Array.isArray(payload) || payload.length === 0) {
      res.status(400).json({ success: false, message: 'Kirim array "kriteria" berisi id dan bobot.' });
      return;
    }

    await conn.beginTransaction();
    const [existing] = await conn.query(
      'SELECT id, kode, bobot, is_active FROM kriteria ORDER BY urutan ASC FOR UPDATE'
    );
    const mapExisting = new Map(existing.map((row) => [Number(row.id), row]));
    const terkirim = new Set();
    const rencana = [];

    for (const item of payload) {
      const id = Number(item.id);
      const bobot = Number(item.bobot);
      if (!mapExisting.has(id) || terkirim.has(id)) {
        await conn.rollback();
        res.status(400).json({ success: false, message: 'Daftar kriteria tidak valid atau duplikat.' });
        return;
      }
      if (!Number.isFinite(bobot) || bobot < 0 || bobot > 1) {
        await conn.rollback();
        res.status(400).json({ success: false, message: 'Setiap bobot harus berupa angka antara 0 dan 1.' });
        return;
      }
      const aktif = item.is_active === undefined
        ? Number(mapExisting.get(id).is_active) === 1
        : ['1', 1, true, 'true'].includes(item.is_active);
      rencana.push({ id, kode: mapExisting.get(id).kode, bobot: bulatkan(bobot), aktif });
      terkirim.add(id);
    }

    if (terkirim.size !== existing.length) {
      await conn.rollback();
      res.status(400).json({
        success: false,
        message: `Semua ${existing.length} kriteria wajib dikirim (bobot dan status aktif).`,
      });
      return;
    }

    const aktifBaru = rencana.filter((row) => row.aktif);
    if (aktifBaru.length === 0) {
      await conn.rollback();
      res.status(400).json({ success: false, message: 'Minimal satu kriteria harus aktif.' });
      return;
    }
    if (aktifBaru.some((row) => row.bobot <= 0)) {
      await conn.rollback();
      res.status(400).json({ success: false, message: 'Kriteria aktif harus memiliki bobot lebih dari 0.' });
      return;
    }

    const total = bulatkan(aktifBaru.reduce((sum, row) => sum + row.bobot, 0));
    if (Math.abs(total - 1) > TOLERANSI_BOBOT) {
      await conn.rollback();
      res.status(400).json({
        success: false,
        message: `Total bobot kriteria aktif wajib 1.00 (100%). Total saat ini: ${total.toFixed(4)}.`,
      });
      return;
    }

    const bobotLama = Object.fromEntries(existing.map((row) => [row.kode, Number(row.bobot)]));
    const statusLama = Object.fromEntries(existing.map((row) => [row.kode, Number(row.is_active) === 1]));
    const bobotBaru = {};
    const statusBaru = {};
    for (const row of rencana) {
      bobotBaru[row.kode] = row.bobot;
      statusBaru[row.kode] = row.aktif;
      await conn.query('UPDATE kriteria SET bobot = ?, is_active = ? WHERE id = ?', [
        row.bobot,
        row.aktif ? 1 : 0,
        row.id,
      ]);
    }

    await conn.commit();
    await catatAudit(req, {
      aksi: 'UBAH_BOBOT',
      entitas: 'kriteria',
      detail: {
        bobot_lama: bobotLama,
        bobot_baru: bobotBaru,
        status_lama: statusLama,
        status_baru: statusBaru,
      },
    });

    const rows = await ambilSemua();
    res.json({
      success: true,
      message: 'Bobot dan status kriteria berhasil diperbarui.',
      data: rows,
      total_bobot: total,
      total_aktif: aktifBaru.length,
    });
  } catch (err) {
    await conn.rollback().catch(() => {});
    next(err);
  } finally {
    conn.release();
  }
}

function validasiKriteria(body) {
  const kode = String(body.kode || '').trim().toUpperCase();
  const nama = String(body.nama_kriteria || '').trim();
  const atribut = String(body.atribut || '').toLowerCase();
  if (!/^[A-Z0-9]{1,10}$/.test(kode)) return { error: 'Kode kriteria 1–10 huruf/angka.' };
  if (nama.length < 3 || nama.length > 100) return { error: 'Nama kriteria 3–100 karakter.' };
  if (!['benefit', 'cost'].includes(atribut)) return { error: 'Atribut harus benefit atau cost.' };
  return { data: { kode, nama, atribut } };
}

async function buatKriteria(req, res, next) {
  try {
    const hasil = validasiKriteria(req.body || {});
    if (hasil.error) {
      res.status(400).json({ success: false, message: hasil.error });
      return;
    }
    const d = hasil.data;
    const [dup] = await pool.query('SELECT id FROM kriteria WHERE kode = ?', [d.kode]);
    if (dup.length > 0) {
      res.status(409).json({ success: false, message: `Kode ${d.kode} sudah dipakai.` });
      return;
    }
    // Kriteria baru dibuat nonaktif agar total bobot 1.00 tetap sah.
    const [[maxRow]] = await pool.query('SELECT COALESCE(MAX(urutan), 0) + 1 AS next FROM kriteria');
    const [result] = await pool.query(
      'INSERT INTO kriteria (kode, nama_kriteria, atribut, bobot, is_active, urutan) VALUES (?, ?, ?, 0, 0, ?)',
      [d.kode, d.nama, d.atribut, maxRow.next]
    );
    await catatAudit(req, {
      aksi: 'TAMBAH_KRITERIA',
      entitas: 'kriteria',
      entitasId: result.insertId,
      detail: { kode: d.kode, nama: d.nama, atribut: d.atribut },
    });
    const rows = await ambilSemua();
    res.status(201).json({
      success: true,
      message: 'Kriteria baru dibuat (nonaktif). Atur bobot lalu aktifkan.',
      data: rows,
    });
  } catch (err) {
    next(err);
  }
}

async function ubahKriteria(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ success: false, message: 'ID kriteria tidak valid.' });
      return;
    }
    const hasil = validasiKriteria(req.body || {});
    if (hasil.error) {
      res.status(400).json({ success: false, message: hasil.error });
      return;
    }
    const d = hasil.data;
    const body = req.body || {};
    const isActive = body.is_active === undefined ? null : ['1', 1, true, 'true'].includes(body.is_active);
    const bobot = body.bobot === undefined ? null : Number(body.bobot);

    if (bobot !== null && (!Number.isFinite(bobot) || bobot < 0 || bobot > 1)) {
      res.status(400).json({ success: false, message: 'Bobot harus antara 0 dan 1.' });
      return;
    }

    await conn.beginTransaction();
    const [rows] = await conn.query('SELECT * FROM kriteria WHERE id = ? FOR UPDATE', [id]);
    const lama = rows[0];
    if (!lama) {
      await conn.rollback();
      res.status(404).json({ success: false, message: 'Kriteria tidak ditemukan.' });
      return;
    }

    const [dup] = await conn.query('SELECT id FROM kriteria WHERE kode = ? AND id <> ?', [d.kode, id]);
    if (dup.length > 0) {
      await conn.rollback();
      res.status(409).json({ success: false, message: `Kode ${d.kode} sudah dipakai.` });
      return;
    }

    const bobotBaru = bobot === null ? Number(lama.bobot) : bulatkan(bobot);
    const aktifBaru = isActive === null ? Number(lama.is_active) : isActive ? 1 : 0;
    if (aktifBaru === 1 && bobotBaru <= 0) {
      await conn.rollback();
      res.status(400).json({ success: false, message: 'Kriteria aktif harus memiliki bobot lebih dari 0.' });
      return;
    }

    await conn.query(
      'UPDATE kriteria SET kode = ?, nama_kriteria = ?, atribut = ?, bobot = ?, is_active = ? WHERE id = ?',
      [d.kode, d.nama, d.atribut, bobotBaru, aktifBaru, id]
    );

    // Total bobot kriteria aktif harus tetap 1.00 setelah perubahan.
    const [setelah] = await conn.query(
      'SELECT kode, bobot FROM kriteria WHERE is_active = 1 ORDER BY urutan ASC'
    );
    const total = totalDari(setelah);
    if (setelah.length === 0 || Math.abs(total - 1) > TOLERANSI_BOBOT) {
      await conn.rollback();
      res.status(400).json({
        success: false,
        message: `Perubahan ditolak: total bobot kriteria aktif harus 1.00. Total setelah perubahan: ${total.toFixed(4)}. Sesuaikan bobot kriteria lain lebih dulu.`,
      });
      return;
    }

    await conn.commit();
    const perubahan = {};
    ['kode', 'nama_kriteria', 'atribut', 'bobot', 'is_active'].forEach((field) => {
      const lamaVal = field === 'bobot' ? Number(lama[field]) : lama[field];
      const baruVal = field === 'bobot' ? bobotBaru : field === 'is_active' ? aktifBaru : d[field === 'nama_kriteria' ? 'nama' : field];
      if (String(lamaVal) !== String(baruVal)) {
        perubahan[field] = { lama: lamaVal, baru: baruVal };
      }
    });
    await catatAudit(req, {
      aksi: 'UBAH_KRITERIA',
      entitas: 'kriteria',
      entitasId: id,
      detail: perubahan,
    });

    const semua = await ambilSemua();
    res.json({ success: true, message: 'Kriteria berhasil diperbarui.', data: semua });
  } catch (err) {
    await conn.rollback().catch(() => {});
    next(err);
  } finally {
    conn.release();
  }
}

async function hapusKriteria(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ success: false, message: 'ID kriteria tidak valid.' });
      return;
    }
    await conn.beginTransaction();
    const [rows] = await conn.query('SELECT * FROM kriteria WHERE id = ? FOR UPDATE', [id]);
    const row = rows[0];
    if (!row) {
      await conn.rollback();
      res.status(404).json({ success: false, message: 'Kriteria tidak ditemukan.' });
      return;
    }

    // Kriteria inti terikat langsung ke data pemohon pada algoritma SAW.
    if (KRITERIA_INTI.includes(row.kode)) {
      await conn.rollback();
      res.status(400).json({
        success: false,
        message: `${row.kode} adalah kriteria inti yang terhubung ke data pemohon dan tidak dapat dihapus. Nonaktifkan hanya bila total bobot tetap 1.00.`,
      });
      return;
    }

    await conn.query('DELETE FROM kriteria WHERE id = ?', [id]);
    const [sisa] = await conn.query('SELECT bobot FROM kriteria WHERE is_active = 1');
    const total = totalDari(sisa);
    if (sisa.length > 0 && Math.abs(total - 1) > TOLERANSI_BOBOT) {
      await conn.rollback();
      res.status(400).json({
        success: false,
        message: `Penghapusan ditolak: total bobot kriteria aktif menjadi ${total.toFixed(4)}. Sesuaikan bobot lain lebih dulu.`,
      });
      return;
    }

    await conn.commit();
    await catatAudit(req, {
      aksi: 'HAPUS_KRITERIA',
      entitas: 'kriteria',
      entitasId: id,
      detail: { kode: row.kode, nama: row.nama_kriteria },
    });
    const semua = await ambilSemua();
    res.json({ success: true, message: 'Kriteria berhasil dihapus.', data: semua });
  } catch (err) {
    await conn.rollback().catch(() => {});
    next(err);
  } finally {
    conn.release();
  }
}

module.exports = { getKriteria, updateKriteria, buatKriteria, ubahKriteria, hapusKriteria };
