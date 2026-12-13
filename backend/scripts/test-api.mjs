/**
 * Uji fungsional dan keamanan API SPK Prodeo.
 * Jalankan backend lebih dulu, lalu:
 *   node scripts/test-api.mjs --admin-pass=... --petugas-pass=...
 * Opsional: --base=http://127.0.0.1:5000/api
 */
const args = Object.fromEntries(
  process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => {
    const [k, ...v] = a.slice(2).split('=');
    return [k, v.join('=')];
  })
);

const BASE = args.base || 'http://127.0.0.1:5000/api';
const ORIGIN = 'http://127.0.0.1:5173';
const results = [];

function record(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

class Client {
  constructor() {
    this.cookies = new Map();
    this.csrf = null;
  }

  cookieHeader() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
  }

  simpanCookie(res) {
    const raw = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const line of raw) {
      const [pair] = line.split(';');
      const idx = pair.indexOf('=');
      if (idx > 0) this.cookies.set(pair.slice(0, idx).trim(), pair.slice(idx + 1).trim());
    }
  }

  async req(method, path, { json, form, csrf = false } = {}) {
    const headers = { Origin: ORIGIN };
    if (this.cookies.size) headers.Cookie = this.cookieHeader();
    if (csrf && this.csrf) headers['X-CSRF-Token'] = this.csrf;

    let body;
    if (json !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(json);
    } else if (form) {
      body = form;
    }

    const res = await fetch(`${BASE}${path}`, { method, headers, body, redirect: 'manual' });
    this.simpanCookie(res);
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch { data = { raw: text }; }
    return { status: res.status, data, headers: res.headers };
  }

  async login(username, password) {
    const res = await this.req('POST', '/auth/login', { json: { username, password } });
    if (res.status === 200) this.csrf = res.data.csrfToken;
    return res;
  }
}

const pngBuffer = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);
const phpBuffer = Buffer.from('<?php echo "x"; ?>');

function formPemohon({ hp = '+62 812-3456-7890', nama = 'Uji Nomor HP', nik = '124/Pdt.G/2026/PA.Cmi' } = {}) {
  const fd = new FormData();
  fd.append('nama_pemohon', nama);
  fd.append('nik_atau_perkara', nik);
  fd.append('nomor_hp', hp);
  fd.append('penghasilan', '750000');
  fd.append('jumlah_tanggungan', '3');
  fd.append('id_pekerjaan', '3');
  fd.append('punya_kartu_bansos', 'true');
  fd.append('dokumen_lengkap', 'true');
  return fd;
}

