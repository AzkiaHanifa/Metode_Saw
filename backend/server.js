const express = require('express');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const helmet = require('helmet');
const cors = require('cors');
require('dotenv').config();

const { testConnection } = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const prodeoRoutes = require('./routes/prodeoRoutes');
const { apiLimiter } = require('./middleware/rateLimit');
const { originDiizinkan } = require('./middleware/auth');

const app = express();
const PORT = Number(process.env.PORT || 5000);
const isProduction = process.env.NODE_ENV === 'production';
const APP_ORIGIN = process.env.APP_ORIGIN || 'http://127.0.0.1:5173';

if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'same-site' },
  })
);
app.use(
  cors({
    origin: (origin, callback) => {
      // Permintaan tanpa Origin (mis. curl) dan permintaan same-origin diizinkan.
      if (!origin || originDiizinkan(origin, { get: () => undefined })) {
        callback(null, true);
        return;
      }
      callback(null, APP_ORIGIN.split(',').map((item) => item.trim()).includes(origin));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
  })
);
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));

// Sesi disimpan di MySQL. Cookie hanya berisi session id (HttpOnly).
const sessionStore = new MySQLStore({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'db_prodeo_saw',
  createDatabaseTable: false,
  clearExpired: true,
  checkExpirationInterval: 15 * 60 * 1000,
});

app.use(
  session({
    name: process.env.SESSION_NAME || 'spk_prodeo_sid',
    secret: process.env.SESSION_SECRET,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'strict',
      maxAge: Number(process.env.SESSION_MAX_AGE_MINUTES || 120) * 60 * 1000,
    },
  })
);

app.get('/api/health', (_req, res) => {
  res.json({ success: true, message: 'API SPK Prodeo (SAW) aktif.' });
});

app.use('/api', apiLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/prodeo', prodeoRoutes);

app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Endpoint tidak ditemukan.' });
});

// Pesan error aman: detail teknis hanya di log server.
app.use((err, _req, res, _next) => {
  console.error('[API ERROR]', err.status || 500, err.message);
  const status = Number(err.status) || 500;
  const message =
    status >= 400 && status < 500
      ? err.message
      : 'Terjadi kesalahan pada server. Silakan coba lagi.';
  res.status(status).json({ success: false, message });
});

async function start() {
  try {
    await testConnection();
    console.log(`[DB] Terhubung ke database ${process.env.DB_NAME || 'db_prodeo_saw'}.`);
  } catch (err) {
    console.error('[DB] Gagal terhubung ke MySQL:', err.message);
  }

  app.listen(PORT, '127.0.0.1', () => {
    console.log(`[SERVER] SPK Prodeo SAW berjalan di http://127.0.0.1:${PORT}`);
  });
}

start();
