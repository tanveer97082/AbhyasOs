<?php
declare(strict_types=1);

namespace App\Support;

use App\Config\Env;
use App\Support\Http;

/**
 * Phase 10.2 — Observability.
 *
 * Structured JSONL request logger plus an in-process request-ID registry.
 * Every log line is a single JSON object (JSONL) written under
 * `apps/php/data/logs/`. Respects env toggles and performs simple size-based
 * rotation (max ~10 MB, keep last 3 files).
 *
 * Log shape (JSONL, one line per request):
 *   {
 *     "ts": "2026-12-28T18:35:00+05:30",
 *     "requestId": "uuid-v4",
 *     "route": "/api/v1/notes",
 *     "method": "GET",
 *     "statusCode": 200,
 *     "latencyMs": 42,
 *     "actorId": 7,                 // redacted/omitted for guests
 *     "actorIdHash": "sha256...",   // always present, never raw PII
 *     "ipHash": "sha256...",
 *     "uaHash": "sha256...",
 *     "error": false,
 *     "slowQuery": false
 *   }
 *
 * Errors (4xx/5xx) are logged with statusCode + a sanitized message, never
 * stack traces in production.
 */
final class RequestLogger
{
    private const LOG_DIR = 'data/logs';
    private const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
    private const KEEP_FILES = 3;

    /** @var string|null In-process request id for the current request. */
    private static ?string $requestId = null;

    /** @var float|null Request start time (microtime true). */
    private static ?float $startTime = null;

    /** @var string|null Route matched by the router. */
    private static ?string $route = null;

    /** @var string|null HTTP method. */
    private static ?string $method = null;

    /** @var int|null Response status code once known. */
    private static ?int $statusCode = null;

    /** @var string|null Sanitized error message for the current request (errors only). */
    private static ?string $errorMessage = null;

    /**
     * Set a sanitized error message for the current request (no stack trace).
     */
    public static function setErrorMessage(?string $message): void
    {
        self::$errorMessage = $message !== null ? self::sanitizeMessage($message) : null;
    }

    /**
     * Set the request ID for the current request. Call once at router entry.
     */
    public static function setRequestId(?string $requestId): void
    {
        self::$requestId = $requestId !== '' ? $requestId : null;
        self::$startTime = microtime(true);
        self::$route = null;
        self::$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    }

    /**
     * Get the current request ID (may be null before set).
     */
    public static function requestId(): ?string
    {
        return self::$requestId;
    }

    /**
     * Get the matched route for the current request.
     *
     * @return string|null
     */
    public static function route(): ?string
    {
        return self::$route;
    }

    /**
     * Set the matched route for the current request.
     */
    public static function setRoute(string $route): void
    {
        self::$route = $route;
    }

    /**
     * Set the response status code (called just before responding).
     */
    public static function setStatusCode(int $status): void
    {
        self::$statusCode = $status;
    }

    /**
     * Return elapsed milliseconds since request start (or 0 if unset).
     */
    public static function latencyMs(): float
    {
        if (self::$startTime === null) {
            return 0.0;
        }
        return (microtime(true) - self::$startTime) * 1000.0;
    }

    /**
     * Hash a value so it can be logged without exposing raw PII.
     *
     * @param string|int|null $value
     * @return string
     */
    public static function hash(?string $value): string
    {
        if ($value === null || $value === '') {
            return '-';
        }
        return hash('sha256', $value);
    }

    /**
     * Write a structured JSONL request log line.
     *
     * @param array<string, mixed> $extra Additional non-sensitive fields.
     * @param bool $error Whether this line represents an error response.
     * @param string|null $sanitizedMessage Sanitized message for errors (no stack trace).
     */
    public static function log(array $extra = [], bool $error = false, ?string $sanitizedMessage = null): void
    {
        if (!self::enabled()) {
            return;
        }

        $actorId = null;
        try {
            $actorId = \App\Support\SessionService::userId();
        } catch (\Throwable $e) {
            \App\Support\RequestLogger::log([], true, 'RequestLogger.log: ' . $e->getMessage());
            // Session may not be started; actor stays null.
        }

        $entry = [
            'ts' => (new \DateTime('now', new \DateTimeZone('Asia/Kolkata')))->format(\DateTimeInterface::ATOM),
            'requestId' => self::$requestId ?? '-',
            'route' => self::$route ?? '-',
            'method' => self::$method ?? '-',
            'statusCode' => self::$statusCode ?? 0,
            'latencyMs' => (int) round(self::latencyMs()),
            'actorId' => $actorId > 0 ? $actorId : null,
            'actorIdHash' => self::hash((string) $actorId),
            'ipHash' => self::hash(Http::clientIp()),
            'uaHash' => self::hash(Http::header('User-Agent')),
            'error' => $error,
            'slowQuery' => false,
        ];

        if ($error) {
            $entry['message'] = $sanitizedMessage ?? self::$errorMessage ?? 'error';
        }

        foreach ($extra as $k => $v) {
            if ($k === '' || $k === 'requestId' || $k === 'route' || $k === 'message') {
                continue;
            }
            $entry[$k] = self::redactValue($v);
        }

        self::writeLine(json_encode($entry, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE) ?? '{}');
    }