async function main() {
  if (!args['admin-pass'] || !args['petugas-pass']) {
    console.error('Butuh --admin-pass dan --petugas-pass.');
    process.exit(2);
  }

  // 1. API tanpa login
  let r = await fetch(`${BASE}/prodeo/pemohon`);
  record('API pemohon tanpa login ditolak (401)', r.status === 401, `status ${r.status}`);
  r = await fetch(`${BASE}/prodeo/hitung-saw`);
  record('API hasil SAW tanpa login ditolak (401)', r.status === 401, `status ${r.status}`);
  r = await fetch(`${BASE}/prodeo/kriteria`);
  record('API kriteria tanpa login ditolak (401)', r.status === 401, `status ${r.status}`);

  // 2. Login admin
  const admin = new Client();
  const loginAdmin = await admin.login('admin', args['admin-pass']);
  record('Login admin berhasil', loginAdmin.status === 200 && !!admin.csrf, `status ${loginAdmin.status}`);

  r = await admin.req('GET', '/auth/session');
  record('Session admin valid', r.status === 200 && r.data.user?.role === 'ADMIN');

  r = await admin.req('GET', '/prodeo/dashboard');
  record('Dashboard admin tampil', r.status === 200 && typeof r.data.statistik?.total_pemohon === 'number');

  // 3. Login salah
  const salah = new Client();
  r = await salah.login('admin', 'PasswordSalah123');
  record('Login dengan password salah ditolak (401)', r.status === 401, r.data.message);

  // 4. CSRF
  const csrfAsli = admin.csrf;
  admin.csrf = null;
  r = await admin.req('PUT', '/prodeo/kriteria', { json: { kriteria: [{ id: 1, bobot: 0.3 }] }, csrf: true });
  record('Ubah data tanpa token CSRF ditolak (403)', r.status === 403, `status ${r.status}`);
  admin.csrf = csrfAsli;

  r = await admin.req('PUT', '/prodeo/kriteria', {
    json: { kriteria: [{ id: 1, bobot: 0.3 }] },
    csrf: true,
  });
  record('Origin asing / tanpa data lengkap ditolak', r.status === 400 || r.status === 403, `status ${r.status}`);

  // 5. Bobot
  r = await admin.req('GET', '/prodeo/kriteria');
  const aktif = r.data.data.filter((k) => Number(k.is_active) === 1);
  const bobotAsli = aktif.map((k) => ({ id: k.id, bobot: Number(k.bobot) }));

  const bobotKurang = bobotAsli.map((b, i) => ({ id: b.id, bobot: i === 0 ? b.bobot - 0.1 : b.bobot }));
  r = await admin.req('PUT', '/prodeo/kriteria', { json: { kriteria: bobotKurang }, csrf: true });
  record('Total bobot 0.90 ditolak (400)', r.status === 400, r.data.message);

  r = await admin.req('PUT', '/prodeo/kriteria', {
    json: { kriteria: bobotAsli.map((b) => ({ ...b, bobot: b.bobot * 2 })) },
    csrf: true,
  });
  record('Total bobot 2.00 ditolak (400)', r.status === 400);

  r = await admin.req('PUT', '/prodeo/kriteria', {
    json: { kriteria: [...bobotAsli, { id: 9999, bobot: 0 }] },
    csrf: true,
  });
  record('ID kriteria asing ditolak (400)', r.status === 400);

  r = await admin.req('PUT', '/prodeo/kriteria', { json: { kriteria: bobotAsli }, csrf: true });
  record('Bobot 1.00 tersimpan', r.status === 200 && Math.abs(r.data.total_bobot - 1) < 0.0001);

  // 6. SAW konsisten dengan hasil lama
  r = await admin.req('GET', '/prodeo/hitung-saw');
  const urut = r.data.hasil_perangkingan || [];
  const cari = (nama) => urut.find((h) => h.nama_pemohon === nama);
  record(
    'SAW: Siti Aminah V=1.0000 Sangat Layak',
    cari('Siti Aminah')?.nilai_v === 1 && cari('Siti Aminah')?.label === 'Sangat Layak',
    `V=${cari('Siti Aminah')?.nilai_v}`
  );
  record(
    'SAW: Dedi Kurniawan V=0.5875 Layak',
    cari('Dedi Kurniawan')?.nilai_v === 0.5875 && cari('Dedi Kurniawan')?.label === 'Layak',
    `V=${cari('Dedi Kurniawan')?.nilai_v}`
  );
  record(
    'SAW: Rina Marlina V=0.2958 Kurang Layak',
    cari('Rina Marlina')?.nilai_v === 0.2958 && cari('Rina Marlina')?.label === 'Kurang Layak',
    `V=${cari('Rina Marlina')?.nilai_v}`
  );
  record('Matriks X, R, dan V lengkap', r.data.matriks_x?.length > 0 && r.data.matriks_r?.length > 0 && urut.length > 0);

  // 7. Snapshot
  r = await admin.req('POST', '/prodeo/perhitungan', { json: { keterangan: 'uji otomatis' }, csrf: true });
  const snapshotId = r.data.id;
  record('Snapshot perhitungan tersimpan', r.status === 201 && !!snapshotId, `id ${snapshotId}`);

  r = await admin.req('GET', `/prodeo/perhitungan/${snapshotId}`);
  record(
    'Snapshot menyimpan kriteria, bobot, dan detail',
    r.status === 200 &&
      r.data.data.snapshot_kriteria.length >= 5 &&
      r.data.data.detail.length >= 3
  );

  r = await admin.req('GET', '/prodeo/perhitungan');
  record('Riwayat perhitungan tampil', r.status === 200 && r.data.data.length > 0);

  // 8. Login petugas + RBAC
  const petugas = new Client();
  r = await petugas.login('petugas1', args['petugas-pass']);
  record('Login petugas berhasil', r.status === 200 && r.data.user?.role === 'PETUGAS');

  for (const path of ['kriteria', 'pemohon', 'hitung-saw', 'dashboard', 'audit-log']) {
    r = await petugas.req('GET', `/prodeo/${path}`);
    record(`Petugas ditolak GET /${path} (403)`, r.status === 403, `status ${r.status}`);
  }
  r = await petugas.req('GET', '/prodeo/pekerjaan');
  record('Petugas dapat membaca daftar pekerjaan', r.status === 200 && r.data.data.length > 0);

  // 9. Upload & input
  const fdPalsu = formPemohon({ nama: 'Uji File Palsu', nik: '3273010101900099' });
  fdPalsu.append('foto_kartu', new Blob([phpBuffer], { type: 'image/png' }), 'palsu.png');
  r = await petugas.req('POST', '/prodeo/pemohon', { form: fdPalsu, csrf: true });
  record('Upload file PHP menyamar sebagai PNG ditolak (400)', r.status === 400, r.data.message);

  const fdFoto = formPemohon();
  fdFoto.append('foto_kartu', new Blob([pngBuffer], { type: 'image/png' }), 'kartu.png');
  r = await petugas.req('POST', '/prodeo/pemohon', { form: fdFoto, csrf: true });
  const baru = r.data.data;
  record('Input pemohon dengan foto berhasil (201)', r.status === 201 && !!baru?.id, `id ${baru?.id}`);
  record('Nomor HP +62 dinormalisasi menjadi 08', baru?.nomor_hp === '081234567890', baru?.nomor_hp);

  const fdHp = formPemohon({ hp: '12345', nama: 'Uji HP Salah', nik: '3273010101900088' });
  r = await petugas.req('POST', '/prodeo/pemohon', { form: fdHp, csrf: true });
  record('Nomor HP tidak valid ditolak (400)', r.status === 400, r.data.message);

  // 10. Akses dokumen
  r = await petugas.req('GET', `/prodeo/pemohon/${baru.id}/foto`);
  record('Petugas tidak boleh melihat foto (403)', r.status === 403, `status ${r.status}`);
  r = await admin.req('GET', `/prodeo/pemohon/${baru.id}/foto`);
  record('Admin dapat melihat foto (200)', r.status === 200);
  r = await fetch(`${BASE}/prodeo/pemohon/${baru.id}/foto`);
  record('Publik tidak dapat melihat foto (401)', r.status === 401, `status ${r.status}`);

  // 11. Pencarian & SQL injection
  r = await admin.req('GET', '/prodeo/pemohon?q=' + encodeURIComponent("' OR 1=1 -- "));
  record('Pencarian aman dari SQL injection', r.status === 200 && r.data.pagination.total === 0, `total ${r.data.pagination.total}`);
  r = await admin.req('GET', '/prodeo/pemohon?q=Uji%20Nomor');
  record('Pencarian nama berjalan', r.status === 200 && r.data.pagination.total >= 1);

  // 12. Edit & hapus
  const fdEdit = formPemohon({ hp: '081298765432', nama: 'Uji Nomor HP Edit' });
  r = await admin.req('PUT', `/prodeo/pemohon/${baru.id}`, { form: fdEdit, csrf: true });
  record('Edit pemohon oleh admin berhasil', r.status === 200 && r.data.data.nomor_hp === '081298765432');

  r = await admin.req('DELETE', `/prodeo/pemohon/${baru.id}`, { csrf: true });
  record('Hapus pemohon oleh admin berhasil', r.status === 200);

  // 13. Logout
  r = await petugas.req('POST', '/auth/logout', { csrf: true });
  record('Logout petugas berhasil', r.status === 200);
  r = await petugas.req('GET', '/prodeo/pemohon');
  record('Session berakhir setelah logout (401)', r.status === 401, `status ${r.status}`);

  // 14. Audit log
  r = await admin.req('GET', '/prodeo/audit-log?entitas=pemohon');
  record('Audit log mencatat perubahan pemohon', r.status === 200 && r.data.data.length > 0);

  const gagal = results.filter((x) => !x.ok);
  console.log(`\nRINGKASAN: ${results.length - gagal.length} PASS, ${gagal.length} FAIL`);
  process.exit(gagal.length ? 1 : 0);
}

main().catch((err) => {
  console.error('ERROR UJI:', err.message);
  process.exit(2);
});
