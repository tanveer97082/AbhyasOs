<?php
declare(strict_types=1);

namespace App\Support;

use App\Config\Database;
use App\Support\Http;

/**
 * Phase 10.5 — Idempotency helper for mutation endpoints.
 *
 * Reads the `Idempotency-Key` header, deduplicates replays within a TTL, and
 * stores the result key in `site_settings` (short-lived cache semantics).
 * Fail-closed: a missing key on a mutation endpoint is allowed (the endpoint
 * still runs), but a replayed key returns the cached response without re-running
 * the action.
 */
final class IdempotencyHelper
{
    /** Header name carrying the client-generated idempotency key. */
    public const HEADER_NAME = 'Idempotency-Key';

    /** Setting-key prefix used to store idempotency records. */
    private const PREFIX = 'idempotency:';

    /** Default TTL in seconds (24 hours). */
    private const DEFAULT_TTL_SECONDS = 86400;

    /**
     * Check whether an idempotency key has already been processed within TTL.
     *
     * @return array{processed: bool, key: string|null, response: string|null}
     */
    public static function check(?string $key, int $ttlSeconds = self::DEFAULT_TTL_SECONDS): array
    {
        if ($key === null || $key === '') {
            return ['processed' => false, 'key' => null, 'response' => null];
        }

        $pdo = Database::pdo();
        $settingKey = self::PREFIX . $key;
        $row = self::fetchRow($pdo, $settingKey);
        if ($row === null) {
            return ['processed' => false, 'key' => $key, 'response' => null];
        }

        $stored = self::decodeStoredValue((string) ($row['setting_value'] ?? ''));
        if ($stored === null) {
            // Corrupt record — treat as not processed so the mutation can run.
            return ['processed' => false, 'key' => $key, 'response' => null];
        }

        $expiresAt = $stored['expires_at'] ?? '';
        if ($expiresAt !== '' && $expiresAt < self::nowIso()) {
            // Expired — remove stale record and allow reprocessing.
            self::deleteRow($pdo, $settingKey);
            return ['processed' => false, 'key' => $key, 'response' => null];
        }

        return [
            'processed' => true,
            'key' => $key,
            'response' => $stored['response_json'] ?? '',
        ];
    }

    /**
     * Record the result of a processed mutation keyed by idempotency key.
     *
     * @param string $key Idempotency key from the client.
     * @param int $statusCode HTTP status code of the original response.
     * @param array<string, mixed> $responseBody Original response body.
     * @param int $ttlSeconds TTL in seconds.
     */
    public static function record(string $key, int $statusCode, array $responseBody, int $ttlSeconds = self::DEFAULT_TTL_SECONDS): void
    {
        $pdo = Database::pdo();
        $settingKey = self::PREFIX . $key;
        $responseJson = json_encode($responseBody, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        if ($responseJson === false) {
            $responseJson = '{}';
        }
        $expiresAt = self::futureTimestampIso($ttlSeconds);
        $payload = json_encode([
            'response_json' => $responseJson,
            'status_code' => $statusCode,
            'expires_at' => $expiresAt,
        ], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
        if ($payload === false) {
            $payload = '{}';
        }

        $driver = Database::driver();
        if ($driver === 'mysql') {
            $sql = 'INSERT INTO site_settings (setting_key, setting_value, updated_at)
                    VALUES (:k, :v, NOW())
                    ON DUPLICATE KEY UPDATE setting_value = :v, updated_at = NOW()';
        } else {
            $sql = 'INSERT INTO site_settings (setting_key, setting_value) VALUES (:k, :v)
                    ON CONFLICT(setting_key) DO UPDATE SET setting_value = :v';
        }
        $stmt = $pdo->prepare($sql);
        $stmt->execute([
            ':k' => $settingKey,
            ':v' => $payload,
        ]);
    }

    /**
     * Replay a previously recorded response (sets status code + body).
     */
    public static function replay(string $responseJson): never
    {
        $decoded = json_decode($responseJson, true);
        $statusCode = 200;
        if (is_array($decoded) && isset($decoded['status_code']) && is_int($decoded['status_code'])) {
            $statusCode = (int) $decoded['status_code'];
            unset($decoded['status_code']);
        }
        if ($decoded === null) {
            $decoded = [];
        }
        http_response_code($statusCode);
        header('Content-Type: application/json; charset=utf-8');
        header('X-Idempotency-Replayed: 1');
        echo json_encode($decoded, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE) ?? '{}';
        exit;
    }

    /**
     * Read the `Idempotency-Key` header from the current request.
     */
    public static function requestKey(): ?string
    {
        $key = Http::header(self::HEADER_NAME);
        return $key !== '' ? $key : null;
    }

    /* ------------------------------------------------------------------ */
    /* Private helpers                                                    */
    /* ------------------------------------------------------------------ */

    /** @return array{response_json: string, status_code: int, expires_at: string}|null */
    private static function decodeStoredValue(string $settingValue): ?array
    {
        $decoded = json_decode($settingValue, true);
        if (!is_array($decoded)) {
            return null;
        }
        return $decoded;
    }

    /** @return array<string, mixed>|null */
    private static function fetchRow(\PDO $pdo, string $settingKey): ?array
    {
        try {
            $stmt = $pdo->prepare('SELECT setting_value FROM site_settings WHERE setting_key = :k LIMIT 1');
            $stmt->execute([':k' => $settingKey]);
            return $stmt->fetch();
        } catch (\Throwable $e) {
            \App\Support\RequestLogger::log([], true, $e->getMessage());
            // site_settings may not exist yet → treat as not processed.
            return null;
        }
    }

    private static function deleteRow(\PDO $pdo, string $settingKey): void
    {
        try {
            $pdo->prepare('DELETE FROM site_settings WHERE setting_key = :k')->execute([':k' => $settingKey]);
        } catch (\Throwable $e) {
            // Best-effort cleanup of expired row.
            \App\Support\RequestLogger::log([], true, $e->getMessage());
        }
    }

    private static function nowIso(): string
    {
        return (new \DateTimeImmutable('now', new \DateTimeZone('UTC')))->format(\DateTimeInterface::ATOM);
    }

    private static function futureTimestampIso(int $ttlSeconds): string
    {
        return (new \DateTimeImmutable("+{$ttlSeconds} seconds", new \DateTimeZone('UTC')))->format(\DateTimeInterface::ATOM);
    }
}
