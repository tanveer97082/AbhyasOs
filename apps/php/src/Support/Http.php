<?php
declare(strict_types=1);

namespace App\Support;

use App\Config\Env;

/**
 * HTTP request/response utilities with gzip + ETag/304 caching and safe HTML escaping.
 */
final class Http
{
    public const DEFAULT_MAX_JSON_BYTES = 2097152; // 2 MiB

    /**
     * Reads and decodes a size-bounded JSON request body.
     *
     * @return array<string, mixed>
     */
    public static function jsonBody(int $maxBytes = self::DEFAULT_MAX_JSON_BYTES): array
    {
        $declared = isset($_SERVER['CONTENT_LENGTH']) && is_numeric($_SERVER['CONTENT_LENGTH'])
            ? (int) $_SERVER['CONTENT_LENGTH']
            : 0;
        if ($declared > $maxBytes) {
            self::error('Request body exceeds the allowed size limit.', 413);
        }
        $raw = file_get_contents('php://input', false, null, 0, $maxBytes + 1);
        if ($raw === false || trim($raw) === '') {
            return [];
        }
        if (strlen($raw) > $maxBytes) {
            self::error('Request body exceeds the allowed size limit.', 413);
        }
        $decoded = json_decode($raw, true);
        if (!is_array($decoded) || (array_is_list($decoded) && $decoded !== [])) {
            self::error('Invalid JSON request body.', 400);
        }
        return $decoded;
    }

    /**
     * Strict integer extraction from a JSON body (rejects arrays/objects/booleans).
     *
     * @param array<string, mixed> $body
     */
    public static function bodyInt(array $body, string $key, int $default = 0): int
    {
        $value = $body[$key] ?? null;
        if (is_int($value)) {
            return $value;
        }
        if (is_string($value) && preg_match('/^-?\d{1,18}$/', trim($value)) === 1) {
            return (int) trim($value);
        }
        return $default;
    }

    /**
     * Strict scalar string extraction from a JSON body (rejects arrays/objects).
     *
     * @param array<string, mixed> $body
     */
    public static function bodyString(array $body, string $key, string $default = ''): string
    {
        $value = $body[$key] ?? null;
        if (is_string($value)) {
            return $value;
        }
        if (is_int($value) || is_float($value)) {
            return (string) $value;
        }
        return $default;
    }

    public static function header(string $name): string
    {
        $key = 'HTTP_' . strtoupper(str_replace('-', '_', $name));
        if (isset($_SERVER[$key])) {
            return trim((string) $_SERVER[$key]);
        }
        if (function_exists('getallheaders')) {
            foreach (getallheaders() as $k => $v) {
                if (strcasecmp((string) $k, $name) === 0) {
                    return trim((string) $v);
                }
            }
        }
        return '';
    }

