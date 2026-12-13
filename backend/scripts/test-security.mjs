/**
 * Uji keamanan SPK Prodeo (lingkungan development lokal).
 * Jalankan: node scripts/test-security.mjs --admin-pass=... --petugas-pass=...
 * Catatan: uji brute-force dijalankan terakhir dan memblokir login dari IP ini
 * selama 15 menit. Restart backend untuk mengosongkan limiter.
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
const record = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

class Client {
  constructor() { this.cookies = new Map(); this.csrf = null; }
  sid() { return this.cookies.get('spk_prodeo_sid') || null; }
  cookieHeader() { return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; '); }
  saveCookies(res) {
    for (const line of res.headers.getSetCookie ? res.headers.getSetCookie() : []) {
      const [pair] = line.split(';');
      const idx = pair.indexOf('=');
      if (idx > 0) this.cookies.set(pair.slice(0, idx).trim(), pair.slice(idx + 1).trim());
    }
  }
  async req(method, path, { json, form, headers = {} } = {}) {
    const h = { Origin: ORIGIN, ...headers };
    if (this.cookies.size) h.Cookie = this.cookieHeader();
    if (this.csrf && !h['X-CSRF-Token']) h['X-CSRF-Token'] = this.csrf;
    let body;
    if (json !== undefined) { h['Content-Type'] = 'application/json'; body = JSON.stringify(json); }
    else if (form) body = form;
    const res = await fetch(`${BASE}${path}`, { method, headers: h, body });
    this.saveCookies(res);
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch { data = {}; }
    if (path === '/auth/login' && res.status === 200 && data.csrfToken) {
      this.csrf = data.csrfToken;
    }
    return { status: res.status, data, headers: res.headers };
  }
}

async function main() {
  // 1. Security headers
  const health = await fetch(`${BASE}/health`);
  record('Header X-Content-Type-Options: nosniff', health.headers.get('x-content-type-options') === 'nosniff');
  record('Header X-Frame-Options ada', Boolean(health.headers.get('x-frame-options')));
  record('Header X-Powered-By tidak ada', !health.headers.get('x-powered-by'));

  // 2. Akses tanpa login
  for (const path of ['/prodeo/kriteria', '/prodeo/pemohon', '/prodeo/hitung-saw', '/prodeo/dashboard', '/prodeo/audit-log']) {
    const res = await fetch(`${BASE}${path}`);
    record(`Tanpa login ${path} → 401`, res.status === 401, `status ${res.status}`);
  }

  const admin = new Client();
  const login1 = await admin.req('POST', '/auth/login', { json: { username: 'admin', password: args['admin-pass'] } });
  record('Login admin berhasil', login1.status === 200);
  const sid1 = admin.sid();

  // 3. Regenerasi session ID saat login ulang
  const login2 = await admin.req('POST', '/auth/login', { json: { username: 'admin', password: args['admin-pass'] } });
  const sid2 = admin.sid();
  record('Session ID berubah setelah login ulang', login2.status === 200 && sid1 && sid2 && sid1 !== sid2);

  // 4. CSRF
  const tanpaCsrf = await fetch(`${BASE}/prodeo/kriteria`, {
    method: 'PUT',
    headers: { Origin: ORIGIN, Cookie: admin.cookieHeader(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ kriteria: [] }),
  });
  record('PUT tanpa token CSRF → 403', tanpaCsrf.status === 403, `status ${tanpaCsrf.status}`);

  const csrfSalah = await fetch(`${BASE}/prodeo/kriteria`, {
    method: 'PUT',
    headers: {
      Origin: ORIGIN, Cookie: admin.cookieHeader(), 'Content-Type': 'application/json',
      'X-CSRF-Token': 'deadbeef',
    },
    body: JSON.stringify({ kriteria: [] }),
  });
  record('PUT dengan token CSRF salah → 403', csrfSalah.status === 403, `status ${csrfSalah.status}`);

  const originAsing = await fetch(`${BASE}/prodeo/kriteria`, {
    method: 'PUT',
    headers: {
      Origin: 'http://penyerang.example', Cookie: admin.cookieHeader(),
      'Content-Type': 'application/json', 'X-CSRF-Token': admin.csrf,
    },
    body: JSON.stringify({ kriteria: [] }),
  });
  record('Origin asing → 403', originAsing.status === 403, `status ${originAsing.status}`);

  // 5. Mass assignment pada kriteria: field asing harus diabaikan
  const [kriteriaRes] = await Promise.all([admin.req('GET', '/prodeo/kriteria')]);
  const c1 = kriteriaRes.data.data.find((k) => k.kode === 'C1');
  const mass = await admin.req('PUT', `/prodeo/kriteria/${c1.id}`, {
    json: { kode: 'C1', nama_kriteria: c1.nama_kriteria, atribut: c1.atribut, id: 9999, bobot: 0.99 },
  });
  record('Field asing (id) tidak mengubah data', mass.status === 400 || (mass.status === 200 && mass.data.data.find((k) => k.kode === 'C1').id === c1.id));

  // 6. Upload melebihi batas
  const petugas = new Client();
  await petugas.req('POST', '/auth/login', { json: { username: 'petugas1', password: args['petugas-pass'] } });
  const besar = Buffer.alloc(2.5 * 1024 * 1024, 1);
  besar[0] = 0xff; besar[1] = 0xd8; besar[2] = 0xff;
  const fd = new FormData();
  fd.append('nama_pemohon', 'Uji Besar');
  fd.append('nik_atau_perkara', '3273010177770001');
  fd.append('nomor_hp', '081200000000');
  fd.append('penghasilan', '100000');
  fd.append('jumlah_tanggungan', '1');
  fd.append('id_pekerjaan', '2');
  fd.append('foto_kartu', new Blob([besar], { type: 'image/jpeg' }), 'besar.jpg');
  const uploadBesar = await petugas.req('POST', '/prodeo/pemohon', { form: fd });
  record('Upload 2.5 MB ditolak → 400', uploadBesar.status === 400, uploadBesar.data.message);

  // 7. Petugas tidak boleh mengubah data admin
  const petugasPut = await petugas.req('PUT', `/prodeo/pemohon/1`, {
    json: { nama_pemohon: 'Diubah Petugas' },
  });
  record('Petugas PUT pemohon → 403', petugasPut.status === 403, `status ${petugasPut.status}`);

  // 8. Path traversal pada parameter ID
  const trav = await admin.req('GET', '/prodeo/pemohon/../../etc/passwd');
  record('Path traversal ditolak', [400, 404].includes(trav.status), `status ${trav.status}`);

  // 9. Error tidak membocorkan stack trace
  const errRes = await fetch(`${BASE}/prodeo/tidak-ada`);
  const errText = await errRes.text();
  record('404 tanpa stack trace', errRes.status === 404 && !/at \w+ \(|node_modules/.test(errText));

  // 10. Brute force (terakhir)
  let kodeTerakhir = 0;
  for (let i = 0; i < 12; i += 1) {
    const r = await fetch(`${BASE}/auth/login`, {
      method: 'POST',
      headers: { Origin: ORIGIN, 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: `salah-${i}-abcdef` }),
    });
    kodeTerakhir = r.status;
    if (r.status === 429) break;
  }
  record('Brute-force login dibatasi → 429', kodeTerakhir === 429, `status ${kodeTerakhir}`);

  const gagal = results.filter((r) => !r.ok);
  console.log(`\nRINGKASAN: ${results.length - gagal.length} PASS, ${gagal.length} FAIL`);
  process.exit(gagal.length ? 1 : 0);
}

main().catch((err) => {
  console.error('ERROR UJI:', err.message);
  process.exit(2);
});
