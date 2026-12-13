-- =====================================================================
-- MIGRATION 002 — Nilai penilaian manual untuk kriteria tambahan
-- Kriteria inti C1–C5 tetap dihitung otomatis dari data pemohon.
-- =====================================================================

USE db_prodeo_saw;

CREATE TABLE IF NOT EXISTS penilaian_pemohon (
  pemohon_id INT NOT NULL,
  kriteria_id INT NOT NULL,
  nilai DECIMAL(12,2) NOT NULL DEFAULT 1.00,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (pemohon_id, kriteria_id),
  KEY idx_penilaian_kriteria (kriteria_id),
  CONSTRAINT fk_penilaian_pemohon FOREIGN KEY (pemohon_id)
    REFERENCES pemohon_prodeo(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_penilaian_kriteria FOREIGN KEY (kriteria_id)
    REFERENCES kriteria(id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
