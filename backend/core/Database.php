<?php

declare(strict_types=1);

namespace Core;

use mysqli;
use mysqli_sql_exception;

final class Database
{
    private ?mysqli $connection = null;

    /** @param array<string, mixed> $config */
    public function __construct(private readonly array $config)
    {
    }

    public function connection(): mysqli
    {
        if ($this->connection instanceof mysqli) {
            return $this->connection;
        }

        mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

        $mysqli = mysqli_init();
        if ($mysqli === false) {
            throw new DatabaseException('Gagal menginisialisasi MySQLi.');
        }

        // Konversi INT & FLOAT MySQL secara otomatis ke tipe native PHP
        $mysqli->options(MYSQLI_OPT_INT_AND_FLOAT_NATIVE, true);

        try {
            $mysqli->real_connect(
                (string) ($this->config['host'] ?? '127.0.0.1'),
                (string) ($this->config['username'] ?? 'root'),
                (string) ($this->config['password'] ?? ''),
                (string) ($this->config['database'] ?? 'db_peminjaman_barang'),
                (int) ($this->config['port'] ?? 3306)
            );
            $mysqli->set_charset((string) ($this->config['charset'] ?? 'utf8mb4'));
        } catch (mysqli_sql_exception $e) {
            throw new DatabaseException('Koneksi database gagal: ' . $e->getMessage(), $e->getCode(), $e);
        }

        $this->connection = $mysqli;
        return $this->connection;
    }

    public function beginTransaction(): void
    {
        $this->connection()->begin_transaction();
    }

    public function commit(): void
    {
        $this->connection()->commit();
    }

    public function rollBack(): void
    {
        if ($this->connection instanceof mysqli) {
            $this->connection->rollback();
        }
    }

    /**
     * @param array<int, mixed> $params
     * @return array<int, array<string, mixed>>
     */
    public function fetchAll(string $sql, array $params = []): array
    {
        $stmt = $this->prepareAndExecute($sql, $params);
        $result = $stmt->get_result();
        $rows = $result ? $result->fetch_all(MYSQLI_ASSOC) : [];
        $stmt->close();
        return $rows;
    }

    /**
     * @param array<int, mixed> $params
     * @return array<string, mixed>|null
     */
    public function fetchOne(string $sql, array $params = []): ?array
    {
        $stmt = $this->prepareAndExecute($sql, $params);
        $result = $stmt->get_result();
        $row = $result ? $result->fetch_assoc() : null;
        $stmt->close();
        return $row ?: null;
    }

    /** @param array<int, mixed> $params */
    public function insert(string $sql, array $params = []): int
    {
        $stmt = $this->prepareAndExecute($sql, $params);
        $insertId = (int) $this->connection()->insert_id;
        $stmt->close();
        return $insertId;
    }

    /** @param array<int, mixed> $params */
    public function execute(string $sql, array $params = []): int
    {
        $stmt = $this->prepareAndExecute($sql, $params);
        $affected = $stmt->affected_rows;
        $stmt->close();
        return $affected;
    }

    /** @param array<int, mixed> $params */
    private function prepareAndExecute(string $sql, array $params): \mysqli_stmt
    {
        try {
            $stmt = $this->connection()->prepare($sql);
            if ($params !== []) {
                $types = '';
                $values = [];
                foreach ($params as $param) {
                    if (is_int($param)) {
                        $types .= 'i';
                    } elseif (is_float($param)) {
                        $types .= 'd';
                    } elseif (is_bool($param)) {
                        $types .= 'i';
                        $param = $param ? 1 : 0;
                    } else {
                        $types .= 's';
                    }
                    $values[] = $param;
                }
                $stmt->bind_param($types, ...$values);
            }
            $stmt->execute();
            return $stmt;
        } catch (mysqli_sql_exception $e) {
            throw new DatabaseException($e->getMessage(), $e->getCode(), $e);
        }
    }
}
