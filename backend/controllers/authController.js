const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { ensureCsrfToken } = require('../middleware/auth');
const { catatAudit } = require('../services/auditService');

const BCRYPT_ROUNDS = 12;
// Hash pembanding agar waktu respons login tidak membocorkan username valid/tidak.
const DUMMY_HASH = '$2a$12$C6UzMDM.H6dfI/f/IKcEe.7dLQOZ0u9Qw7o5J7o0d1y3B8g1pQxK2';

const publicUser = (row) => ({
  id: row.id,
  username: row.username,
  nama_lengkap: row.nama_lengkap,
  role: row.role,
  last_login_at: row.last_login_at || null,
});

function regenerate(req) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => (err ? reject(err) : resolve()));
  });
}

async function login(req, res, next) {
  try {
    const username = String(req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!username || !password) {
      res.status(400).json({ success: false, message: 'Username dan password wajib diisi.' });
      return;
    }
    if (username.length > 50 || password.length > 200) {
      res.status(400).json({ success: false, message: 'Username atau password tidak valid.' });
      return;
    }

    const [rows] = await pool.query(
      'SELECT id, username, nama_lengkap, password_hash, role, is_active, last_login_at FROM app_user WHERE username = ? LIMIT 1',
      [username]
    );
    const user = rows[0];
    const cocok = await bcrypt.compare(password, user?.password_hash || DUMMY_HASH);

    if (!user || !user.is_active || !cocok) {
      await catatAudit(req, {
        aksi: 'LOGIN_GAGAL',
        entitas: 'auth',
        detail: { username, alasan: !user ? 'tidak ditemukan' : !user.is_active ? 'nonaktif' : 'password salah' },
      });
      res.status(401).json({ success: false, message: 'Username atau password salah.' });
      return;
    }

    // Cegah session fixation: session ID baru setelah login.
    await regenerate(req);
    req.session.user = publicUser(user);
    const csrfToken = ensureCsrfToken(req);
    await pool.query('UPDATE app_user SET last_login_at = NOW() WHERE id = ?', [user.id]);
    user.last_login_at = new Date();

    await catatAudit(req, { aksi: 'LOGIN', entitas: 'auth', entitasId: user.id });
    res.json({
      success: true,
      message: 'Login berhasil.',
      user: publicUser(user),
      csrfToken,
    });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res, next) {
  try {
    if (req.session?.user) {
      await catatAudit(req, { aksi: 'LOGOUT', entitas: 'auth', entitasId: req.session.user.id });
    }
    const cookieName = process.env.SESSION_NAME || 'spk_prodeo_sid';
    await new Promise((resolve) => req.session.destroy(() => resolve()));
    res.clearCookie(cookieName, { httpOnly: true, sameSite: 'strict' });
    res.json({ success: true, message: 'Anda telah logout.' });
  } catch (err) {
    next(err);
  }
}

async function sessionInfo(req, res, next) {
  try {
    const [rows] = await pool.query(
      'SELECT id, username, nama_lengkap, role, is_active, last_login_at FROM app_user WHERE id = ? LIMIT 1',
      [req.session.user.id]
    );
    const user = rows[0];
    if (!user || !user.is_active) {
      await new Promise((resolve) => req.session.destroy(() => resolve()));
      res.status(401).json({ success: false, message: 'Sesi berakhir. Silakan login kembali.' });
      return;
    }
    const csrfToken = ensureCsrfToken(req);
    res.json({ success: true, user: publicUser(user), csrfToken });
  } catch (err) {
    next(err);
  }
}

// Token CSRF untuk pengunjung yang belum login (form input publik).
function csrfToken(req, res) {
  res.json({ success: true, csrfToken: ensureCsrfToken(req) });
}

function validasiPasswordBaru(password) {
  if (typeof password !== 'string' || password.length < 10) {
    return 'Password baru minimal 10 karakter.';
  }
  if (password.length > 200) return 'Password baru terlalu panjang.';
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password baru harus memuat huruf dan angka.';
  }
  return null;
}

async function changePassword(req, res, next) {
  try {
    const current = String(req.body?.current_password || '');
    const next_ = String(req.body?.new_password || '');
    const pesan = validasiPasswordBaru(next_);
    if (pesan) {
      res.status(400).json({ success: false, message: pesan });
      return;
    }

    const [rows] = await pool.query('SELECT password_hash FROM app_user WHERE id = ?', [
      req.session.user.id,
    ]);
    const cocok = await bcrypt.compare(current, rows[0]?.password_hash || DUMMY_HASH);
    if (!cocok) {
      res.status(400).json({ success: false, message: 'Password saat ini salah.' });
      return;
    }

    const hash = await bcrypt.hash(next_, BCRYPT_ROUNDS);
    await pool.query('UPDATE app_user SET password_hash = ? WHERE id = ?', [
      hash,
      req.session.user.id,
    ]);

    // Session ID baru setelah perubahan kredensial.
    const user = req.session.user;
    await regenerate(req);
    req.session.user = user;
    const csrfToken = ensureCsrfToken(req);

    await catatAudit(req, { aksi: 'UBAH_PASSWORD', entitas: 'app_user', entitasId: user.id });
    res.json({ success: true, message: 'Password berhasil diubah.', csrfToken });
  } catch (err) {
    next(err);
  }
}

module.exports = { login, logout, sessionInfo, changePassword, csrfToken };
