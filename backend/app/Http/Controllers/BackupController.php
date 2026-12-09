<?php
namespace App\Http\Controllers;

use App\Contracts\LogAktivitasInterface;
use Core\Api;
use Core\Auth;
use Core\Database;
use Core\Response;
use RuntimeException;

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

    public function restoreSql(): void
    {
        $file = $_FILES['sql_file'] ?? [];
        if (!is_array($file) || (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            throw new RuntimeException('File backup .sql wajib dipilih dan diunggah dengan benar.', Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $origName = (string) ($file['name'] ?? '');
        $tmpPath = (string) ($file['tmp_name'] ?? '');
        $size = (int) ($file['size'] ?? 0);

        if ($tmpPath === '' || !is_uploaded_file($tmpPath)) {
            throw new RuntimeException('Berkas unggahan tidak valid.', Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        if (strtolower(pathinfo($origName, PATHINFO_EXTENSION)) !== 'sql') {
            throw new RuntimeException('Format file harus berekstensi .sql.', Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        if ($size <= 0 || $size > 10 * 1024 * 1024) {
            throw new RuntimeException('Ukuran file .sql maksimal 10 MB.', Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $rawSql = (string) file_get_contents($tmpPath);
        if (str_starts_with($rawSql, "\xEF\xBB\xBF")) {
            $rawSql = substr($rawSql, 3);
        }
        if (str_contains($rawSql, "\0")) {
            throw new RuntimeException('File .sql mengandung karakter biner tidak valid.', Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $statements = $this->parseSqlStatements($rawSql);
        if ($statements === []) {
            throw new RuntimeException('Tidak ada perintah SQL yang valid di dalam file tersebut.', Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $conn = $this->db->connection();
        $executed = 0;

        $conn->query('SET FOREIGN_KEY_CHECKS = 0');
        try {
            foreach ($statements as $index => $statement) {
                if ($conn->query($statement) === false) {
                    $num = $index + 1;
                    $err = $conn->error !== '' ? $conn->error : 'Kesalahan sintaks atau eksekusi SQL.';
                    throw new RuntimeException(
                        "Restore gagal pada perintah ke-{$num}: {$err}",
                        Response::HTTP_UNPROCESSABLE_ENTITY
                    );
                }
                $executed++;
            }
        } finally {
            $conn->query('SET FOREIGN_KEY_CHECKS = 1');
        }

        try {
            $this->logAktivitasInterface->record(
                $this->auth->id(),
                'RESTORE DATABASE SQL',
                "Admin me-restore database dari file {$origName} ({$executed} perintah SQL)"
            );
        } catch (\Throwable) {
            // Abaikan jika skrip SQL kustom belum memiliki tabel log_aktivitas
        }

        Api::response(
            [
                'filename' => $origName,
                'executed_statements' => $executed,
            ],
            "Database berhasil di-restore dari {$origName} ({$executed} perintah SQL dijalankan).",
            Response::HTTP_OK
        );
    }

    /** @return array<int, string> */
    private function parseSqlStatements(string $sql): array
    {
        $sql = str_replace(["\r\n", "\r"], "\n", $sql);
        $lines = explode("\n", $sql);

        $statements = [];
        $buffer = '';
        $delimiter = ';';
        $inSingle = false;
        $inDouble = false;
        $inBacktick = false;
        $inBlockComment = false;

        foreach ($lines as $line) {
            $trimmed = trim($line);
            if (!$inSingle && !$inDouble && !$inBacktick && !$inBlockComment) {
                if ($trimmed === '' || str_starts_with($trimmed, '--') || str_starts_with($trimmed, '#')) {
                    continue;
                }
                if (preg_match('/^DELIMITER\s+(\S+)\s*$/i', $trimmed, $m) === 1) {
                    if (trim($buffer) !== '') {
                        $statements[] = trim($buffer);
                        $buffer = '';
                    }
                    $delimiter = $m[1];
                    continue;
                }
            }

            $chunk = $line . "\n";
            $len = strlen($chunk);
            $delimLen = strlen($delimiter);

            for ($i = 0; $i < $len; $i++) {
                $ch = $chunk[$i];
                $next = ($i + 1 < $len) ? $chunk[$i + 1] : '';

                if ($inBlockComment) {
                    if ($ch === '*' && $next === '/') {
                        $inBlockComment = false;
                        $i++;
                    }
                    continue;
                }

                if (!$inSingle && !$inDouble && !$inBacktick) {
                    if ($ch === '/' && $next === '*') {
                        if (($i + 2 < $len) && $chunk[$i + 2] === '!') {
                            // Pertahankan conditional comment MySQL /*! ... */
                            $buffer .= $ch;
                            continue;
                        }
                        $inBlockComment = true;
                        $i++;
                        continue;
                    }
                    if ($ch === '-' && $next === '-' && (($i + 2 >= $len) || $chunk[$i + 2] === ' ' || $chunk[$i + 2] === "\t" || $chunk[$i + 2] === "\n")) {
                        break;
                    }
                    if ($ch === '#') {
                        break;
                    }
                    if ($delimLen > 0 && substr($chunk, $i, $delimLen) === $delimiter) {
                        $stmt = trim($buffer);
                        if ($stmt !== '') {
                            $statements[] = $stmt;
                        }
                        $buffer = '';
                        $i += $delimLen - 1;
                        continue;
                    }
                }

                if ($ch === '\\' && ($inSingle || $inDouble)) {
                    $buffer .= $ch;
                    if ($i + 1 < $len) {
                        $buffer .= $chunk[$i + 1];
                        $i++;
                    }
                    continue;
                }

                if ($ch === "'" && !$inDouble && !$inBacktick) {
                    $inSingle = !$inSingle;
                } elseif ($ch === '"' && !$inSingle && !$inBacktick) {
                    $inDouble = !$inDouble;
                } elseif ($ch === '`' && !$inSingle && !$inDouble) {
                    $inBacktick = !$inBacktick;
                }

                $buffer .= $ch;
            }
        }

        $tail = trim($buffer);
        if ($tail !== '') {
            $statements[] = $tail;
        }

        return $statements;
    }
}
