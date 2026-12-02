-- =========================================================
-- SKEMA DATABASE: db_pengajuan
-- Aplikasi Pendataan Kondisi dan Dukungan Siswa
-- Berdasarkan struktur DESCRIBE dan SHOW CREATE TABLE
-- yang diberikan.
-- =========================================================

CREATE DATABASE IF NOT EXISTS db_pengajuan
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

USE db_pengajuan;

-- ---------------------------------------------------------
-- Tabel: users
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  nama VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('siswa', 'petugas') DEFAULT 'siswa',
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY email (email)
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------
-- Tabel: pengajuan
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS pengajuan (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  alamat_tempat_tinggal VARCHAR(255) NOT NULL,
  status_tinggal ENUM(
    'Orang tua',
    'Wali keluarga',
    'Kos',
    'Sendiri',
    'Tidak ingin menjawab'
  ) NOT NULL,
  kondisi_keluarga ENUM(
    'Tinggal dengan orang tua',
    'Salah satu keluarga',
    'Wali keluarga',
    'Lainnya',
    'Tidak ingin menjawab'
  ) NOT NULL,
  kondisi_hunian ENUM(
    'Layak',
    'Cukup',
    'Perlu perbaikan',
    'Tidak ingin menjawab'
  ) NOT NULL,
  kendala TEXT,
  foto VARCHAR(255) DEFAULT NULL,
  status ENUM(
    'Menunggu',
    'Diproses',
    'Disetujui',
    'Ditolak'
  ) DEFAULT 'Menunggu',
  catatan_petugas TEXT,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP
    ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY user_id (user_id),
  CONSTRAINT pengajuan_ibfk_1
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE
) ENGINE=InnoDB
  AUTO_INCREMENT=8
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------
-- Tabel: audit_log
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_log (
  id INT NOT NULL AUTO_INCREMENT,
  pengguna VARCHAR(100) DEFAULT NULL,
  aksi VARCHAR(100) DEFAULT NULL,
  keterangan TEXT,
  waktu TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB
  AUTO_INCREMENT=101
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_0900_ai_ci;

-- =========================================================
-- KETERANGAN RELASI:
-- users.id (1) ---- (N) pengajuan.user_id
-- Penghapusan users akan menghapus pengajuan terkait
-- karena menggunakan ON DELETE CASCADE.
-- Tabel audit_log tidak memiliki foreign key.
-- =========================================================
