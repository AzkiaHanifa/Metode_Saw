-- =====================================================================
-- MIGRATION 003 — Lampiran foto/dokumen SKTM pemohon
-- Aman dijalankan ulang (idempotent). Tidak menghapus data existing.
-- =====================================================================

USE db_prodeo_saw;

ALTER TABLE pemohon_prodeo
  ADD COLUMN IF NOT EXISTS foto_sktm_path VARCHAR(255) NULL AFTER foto_kartu_path;