    public static function clientIp(): string
    {
        if (Env::get('TRUST_CF_HEADER', '0') === '1') {
            $cfIp = trim((string) ($_SERVER['HTTP_CF_CONNECTING_IP'] ?? ''));
            if ($cfIp !== '' && filter_var($cfIp, FILTER_VALIDATE_IP) !== false) {
                return $cfIp;
            }
        }
        // Only trust direct REMOTE_ADDR unless trusted Cloudflare proxy header is enabled.
        $ip = trim((string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0'));
        return filter_var($ip, FILTER_VALIDATE_IP) !== false ? $ip : '0.0.0.0';
    }

    public static function securityHeaders(bool $isHtml = false): void
    {
        // Strip PHP's default X-Powered-By header (leaks PHP version, e.g.
        // "PHP/8.3.6") from every response, including the Admin Dashboard, so
        // internal server metadata is not exposed in production.
        header_remove('X-Powered-By');

        header('X-Content-Type-Options: nosniff');
        header('X-Frame-Options: SAMEORIGIN');
        header('Referrer-Policy: strict-origin-when-cross-origin');
        header('Permissions-Policy: camera=(), microphone=(), geolocation=()');
        if ($isHtml) {
            header('Cross-Origin-Opener-Policy: same-origin-allow-popups');
            header("Content-Security-Policy: default-src 'self'; img-src 'self' data: https:; font-src 'self' https://fonts.gstatic.com https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net https://accounts.google.com; script-src 'self' https://cdn.jsdelivr.net https://www.gstatic.com https://apis.google.com https://accounts.google.com; connect-src 'self' https:; frame-src 'self' https://*.firebaseapp.com https://accounts.google.com; base-uri 'self'; form-action 'self'");
        }
    }

    public static function assetUrl(string $path): string
    {
        $clean = '/' . ltrim($path, '/');
        $publicDir = dirname(__DIR__, 2) . '/public';
        $srcFull = $publicDir . $clean;
        $srcMtime = is_file($srcFull) ? @filemtime($srcFull) : false;
        // Prefer built dist/ bundles only in production. In every other
        // environment always serve the source file so a stale dist/ build can
        // never shadow fixed source code. Defaults to production behaviour.
        $preferDist = strtolower(Env::get('APP_ENV', 'production')) === 'production';

        if (str_starts_with($clean, '/assets/js/') && !str_starts_with($clean, '/assets/js/dist/')) {
            if ($preferDist) {
                $distRel = '/assets/js/dist/' . substr($clean, strlen('/assets/js/'));
                $distFull = $publicDir . $distRel;
                $distMtime = is_file($distFull) ? @filemtime($distFull) : false;
                if ($distMtime !== false && ($srcMtime === false || $distMtime >= $srcMtime)) {
                    return $distRel . '?v=' . $distMtime;
                }
            }
        } elseif (str_starts_with($clean, '/assets/css/') && !str_starts_with($clean, '/assets/css/dist/')) {
            if ($preferDist) {
                $distRel = '/assets/css/dist/' . substr($clean, strlen('/assets/css/'));
                $distFull = $publicDir . $distRel;
                $distMtime = is_file($distFull) ? @filemtime($distFull) : false;
                if ($distMtime !== false && ($srcMtime === false || $distMtime >= $srcMtime)) {
                    return $distRel . '?v=' . $distMtime;
                }
            }
        }

        if ($srcMtime !== false) {
            return $clean . '?v=' . $srcMtime;
        }
        return $clean;
    }

    /**
     * @param array<mixed>|object $payload
     */
    public static function json(array|object $payload, int $status = 200, array $extraHeaders = []): never
    {
        self::securityHeaders(false);
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
        header('Pragma: no-cache');
        // Phase 10.2: echo request ID back to client
        $rid = \App\Support\RequestLogger::requestId();
        if ($rid !== null && $rid !== '') {
            header('X-Request-Id: ' . $rid);
        }
        foreach ($extraHeaders as $k => $v) {
            $k = trim((string) $k);
            $v = trim((string) $v);
            if ($k === '' || preg_match('/[\r\n]/', $k . $v) === 1 || !preg_match('/^[A-Za-z0-9\-]+$/', $k)) {
                continue;
            }
            header("{$k}: {$v}");
        }
        // Phase 10.2: structured request log
        \App\Support\RequestLogger::logRequest($status, false);
        $encoded = json_encode(
            $payload,
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE
        );
        echo $encoded === false ? '{"error":"Encoding failure"}' : $encoded;
        exit;
    }

    /**
     * Sends cacheable JSON with ETag + If-None-Match (304) and optional gzip compression.
     *
     * @param array<mixed> $payload
     */
    public static function cachedJson(array $payload, int $maxAgeSeconds = 300, ?string $etagOverride = null): never
    {
        self::securityHeaders(false);
        $json = json_encode(
            $payload,
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE
        );
        if ($json === false) {
            self::error('Failed to serialize JSON payload.', 500);
        }

        $etag = $etagOverride ?? ('"' . hash('sha256', $json) . '"');
        self::sendCachedHeadersAndMaybe304($etag, $maxAgeSeconds);
        self::sendJsonPayload($json);
    }

    /**
     * Checks a lightweight file-backed ETag (`md5(mtime . size . query)`) before invoking
     * `$buildPayload`, avoiding decoding/re-encoding large JSON files on 304 responses.
     *
     * @param string|array<int, string> $filePaths
     * @param callable(): array<mixed> $buildPayload
     */
    public static function cachedFileJson(
        string|array $filePaths,
        callable $buildPayload,
        int $maxAgeSeconds = 300,
        string $queryKey = ''
    ): never {
        $paths = is_array($filePaths) ? $filePaths : [$filePaths];
        $sigParts = [];
        foreach ($paths as $path) {
            if ($path !== '' && is_file($path)) {
                $mtime = @filemtime($path);
                $size = @filesize($path);
                $sigParts[] = $path . ':' . ($mtime !== false ? $mtime : 0) . ':' . ($size !== false ? $size : 0);
            }
        }

        if ($sigParts === []) {
            self::cachedJson($buildPayload(), $maxAgeSeconds);
        }

        self::securityHeaders(false);
        $etag = '"' . md5(implode('|', $sigParts) . '|' . $queryKey) . '"';
        self::sendCachedHeadersAndMaybe304($etag, $maxAgeSeconds);

        $payload = $buildPayload();
        $json = json_encode(
            $payload,
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE
        );
        if ($json === false) {
            self::error('Failed to serialize JSON payload.', 500);
        }
        self::sendJsonPayload($json);
    }

    private static function sendCachedHeadersAndMaybe304(string $etag, int $maxAgeSeconds): void
    {
        $ifNoneMatch = self::header('If-None-Match');
        header('Content-Type: application/json; charset=utf-8');
        header('ETag: ' . $etag);
        header("Cache-Control: public, max-age={$maxAgeSeconds}, stale-while-revalidate=600");
        header('Vary: Accept-Encoding');

        if ($ifNoneMatch !== '' && self::etagMatches($ifNoneMatch, $etag)) {
            http_response_code(304);
            exit;
        }
    }

    private static function sendJsonPayload(string $json): never
    {
        $acceptEncoding = self::header('Accept-Encoding');
        if (str_contains(strtolower($acceptEncoding), 'gzip') && function_exists('gzencode') && strlen($json) > 512) {
            $compressed = gzencode($json, 6);
            if ($compressed !== false) {
                http_response_code(200);
                header('Content-Encoding: gzip');
                header('Content-Length: ' . strlen($compressed));
                echo $compressed;
                exit;
            }
        }

        http_response_code(200);
        header('Content-Length: ' . strlen($json));
        echo $json;
        exit;
    }

    public static function error(string $message, int $status = 400, array $details = []): never
    {
        // Phase 10.2: structured error log (sanitized message, no stack trace)
        $rid = \App\Support\RequestLogger::requestId();
        if ($rid !== null && $rid !== '') {
            header('X-Request-Id: ' . $rid);
        }
        \App\Support\RequestLogger::logRequest($status, true, $message);
        $body = ['ok' => false, 'error' => $message];
        if ($details !== []) {
            $body['details'] = $details;
        }
        self::json($body, $status);
    }

    public static function esc(mixed $value): string
    {
        return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }

    public static function uuidV4(): string
    {
        $bytes = random_bytes(16);
        $bytes[6] = chr((ord($bytes[6]) & 0x0f) | 0x40);
        $bytes[8] = chr((ord($bytes[8]) & 0x3f) | 0x80);
        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($bytes), 4));
    }

    private static function etagMatches(string $headerVal, string $currentEtag): bool
    {
        foreach (explode(',', $headerVal) as $candidate) {
            $clean = trim($candidate);
            if (str_starts_with($clean, 'W/')) {
                $clean = substr($clean, 2);
            }
            if ($clean === '*' || hash_equals($currentEtag, $clean)) {
                return true;
            }
        }
        return false;
    }
}
