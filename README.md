# SPK Seleksi Bantuan Prodeo — Metode SAW

Sistem Pendukung Keputusan kelayakan layanan Prodeo untuk Pengadilan Agama Kota Cimahi.
Aplikasi terdiri dari dua bagian:

- **Halaman utama publik** (`/`): langsung menampilkan form input dan verifikasi pemohon.
  Tidak perlu login, tanpa menu admin.
- **Admin panel** (`/admin/login`, lalu `/admin/dashboard`): login khusus admin,
  pengelolaan pemohon, kriteria, bobot, penilaian, perhitungan SAW, hasil
  perangkingan, riwayat, dan audit log.

Stack tidak berubah dari aplikasi sebelumnya: **React + Vite** (frontend) dan
**Node.js + Express + MySQL/MariaDB** (backend). CSS memakai CSS variables tanpa framework.

---

## 1. Struktur proyek

```
backend/
  config/db.js                  pool MySQL
  controllers/                  auth, pemohon, kriteria, penilaian, SAW, dashboard
  middleware/                   auth (session, RBAC, CSRF), rate limit, upload
  routes/                       authRoutes.js, prodeoRoutes.js
  services/                     sawService, storageService, auditService
  storage/uploads/              dokumen privat (di luar web root)
  uploads/                      foto lama (legacy, tidak lagi disajikan statis)
  database/
    db_prodeo_saw.sql           skema awal + data kriteria/pekerjaan/pemohon
    migrations/001_auth_rbac_audit.sql
    migrations/001_rollback.sql
    migrations/002_penilaian.sql
    backup/                     hasil backup (diabaikan git, kecuali .gitkeep)
  scripts/                      create-user, test-api, test-security, backup/restore
  server.js
frontend/
  src/pages/                    PemohonPage (form publik)
  src/admin/                    AdminLoginPage, layout admin + 9 halaman admin
  src/auth/AuthContext.jsx
  src/api.js                    axios + token CSRF + penanganan 401
  vite.config.js                proxy /api → 127.0.0.1:5000
frontend(contoh)/               referensi desain PA Cimahi (tidak diubah)
```

## 2. Arsitektur dan alur data

1. Pengunjung membuka `/` tanpa login, lalu mengisi form pemohon.
2. `GET /api/auth/csrf` memberi token CSRF untuk sesi pengunjung, lalu form mengirim
   `multipart/form-data` ke `POST /api/prodeo/pemohon`.
3. Backend memvalidasi input, memeriksa magic bytes foto, menyimpan file dengan nama
   acak di `backend/storage/uploads/`, lalu menulis data ke MySQL.
4. Admin login (`/admin/login`), mengelola bobot/kriteria/penilaian.
5. `GET /api/prodeo/hitung-saw` menghitung matriks X, R, V, dan perangkingan.
6. `POST /api/prodeo/perhitungan` menyimpan snapshot permanen (kriteria, bobot, nilai).

Semua data tersimpan di MySQL. Tidak ada `localStorage` untuk data pemohon atau token.

## 3. Persyaratan

- Node.js 18+ (diuji Node 24)
- MySQL 8 / MariaDB 10.4+ (diuji MariaDB 10.4.32 dari XAMPP)
- npm

## 4. Instalasi

```bash
cd backend && npm install
cd ../frontend && npm install
```

### 4.1 Environment backend

Salin `backend/.env.example` menjadi `backend/.env`, lalu isi:

| Variabel | Keterangan |
|---|---|
| `PORT` | Port API (5000) |
| `NODE_ENV` | `development` atau `production` |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Koneksi MySQL |
| `SESSION_SECRET` | String acak panjang (`openssl rand -hex 32`) |
| `SESSION_NAME` | Nama cookie session |
| `SESSION_MAX_AGE_MINUTES` | Masa berlaku sesi (120) |
| `APP_ORIGIN` | Origin frontend yang diizinkan (`http://127.0.0.1:5173`) |
| `TRUST_PROXY` | `1` jika di belakang reverse proxy HTTPS |

Jangan commit `.env`. File ini sudah masuk `.gitignore`.

### 4.2 Database

Untuk instalasi baru:

