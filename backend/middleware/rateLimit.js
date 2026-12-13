const { rateLimit } = require('express-rate-limit');

const message = (text) => ({ success: false, message: text });

// Batas umum seluruh API.
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: message('Terlalu banyak permintaan. Coba lagi beberapa saat lagi.'),
});

// Login: cegah brute force. Percobaan yang gagal dihitung.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: message('Terlalu banyak percobaan login. Tunggu 15 menit lalu coba lagi.'),
});

// Input pemohon: cegah spam dan upload berlebihan.
const inputLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: message('Batas input tercapai (30 per jam). Hubungi admin bila perlu.'),
});

module.exports = { apiLimiter, loginLimiter, inputLimiter };