    /**
     * Convenience wrapper called by Http::json()/Http::error() to write a
     * request completion log line with a status code and optional sanitized
     * error message.
     *
     * @param int $statusCode HTTP response status code
     * @param bool $error Whether this is an error response
     * @param string|null $message Sanitized error message (no stack trace)
     */
    public static function logRequest(int $statusCode, bool $error = false, ?string $message = null): void
    {
        self::setStatusCode($statusCode);
        self::log([], $error, $message);
    }

    /**
     * Log a slow query (hash only — never raw SQL which may contain PII).
     *
     * @param string $queryHash sha256 of the normalized query
     * @param float $latencyMs Query latency in ms
     */
    public static function logSlowQuery(string $queryHash, float $latencyMs): void
    {
        if (!self::enabled()) {
            return;
        }
        $entry = [
            'ts' => (new \DateTime('now', new \DateTimeZone('Asia/Kolkata')))->format(\DateTimeInterface::ATOM),
            'requestId' => self::$requestId ?? '-',
            'route' => self::$route ?? '-',
            'method' => self::$method ?? '-',
            'latencyMs' => (int) round(self::latencyMs()),
            'queryHash' => $queryHash,
            'queryLatencyMs' => (int) round($latencyMs),
            'slowQuery' => true,
        ];
        self::writeLine(json_encode($entry, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE) ?? '{}');
    }

    /**
     * Redact a value before logging (recursively handles arrays).
     *
     * @param mixed $value
     * @return mixed
     */
    public static function redactValue(mixed $value): mixed
    {
        if (is_array($value)) {
            $out = [];
            foreach ($value as $k => $v) {
                $key = strtolower((string) $k);
                if (in_array($key, self::sensitiveKeys(), true)) {
                    $out[$k] = '[REDACTED]';
                } elseif (is_array($v)) {
                    $out[$k] = self::redactValue($v);
                } else {
                    $out[$k] = $v;
                }
            }
            return $out;
        }
        if (is_string($value)) {
            return AuditLogger::redactString($value);
        }
        return $value;
    }

    /**
     * Reuse AuditLogger's sensitive-key list so logs and audit trail stay in sync.
     *
     * @return array<int, string>
     */
    public static function sensitiveKeys(): array
    {
        return AuditLogger::SENSITIVE_KEYS;
    }

    /**
     * Sanitize an error message so no stack trace / secret leaks into logs.
     */
    private static function sanitizeMessage(string $message): string
    {
        $redacted = AuditLogger::redactString($message);
        // Strip anything that looks like a stack trace frame.
        $redacted = preg_replace('/#\d+\s+.*/', '', $redacted);
        $redacted = preg_replace('/\s+/', ' ', trim($redacted));
        return $redacted !== '' ? $redacted : 'error';
    }

    private static function enabled(): bool
    {
        return strtolower(Env::get('OBSERVABILITY_ENABLED', '1')) !== '0';
    }

    private static function logPath(): string
    {
        $dir = Env::resolvePath(self::LOG_DIR);
        if (!is_dir($dir) && !@mkdir($dir, 0750, true) && !is_dir($dir)) {
            return '';
        }
        return $dir . '/request.log';
    }

    private static function writeLine(string $json): void
    {
        $path = self::logPath();
        if ($path === '') {
            return;
        }
        self::rotateIfNeeded($path);
        $line = $json . "\n";
        $fp = @fopen($path, 'a');
        if ($fp === false) {
            return;
        }
        @flock($fp, LOCK_EX);
        @fwrite($fp, $line);
        @flock($fp, LOCK_UN);
        @fclose($fp);
    }

    private static function rotateIfNeeded(string $path): void
    {
        if (!is_file($path) || filesize($path) < self::MAX_FILE_BYTES) {
            return;
        }
        for ($i = self::KEEP_FILES; $i >= 1; $i--) {
            $current = $i === 1 ? $path : $path . '.' . ($i - 1);
            $target = $path . '.' . $i;
            if (is_file($current)) {
                @rename($current, $target);
            }
        }
        // Truncate the active file after rotating older ones aside.
        $fp = @fopen($path, 'w');
        if ($fp !== false) {
            @fclose($fp);
        }
    }
}
