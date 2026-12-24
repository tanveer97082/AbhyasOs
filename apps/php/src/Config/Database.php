<?php
declare(strict_types=1);

namespace App\Config;

use PDO;
use PDOException;
use RuntimeException;

/**
 * Strict PDO connection manager supporting SQLite (WAL mode) and MySQL 8.0+ (utf8mb4).
 * Always enforces native prepared statements and associative fetches.
 */
final class Database
{
    private static ?PDO $pdo = null;
    private static string $driver = 'sqlite';

    public static function driver(): string
    {
        if (self::$pdo === null) {
            self::pdo();
        }
        return self::$driver;
    }

    public static function pdo(): PDO
    {
        if (self::$pdo instanceof PDO) {
            return self::$pdo;
        }

        $driver = strtolower(Env::get('DB_DRIVER', 'sqlite'));
        self::$driver = $driver === 'mysql' ? 'mysql' : 'sqlite';

        $options = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_STRINGIFY_FETCHES => false,
        ];

        try {
            if (self::$driver === 'mysql') {
                $host = Env::get('DB_HOST', '127.0.0.1');
                $port = Env::get('DB_PORT', '3306');
                $name = Env::get('DB_NAME', 'abhyasos');
                $user = Env::get('DB_USER', '');
                $pass = Env::get('DB_PASS', '');

                if ($user === '') {
                    throw new RuntimeException('DB_USER must be configured when DB_DRIVER=mysql.');
                }

                $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', $host, $port, $name);
                self::$pdo = new PDO($dsn, $user, $pass, $options);
                self::$pdo->exec("SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci");
            } else {
                $sqlitePath = Env::resolvePath(Env::get('DB_SQLITE_PATH', 'database/abhyasos.sqlite'));
                $dir = dirname($sqlitePath);
                if (!is_dir($dir) && !mkdir($dir, 0750, true) && !is_dir($dir)) {
                    throw new RuntimeException('Unable to create SQLite database directory.');
                }

                self::$pdo = new PDO('sqlite:' . $sqlitePath, null, null, $options);
                self::$pdo->exec('PRAGMA foreign_keys = ON;');
                self::$pdo->exec('PRAGMA journal_mode = WAL;');
                self::$pdo->exec('PRAGMA busy_timeout = 5000;');
                self::$pdo->exec('PRAGMA synchronous = NORMAL;');
            }
        } catch (PDOException $e) {
            throw new RuntimeException('Database connection failed: ' . $e->getMessage(), 0, $e);
        }

        self::ensureSchema(self::$pdo, self::$driver);

        return self::$pdo;
    }

    /**
     * Auto-initializes tables on first boot for SQLite so the VM runs immediately.
     * MySQL deployments should import database/schema.sql directly.
     */
    private static function ensureSchema(PDO $pdo, string $driver): void
    {
        if ($driver !== 'sqlite') {
            return;
        }

        $exists = $pdo->query(
            "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name IN ('users', 'flashcard_mastery', 'pinned_topics')"
        )->fetchColumn();

        if ((int) $exists >= 3) {
            return;
        }

        $schemaFile = Env::resolvePath('database/schema.sqlite.sql');
        if (is_file($schemaFile)) {
            $sql = file_get_contents($schemaFile);
            if ($sql !== false) {
                $pdo->exec($sql);
            }
        }
    }
}
