const fs = require('fs/promises');
const { pool } = require('../config/db');
const { simpanFoto, hapusFoto, resolveFoto } = require('../services/storageService');
const { catatAudit } = require('../services/auditService');

const parseBoolean = (value) => {
  if (value === true || value === 1) return true;
  if (typeof value === 'string') {
    return ['true', '1', 'on', 'yes', 'ya', 'valid'].includes(value.toLowerCase());
  }
  return false;
};

// Nomor HP disimpan sebagai VARCHAR agar nol di depan tidak hilang.
function normalisasiHp(raw) {
  let nilai = String(raw || '').replace(/[\s\-().]/g, '');
  if (nilai.startsWith('+62')) nilai = `0${nilai.slice(3)}`;
  else if (nilai.startsWith('62')) nilai = `0${nilai.slice(2)}`;
  return nilai;
}

const validHp = (nilai) => /^08[1-9][0-9]{7,10}$/.test(nilai);

const selectPemohon = `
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
    p.foto_sktm_path,
    p.dokumen_lengkap,
    p.created_at,
    p.updated_at,
    k.nama_pekerjaan,
    k.nilai_skor AS nilai_skor_pekerjaan
  FROM pemohon_prodeo p
  JOIN sub_kriteria_pekerjaan k ON k.id = p.id_pekerjaan
`;

function validasiPemohon(body) {
  const nama = String(body.nama_pemohon || '').trim();
  const nik = String(body.nik_atau_perkara || '').trim();
  const nomorHp = normalisasiHp(body.nomor_hp);
  const penghasilan = Number(body.penghasilan);
  const jumlahTanggungan = Number(body.jumlah_tanggungan);
  const idPekerjaan = Number(body.id_pekerjaan);

  if (nama.length < 2 || nama.length > 100) {
    return { error: 'Nama pemohon wajib diisi (2–100 karakter).' };
  }
  if (!/^\d{16}$/.test(nik)) {
    return { error: 'NIK wajib tepat 16 digit angka (tidak boleh kurang atau lebih).' };
  }
  if (!validHp(nomorHp)) {
    return { error: 'Nomor HP wajib 10–13 digit (format 08xxxxxxxxxx atau +628xxxxxxxxxx).' };
  }
  if (!Number.isFinite(penghasilan) || penghasilan < 0 || penghasilan > 999999999999) {
    return { error: 'Penghasilan harus berupa angka 0 atau lebih.' };
  }
  if (!Number.isInteger(jumlahTanggungan) || jumlahTanggungan < 0 || jumlahTanggungan > 100) {
    return { error: 'Jumlah tanggungan harus bilangan bulat 0 atau lebih.' };
  }
  if (!Number.isInteger(idPekerjaan)) {
    return { error: 'Status pekerjaan wajib dipilih.' };
  }

  return {
    data: {
      nama,
      nik,
      nomorHp,
      penghasilan: Number(penghasilan.toFixed(2)),
      jumlahTanggungan,
      idPekerjaan,
      punyaBansos: parseBoolean(body.punya_kartu_bansos),
      dokumenLengkap: parseBoolean(body.dokumen_lengkap),
    },
  };
}

async function pekerjaanValid(idPekerjaan) {
  const [rows] = await pool.query('SELECT id FROM sub_kriteria_pekerjaan WHERE id = ?', [idPekerjaan]);
  return rows.length > 0;
}

