const express = require('express');
const { uploadFoto } = require('../middleware/upload');
const { requireRole, csrfProtection } = require('../middleware/auth');
const { inputLimiter } = require('../middleware/rateLimit');
const {
  getKriteria,
  updateKriteria,
  buatKriteria,
  ubahKriteria,
  hapusKriteria,
} = require('../controllers/kriteriaController');
const {
  getPemohon,
  getPemohonById,
  createPemohon,
  updatePemohon,
  verifikasiPemohon,
  deletePemohon,
  getFoto,
  getPekerjaan,
} = require('../controllers/pemohonController');
const { getPenilaian, simpanPenilaian } = require('../controllers/penilaianController');
const {
  hitungSaw,
  simpanPerhitungan,
  getPerhitungan,
  getPerhitunganDetail,
  getAuditLog,
} = require('../controllers/sawController');
const { getDashboard } = require('../controllers/dashboardController');

const router = express.Router();

const admin = [requireRole('ADMIN')];

// --- Data referensi untuk form publik (tanpa login) ---
router.get('/pekerjaan', getPekerjaan);

// --- Input pemohon (publik, tanpa login) ---
// Aman: rate limit, token CSRF, validasi, dan pemeriksaan file upload.
router.post('/pemohon', inputLimiter, csrfProtection, uploadFoto, createPemohon);

// --- Manajemen pemohon (admin) ---
router.get('/pemohon', ...admin, getPemohon);
router.get('/pemohon/:id/foto', ...admin, getFoto);
router.get('/pemohon/:id', ...admin, getPemohonById);
router.put('/pemohon/:id', ...admin, csrfProtection, uploadFoto, updatePemohon);
router.patch('/pemohon/:id/verifikasi', ...admin, csrfProtection, verifikasiPemohon);
router.delete('/pemohon/:id', ...admin, csrfProtection, deletePemohon);

// --- Kriteria & bobot (admin) ---
router.get('/kriteria', ...admin, getKriteria);
router.put('/kriteria', ...admin, csrfProtection, updateKriteria);
router.post('/kriteria', ...admin, csrfProtection, buatKriteria);
router.put('/kriteria/:id', ...admin, csrfProtection, ubahKriteria);
router.delete('/kriteria/:id', ...admin, csrfProtection, hapusKriteria);

// --- Penilaian (admin) ---
router.get('/penilaian', ...admin, getPenilaian);
router.put('/penilaian/:pemohonId', ...admin, csrfProtection, simpanPenilaian);

// --- Perhitungan & hasil SAW (admin) ---
router.get('/hitung-saw', ...admin, hitungSaw);
router.post('/perhitungan', ...admin, csrfProtection, simpanPerhitungan);
router.get('/perhitungan', ...admin, getPerhitungan);
router.get('/perhitungan/:id', ...admin, getPerhitunganDetail);

// --- Dashboard & audit (admin) ---
router.get('/dashboard', ...admin, getDashboard);
router.get('/audit-log', ...admin, getAuditLog);

module.exports = router;
