<?php
declare(strict_types=1);

namespace App\Middleware;

use App\Config\Env;
use App\Support\Http;

/**
 * Strict origin-allowlist CORS middleware.
 * Never emits `Access-Control-Allow-Origin: *` on authenticated API endpoints.
 */
final class CorsMiddleware
{
    public static function handle(): void
    {
        $origin = Http::header('Origin');
        if ($origin !== '') {
            $allowed = self::allowedOrigins($origin);
            if (in_array($origin, $allowed, true)) {
                header('Access-Control-Allow-Origin: ' . $origin);
                header('Vary: Origin');
                header('Access-Control-Allow-Credentials: true');
                header('Access-Control-Allow-Headers: Authorization, Content-Type, X-Requested-With, If-None-Match, X-CSRF-Token');
                header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
                header('Access-Control-Max-Age: 600');
            }
        }

        if (strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
            http_response_code(204);
            exit;
        }
    }

    /**
     * @return array<int, string>
     */
    private static function allowedOrigins(string $origin = ''): array
    {
        $configured = Env::get('CORS_ALLOWED_ORIGINS', '');
        $appUrl = Env::get('APP_URL', '');
        $list = [];
        foreach (array_merge(explode(',', $configured), [$appUrl]) as $entry) {
            $trimmed = rtrim(trim($entry), '/');
            if ($trimmed !== '' && $trimmed !== '*') {
                $list[] = $trimmed;
            }
        }

        // Allow same-origin requests dynamically (including reverse-proxy HTTPS via Nginx).
        // Only allow when the Host header matches a known safe pattern and the
        // scheme matches the actual request scheme to prevent Host header spoofing.
        $host = trim((string) ($_SERVER['HTTP_HOST'] ?? ''));
        $requestScheme = \App\Support\SessionService::isHttps() ? 'https' : 'http';
        if ($host !== '' && preg_match('/^[a-zA-Z0-9.\-:]+$/', $host) === 1) {
            // Only add same-origin if the request Origin matches our computed scheme+host.
            $sameOrigin = "{$requestScheme}://{$host}";
            if ($origin === $sameOrigin) {
                $list[] = $sameOrigin;
            }
        }

        return array_values(array_unique($list));
    }
}
