-- =====================================================================
-- Sistem Pendukung Keputusan (SPK) Kelayakan Layanan Prodeo
-- Metode: Simple Additive Weighting (SAW)
-- Database berdiri sendiri: db_prodeo_saw
-- =====================================================================

CREATE DATABASE IF NOT EXISTS db_prodeo_saw
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE db_prodeo_saw;

-- ---------------------------------------------------------------------
-- 1. Tabel kriteria (5 kriteria SAW, total bobot = 1.00)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS kriteria (
  id INT AUTO_INCREMENT PRIMARY KEY,
  kode VARCHAR(10) NOT NULL,
  nama_kriteria VARCHAR(100) NOT NULL,
  atribut ENUM('benefit', 'cost') NOT NULL,
  bobot DECIMAL(4,2) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 2. Tabel sub kriteria pekerjaan (skor 1 = paling mampu, 4 = paling rentan)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sub_kriteria_pekerjaan (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nama_pekerjaan VARCHAR(100) NOT NULL,
  nilai_skor INT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 3. Tabel pemohon prodeo
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pemohon_prodeo (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nama_pemohon VARCHAR(100) NOT NULL,
  nik_atau_perkara VARCHAR(50) NOT NULL,
  penghasilan DECIMAL(12,2) NOT NULL DEFAULT 0,
  jumlah_tanggungan INT NOT NULL DEFAULT 1,
  id_pekerjaan INT NOT NULL,
  punya_kartu_bansos BOOLEAN NOT NULL DEFAULT 0,
  foto_kartu_path VARCHAR(255) NULL,
  dokumen_lengkap BOOLEAN NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pemohon_pekerjaan
    FOREIGN KEY (id_pekerjaan) REFERENCES sub_kriteria_pekerjaan(id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================================
-- DATA AWAL
-- =====================================================================

-- 5 kriteria default (total bobot = 1.00)
INSERT INTO kriteria (kode, nama_kriteria, atribut, bobot) VALUES
  ('C1', 'Penghasilan Per Bulan', 'cost', 0.30),
  ('C2', 'Kepemilikan Kartu Bantuan Sosial', 'benefit', 0.25),
  ('C3', 'Jumlah Tanggungan Keluarga', 'benefit', 0.20),
  ('C4', 'Status Pekerjaan', 'benefit', 0.15),
  ('C5', 'Kelengkapan Dokumen SKTM', 'benefit', 0.10);

-- 4 kategori pekerjaan
INSERT INTO sub_kriteria_pekerjaan (nama_pekerjaan, nilai_skor) VALUES
  ('PNS / Karyawan Tetap', 1),
  ('Wiraswasta / Pedagang', 2),
  ('Buruh Harian / Petani', 3),
  ('Tidak Bekerja / Lansia / Disabilitas', 4);

-- 3 data dummy pemohon untuk pengujian langsung
INSERT INTO pemohon_prodeo
  (nama_pemohon, nik_atau_perkara, penghasilan, jumlah_tanggungan, id_pekerjaan, punya_kartu_bansos, foto_kartu_path, dokumen_lengkap)
VALUES
  ('Siti Aminah', '3273010101900001', 500000.00, 4, 4, 1, NULL, 1),
  ('Dedi Kurniawan', '3273010202850002', 1500000.00, 3, 3, 0, NULL, 1),
  ('Rina Marlina', '3273010303780003', 4500000.00, 1, 1, 0, NULL, 0);
