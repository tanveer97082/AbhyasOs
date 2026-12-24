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
     * @return array<string, mixed>|null
     */
    public static function verify(string $token): ?array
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
