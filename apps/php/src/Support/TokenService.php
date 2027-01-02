<?php
declare(strict_types=1);

namespace App\Support;

use App\Config\Env;
use RuntimeException;

/**
 * Stateless HS256 JWT token signer and verifier with strict constant-time checks.
 */
final class TokenService
{
    private const ISSUER = 'abhyasos-php';

    /**
     * Revoked entries whose expiry is older than this are pruned too, bounding
     * the revoked-tokens store file size.
     */
    private const MAX_REVOKED_AGE_SECONDS = 30 * 24 * 60 * 60; // 30 days

    /**
     * @param array<string, mixed> $claims
     */
    public static function issue(array $claims): string
    {
        $now = time();
        $ttl = max(300, Env::int('JWT_TTL_SECONDS', 86400));

        $header = ['alg' => 'HS256', 'typ' => 'JWT'];
        $payload = array_merge($claims, [
            'iss' => self::ISSUER,
            'iat' => $now,
            'nbf' => $now,
            'exp' => $now + $ttl,
        ]);

        $segments = [
            self::base64UrlEncode((string) json_encode($header, JSON_THROW_ON_ERROR)),
            self::base64UrlEncode((string) json_encode($payload, JSON_THROW_ON_ERROR)),
        ];
        $signingInput = implode('.', $segments);
        $signature = hash_hmac('sha256', $signingInput, self::secret(), true);
        $segments[] = self::base64UrlEncode($signature);

        return implode('.', $segments);
    }

    /**
     * Verifies signature/claims and rejects tokens revoked via revoke() (logout).
     *
     * @return array<string, mixed>|null
     */
    public static function verify(string $token): ?array
    {
        $payload = self::verifyClaims($token);
        if ($payload === null || self::isRevoked($token)) {
            return null;
        }
        return $payload;
    }

    /**
     * Revokes a token (by SHA-256 hash) until its own expiry, so the Bearer
     * credential presented at logout stops working immediately instead of
     * surviving until exp. Only signature-valid, unexpired tokens are stored.
     * Storage is a small JSON map under database/cache/ (gitignored runtime
     * state); a missing/unreadable store is treated as "nothing revoked".
     */
    public static function revoke(string $token): void
    {
        // Probabilistic periodic compaction (~1% of calls) so the store
        // cannot grow unbounded between logouts.
        if (mt_rand(1, 100) === 1) {
            self::cleanupRevokedTokens();
        }

        $payload = self::verifyClaims($token);
        if ($payload === null) {
            return;
        }
        $exp = (int) ($payload['exp'] ?? 0);
        if ($exp <= time()) {
            return;
        }

        $file = self::revokedTokensFile();
        $dir = dirname($file);
        if (!is_dir($dir) && !mkdir($dir, 0750, true) && !is_dir($dir)) {
            return;
        }

        // Atomic read-modify-write: load, modify, write to temp file, rename.
        $list = self::loadRevokedList($file);
        $now = time();
        foreach ($list as $hash => $entryExp) {
            if (!is_int($entryExp) || $entryExp <= $now) {
                unset($list[$hash]);
            }
        }
        $list[hash('sha256', trim($token))] = $exp;
        self::saveRevokedList($file, $list);
    }

    private static function isRevoked(string $token): bool
    {
        // Probabilistic periodic compaction (~1% of calls).
        if (mt_rand(1, 100) === 1) {
            self::cleanupRevokedTokens();
        }

        $file = self::revokedTokensFile();
        if (!is_file($file)) {
            return false;
        }
        $list = self::loadRevokedList($file);
        if ($list === null) {
            // Corrupt/unreadable store — fail closed: treat token as revoked
            // so the caller must re-authenticate rather than using a stale token.
            return true;
        }
        $exp = $list[hash('sha256', trim($token))] ?? null;
        return is_int($exp) && $exp > time();
    }

    /**
     * Load the revoked-tokens list from disk atomically (shared lock).
     *
     * @return array<string, int>|null null if the file is corrupt/unreadable.
     */
    private static function loadRevokedList(string $file): ?array
    {
        $fh = @fopen($file, 'r');
        if ($fh === false) {
            return null;
        }
        try {
            flock($fh, LOCK_SH);
            $raw = stream_get_contents($fh);
            flock($fh, LOCK_UN);
        } finally {
            fclose($fh);
        }
        if ($raw === false || $raw === '') {
            return [];
        }
        $decoded = json_decode($raw, true);
        if (!is_array($decoded)) {
            // Corrupt JSON — do not clobber the file; signal corruption.
            \App\Support\RequestLogger::log([], true, 'TokenService: corrupt revocation store at ' . $file);
            return null;
        }
        $out = [];
        foreach ($decoded as $hash => $exp) {
            if (is_string($hash) && is_int($exp)) {
                $out[$hash] = $exp;
            }
        }
        return $out;
    }

