const crypto = require('crypto');

// Token CSRF disimpan di session, bukan di localStorage.
function ensureCsrfToken(req) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }
  return req.session.csrfToken;
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function requireAuth(req, res, next) {
  if (!req.session?.user) {
    res.status(401).json({ success: false, message: 'Anda belum login. Silakan login terlebih dahulu.' });
    return;
  }
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.session?.user) {
      res.status(401).json({ success: false, message: 'Anda belum login. Silakan login terlebih dahulu.' });
      return;
    }
    if (!roles.includes(req.session.user.role)) {
      res.status(403).json({ success: false, message: 'Anda tidak memiliki hak akses untuk tindakan ini.' });
      return;
    }
    next();
  };
}

// Origin diizinkan bila ada di APP_ORIGIN (daftar dipisah koma) atau sama dengan host permintaan.
function originDiizinkan(origin, req) {
  const daftar = String(process.env.APP_ORIGIN || 'http://127.0.0.1:5173')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  if (daftar.includes(origin)) return true;
  try {
    const host = req.get('host');
    return Boolean(host) && new URL(origin).host === host;
  } catch {
    return false;
  }
}

// Perlindungan CSRF: token session + header X-CSRF-Token + cek Origin.
function csrfProtection(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }

  const origin = req.get('origin');
  if (origin && !originDiizinkan(origin, req)) {
    res.status(403).json({ success: false, message: 'Origin permintaan tidak diizinkan.' });
    return;
  }

  const token = req.get('x-csrf-token');
  if (!safeEqual(token, req.session?.csrfToken)) {
    res.status(403).json({ success: false, message: 'Token keamanan tidak valid. Muat ulang halaman.' });
    return;
  }
  next();
}

module.exports = {
  ensureCsrfToken,
  requireAuth,
  requireRole,
  csrfProtection,
  safeEqual,
  originDiizinkan,
};
