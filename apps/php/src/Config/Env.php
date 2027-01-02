<?php
declare(strict_types=1);

namespace App\Config;

/**
 * Minimal, dependency-free .env parser for CLI and PHP-FPM runtimes.
 */
final class Env
{
    private static bool $loaded = false;

    public static function load(string $filePath): void
    {
        if (self::$loaded) {
            return;
        }

        if (!is_file($filePath) || !is_readable($filePath)) {
            self::$loaded = true;
            return;
        }

        $lines = file($filePath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if ($lines === false) {
            self::$loaded = true;
            return;
        }

        foreach ($lines as $rawLine) {
            $line = trim($rawLine);
            if ($line === '' || str_starts_with($line, '#')) {
                continue;
            }
            $eqPos = strpos($line, '=');
            if ($eqPos === false) {
                continue;
            }
            $key = trim(substr($line, 0, $eqPos));
            $value = trim(substr($line, $eqPos + 1));

            if ($key === '' || !preg_match('/^[A-Z0-9_]+$/', $key)) {
                continue;
            }

            if (
                strlen($value) >= 2 &&
                (($value[0] === '"' && $value[strlen($value) - 1] === '"') ||
                 ($value[0] === "'" && $value[strlen($value) - 1] === "'"))
            ) {
                $value = substr($value, 1, -1);
            }

            if (getenv($key) === false && !array_key_exists($key, $_ENV)) {
                $_ENV[$key] = $value;
                putenv("{$key}={$value}");
            }
        }
    }

    public static function get(string $key, string $default = ''): string
    {
        $val = $_ENV[$key] ?? getenv($key);
        if ($val === false || $val === null || $val === '') {
            return $default;
        }
        return (string) $val;
    }

    public static function int(string $key, int $default): int
    {
        $raw = self::get($key, '');
        return (preg_match('/^-?\d+$/', $raw) === 1) ? (int) $raw : $default;
    }

    public static function baseDir(): string
    {
        return dirname(__DIR__, 2);
    }

    public static function resolvePath(string $path): string
    {
        if (str_starts_with($path, '/') || preg_match('/^[A-Za-z]:[\\\\\/]/', $path) === 1) {
            return $path;
        }
        $resolved = self::baseDir() . '/' . ltrim($path, '/');
        // Path traversal protection: reject resolved paths that escape baseDir.
        $real = realpath($resolved);
        $baseReal = realpath(self::baseDir());
        if ($real !== false && $baseReal !== false && str_starts_with($real, $baseReal . DIRECTORY_SEPARATOR)) {
            return $resolved;
        }
        // If realpath can't resolve (file doesn't exist yet), still reject '..' segments.
        if (str_contains($path, '..') || str_contains($path, "\0")) {
            return self::baseDir() . '/.blocked';
        }
        return $resolved;
    }
}
