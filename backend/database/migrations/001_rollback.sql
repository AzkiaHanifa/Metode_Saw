-- =====================================================================
-- ROLLBACK MIGRATION 001
-- Mengembalikan struktur ke kondisi sebelum refactor.
-- Data pemohon, kriteria, dan pekerjaan TIDAK dihapus.
-- Jalankan hanya bila migrasi 001 harus dibatalkan.
-- =====================================================================

USE db_prodeo_saw;

-- Hapus tabel baru (snapshot & log tidak ada sebelum migrasi).
DROP TABLE IF EXISTS perhitungan_saw_detail;
DROP TABLE IF EXISTS perhitungan_saw;
DROP TABLE IF EXISTS audit_log;
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS app_user;

-- Kembalikan kolom pemohon.
ALTER TABLE pemohon_prodeo
  DROP COLUMN IF EXISTS nomor_hp,
  DROP COLUMN IF EXISTS updated_at,
  DROP COLUMN IF EXISTS created_by,
  DROP COLUMN IF EXISTS updated_by;

ALTER TABLE pemohon_prodeo
  DROP INDEX IF EXISTS idx_pemohon_nama,
  DROP INDEX IF EXISTS idx_pemohon_nik,
  DROP INDEX IF EXISTS idx_pemohon_hp,
  DROP INDEX IF EXISTS idx_pemohon_created;

-- Kembalikan kolom kriteria.
ALTER TABLE kriteria DROP INDEX IF EXISTS uq_kriteria_kode;
ALTER TABLE kriteria
  DROP COLUMN IF EXISTS is_active,
  DROP COLUMN IF EXISTS urutan;

ALTER TABLE kriteria
  MODIFY COLUMN bobot DECIMAL(4,2) NOT NULL;
