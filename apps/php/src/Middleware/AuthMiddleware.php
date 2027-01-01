<?php
declare(strict_types=1);

namespace App\Middleware;

use App\Config\Database;
use App\Support\Http;
use App\Support\SessionService;
use App\Support\TokenService;

/**
 * Verifies Authorization: Bearer JWT tokens OR persistent HttpOnly PHP session cookies,
 * enforcing CSRF verification on cookie-authenticated mutations.
 */
final class AuthMiddleware
{
    /**
     * @return array<string, mixed>|null
     */
    public static function optionalUser(): ?array
    {
        $userId = 0;
        $viaCookie = false;
        $viaBearer = false;

        $authHeader = Http::header('Authorization');
        if ($authHeader !== '' && preg_match('/^Bearer\s+(.+)$/i', $authHeader, $matches)) {
            $claims = TokenService::verify(trim($matches[1]));
            if ($claims !== null && isset($claims['sub']) && is_numeric($claims['sub'])) {
                $userId = (int) $claims['sub'];
                $viaBearer = $userId > 0;
            }
        }

        // Bearer JWT is an explicit credential (not ambiently attached by browsers),
        // so it does not require CSRF. Falling back to the session cookie always does.
        if (!$viaBearer) {
            $sessionUid = SessionService::userId();
            if ($sessionUid > 0) {
                $userId = $sessionUid;
                $viaCookie = true;
            }
        }

        if ($userId <= 0) {
            return null;
        }

        if ($viaCookie && !SessionService::verifyCsrfForMutation()) {
            Http::error('Invalid CSRF token or cross-origin request blocked.', 403);
        }

        $stmt = Database::pdo()->prepare(
            'SELECT id, name, email, role, is_banned, ban_reason, student_class, board, medium, created_at
             FROM users WHERE id = :id LIMIT 1'
        );
        $stmt->execute([':id' => $userId]);
        $user = $stmt->fetch();

        if (!is_array($user)) {
            return null;
        }
        if (!empty($user['is_banned'])) {
            if ($viaCookie) {
                SessionService::clear();
            }
            return null;
        }
        // Phase 9.3: enforce session revocation — a revoked or expired session
        // record in user_sessions invalidates the cookie immediately.
        if ($viaCookie) {
            $sid = SessionService::sessionRecordId();
            $stmt = Database::pdo()->prepare(
                'SELECT revoked_at, expires_at FROM user_sessions WHERE id = :sid AND user_id = :uid LIMIT 1'
            );
            $stmt->execute([':sid' => $sid, ':uid' => $userId]);
            $sess = $stmt->fetch();
            $now = date('Y-m-d H:i:s');
            if (!is_array($sess) || !empty($sess['revoked_at']) || ($sess['expires_at'] !== null && $sess['expires_at'] < $now)) {
                SessionService::clear();
                return null;
            }
        }
        // Phase 9.2: honour temporary role-grant expiry — an expired staff grant
        // demotes the actor to non-staff for every subsequent capability check.
        $user['role'] = RoleMiddleware::effectiveRole($user);

        return $user;
    }

    /**
     * @return array<string, mixed>
     */
    public static function requireUser(): array
    {
        $user = self::optionalUser();
        if ($user === null) {
            Http::error('Authentication required or account suspended.', 401);
        }
        return $user;
    }

    /**
     * Alias of requireUser() for authenticated user routes.
     *
     * @return array<string, mixed>
     */
    public static function requireAuth(): array
    {
        return self::requireUser();
    }

    /**
     * @return array<string, mixed>
     */
    public static function requireAdmin(): array
    {
        return RoleMiddleware::requireStaff();
    }
}
