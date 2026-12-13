const multer = require('multer');

// Simpan sementara di memori agar tipe file bisa diperiksa sebelum ditulis.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 2 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
      return;
    }
    cb(new Error('Format lampiran harus JPG, PNG, atau WEBP.'));
  },
});

// Bungkus multer agar error ukuran/format menjadi pesan JSON yang aman.
const uploadFoto = (req, res, next) => {
  upload.fields([
    { name: 'foto_kartu', maxCount: 1 },
    { name: 'foto_sktm', maxCount: 1 },
  ])(req, res, (err) => {
    if (!err) {
      next();
      return;
    }
    const teks =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Ukuran setiap lampiran maksimal 2 MB.'
        : err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE'
          ? 'Maksimal satu foto kartu bansos dan satu foto dokumen SKTM.'
          : err.message || 'Gagal mengunggah lampiran.';
    res.status(400).json({ success: false, message: teks });
  });
};

module.exports = { uploadFoto };
