<?php
declare(strict_types=1);

namespace App\Middleware;

use App\Config\Database;
use App\Config\Env;
use App\Support\Http;

/**
 * PDO-backed fixed-window rate limiter keyed by authenticated userId when a
 * session exists (falls back to client IP), so users behind a shared NAT/CGNAT
 * do not share one bucket and trigger collateral 429s for each other.
 */
final class RateLimitMiddleware
{
    public static function check(string $bucket, ?int $maxOverride = null, ?int $windowOverride = null): void
    {
        $windowSec = max(10, $windowOverride ?? Env::int('RATE_LIMIT_WINDOW_SECONDS', 60));
        $maxHits = max(5, $maxOverride ?? Env::int('RATE_LIMIT_MAX', 120));
        $now = time();
        $windowStart = (int) (floor($now / $windowSec) * $windowSec);
        $uid = (int) ($_SESSION['uid'] ?? 0);
        $identity = $uid > 0 ? 'u|' . $uid : 'ip|' . Http::clientIp();
        $key = hash('sha256', $identity . '|' . $bucket);

        $pdo = Database::pdo();
        $driver = Database::driver();

        if ($driver === 'mysql') {
            $stmt = $pdo->prepare(
                'INSERT INTO rate_limits (bucket_key, window_start, hits) VALUES (:k, :w, 1)
                 ON DUPLICATE KEY UPDATE hits = hits + 1'
            );
        } else {
            $stmt = $pdo->prepare(
                'INSERT INTO rate_limits (bucket_key, window_start, hits) VALUES (:k, :w, 1)
                 ON CONFLICT(bucket_key, window_start) DO UPDATE SET hits = hits + 1'
            );
        }
        $stmt->execute([':k' => $key, ':w' => $windowStart]);

        $read = $pdo->prepare(
            'SELECT hits FROM rate_limits WHERE bucket_key = :k AND window_start = :w LIMIT 1'
        );
        $read->execute([':k' => $key, ':w' => $windowStart]);
        $hits = (int) ($read->fetchColumn() ?: 0);

        // Occasional lightweight cleanup of expired buckets (~2% of requests)
        if (random_int(1, 50) === 1) {
            $cleanup = $pdo->prepare('DELETE FROM rate_limits WHERE window_start < :cutoff');
            $cleanup->execute([':cutoff' => $now - ($windowSec * 4)]);
        }

        $remaining = max(0, $maxHits - $hits);
        $resetAt = $windowStart + $windowSec;
        header('X-RateLimit-Limit: ' . $maxHits);
        header('X-RateLimit-Remaining: ' . $remaining);
        header('X-RateLimit-Reset: ' . $resetAt);

        if ($hits > $maxHits) {
            header('Retry-After: ' . max(1, $resetAt - $now));
            Http::error('Too many requests. Please slow down and try again.', 429);
        }
    }
}