    /**
     * Atomically save the revoked-tokens list to disk (temp file + rename).
     *
     * @param array<string, int> $list
     */
    private static function saveRevokedList(string $file, array $list): void
    {
        $encoded = json_encode($list, JSON_UNESCAPED_UNICODE);
        if ($encoded === false) {
            \App\Support\RequestLogger::log([], true, 'TokenService: json_encode failed for revocation store.');
            return;
        }
        $dir = dirname($file);
        $tmp = $dir . DIRECTORY_SEPARATOR . '.revoked-tmp-' . bin2hex(random_bytes(4));
        if (@file_put_contents($tmp, $encoded, LOCK_EX) === false) {
            @unlink($tmp);
            return;
        }
        if (!@rename($tmp, $file)) {
            @unlink($tmp);
            return;
        }
        @chmod($file, 0600);
    }

    /**
     * Compacts the revoked-tokens JSON store: drops entries whose `exp` is in
     * the past and, to bound file size, entries whose expiry is more than
     * MAX_REVOKED_AGE_SECONDS in the past, writing back only valid entries.
     * Uses the same flock(LOCK_EX) file locking as revoke(). A missing or
     * unreadable store is a no-op ("nothing revoked").
     */
    private static function cleanupRevokedTokens(): void
    {
        $file = self::revokedTokensFile();
        if (!is_file($file)) {
            return;
        }
        $fh = @fopen($file, 'c+');
        if ($fh === false) {
            return;
        }
        try {
            flock($fh, LOCK_EX);
            rewind($fh);
            $raw = stream_get_contents($fh);
            $list = is_string($raw) && $raw !== '' ? json_decode($raw, true) : [];
            if (!is_array($list)) {
                $list = [];
            }
            $now = time();
            $expiresAt = $now - self::MAX_REVOKED_AGE_SECONDS;
            $changed = false;
            foreach ($list as $hash => $entryExp) {
                if (!is_int($entryExp) || $entryExp <= $now || $entryExp < $expiresAt) {
                    unset($list[$hash]);
                    $changed = true;
                }
            }
            if ($changed) {
                rewind($fh);
                ftruncate($fh, 0);
                fwrite($fh, (string) json_encode($list));
                fflush($fh);
            }
            flock($fh, LOCK_UN);
        } finally {
            fclose($fh);
        }
    }

    private static function revokedTokensFile(): string
    {
        return Env::resolvePath('database/cache/revoked-tokens.json');
    }

    /**
     * Signature/claims validation only (no revocation check).
     *
     * @return array<string, mixed>|null
     */
    private static function verifyClaims(string $token): ?array
    {
        $parts = explode('.', trim($token));
        if (count($parts) !== 3) {
            return null;
        }

        [$headerB64, $payloadB64, $sigB64] = $parts;
        $headerJson = self::base64UrlDecode($headerB64);
        $payloadJson = self::base64UrlDecode($payloadB64);
        $providedSig = self::base64UrlDecode($sigB64);

        if ($headerJson === null || $payloadJson === null || $providedSig === null) {
            return null;
        }

        $header = json_decode($headerJson, true);
        $payload = json_decode($payloadJson, true);

        if (!is_array($header) || !is_array($payload)) {
            return null;
        }
        if (($header['alg'] ?? '') !== 'HS256' || ($header['typ'] ?? '') !== 'JWT') {
            return null;
        }

        $expectedSig = hash_hmac('sha256', "{$headerB64}.{$payloadB64}", self::secret(), true);
        if (!hash_equals($expectedSig, $providedSig)) {
            return null;
        }

        $now = time();
        if (($payload['iss'] ?? '') !== self::ISSUER) {
            return null;
        }
        if (!isset($payload['exp']) || !is_int($payload['exp']) || $payload['exp'] < $now) {
            return null;
        }
        if (isset($payload['nbf']) && is_int($payload['nbf']) && $payload['nbf'] > $now + 30) {
            return null;
        }

        return $payload;
    }

    private static function secret(): string
    {
        $configured = Env::get('JWT_SECRET', '');
        if (strlen($configured) >= 32) {
            return $configured;
        }

        // Persist a CSPRNG secret inside database/ ONLY in non-production local mode
        // so dev boots without manual env edits; production must set JWT_SECRET.
        if (strtolower(Env::get('APP_ENV', 'production')) === 'production') {
            throw new RuntimeException('JWT_SECRET must be set (min 32 chars) in production.');
        }

        $secretFile = Env::resolvePath('database/.jwt_secret');
        if (is_file($secretFile)) {
            $stored = trim((string) file_get_contents($secretFile));
            if (strlen($stored) >= 32) {
                return $stored;
            }
        }

        $generated = bin2hex(random_bytes(32));
        $dir = dirname($secretFile);
        if (!is_dir($dir)) {
            mkdir($dir, 0750, true);
        }
        file_put_contents($secretFile, $generated, LOCK_EX);
        @chmod($secretFile, 0600);

        return $generated;
    }

    private static function base64UrlEncode(string $bytes): string
    {
        return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=');
    }

    private static function base64UrlDecode(string $encoded): ?string
    {
        $remainder = strlen($encoded) % 4;
        if ($remainder > 0) {
            $encoded .= str_repeat('=', 4 - $remainder);
        }
        $decoded = base64_decode(strtr($encoded, '-_', '+/'), true);
        return $decoded === false ? null : $decoded;
    }
}