async function createPemohon(req, res, next) {
  let fotoPath = null;
  let sktmPath = null;
  // Form publik: pengunjung tanpa login. created_by boleh NULL.
  const actorId = req.session?.user?.id || null;
  const isAdmin = req.session?.user?.role === 'ADMIN';
  try {
    const hasil = validasiPemohon(req.body || {});
    if (hasil.error) {
      res.status(400).json({ success: false, message: hasil.error });
      return;
    }
    const d = hasil.data;

    if (!(await pekerjaanValid(d.idPekerjaan))) {
      res.status(400).json({ success: false, message: 'Status pekerjaan tidak valid.' });
      return;
    }

    const fileKartu = req.files?.foto_kartu?.[0] || req.file || null;
    const fileSktm = req.files?.foto_sktm?.[0] || null;
    fotoPath = await simpanFoto(fileKartu);
    sktmPath = await simpanFoto(fileSktm);

    // Pengajuan publik selalu berstatus belum diverifikasi sampai dicek admin.
    const punyaBansos = isAdmin && d.punyaBansos ? 1 : 0;
    const dokumenLengkap = isAdmin && d.dokumenLengkap ? 1 : 0;

    const [result] = await pool.query(
      `INSERT INTO pemohon_prodeo
        (nama_pemohon, nik_atau_perkara, nomor_hp, penghasilan, jumlah_tanggungan, id_pekerjaan,
         punya_kartu_bansos, foto_kartu_path, foto_sktm_path, dokumen_lengkap, created_by, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        d.nama,
        d.nik,
        d.nomorHp,
        d.penghasilan,
        d.jumlahTanggungan,
        d.idPekerjaan,
        punyaBansos,
        fotoPath,
        sktmPath,
        dokumenLengkap,
        actorId,
        actorId,
      ]
    );

    const [rows] = await pool.query(`${selectPemohon} WHERE p.id = ?`, [result.insertId]);
    await catatAudit(req, {
      aksi: 'INPUT_PEMOHON',
      entitas: 'pemohon',
      entitasId: result.insertId,
      detail: {
        ada_foto: Boolean(fotoPath),
        ada_sktm: Boolean(sktmPath),
        sumber: actorId ? 'login' : 'publik',
      },
    });

    res.status(201).json({
      success: true,
      message: 'Data pemohon prodeo dan lampiran berhasil dikirim untuk verifikasi admin.',
      data: rows[0],
    });
  } catch (err) {
    if (fotoPath) await hapusFoto(fotoPath);
    if (sktmPath) await hapusFoto(sktmPath);
    next(err);
  }
}

function buildFilter(query) {
  const where = [];
  const params = [];
  const q = String(query.q || '').trim();
  if (q) {
    where.push('(p.nama_pemohon LIKE ? OR p.nik_atau_perkara LIKE ? OR p.nomor_hp LIKE ?)');
    const like = `%${q.replace(/[%_\\]/g, '\\$&')}%`;
    params.push(like, like, like);
  }

  const verifikasi = String(query.verifikasi || '').toLowerCase();
  if (verifikasi === 'lengkap') {
    where.push('p.punya_kartu_bansos = 1 AND p.dokumen_lengkap = 1');
  } else if (verifikasi === 'belum') {
    where.push('(p.punya_kartu_bansos = 0 OR p.dokumen_lengkap = 0)');
  } else if (verifikasi === 'kartu') {
    where.push('p.punya_kartu_bansos = 1');
  } else if (verifikasi === 'sktm') {
    where.push('p.dokumen_lengkap = 1');
  }

  const dari = String(query.dari || '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(dari)) {
    where.push('p.created_at >= ?');
    params.push(`${dari} 00:00:00`);
  }
  const sampai = String(query.sampai || '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(sampai)) {
    where.push('p.created_at <= ?');
    params.push(`${sampai} 23:59:59`);
  }

  return { sql: where.length ? `WHERE ${where.join(' AND ')}` : '', params };
}

async function getPemohon(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(5, Number(req.query.limit) || 10));
    const offset = (page - 1) * limit;
    const { sql, params } = buildFilter(req.query || {});

    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total FROM pemohon_prodeo p ${sql}`,
      params
    );
    const [rows] = await pool.query(
      `${selectPemohon} ${sql} ORDER BY p.id DESC LIMIT ? OFFSET ?`,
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

async function getPemohonById(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ success: false, message: 'ID pemohon tidak valid.' });
      return;
    }
    const [rows] = await pool.query(`${selectPemohon} WHERE p.id = ?`, [id]);
    if (rows.length === 0) {
      res.status(404).json({ success: false, message: 'Data pemohon tidak ditemukan.' });
      return;
    }
    const [penilaian] = await pool.query(
      'SELECT kriteria_id, nilai FROM penilaian_pemohon WHERE pemohon_id = ?',
      [id]
    );
    res.json({ success: true, data: rows[0], penilaian });
  } catch (err) {
    next(err);
  }
}