```bash
C:/xampp/mysql/bin/mysql.exe -u root < backend/database/db_prodeo_saw.sql
C:/xampp/mysql/bin/mysql.exe -u root < backend/database/migrations/001_auth_rbac_audit.sql
C:/xampp/mysql/bin/mysql.exe -u root < backend/database/migrations/002_penilaian.sql
```

Untuk database yang sudah berjalan (kondisi proyek ini), cukup migration 001 dan 002.
Migration bersifat idempotent dan tidak menghapus data.

**Akun database aplikasi** (buat sekali, ganti password):

```sql
CREATE USER 'prodeo_app'@'localhost' IDENTIFIED BY '<password_kuat>';
GRANT SELECT, INSERT, UPDATE, DELETE ON db_prodeo_saw.* TO 'prodeo_app'@'localhost';
FLUSH PRIVILEGES;
```

Aplikasi tidak memakai akun `root`. Akun `prodeo_app` tidak punya hak DDL.

## 5. Membuat akun admin pertama

Form input pemohon bersifat publik dan tidak perlu akun. Hanya admin yang memakai
login. Tidak ada registrasi publik; akun dibuat dari server:

```bash
cd backend
node scripts/create-user.js --username=admin --nama="Administrator SPK Prodeo" --role=ADMIN
```

Password acak 18 karakter ditampilkan **sekali**. Simpan di tempat aman, lalu ganti
melalui **Admin Panel → Pengaturan Admin**. Opsi lain:

```bash
node scripts/create-user.js --username=admin --nama="Admin" --role=ADMIN --password='PasswordKuat123'
node scripts/create-user.js --username=admin --nama="Admin" --role=ADMIN --update
```

## 6. Menjalankan aplikasi

```bash
# Terminal 1
cd backend
npm start            # http://127.0.0.1:5000

# Terminal 2
cd frontend
npm run dev          # http://127.0.0.1:5173
```

Buka `http://localhost:5174` untuk form input pemohon (tanpa login) dan
`http://localhost:5174/admin/login` untuk login admin. Frontend memakai proxy Vite
`/api`, sehingga cookie session tetap same-origin.
Pada produksi, letakkan frontend dan `/api` di origin yang sama (reverse proxy) dan aktifkan HTTPS.

## 7. Hak akses

| Fitur | Publik | PETUGAS | ADMIN |
|---|---|---|---|
| Form input & upload pemohon | ya | ya | ya |
| Daftar/nilai/hasil SAW | tidak | tidak | ya |
| Lihat dokumen pemohon | tidak | ya |
| Daftar/detail/edit/hapus pemohon | tidak | ya |
| Kriteria & bobot | tidak | ya |
| Penilaian | tidak | ya |
| Hitung SAW, matriks, ranking | tidak | ya |
| Riwayat & audit log | tidak | ya |
| Dashboard | tidak | ya |

Pemeriksaan dilakukan di backend (`requireRole`), bukan hanya menyembunyikan menu.
Prinsip default-deny: setiap endpoint diberi middleware peran eksplisit.

## 8. API

### Autentikasi (`/api/auth`)
| Metode | Path | Akses |
|---|---|---|
| GET | `/csrf` | publik (token CSRF untuk form) |
| POST | `/login` | publik, rate limit 10/15 menit |
| GET | `/session` | login |
| POST | `/logout` | login + CSRF |
| POST | `/change-password` | login + CSRF |

### Prodeo (`/api/prodeo`)
| Metode | Path | Akses |
|---|---|---|
| GET | `/pekerjaan` | publik |
| POST | `/pemohon` | publik + CSRF, rate limit 30/jam |
| GET | `/pemohon` | ADMIN (cari, filter, pagination) |
| GET | `/pemohon/:id` | ADMIN |
| GET | `/pemohon/:id/foto` | ADMIN (dokumen privat) |
| PUT | `/pemohon/:id` | ADMIN + CSRF |
| DELETE | `/pemohon/:id` | ADMIN + CSRF |
| GET | `/kriteria` | ADMIN |
| PUT | `/kriteria` | ADMIN + CSRF (bobot + status aktif, atomik) |
| POST | `/kriteria` | ADMIN + CSRF |
| PUT | `/kriteria/:id` | ADMIN + CSRF |
| DELETE | `/kriteria/:id` | ADMIN + CSRF |
| GET | `/penilaian` | ADMIN |
| PUT | `/penilaian/:pemohonId` | ADMIN + CSRF |
| GET | `/hitung-saw` | ADMIN |
| POST | `/perhitungan` | ADMIN + CSRF (simpan snapshot) |
| GET | `/perhitungan` | ADMIN |
| GET | `/perhitungan/:id` | ADMIN |
| GET | `/dashboard` | ADMIN |
| GET | `/audit-log` | ADMIN |

