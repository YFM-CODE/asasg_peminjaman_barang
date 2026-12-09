<?php
namespace App\Http\Controllers;

use App\Contracts\LogAktivitasInterface;
use Core\Auth;
use Core\Database;

/**
 * Generator Backup SQL (.sql) murni PHP via koneksi MySQLi aktif
 * (mencakup struktur tabel, data, view, function, stored procedure, dan trigger).
 */
final class BackupController
{
    public function __construct(
        private readonly Database $db,
        private readonly LogAktivitasInterface $logAktivitasInterface,
        private readonly Auth $auth
    ) {
    }

    public function downloadSql(): never
    {
        $conn = $this->db->connection();
        $dbNameRow = $this->db->fetchOne('SELECT DATABASE() AS db_name');
        $dbName = (string) ($dbNameRow['db_name'] ?? 'db_peminjaman_barang');

        $lines = [
            "-- =====================================================================",
            "-- Backup Database: {$dbName}",
            "-- Dibuat pada    : " . date('Y-m-d H:i:s'),
            "-- =====================================================================",
            "SET FOREIGN_KEY_CHECKS = 0;",
            "SET SQL_MODE = 'NO_AUTO_VALUE_ON_ZERO';",
            "",
            "CREATE DATABASE IF NOT EXISTS `{$dbName}` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;",
            "USE `{$dbName}`;",
            "",
        ];

        // 1. Base Tables & Data
        $tables = $this->db->fetchAll("SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'");
        foreach ($tables as $tRow) {
            $tableName = (string) array_values($tRow)[0];
            $createRow = $this->db->fetchOne("SHOW CREATE TABLE `{$tableName}`");
            $createSql = (string) ($createRow['Create Table'] ?? '');
            if ($createSql === '') {
                continue;
            }

            $lines[] = "-- Struktur tabel `{$tableName}`";
            $lines[] = "DROP TABLE IF EXISTS `{$tableName}`;";
            $lines[] = $createSql . ';';
            $lines[] = "";

            $dataRows = $this->db->fetchAll("SELECT * FROM `{$tableName}`");
            if ($dataRows !== []) {
                $cols = array_map(static fn (string $c): string => "`{$c}`", array_keys($dataRows[0]));
                $colList = implode(', ', $cols);
                foreach ($dataRows as $r) {
                    $vals = [];
                    foreach ($r as $val) {
                        if ($val === null) {
                            $vals[] = 'NULL';
                        } elseif (is_int($val) || is_float($val)) {
                            $vals[] = (string) $val;
                        } else {
                            $vals[] = "'" . $conn->real_escape_string((string) $val) . "'";
                        }
                    }
                    $lines[] = "INSERT INTO `{$tableName}` ({$colList}) VALUES (" . implode(', ', $vals) . ");";
                }
                $lines[] = "";
            }
        }

        // 2. Views
        $views = $this->db->fetchAll("SHOW FULL TABLES WHERE Table_type = 'VIEW'");
        foreach ($views as $vRow) {
            $viewName = (string) array_values($vRow)[0];
            $createRow = $this->db->fetchOne("SHOW CREATE VIEW `{$viewName}`");
            $createSql = (string) ($createRow['Create View'] ?? '');
            if ($createSql !== '') {
                $lines[] = "-- View `{$viewName}`";
                $lines[] = "DROP VIEW IF EXISTS `{$viewName}`;";
                $lines[] = $createSql . ';';
                $lines[] = "";
            }
        }

        // 3. Functions
        $functions = $this->db->fetchAll('SHOW FUNCTION STATUS WHERE Db = ?', [$dbName]);
        foreach ($functions as $fn) {
            $fnName = (string) ($fn['Name'] ?? '');
            $createRow = $this->db->fetchOne("SHOW CREATE FUNCTION `{$fnName}`");
            $createSql = (string) ($createRow['Create Function'] ?? '');
            if ($createSql !== '') {
                $lines[] = "-- Function `{$fnName}`";
                $lines[] = "DROP FUNCTION IF EXISTS `{$fnName}`;";
                $lines[] = "DELIMITER $$";
                $lines[] = $createSql . '$$';
                $lines[] = "DELIMITER ;";
                $lines[] = "";
            }
        }

        // 4. Stored Procedures
        $procedures = $this->db->fetchAll('SHOW PROCEDURE STATUS WHERE Db = ?', [$dbName]);
        foreach ($procedures as $sp) {
            $spName = (string) ($sp['Name'] ?? '');
            $createRow = $this->db->fetchOne("SHOW CREATE PROCEDURE `{$spName}`");
            $createSql = (string) ($createRow['Create Procedure'] ?? '');
            if ($createSql !== '') {
                $lines[] = "-- Stored Procedure `{$spName}`";
                $lines[] = "DROP PROCEDURE IF EXISTS `{$spName}`;";
                $lines[] = "DELIMITER $$";
                $lines[] = $createSql . '$$';
                $lines[] = "DELIMITER ;";
                $lines[] = "";
            }
        }

        // 5. Triggers
        $triggers = $this->db->fetchAll('SHOW TRIGGERS');
        foreach ($triggers as $trg) {
            $trgName = (string) ($trg['Trigger'] ?? '');
            $createRow = $this->db->fetchOne("SHOW CREATE TRIGGER `{$trgName}`");
            $createSql = (string) ($createRow['SQL Original Statement'] ?? '');
            if ($createSql !== '') {
                $lines[] = "-- Trigger `{$trgName}`";
                $lines[] = "DROP TRIGGER IF EXISTS `{$trgName}`;";
                $lines[] = "DELIMITER $$";
                $lines[] = $createSql . '$$';
                $lines[] = "DELIMITER ;";
                $lines[] = "";
            }
        }

        $lines[] = "SET FOREIGN_KEY_CHECKS = 1;";
        $sqlDump = implode("\n", $lines) . "\n";

        $this->logAktivitasInterface->record(
            $this->auth->id(),
            'BACKUP DATABASE SQL',
            "Admin mengunduh backup database {$dbName} (" . strlen($sqlDump) . ' bytes)'
        );

        $filename = $dbName . '_backup_' . date('Ymd_His') . '.sql';
        if (!headers_sent()) {
            header('Content-Type: application/sql; charset=utf-8');
            header('Content-Disposition: attachment; filename="' . $filename . '"');
            header('Content-Length: ' . strlen($sqlDump));
            header('X-Content-Type-Options: nosniff');
        }

        echo $sqlDump;
        exit;
    }
}
