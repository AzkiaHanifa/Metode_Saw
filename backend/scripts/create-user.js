#!/usr/bin/env node
/**
 * Buat akun admin atau petugas dengan password acak yang kuat.
 *
 * Pemakaian:
 *   node scripts/create-user.js --username=admin --nama="Administrator SPK" --role=ADMIN
 *   node scripts/create-user.js --username=petugas1 --nama="Petugas PTSP" --role=PETUGAS
 *
 * Opsi:
 *   --password=...   isi sendiri (minimal 10 karakter, huruf dan angka)
 *   --update         ganti password/nama/role akun yang sudah ada
 *
 * Password yang dibuat otomatis hanya ditampilkan sekali. Simpan di tempat aman.
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');

const args = {};
for (const raw of process.argv.slice(2)) {
  if (!raw.startsWith('--')) continue;
  const [key, ...rest] = raw.slice(2).split('=');
  args[key] = rest.length ? rest.join('=') : true;
}

function buatPassword() {
  const charset = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const crypto = require('crypto');
  let out = '';
  do {
    out = '';
    for (let i = 0; i < 18; i += 1) out += charset[crypto.randomInt(charset.length)];
  } while (!/[A-Za-z]/.test(out) || !/[0-9]/.test(out));
  return out;
}

function gagal(pesan) {
  console.error(`[GAGAL] ${pesan}`);
  process.exit(1);
}

async function main() {
  const username = String(args.username || '').trim().toLowerCase();
  const nama = String(args.nama || '').trim();
  const role = String(args.role || '').toUpperCase();

  if (!/^[a-z0-9._-]{3,50}$/.test(username)) {
    gagal('--username wajib 3–50 karakter (huruf kecil, angka, titik, garis bawah, strip).');
  }
  if (nama.length < 3 || nama.length > 100) gagal('--nama wajib 3–100 karakter.');
  if (!['ADMIN', 'PETUGAS'].includes(role)) gagal('--role wajib ADMIN atau PETUGAS.');

  const buatan = typeof args.password !== 'string';
  const password = buatan ? buatPassword() : args.password;
  if (password.length < 10 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    gagal('Password minimal 10 karakter dan harus memuat huruf serta angka.');
  }

  const [existing] = await pool.query('SELECT id FROM app_user WHERE username = ?', [username]);
  const hash = await bcrypt.hash(password, 12);

  if (existing.length > 0) {
    if (!args.update) {
      gagal(`Username "${username}" sudah ada. Tambahkan --update untuk mengganti kredensialnya.`);
    }
    await pool.query(
      'UPDATE app_user SET nama_lengkap = ?, role = ?, password_hash = ?, is_active = 1 WHERE id = ?',
      [nama, role, hash, existing[0].id]
    );
    await pool.query(
      `INSERT INTO audit_log (username, role, aksi, entitas, entitas_id, detail)
       VALUES ('system', 'SYSTEM', 'UBAH_AKUN', 'app_user', ?, ?)`,
      [String(existing[0].id), JSON.stringify({ role, oleh: 'create-user.js' })]
    );
    console.log(`[OK] Akun "${username}" diperbarui (role ${role}).`);
  } else {
    const [result] = await pool.query(
      'INSERT INTO app_user (username, nama_lengkap, password_hash, role) VALUES (?, ?, ?, ?)',
      [username, nama, hash, role]
    );
    await pool.query(
      `INSERT INTO audit_log (username, role, aksi, entitas, entitas_id, detail)
       VALUES ('system', 'SYSTEM', 'BUAT_AKUN', 'app_user', ?, ?)`,
      [String(result.insertId), JSON.stringify({ role, oleh: 'create-user.js' })]
    );
    console.log(`[OK] Akun "${username}" dibuat (role ${role}).`);
  }

  if (buatan) {
    console.log('');
    console.log('  ================= KREDENSIAL (tampil sekali) =================');
    console.log(`  Username : ${username}`);
    console.log(`  Password : ${password}`);
    console.log('  ============================================================');
    console.log('  Simpan password ini di tempat aman, lalu login dan segera ganti.');
  }
}

main()
  .catch((err) => gagal(err.message))
  .finally(() => pool.end());
