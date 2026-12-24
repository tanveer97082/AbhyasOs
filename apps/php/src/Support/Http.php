<?php
declare(strict_types=1);

namespace App\Support;

/**
 * HTTP request/response utilities with gzip + ETag/304 caching and safe HTML escaping.
 */
final class Http
{
    /**
     * @return array<string, mixed>
     */
    public static function jsonBody(): array
    {
        $raw = file_get_contents('php://input');
        if ($raw === false || trim($raw) === '') {
            return [];
        }
        $decoded = json_decode($raw, true);
        if (!is_array($decoded)) {
            self::error('Invalid JSON request body.', 400);
        }
        return $decoded;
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
        // Only trust direct REMOTE_ADDR unless Nginx sets a trusted proxy header.
        $ip = trim((string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0'));
        return filter_var($ip, FILTER_VALIDATE_IP) !== false ? $ip : '0.0.0.0';
    }

    public static function securityHeaders(bool $isHtml = false): void
    {
        header('X-Content-Type-Options: nosniff');
        header('Referrer-Policy: strict-origin-when-cross-origin');
        header('Permissions-Policy: camera=(), microphone=(), geolocation=()');
        if ($isHtml) {
            header("Content-Security-Policy: default-src 'self'; img-src 'self' data: https:; font-src 'self' https://fonts.gstatic.com https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net; script-src 'self' https://cdn.jsdelivr.net; connect-src 'self'; base-uri 'self'; form-action 'self'");
        }
    }

    /**
     * @param array<mixed>|object $payload
     */
    public static function json(array|object $payload, int $status = 200, array $extraHeaders = []): never
    {
        self::securityHeaders(false);
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        foreach ($extraHeaders as $k => $v) {
            header("{$k}: {$v}");
        }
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
    public static function cachedJson(array $payload, int $maxAgeSeconds = 300): never
    {
        self::securityHeaders(false);
        $json = json_encode(
            $payload,
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE
        );
        if ($json === false) {
            self::error('Failed to serialize JSON payload.', 500);
        }

        $etag = '"' . hash('sha256', $json) . '"';
        $ifNoneMatch = self::header('If-None-Match');

        header('Content-Type: application/json; charset=utf-8');
        header('ETag: ' . $etag);
        header("Cache-Control: public, max-age={$maxAgeSeconds}, stale-while-revalidate=600");
        header('Vary: Accept-Encoding');

        if ($ifNoneMatch !== '' && self::etagMatches($ifNoneMatch, $etag)) {
            http_response_code(304);
            exit;
        }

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
