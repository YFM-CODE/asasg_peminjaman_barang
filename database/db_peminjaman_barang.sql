-- =============================================================================
-- Database: db_peminjaman_barang
-- Spesifikasi: ASASG SMK PGRI 2 Ponorogo (RPL-INV) + Role Admin Extensions
-- Engine: InnoDB | Charset: utf8mb4 | Collation: utf8mb4_general_ci
-- Catatan: Script ini idempoten (aman dijalankan ulang pada database kosong).
-- =============================================================================

DROP DATABASE IF EXISTS db_peminjaman_barang;
CREATE DATABASE db_peminjaman_barang
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_general_ci;

USE db_peminjaman_barang;

-- =============================================================================
-- 1. STRUKTUR TABEL (Urutan: users, kategori, barang, peminjaman, pengembalian, log_aktivitas)
-- =============================================================================

CREATE TABLE users (
    id_user INT AUTO_INCREMENT,
    nama_lengkap VARCHAR(100) NOT NULL,
    username VARCHAR(50) NOT NULL,
    password VARCHAR(255) NOT NULL,
    role ENUM('admin', 'petugas', 'peminjam') NOT NULL DEFAULT 'peminjam',
    no_telp VARCHAR(15) NULL,
    status ENUM('aktif', 'nonaktif') NOT NULL DEFAULT 'aktif',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_users PRIMARY KEY (id_user),
    CONSTRAINT uq_users_username UNIQUE (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE kategori (
    id_kategori INT AUTO_INCREMENT,
    nama_kategori VARCHAR(50) NOT NULL,
    deskripsi VARCHAR(255) NULL,
    CONSTRAINT pk_kategori PRIMARY KEY (id_kategori),
    CONSTRAINT uq_kategori_nama UNIQUE (nama_kategori)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE barang (
    id_barang INT AUTO_INCREMENT,
    id_kategori INT NOT NULL,
    kode_barang VARCHAR(20) NOT NULL,
    nama_barang VARCHAR(100) NOT NULL,
    stok INT NOT NULL DEFAULT 0,
    kondisi ENUM('baik', 'rusak ringan', 'rusak berat') NOT NULL DEFAULT 'baik',
    keterangan VARCHAR(255) NULL,
    CONSTRAINT pk_barang PRIMARY KEY (id_barang),
    CONSTRAINT uq_barang_kode UNIQUE (kode_barang),
    CONSTRAINT chk_barang_stok CHECK (stok >= 0),
    CONSTRAINT fk_barang_kategori FOREIGN KEY (id_kategori)
        REFERENCES kategori (id_kategori)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE peminjaman (
    id_peminjaman INT AUTO_INCREMENT,
    id_user INT NOT NULL,
    id_barang INT NOT NULL,
    id_petugas INT NULL,
    jumlah INT NOT NULL DEFAULT 1,
    tgl_pengajuan DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    tgl_pinjam DATE NOT NULL,
    tgl_kembali_rencana DATE NOT NULL,
    status ENUM('menunggu', 'disetujui', 'ditolak', 'dikembalikan') NOT NULL DEFAULT 'menunggu',
    catatan VARCHAR(255) NULL,
    CONSTRAINT pk_peminjaman PRIMARY KEY (id_peminjaman),
    CONSTRAINT chk_pinjam_jumlah CHECK (jumlah > 0),
    CONSTRAINT chk_pinjam_tanggal CHECK (tgl_kembali_rencana >= tgl_pinjam),
    CONSTRAINT fk_peminjaman_user FOREIGN KEY (id_user)
        REFERENCES users (id_user)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT fk_peminjaman_barang FOREIGN KEY (id_barang)
        REFERENCES barang (id_barang)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT fk_peminjaman_petugas FOREIGN KEY (id_petugas)
        REFERENCES users (id_user)
        ON UPDATE CASCADE
        ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE pengembalian (
    id_pengembalian INT AUTO_INCREMENT,
    id_peminjaman INT NOT NULL,
    id_petugas INT NOT NULL,
    tgl_kembali DATE NOT NULL,
    kondisi_kembali ENUM('baik', 'rusak ringan', 'rusak berat') NOT NULL DEFAULT 'baik',
    hari_terlambat INT NOT NULL DEFAULT 0,
    denda DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    catatan VARCHAR(255) NULL,
    CONSTRAINT pk_pengembalian PRIMARY KEY (id_pengembalian),
    CONSTRAINT uq_pengembalian_peminjaman UNIQUE (id_peminjaman),
    CONSTRAINT fk_pengembalian_peminjaman FOREIGN KEY (id_peminjaman)
        REFERENCES peminjaman (id_peminjaman)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT fk_pengembalian_petugas FOREIGN KEY (id_petugas)
        REFERENCES users (id_user)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE log_aktivitas (
    id_log INT AUTO_INCREMENT,
    id_user INT NULL,
    aktivitas VARCHAR(100) NOT NULL,
    keterangan TEXT NULL,
    waktu TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_log_aktivitas PRIMARY KEY (id_log),
    CONSTRAINT fk_log_user FOREIGN KEY (id_user)
        REFERENCES users (id_user)
        ON UPDATE CASCADE
        ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- =============================================================================
-- 2. INDEXES
-- =============================================================================

CREATE INDEX idx_peminjaman_status ON peminjaman (status);
CREATE INDEX idx_barang_nama ON barang (nama_barang);
CREATE INDEX idx_log_waktu ON log_aktivitas (waktu);

-- =============================================================================
-- 3. DATA SAMPEL AWAL
-- =============================================================================

INSERT INTO users (nama_lengkap, username, password, role, no_telp, status) VALUES
('Administrator', 'admin', SHA2('admin123', 256), 'admin', '081200000001', 'aktif'),
('Budi Petugas', 'petugas1', SHA2('petugas123', 256), 'petugas', '081200000002', 'aktif'),
('Siti Aminah', 'siswa1', SHA2('siswa123', 256), 'peminjam', '081200000003', 'aktif'),
('Andi Pratama', 'siswa2', SHA2('siswa123', 256), 'peminjam', '081200000004', 'aktif');

INSERT INTO kategori (nama_kategori, deskripsi) VALUES
('Komputer', 'Perangkat komputer dan aksesoris praktikum'),
('Jaringan', 'Perangkat jaringan komputer dan kabel'),
('Elektronika', 'Peralatan ukur dan komponen elektronika'),
('Presentasi', 'Peralatan presentasi dan multimedia');

INSERT INTO barang (id_kategori, kode_barang, nama_barang, kondisi, stok) VALUES
(1, 'BRG-001', 'Laptop Praktik', 'baik', 10),
(1, 'BRG-002', 'Mouse USB', 'baik', 15),
(2, 'BRG-003', 'Router MikroTik', 'baik', 5),
(2, 'BRG-004', 'Switch 8 Port', 'baik', 6),
(2, 'BRG-005', 'Crimping Tool', 'baik', 8),
(3, 'BRG-006', 'Multimeter Digital', 'baik', 6),
(3, 'BRG-007', 'Solder Set', 'rusak ringan', 5),
(4, 'BRG-008', 'Proyektor', 'baik', 3);

-- =============================================================================
-- 4. FUNCTIONS
-- =============================================================================

DELIMITER $$

CREATE FUNCTION fn_hitung_denda(
    p_rencana DATE,
    p_kembali DATE,
    p_jumlah INT
) RETURNS DECIMAL(10, 2)
DETERMINISTIC
BEGIN
    DECLARE v_hari INT;
    SET v_hari = DATEDIFF(p_kembali, p_rencana);
    IF v_hari > 0 THEN
        RETURN v_hari * p_jumlah * 2000;
    END IF;
    RETURN 0;
END$$

CREATE FUNCTION fn_pinjam_aktif(
    p_id_user INT
) RETURNS INT
READS SQL DATA
BEGIN
    DECLARE v_total INT DEFAULT 0;
    SELECT COUNT(*) INTO v_total
    FROM peminjaman
    WHERE id_user = p_id_user
      AND status IN ('menunggu', 'disetujui');
    RETURN v_total;
END$$

-- =============================================================================
-- 5. STORED PROCEDURES
-- =============================================================================

CREATE PROCEDURE sp_ajukan_peminjaman(
    IN p_id_user INT,
    IN p_id_barang INT,
    IN p_jumlah INT,
    IN p_tgl_pinjam DATE,
    IN p_tgl_kembali DATE
)
BEGIN
    IF fn_pinjam_aktif(p_id_user) >= 3 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Batas maksimal 3 peminjaman aktif telah tercapai';
    END IF;

    INSERT INTO peminjaman (id_user, id_barang, jumlah, tgl_pinjam, tgl_kembali_rencana)
    VALUES (p_id_user, p_id_barang, p_jumlah, p_tgl_pinjam, p_tgl_kembali);

    SELECT LAST_INSERT_ID() AS id_peminjaman;
END$$

CREATE PROCEDURE sp_setujui_peminjaman(
    IN p_id_peminjaman INT,
    IN p_id_petugas INT
)
BEGIN
    DECLARE v_id_barang INT;
    DECLARE v_jumlah INT;
    DECLARE v_status VARCHAR(20);
    DECLARE v_stok INT;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    SELECT id_barang, jumlah, status
    INTO v_id_barang, v_jumlah, v_status
    FROM peminjaman
    WHERE id_peminjaman = p_id_peminjaman
    FOR UPDATE;

    IF v_status IS NULL OR v_status <> 'menunggu' THEN
        ROLLBACK;
        SELECT 'GAGAL: Status peminjaman bukan menunggu' AS pesan;
    ELSE
        SELECT stok INTO v_stok
        FROM barang
        WHERE id_barang = v_id_barang
        FOR UPDATE;

        IF v_stok < v_jumlah THEN
            ROLLBACK;
            SELECT 'GAGAL: Stok barang tidak mencukupi' AS pesan;
        ELSE
            UPDATE barang
            SET stok = stok - v_jumlah
            WHERE id_barang = v_id_barang;

            UPDATE peminjaman
            SET status = 'disetujui',
                id_petugas = p_id_petugas
            WHERE id_peminjaman = p_id_peminjaman;

            COMMIT;
            SELECT 'BERHASIL: Peminjaman disetujui' AS pesan;
        END IF;
    END IF;
END$$

CREATE PROCEDURE sp_tolak_peminjaman(
    IN p_id_peminjaman INT,
    IN p_id_petugas INT,
    IN p_catatan VARCHAR(255)
)
BEGIN
    UPDATE peminjaman
    SET status = 'ditolak',
        id_petugas = p_id_petugas,
        catatan = p_catatan
    WHERE id_peminjaman = p_id_peminjaman
      AND status = 'menunggu';
END$$

CREATE PROCEDURE sp_proses_pengembalian(
    IN p_id_peminjaman INT,
    IN p_id_petugas INT,
    IN p_tgl_kembali DATE,
    IN p_kondisi ENUM('baik', 'rusak ringan', 'rusak berat')
)
BEGIN
    DECLARE v_status VARCHAR(20);
    DECLARE v_tgl_rencana DATE;
    DECLARE v_jumlah INT;
    DECLARE v_hari_terlambat INT DEFAULT 0;
    DECLARE v_denda DECIMAL(10, 2) DEFAULT 0.00;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    SELECT status, tgl_kembali_rencana, jumlah
    INTO v_status, v_tgl_rencana, v_jumlah
    FROM peminjaman
    WHERE id_peminjaman = p_id_peminjaman
    FOR UPDATE;

    IF v_status IS NULL OR v_status <> 'disetujui' THEN
        ROLLBACK;
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Peminjaman tidak valid atau belum berstatus disetujui';
    END IF;

    SET v_hari_terlambat = GREATEST(0, DATEDIFF(p_tgl_kembali, v_tgl_rencana));
    SET v_denda = fn_hitung_denda(v_tgl_rencana, p_tgl_kembali, v_jumlah);

    INSERT INTO pengembalian (id_peminjaman, id_petugas, tgl_kembali, kondisi_kembali, hari_terlambat, denda)
    VALUES (p_id_peminjaman, p_id_petugas, p_tgl_kembali, p_kondisi, v_hari_terlambat, v_denda);

    COMMIT;

    SELECT v_hari_terlambat AS hari_terlambat, v_denda AS denda;
END$$

-- =============================================================================
-- 6. TRIGGERS
-- =============================================================================

CREATE TRIGGER trg_alat_bu_cek_stok
BEFORE UPDATE ON barang
FOR EACH ROW
BEGIN
    IF NEW.stok < 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Stok alat tidak boleh negatif';
    END IF;
END$$

CREATE TRIGGER trg_peminjaman_ai_log
AFTER INSERT ON peminjaman
FOR EACH ROW
BEGIN
    INSERT INTO log_aktivitas (id_user, aktivitas, keterangan)
    VALUES (
        NEW.id_user,
        'PENGAJUAN PEMINJAMAN',
        CONCAT('Pengajuan peminjaman ID #', NEW.id_peminjaman, ' untuk barang ID ', NEW.id_barang, ' sejumlah ', NEW.jumlah, ' unit')
    );
END$$

CREATE TRIGGER trg_peminjaman_au_log
AFTER UPDATE ON peminjaman
FOR EACH ROW
BEGIN
    IF OLD.status <> NEW.status THEN
        INSERT INTO log_aktivitas (id_user, aktivitas, keterangan)
        VALUES (
            COALESCE(NEW.id_petugas, NEW.id_user),
            CONCAT('STATUS ', UPPER(NEW.status)),
            CONCAT('Peminjaman ID #', NEW.id_peminjaman, ' berubah status dari ', OLD.status, ' menjadi ', NEW.status)
        );
    END IF;
END$$

CREATE TRIGGER trg_pengembalian_ai
AFTER INSERT ON pengembalian
FOR EACH ROW
BEGIN
    DECLARE v_id_barang INT;
    DECLARE v_jumlah INT;

    SELECT id_barang, jumlah
    INTO v_id_barang, v_jumlah
    FROM peminjaman
    WHERE id_peminjaman = NEW.id_peminjaman;

    UPDATE barang
    SET stok = stok + v_jumlah
    WHERE id_barang = v_id_barang;

    UPDATE peminjaman
    SET status = 'dikembalikan'
    WHERE id_peminjaman = NEW.id_peminjaman;
END$$

DELIMITER ;

-- =============================================================================
-- 7. BARCODE INVENTARIS (Tugas 10) & VIEWS (Tugas 9 & 10)
-- =============================================================================

ALTER TABLE barang
    ADD COLUMN barcode VARCHAR(30) NULL AFTER kode_barang,
    ADD CONSTRAINT uq_barang_barcode UNIQUE (barcode);

UPDATE barang
SET barcode = kode_barang
WHERE barcode IS NULL OR barcode = '';

DELIMITER $$

CREATE TRIGGER trg_barang_bi_barcode
BEFORE INSERT ON barang
FOR EACH ROW
BEGIN
    IF NEW.barcode IS NULL OR TRIM(NEW.barcode) = '' THEN
        SET NEW.barcode = NEW.kode_barang;
    END IF;
END$$

DELIMITER ;

CREATE OR REPLACE VIEW v_laporan_peminjaman AS
SELECT
    p.id_peminjaman,
    u.nama_lengkap AS peminjam,
    b.nama_barang,
    k.nama_kategori,
    p.jumlah,
    p.tgl_pinjam,
    p.tgl_kembali_rencana,
    pg.tgl_kembali,
    COALESCE(pg.denda, 0.00) AS denda,
    p.status
FROM peminjaman p
INNER JOIN users u ON p.id_user = u.id_user
INNER JOIN barang b ON p.id_barang = b.id_barang
INNER JOIN kategori k ON b.id_kategori = k.id_kategori
LEFT JOIN pengembalian pg ON p.id_peminjaman = pg.id_peminjaman;

CREATE OR REPLACE VIEW v_inventaris_barang AS
SELECT
    b.id_barang,
    b.kode_barang,
    b.barcode,
    b.nama_barang,
    k.nama_kategori,
    b.kondisi,
    b.stok AS stok_tersedia,
    COALESCE(SUM(CASE WHEN p.status = 'disetujui' THEN p.jumlah ELSE 0 END), 0) AS sedang_dipinjam,
    b.stok + COALESCE(SUM(CASE WHEN p.status = 'disetujui' THEN p.jumlah ELSE 0 END), 0) AS total_aset
FROM barang b
INNER JOIN kategori k ON b.id_kategori = k.id_kategori
LEFT JOIN peminjaman p ON b.id_barang = p.id_barang
GROUP BY
    b.id_barang,
    b.kode_barang,
    b.barcode,
    b.nama_barang,
    k.nama_kategori,
    b.kondisi,
    b.stok;

-- =============================================================================
-- 8. UNIT BARCODE INDIVIDUAL PER STOK (barang_unit)
-- =============================================================================

CREATE TABLE barang_unit (
    id_unit INT AUTO_INCREMENT,
    id_barang INT NOT NULL,
    kode_unit VARCHAR(35) NOT NULL,
    barcode_unit VARCHAR(40) NOT NULL,
    kondisi ENUM('baik', 'rusak ringan', 'rusak berat') NOT NULL DEFAULT 'baik',
    status ENUM('tersedia', 'dipinjam', 'rusak') NOT NULL DEFAULT 'tersedia',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_barang_unit PRIMARY KEY (id_unit),
    CONSTRAINT uq_barang_unit_kode UNIQUE (kode_unit),
    CONSTRAINT uq_barang_unit_barcode UNIQUE (barcode_unit),
    CONSTRAINT fk_barang_unit_barang FOREIGN KEY (id_barang)
        REFERENCES barang (id_barang)
        ON UPDATE CASCADE
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

DELIMITER $$

CREATE PROCEDURE sp_seed_barang_unit()
BEGIN
    DECLARE v_done INT DEFAULT 0;
    DECLARE v_id INT;
    DECLARE v_kode VARCHAR(20);
    DECLARE v_stok INT;
    DECLARE v_kondisi ENUM('baik', 'rusak ringan', 'rusak berat');
    DECLARE v_i INT;
    DECLARE v_unit_code VARCHAR(35);

    DECLARE cur CURSOR FOR
        SELECT id_barang, kode_barang, stok, kondisi FROM barang ORDER BY id_barang ASC;
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done = 1;

    OPEN cur;
    read_loop: LOOP
        FETCH cur INTO v_id, v_kode, v_stok, v_kondisi;
        IF v_done = 1 THEN
            LEAVE read_loop;
        END IF;

        SET v_i = 1;
        WHILE v_i <= v_stok DO
            SET v_unit_code = CONCAT(v_kode, '-', LPAD(v_i, 2, '0'));
            INSERT IGNORE INTO barang_unit (id_barang, kode_unit, barcode_unit, kondisi, status)
            VALUES (v_id, v_unit_code, v_unit_code, v_kondisi, 'tersedia');
            SET v_i = v_i + 1;
        END WHILE;
    END LOOP;
    CLOSE cur;
END$$

DELIMITER ;

CALL sp_seed_barang_unit();
DROP PROCEDURE sp_seed_barang_unit;

-- =============================================================================
-- 9. SISTEM PEMBAYARAN DENDA (status_denda & tgl_bayar_denda pada pengembalian)
-- =============================================================================

ALTER TABLE pengembalian
    ADD COLUMN status_denda ENUM('belum_lunas', 'lunas') NOT NULL DEFAULT 'belum_lunas' AFTER denda,
    ADD COLUMN tgl_bayar_denda DATETIME NULL AFTER status_denda;

UPDATE pengembalian
SET status_denda = CASE WHEN denda > 0 THEN 'belum_lunas' ELSE 'lunas' END;

-- =============================================================================
-- 10. FOTO / GAMBAR BARANG INVENTARIS (gambar pada barang)
-- =============================================================================

ALTER TABLE barang
    ADD COLUMN gambar VARCHAR(255) NULL AFTER keterangan;
