<?php
declare(strict_types=1);

namespace App\Support;

use App\Config\Database;
use App\Config\Env;
use App\Middleware\AuthMiddleware;
use App\Middleware\RoleMiddleware;

/**
 * Phase 0.4 — Shared authentication/authorization for /api/v1/admin/*.
 *
 * Resolves ONE actor shape from either credential type:
 *  - `php_user:<id>`      PHP session cookie (CSRF on mutations) or PHP HS256 JWT.
 *  - `firebase_uid:<uid>` Verified Firebase ID token (RS256, Google certs),
 *                         mapped to a PHP user ONLY via a verified account_links row.
 *
 * Invariants:
 *  - Email is NEVER used to merge identities. An unlinked Firebase actor is a
 *    read-only `student` for shared-API capability decisions.
 *  - Capability decisions always go through RoleMiddleware::can() on the
 *    resolved PHP user array — the same function the PHP panel uses.
 *  - Client-supplied role/capability/actor fields are ignored; everything is
 *    resolved server-side from the credential + database.
 */
final class SharedAuth
{
    /**
     * @return array<string, mixed>|null normalized actor (see AdminContract 'actor' schema)
     */
    public static function resolveActor(): ?array
    {
        // 1) PHP session / PHP JWT — existing hardened path (CSRF enforced inside).
        $phpUser = AuthMiddleware::optionalUser();
        if (is_array($phpUser)) {
            return self::actorFromPhpUser($phpUser, null);
        }

        // 2) Verified Firebase ID token (Android admin / cross-client calls).
        $authHeader = Http::header('Authorization');
        if (preg_match('/^Bearer\s+(.+)$/i', $authHeader, $m) === 1) {
            $identity = self::verifyFirebaseIdToken(trim($m[1]));
            if ($identity !== null) {
                return self::actorFromFirebaseIdentity($identity);
            }
        }
        return null;
    }

    /**
     * @return array<string, mixed> actor or exits 401
     */
    public static function requireActor(): array
    {
        $actor = self::resolveActor();
        if ($actor === null) {
            Http::error('Authentication required.', 401);
        }
        return $actor;
    }

    /**
     * Same capability decision (`can`) for PHP-session and linked-Firebase actors.
     *
     * @return array<string, mixed> actor
     */
    public static function requireSharedCan(string $action): array
    {
        $actor = self::requireActor();
        $user = $actor['_user'];
        if (!is_array($user) || !RoleMiddleware::can($user, $action)) {
            Http::error("Missing required capability for action: {$action}.", 403);
        }
        return $actor;
    }

    /**
     * Strip the internal `_user` row before responding to the client.
     *
     * @param array<string, mixed> $actor
     * @return array<string, mixed>
     */
    public static function publicActor(array $actor): array
    {
        unset($actor['_user']);
        return $actor;
    }

    /**
     * @param array<string, mixed> $phpUser row from AuthMiddleware::optionalUser()
     * @return array<string, mixed>
     */
    public static function actorFromPhpUser(array $phpUser, ?string $firebaseUid): array
    {
        $role = RoleMiddleware::effectiveRole($phpUser);
        $userForCaps = $phpUser;
        $userForCaps['role'] = $role;
        return [
            'actorType' => 'php_user',
            'actorId' => 'php_user:' . (int) ($phpUser['id'] ?? 0),
            'phpUserId' => (int) ($phpUser['id'] ?? 0),
            'firebaseUid' => $firebaseUid,
            'email' => (string) ($phpUser['email'] ?? ''),
            'emailVerified' => true,
            'role' => $role,
            'linked' => $firebaseUid !== null && $firebaseUid !== '',
            'capabilities' => RoleMiddleware::capabilitiesFor($role),
            'can' => RoleMiddleware::canMapFor($role),
            '_user' => $userForCaps,
        ];
    }

    /**
     * @param array{uid: string, email: string, name: string} $identity
     * @return array<string, mixed>
     */
    public static function actorFromFirebaseIdentity(array $identity): array
    {
        $uid = (string) $identity['uid'];
        $linkedUser = self::linkedPhpUser($uid);
        if (is_array($linkedUser)) {
            $actor = self::actorFromPhpUser($linkedUser, $uid);
            // The credential actually presented was Firebase; say so, keep typed id of the presented identity.
            $actor['actorType'] = 'firebase_uid';
            $actor['actorId'] = 'firebase_uid:' . $uid;
            $actor['via'] = 'firebase-linked';
            return $actor;
        }
        // Unlinked Firebase identity: authenticated, but zero PHP capabilities.
        $student = ['id' => 0, 'role' => 'student', 'email' => $identity['email']];
        return [
            'actorType' => 'firebase_uid',
            'actorId' => 'firebase_uid:' . $uid,
            'phpUserId' => 0,
            'firebaseUid' => $uid,
            'email' => $identity['email'],
            'emailVerified' => true,
            'role' => 'student',
            'linked' => false,
            'capabilities' => [],
            'can' => RoleMiddleware::canMapFor('student'),
            '_user' => $student,
        ];
    }