## 9. Algoritma SAW (tidak diubah)

1. Matriks keputusan **X** dari data pemohon.
2. Normalisasi **R**:
   - benefit: `r = x / max(x)`
   - cost: `r = min(x) / x`
3. Nilai preferensi `V = Σ (w × r)`.
4. Perangkingan dari V tertinggi.

Aturan konversi tetap:
- Kartu bansos dan SKTM: `true = 2`, `false = 1`.
- Penghasilan 0 menjadi 1 sebelum normalisasi cost.
- Status pekerjaan memakai `nilai_skor` yang sudah ada.
- Ambang: `V ≥ 0.75` Sangat Layak, `0.50–0.74` Layak, `< 0.50` Kurang Layak.

Hasil pengujian dengan data existing: Siti Aminah 1.0000 (Sangat Layak),
Dedi Kurniawan 0.5875 (Layak), Rina Marlina 0.2958 (Kurang Layak) — identik
dengan hasil sebelum refactor.

**Perbedaan yang disengaja dan dilaporkan:**
- Kode lama membulatkan V ke 4 desimal sebelum mengurutkan. Perilaku ini
  dipertahankan agar hasil identik, sesuai instruksi "ikuti source code".
- Total bobot divalidasi dengan toleransi `0.0001` pada kolom `DECIMAL(6,4)`.
- Kriteria inti C1–C5 tidak dapat dihapus karena terhubung langsung ke kolom data
  pemohon. Kriteria tambahan bisa dibuat, dinilai manual, lalu diaktifkan bersama
  pengaturan bobot di menu **Bobot Kriteria** (satu transaksi) agar total tetap 1.00.

## 10. Database

### Sebelum refactor
- `kriteria` (id, kode, nama_kriteria, atribut, bobot DECIMAL(4,2))
- `sub_kriteria_pekerjaan` (id, nama_pekerjaan, nilai_skor)
- `pemohon_prodeo` (id, nama, nik_atau_perkara, penghasilan, jumlah_tanggungan,
  id_pekerjaan, punya_kartu_bansos, foto_kartu_path, dokumen_lengkap, created_at)
- Tidak ada autentikasi, audit, atau snapshot hasil.

### Sesudah refactor (seluruh data lama dipertahankan)
- `pemohon_prodeo`: tambah `nomor_hp VARCHAR(20)`, `updated_at`, `created_by`,
  `updated_by`, index pencarian.
- `kriteria`: `bobot` menjadi `DECIMAL(6,4)`, tambah `is_active`, `urutan`, unique `kode`.
- Baru: `app_user`, `sessions`, `perhitungan_saw`, `perhitungan_saw_detail`,
  `audit_log`, `penilaian_pemohon`.
- Foreign key: pemohon→pekerjaan, detail→perhitungan, detail→pemohon (SET NULL),
  perhitungan→app_user (SET NULL), penilaian→pemohon/kriteria (CASCADE).

### Migration
| File | Isi |
|---|---|
| `001_auth_rbac_audit.sql` | user, session, kolom HP/audit, snapshot, audit log |
| `002_penilaian.sql` | tabel penilaian kriteria tambahan |
| `001_rollback.sql` | membatalkan struktur 001 tanpa menghapus pemohon/kriteria |

Rollback hanya untuk struktur; data pemohon, kriteria, dan pekerjaan tidak dihapus.
Selalu backup sebelum rollback.

## 11. Backup dan restore

### Backup database

```bash
bash backend/scripts/backup-db.sh
# hasil: backend/database/backup/db_prodeo_saw_YYYYMMDD_HHMMSS.sql
```

### Backup dokumen privat

```bash
bash backend/scripts/backup-uploads.sh
# hasil: backend/database/backup/uploads_YYYYMMDD_HHMMSS.tar.gz
```

Simpan arsip dokumen terpisah dari database dan jangan unggah ke repositori.

### Restore