async function updatePemohon(req, res, next) {
  let fotoBaru = null;
  let sktmBaru = null;
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ success: false, message: 'ID pemohon tidak valid.' });
      return;
    }

    const [lamaRows] = await pool.query(
      'SELECT id, nama_pemohon, nik_atau_perkara, nomor_hp, penghasilan, jumlah_tanggungan, id_pekerjaan, punya_kartu_bansos, foto_kartu_path, foto_sktm_path, dokumen_lengkap FROM pemohon_prodeo WHERE id = ?',
      [id]
    );
    const lama = lamaRows[0];
    if (!lama) {
      res.status(404).json({ success: false, message: 'Data pemohon tidak ditemukan.' });
      return;
    }

    const hasil = validasiPemohon(req.body || {});
    if (hasil.error) {
      res.status(400).json({ success: false, message: hasil.error });
      return;
    }
    const d = hasil.data;
    if (!(await pekerjaanValid(d.idPekerjaan))) {
      res.status(400).json({ success: false, message: 'Status pekerjaan tidak valid.' });
      return;
    }

    const fileKartu = req.files?.foto_kartu?.[0] || req.file || null;
    const fileSktm = req.files?.foto_sktm?.[0] || null;
    fotoBaru = await simpanFoto(fileKartu);
    sktmBaru = await simpanFoto(fileSktm);
    const fotoPath = fotoBaru || lama.foto_kartu_path;
    const sktmPath = sktmBaru || lama.foto_sktm_path;

    await pool.query(
      `UPDATE pemohon_prodeo SET
        nama_pemohon = ?, nik_atau_perkara = ?, nomor_hp = ?, penghasilan = ?,
        jumlah_tanggungan = ?, id_pekerjaan = ?, punya_kartu_bansos = ?,
        foto_kartu_path = ?, foto_sktm_path = ?, dokumen_lengkap = ?, updated_by = ?
       WHERE id = ?`,
      [
        d.nama,
        d.nik,
        d.nomorHp,
        d.penghasilan,
        d.jumlahTanggungan,
        d.idPekerjaan,
        d.punyaBansos ? 1 : 0,
        fotoPath,
        sktmPath,
        d.dokumenLengkap ? 1 : 0,
        req.session.user.id,
        id,
      ]
    );

    // Ganti foto: file lama dihapus setelah update berhasil.
    if (fotoBaru && lama.foto_kartu_path) await hapusFoto(lama.foto_kartu_path);
    if (sktmBaru && lama.foto_sktm_path) await hapusFoto(lama.foto_sktm_path);

    // Catat nama field yang berubah, tanpa nilai pribadi.
    const berubah = ['nama_pemohon', 'nik_atau_perkara', 'nomor_hp', 'penghasilan',
      'jumlah_tanggungan', 'id_pekerjaan', 'punya_kartu_bansos', 'dokumen_lengkap']
      .filter((field) => {
        const baru = field === 'nomor_hp' ? d.nomorHp : field === 'punya_kartu_bansos'
          ? (d.punyaBansos ? 1 : 0) : field === 'dokumen_lengkap'
            ? (d.dokumenLengkap ? 1 : 0) : d[{
              nama_pemohon: 'nama', nik_atau_perkara: 'nik', penghasilan: 'penghasilan',
              jumlah_tanggungan: 'jumlahTanggungan', id_pekerjaan: 'idPekerjaan',
            }[field]];
        return String(lama[field]) !== String(baru);
      });

    await catatAudit(req, {
      aksi: 'UBAH_PEMOHON',
      entitas: 'pemohon',
      entitasId: id,
      detail: { field_berubah: berubah, ganti_foto: Boolean(fotoBaru), ganti_sktm: Boolean(sktmBaru) },
    });

    const [rows] = await pool.query(`${selectPemohon} WHERE p.id = ?`, [id]);
    res.json({ success: true, message: 'Data pemohon berhasil diperbarui.', data: rows[0] });
  } catch (err) {
    if (fotoBaru) await hapusFoto(fotoBaru);
    if (sktmBaru) await hapusFoto(sktmBaru);
    next(err);
  }
}