    /**
     * Verified account_links row -> PHP user row, or null. Email plays no part.
     *
     * @return array<string, mixed>|null
     */
    public static function linkedPhpUser(string $firebaseUid): ?array
    {
        try {
            $pdo = Database::pdo();
            $stmt = $pdo->prepare(
                "SELECT u.id, u.name, u.email, u.role, u.is_banned, u.ban_reason, u.student_class, u.board, u.medium, u.created_at
                 FROM account_links l JOIN users u ON u.id = l.php_user_id
                 WHERE l.firebase_uid = :uid AND l.status = 'verified' AND u.is_banned = 0 LIMIT 1"
            );
            $stmt->execute([':uid' => $firebaseUid]);
            $row = $stmt->fetch();
            return is_array($row) ? $row : null;
        } catch (\Throwable $e) {
            \App\Support\RequestLogger::log([], true, $e->getMessage());
            return null;
        }
    }

    /**
     * Verify a Firebase ID token (RS256) against Google's signing certs.
     * Checks: signature, iss=https://securetoken.google.com/<project>, aud=<project>,
     * exp, sub, email_verified. Project from FIREBASE_PROJECT_ID env, else
     * firebase-applet-config.json `projectId`.
     *
     * @return array{uid: string, email: string, name: string}|null
     */
    public static function verifyFirebaseIdToken(string $token): ?array
    {
        $parts = explode('.', trim($token));
        if (count($parts) !== 3) {
            return null;
        }
        [$headerB64, $payloadB64, $sigB64] = $parts;
        $header = json_decode(self::base64UrlDecode($headerB64) ?? '', true);
        $payload = json_decode(self::base64UrlDecode($payloadB64) ?? '', true);
        $signature = self::base64UrlDecode($sigB64);
        if (!is_array($header) || !is_array($payload) || $signature === null) {
            return null;
        }
        if (($header['alg'] ?? '') !== 'RS256' || empty($header['kid']) || !is_string($header['kid'])) {
            return null;
        }
        $certPem = self::googleCertForKid($header['kid']);
        if ($certPem === null) {
            return null;
        }
        $publicKey = openssl_pkey_get_public($certPem);
        if ($publicKey === false) {
            return null;
        }
        $signed = $headerB64 . '.' . $payloadB64;
        if (openssl_verify($signed, $signature, $publicKey, OPENSSL_ALGO_SHA256) !== 1) {
            return null;
        }

        $projectId = self::firebaseProjectId();
        if ($projectId === '') {
            return null;
        }
        $now = time();
        if (($payload['iss'] ?? '') !== 'https://securetoken.google.com/' . $projectId) {
            return null;
        }
        if (($payload['aud'] ?? '') !== $projectId) {
            return null;
        }
        if (!isset($payload['exp']) || !is_int($payload['exp']) || $payload['exp'] < $now) {
            return null;
        }
        if (isset($payload['iat']) && is_int($payload['iat']) && $payload['iat'] > $now + 300) {
            return null;
        }
        $uid = trim((string) ($payload['sub'] ?? ''));
        $email = strtolower(trim((string) ($payload['email'] ?? '')));
        if ($uid === '' || preg_match('/^[A-Za-z0-9_-]{1,128}$/', $uid) !== 1) {
            return null;
        }
        if (empty($payload['email_verified']) || $email === '' || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            return null;
        }
        $name = trim((string) ($payload['name'] ?? $email));
        return ['uid' => $uid, 'email' => $email, 'name' => mb_substr($name, 0, 120)];
    }

    public static function firebaseProjectId(): string
    {
        $fromEnv = trim(Env::get('FIREBASE_PROJECT_ID', ''));
        if ($fromEnv !== '') {
            return $fromEnv;
        }
        $path = dirname(__DIR__, 4) . '/firebase-applet-config.json';
        if (is_file($path)) {
            $data = json_decode((string) file_get_contents($path), true);
            if (is_array($data) && is_string($data['projectId'] ?? null)) {
                return trim($data['projectId']);
            }
        }
        return '';
    }

    private static function googleCertForKid(string $kid): ?string
    {
        $certs = self::googleCerts();
        return $certs[$kid] ?? null;
    }

    /**
     * Google signing certs, disk-cached 1h under database/cache (runtime state).
     *
     * @return array<string, string> kid => PEM
     */
    private static function googleCerts(): array
    {
        $file = Env::resolvePath('database/cache/google-certs.json');
        $cached = null;
        if (is_file($file)) {
            $raw = @file_get_contents($file);
            $decoded = is_string($raw) ? json_decode($raw, true) : null;
            if (is_array($decoded) && isset($decoded['fetchedAt'], $decoded['certs'])
                && is_int($decoded['fetchedAt']) && is_array($decoded['certs'])
                && (time() - $decoded['fetchedAt']) < 3600) {
                $cached = $decoded['certs'];
            }
        }
        if (is_array($cached)) {
            return $cached;
        }

        $ctx = stream_context_create(['http' => [
            'method' => 'GET', 'timeout' => 10, 'ignore_errors' => true,
            'header' => "Accept: application/json\r\n",
        ]]);
        $response = @file_get_contents('https://www.googleapis.com/oauth2/v1/certs', false, $ctx);
        if (!is_string($response) || $response === '') {
            return is_array($cached) ? $cached : [];
        }
        $certs = json_decode($response, true);
        if (!is_array($certs)) {
            return [];
        }
        $dir = dirname($file);
        if (is_dir($dir) || @mkdir($dir, 0750, true)) {
            @file_put_contents($file, json_encode(['fetchedAt' => time(), 'certs' => $certs]), LOCK_EX);
        }
        return $certs;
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
