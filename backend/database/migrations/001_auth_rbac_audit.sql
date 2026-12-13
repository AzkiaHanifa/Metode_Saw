-- =====================================================================
-- MIGRATION 001 — Autentikasi, RBAC, nomor HP, snapshot SAW, audit log
-- Database: db_prodeo_saw (MariaDB 10.4+)
-- Aman dijalankan ulang (idempotent). Tidak menghapus data existing.
-- Rollback: lihat backend/database/migrations/001_rollback.sql
-- =====================================================================

USE db_prodeo_saw;

-- ---------------------------------------------------------------------
-- 1. Pengguna aplikasi (ADMIN / PETUGAS) — password bcrypt, bukan plaintext
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS app_user (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL,
  nama_lengkap VARCHAR(100) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('ADMIN', 'PETUGAS') NOT NULL DEFAULT 'PETUGAS',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_app_user_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 2. Sesi login (disimpan di MySQL, cookie hanya berisi session id)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sessions (
  session_id VARCHAR(128) NOT NULL,
  expires INT UNSIGNED NOT NULL,
  data MEDIUMTEXT,
  PRIMARY KEY (session_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 3. Kriteria: status aktif + urutan + kode unik + presisi bobot
-- ---------------------------------------------------------------------
ALTER TABLE kriteria
  MODIFY COLUMN bobot DECIMAL(6,4) NOT NULL DEFAULT 0.0000;

ALTER TABLE kriteria
  ADD COLUMN IF NOT EXISTS is_active TINYINT(1) NOT NULL DEFAULT 1 AFTER bobot,
  ADD COLUMN IF NOT EXISTS urutan INT NOT NULL DEFAULT 0 AFTER is_active;

UPDATE kriteria SET urutan = CASE kode
  WHEN 'C1' THEN 1 WHEN 'C2' THEN 2 WHEN 'C3' THEN 3
  WHEN 'C4' THEN 4 WHEN 'C5' THEN 5 ELSE urutan END
WHERE urutan = 0;

ALTER TABLE kriteria
  ADD UNIQUE INDEX IF NOT EXISTS uq_kriteria_kode (kode);

-- ---------------------------------------------------------------------
-- 4. Pemohon: nomor HP (VARCHAR, nol depan aman), audit ringan, index
-- ---------------------------------------------------------------------
ALTER TABLE pemohon_prodeo
  ADD COLUMN IF NOT EXISTS nomor_hp VARCHAR(20) NOT NULL DEFAULT '' AFTER nik_atau_perkara,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ON UPDATE CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS created_by INT NULL,
  ADD COLUMN IF NOT EXISTS updated_by INT NULL;

ALTER TABLE pemohon_prodeo
  ADD INDEX IF NOT EXISTS idx_pemohon_nama (nama_pemohon),
  ADD INDEX IF NOT EXISTS idx_pemohon_nik (nik_atau_perkara),
  ADD INDEX IF NOT EXISTS idx_pemohon_hp (nomor_hp),
  ADD INDEX IF NOT EXISTS idx_pemohon_created (created_at);

-- ---------------------------------------------------------------------
-- 5. Snapshot perhitungan SAW (hasil historis tidak berubah saat bobot berubah)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS perhitungan_saw (
  id INT AUTO_INCREMENT PRIMARY KEY,
  waktu DATETIME NOT NULL,
  dihitung_oleh INT NULL,
  nama_penghitung VARCHAR(100) NULL,
  total_bobot DECIMAL(8,4) NOT NULL,
  jumlah_pemohon INT NOT NULL,
  jumlah_kriteria INT NOT NULL,
  snapshot_kriteria LONGTEXT NULL,
  snapshot_batas LONGTEXT NULL,
  jumlah_sangat_layak INT NOT NULL DEFAULT 0,
  jumlah_layak INT NOT NULL DEFAULT 0,
  jumlah_kurang_layak INT NOT NULL DEFAULT 0,
  keterangan VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_perhitungan_waktu (waktu),
  CONSTRAINT fk_perhitungan_user FOREIGN KEY (dihitung_oleh)
    REFERENCES app_user(id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS perhitungan_saw_detail (
  id INT AUTO_INCREMENT PRIMARY KEY,
  perhitungan_id INT NOT NULL,
  pemohon_id INT NULL,
  nama_pemohon VARCHAR(100) NOT NULL,
  nik_atau_perkara VARCHAR(50) NOT NULL,
  nomor_hp VARCHAR(20) NULL,
  peringkat INT NOT NULL,
  nilai_v DECIMAL(10,6) NOT NULL,
  label VARCHAR(20) NOT NULL,
  nilai_x LONGTEXT NULL,
  nilai_r LONGTEXT NULL,
  KEY idx_detail_perhitungan (perhitungan_id, peringkat),
  CONSTRAINT fk_detail_perhitungan FOREIGN KEY (perhitungan_id)
    REFERENCES perhitungan_saw(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_detail_pemohon FOREIGN KEY (pemohon_id)
    REFERENCES pemohon_prodeo(id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 6. Audit log (append-only dari sisi aplikasi)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_log (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  username VARCHAR(50) NULL,
  role VARCHAR(20) NULL,
  aksi VARCHAR(50) NOT NULL,
  entitas VARCHAR(50) NOT NULL,
  entitas_id VARCHAR(50) NULL,
  detail LONGTEXT NULL,
  ip_address VARCHAR(45) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_audit_waktu (created_at),
  KEY idx_audit_entitas (entitas, entitas_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