async function verifikasiPemohon(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ success: false, message: 'ID pemohon tidak valid.' });
      return;
    }

    const [lamaRows] = await pool.query(
      'SELECT id, punya_kartu_bansos, dokumen_lengkap FROM pemohon_prodeo WHERE id = ?',
      [id]
    );
    if (lamaRows.length === 0) {
      res.status(404).json({ success: false, message: 'Data pemohon tidak ditemukan.' });
      return;
    }

    const punyaBansos =
      req.body?.punya_kartu_bansos !== undefined
        ? (parseBoolean(req.body.punya_kartu_bansos) ? 1 : 0)
        : Number(lamaRows[0].punya_kartu_bansos);
    const dokumenLengkap =
      req.body?.dokumen_lengkap !== undefined
        ? (parseBoolean(req.body.dokumen_lengkap) ? 1 : 0)
        : Number(lamaRows[0].dokumen_lengkap);

    await pool.query(
      'UPDATE pemohon_prodeo SET punya_kartu_bansos = ?, dokumen_lengkap = ?, updated_by = ? WHERE id = ?',
      [punyaBansos, dokumenLengkap, req.session.user.id, id]
    );

    await catatAudit(req, {
      aksi: 'VERIFIKASI_PEMOHON',
      entitas: 'pemohon',
      entitasId: id,
      detail: { punya_kartu_bansos: Boolean(punyaBansos), dokumen_lengkap: Boolean(dokumenLengkap) },
    });

    const [rows] = await pool.query(`${selectPemohon} WHERE p.id = ?`, [id]);
    res.json({ success: true, message: 'Status verifikasi dokumen berhasil diperbarui.', data: rows[0] });
  } catch (err) {
    next(err);
  }
}

async function deletePemohon(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ success: false, message: 'ID pemohon tidak valid.' });
      return;
    }

    const [rows] = await pool.query(
      'SELECT nama_pemohon, foto_kartu_path, foto_sktm_path FROM pemohon_prodeo WHERE id = ?',
      [id]
    );
    if (rows.length === 0) {
      res.status(404).json({ success: false, message: 'Data pemohon tidak ditemukan.' });
      return;
    }

    await pool.query('DELETE FROM pemohon_prodeo WHERE id = ?', [id]);
    if (rows[0].foto_kartu_path) await hapusFoto(rows[0].foto_kartu_path);
    if (rows[0].foto_sktm_path) await hapusFoto(rows[0].foto_sktm_path);

    await catatAudit(req, {
      aksi: 'HAPUS_PEMOHON',
      entitas: 'pemohon',
      entitasId: id,
      detail: { nama: rows[0].nama_pemohon },
    });

    res.json({ success: true, message: 'Data pemohon berhasil dihapus.' });
  } catch (err) {
    next(err);
  }
}

// Dokumen hanya dapat dilihat admin, melalui endpoint yang memeriksa otorisasi.
async function getFoto(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ success: false, message: 'ID pemohon tidak valid.' });
      return;
    }
    const jenis = String(req.query?.jenis || 'kartu').toLowerCase();
    const kolom = jenis === 'sktm' ? 'foto_sktm_path' : 'foto_kartu_path';
    const [rows] = await pool.query(
      `SELECT ${kolom} AS path_dokumen FROM pemohon_prodeo WHERE id = ?`,
      [id]
    );
    const target = resolveFoto(rows[0]?.path_dokumen);
    if (!target) {
      res.status(404).json({ success: false, message: 'Foto tidak tersedia.' });
      return;
    }
    try {
      await fs.access(target.absolute);
    } catch {
      res.status(404).json({ success: false, message: 'Berkas foto tidak ditemukan.' });
      return;
    }

    res.setHeader('Content-Type', target.mime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Cache-Control', 'private, no-store');
    res.sendFile(target.absolute);
  } catch (err) {
    next(err);
  }
}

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

module.exports = {
  getPemohon,
  getPemohonById,
  createPemohon,
  updatePemohon,
  verifikasiPemohon,
  deletePemohon,
  getFoto,
  getPekerjaan,
  parseBoolean,
  normalisasiHp,
  validHp,
};
