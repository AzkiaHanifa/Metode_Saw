const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');

// Dokumen pribadi disimpan di luar web root statis.
const PRIVATE_DIR = path.join(__dirname, '..', 'storage', 'uploads');
const LEGACY_DIR = path.join(__dirname, '..', 'uploads');

const MIME_BY_EXT = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

// Periksa magic bytes, bukan hanya nama file / MIME dari browser.
function deteksiTipe(buffer) {
  if (!buffer || buffer.length < 12) return null;

  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: '.jpg', mime: 'image/jpeg' };
  }
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (png.every((byte, index) => buffer[index] === byte)) {
    return { ext: '.png', mime: 'image/png' };
  }
  if (
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { ext: '.webp', mime: 'image/webp' };
  }
  return null;
}

async function simpanFoto(file) {
  if (!file) return null;
  const tipe = deteksiTipe(file.buffer);
  if (!tipe) {
    const err = new Error('Isi file bukan gambar JPG, PNG, atau WEBP yang valid.');
    err.status = 400;
    throw err;
  }

  await fs.mkdir(PRIVATE_DIR, { recursive: true });
  const nama = `${crypto.randomBytes(16).toString('hex')}${tipe.ext}`;
  await fs.writeFile(path.join(PRIVATE_DIR, nama), file.buffer, { flag: 'wx', mode: 0o640 });
  return `private/${nama}`;
}

async function hapusFoto(relPath) {
  if (!relPath) return;
  const target = resolveFoto(relPath);
  if (!target) return;
  await fs.unlink(target.absolute).catch(() => {});
}

// Hanya nama file yang dipakai; mencegah path traversal.
function resolveFoto(relPath) {
  if (typeof relPath !== 'string' || relPath.length === 0) return null;
  const bersih = relPath.replace(/^\/+/, '');
  let baseDir = PRIVATE_DIR;
  let nama = bersih;

  if (bersih.startsWith('private/')) {
    nama = bersih.slice('private/'.length);
  } else if (bersih.startsWith('uploads/')) {
    baseDir = LEGACY_DIR;
    nama = bersih.slice('uploads/'.length);
  } else if (!bersih.includes('/')) {
    baseDir = LEGACY_DIR;
  } else {
    return null;
  }

  if (!nama || nama.includes('..') || path.basename(nama) !== nama) return null;
  const ext = path.extname(nama).toLowerCase();
  const mime = MIME_BY_EXT[ext];
  if (!mime) return null;

  return { absolute: path.join(baseDir, nama), mime };
}

module.exports = { simpanFoto, hapusFoto, resolveFoto, deteksiTipe, PRIVATE_DIR };
