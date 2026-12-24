<?php
declare(strict_types=1);

namespace App\Middleware;

use App\Config\Database;
use App\Support\Http;
use App\Support\TokenService;

/**
 * Verifies Authorization: Bearer JWT tokens and loads the live user record from PDO.
 */
final class AuthMiddleware
{
    /**
     * @return array<string, mixed>|null
     */
    public static function optionalUser(): ?array
    {
        $authHeader = Http::header('Authorization');
        if ($authHeader === '' || !preg_match('/^Bearer\s+(.+)$/i', $authHeader, $matches)) {
            return null;
        }

        $claims = TokenService::verify(trim($matches[1]));
        if ($claims === null || !isset($claims['sub'])) {
            return null;
        }

        $userId = (int) $claims['sub'];
        if ($userId <= 0) {
            return null;
        }

        $stmt = Database::pdo()->prepare(
            'SELECT id, name, email, role, student_class, board, medium, created_at FROM users WHERE id = :id LIMIT 1'
        );
        $stmt->execute([':id' => $userId]);
        $user = $stmt->fetch();

        return is_array($user) ? $user : null;
    }

    /**
     * @return array<string, mixed>
     */
    public static function requireUser(): array
    {
        $user = self::optionalUser();
        if ($user === null) {
            Http::error('Authentication required. Please sign in.', 401);
        }
        return $user;
    }

    /**
     * @return array<string, mixed>
     */
    public static function requireAdmin(): array
    {
        $user = self::requireUser();
        if (($user['role'] ?? '') !== 'admin') {
            Http::error('Admin access required.', 403);
        }
        return $user;
    }
}