```bash
# Akun aplikasi hanya punya DML; restore butuh DDL.
RESTORE_USER=root RESTORE_PASSWORD= bash backend/scripts/restore-db.sh \
  backend/database/backup/db_prodeo_saw_20261212_220433.sql --yes

# Kembalikan dokumen
tar -xzf backend/database/backup/uploads_20261212_220433.tar.gz -C backend/storage
```

Uji restore sudah dilakukan ke database sementara: 3 pemohon, 5 kriteria, 2 akun
berhasil dipulihkan. Database uji kemudian dihapus.

### Bila migration gagal
1. Jangan jalankan ulang perintah destruktif.
2. Restore dari backup terakhir.
3. Periksa pesan error; migration memakai `IF NOT EXISTS` sehingga aman diulang
   selama tidak ada perubahan manual pada kolom.
4. Bila perlu membatalkan struktur, jalankan `migrations/001_rollback.sql` setelah backup.

## 12. Keamanan yang diterapkan

- Password: **bcrypt 12 rounds**, tidak ada plaintext, tidak ada password default.
- Session: cookie `HttpOnly`, `SameSite=Strict`, `Secure` saat `NODE_ENV=production`,
  disimpan di MySQL, ID diregenerasi setelah login dan setelah ganti password,
  kedaluwarsa 120 menit (sliding).
- CSRF: token per session + header `X-CSRF-Token` + cek `Origin` pada semua
  permintaan yang mengubah data.
- Rate limit: login 10/15 menit, input pemohon 30/jam, API 600/15 menit.
- RBAC backend: default deny, `requireRole` untuk setiap endpoint.
- SQL: seluruh query memakai prepared statement; akun MySQL aplikasi tanpa hak DDL.
- Upload: MIME + magic bytes (JPEG/PNG/WEBP), maksimal 2 MB, nama file acak,
  disimpan di `storage/uploads` di luar web root, tidak ada URL statis.
- Dokumen: hanya `GET /api/prodeo/pemohon/:id/foto` dengan peran ADMIN, cache `no-store`,
  `nosniff`, dan nama file diverifikasi terhadap path traversal.
- Header: Helmet, `X-Powered-By` dimatikan, CORS dan cek `Origin` hanya untuk host
  aplikasi (`APP_ORIGIN`, daftar dipisah koma).
- Endpoint publik dibatasi: hanya `GET /auth/csrf`, `GET /prodeo/pekerjaan`, dan
  `POST /prodeo/pemohon`. Semua data pemohon, kriteria, bobot, dan hasil SAW tetap
  butuh login ADMIN.
- Error: pesan generik, stack trace hanya di log server, data pribadi tidak dicatat.
- Audit log: mencatat aksi, pengguna, entitas, IP, dan detail non-sensitif
  (tidak menyimpan password, token, NIK, atau isi dokumen).

### Kebijakan retensi data
- Data pemohon disimpan selama proses layanan prodeo berjalan.
- Penghapusan data oleh admin juga menghapus file foto terkait.
- Snapshot perhitungan historis tidak ikut berubah atau terhapus saat data berubah.
- Backup database disimpan maksimal 30 hari, lalu dihapus manual/terjadwal.
- Audit log disimpan minimal 1 tahun untuk keperluan pemeriksaan.

### Catatan deployment
- Gunakan HTTPS dan set `NODE_ENV=production`, `TRUST_PROXY=1`.
- Jalankan frontend dan API pada origin yang sama.
- Batasi akses folder `backend/` dan `storage/` di web server.
- Ganti password akun awal setelah login pertama.

## 13. Pengujian

```bash
cd backend
node scripts/test-api.mjs --admin-pass=... --petugas-pass=...
node scripts/test-security.mjs --admin-pass=... --petugas-pass=...
bash scripts/test-routing.sh   # uji akses publik + admin
cd ../frontend && npm run build
```

Hasil terakhir:
- Functional API: **41 PASS, 0 FAIL**
- Security: **19 PASS, 0 FAIL**
- Build frontend: **berhasil** (132 modul)
- Perbandingan SAW: identik dengan hasil lama.

Uji keamanan mencakup akses tanpa login, CSRF, origin asing, session regeneration,
upload palsu/oversize, path traversal, SQL injection, mass assignment, dan brute force.
Tidak ada pengujian terhadap sistem eksternal/production.
