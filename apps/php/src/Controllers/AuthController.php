<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Config\Env;
use App\Middleware\AuthMiddleware;
use App\Middleware\RateLimitMiddleware;
use App\Middleware\RoleMiddleware;
use App\Support\Http;
use App\Support\SessionService;
use App\Support\TokenService;

/**
 * Handles registration, login, session verification, and secure first-run admin bootstrap.
 */
final class AuthController
{
    public function register(): never
    {
        RateLimitMiddleware::check('auth_register', Env::int('RATE_LIMIT_AUTH_MAX', 15));
        $body = Http::jsonBody();

        $name = trim((string) ($body['name'] ?? ''));
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');
        $studentClass = strtolower(trim((string) ($body['class'] ?? $body['studentClass'] ?? 'class12')));
        $board = strtolower(trim((string) ($body['board'] ?? 'bseb')));
        $medium = strtolower(trim((string) ($body['medium'] ?? 'hi'))) === 'en' ? 'en' : 'hi';

        if (mb_strlen($name) < 2 || mb_strlen($name) > 120) {
            Http::error('Please enter a valid name (2-120 characters).', 422);
        }
        if (filter_var($email, FILTER_VALIDATE_EMAIL) === false || strlen($email) > 190) {
            Http::error('Please enter a valid email address.', 422);
        }
        if (strlen($password) < 8 || strlen($password) > 128) {
            Http::error('Password must be at least 8 characters long.', 422);
        }

        $allowedClasses = ['class6', 'class7', 'class8', 'class9', 'class10', 'class11', 'class11cbse', 'class12', 'class12cbse'];
        if (!in_array($studentClass, $allowedClasses, true)) {
            $studentClass = 'class12';
        }
        $allowedBoards = ['bseb', 'cbse', 'neet', 'jee'];
        if (!in_array($board, $allowedBoards, true)) {
            $board = 'bseb';
        }

        $pdo = Database::pdo();
        $exists = $pdo->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
        $exists->execute([':email' => $email]);
        if ($exists->fetchColumn() !== false) {
            Http::error('An account with this email already exists.', 409);
        }

        $hash = password_hash($password, PASSWORD_DEFAULT);
        $stmt = $pdo->prepare(
            'INSERT INTO users (name, email, password_hash, role, student_class, board, medium)
             VALUES (:name, :email, :hash, :role, :class, :board, :medium)'
        );
        $stmt->execute([
            ':name' => $name,
            ':email' => $email,
            ':hash' => $hash,
            ':role' => 'student',
            ':class' => $studentClass,
            ':board' => $board,
            ':medium' => $medium,
        ]);

        $userId = (int) $pdo->lastInsertId();
        $user = [
            'id' => $userId,
            'name' => $name,
            'email' => $email,
            'role' => 'student',
            'student_class' => $studentClass,
            'board' => $board,
            'medium' => $medium,
        ];

        $token = TokenService::issue([
            'sub' => $userId,
            'role' => 'student',
            'email' => $email,
        ]);
        $csrf = SessionService::setUser($user);

        Http::json(['ok' => true, 'token' => $token, 'csrfToken' => $csrf, 'user' => $user], 201);
    }

    public function login(): never
    {
        RateLimitMiddleware::check('auth_login', Env::int('RATE_LIMIT_AUTH_MAX', 15));
        $body = Http::jsonBody();

        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');

        if ($email === '' || $password === '') {
            Http::error('Email and password are required.', 422);
        }

        $stmt = Database::pdo()->prepare(
            'SELECT id, name, email, password_hash, role, is_banned, ban_reason, student_class, board, medium FROM users WHERE email = :email LIMIT 1'
        );
        $stmt->execute([':email' => $email]);
        $row = $stmt->fetch();

        if (!is_array($row) || !password_verify($password, (string) $row['password_hash'])) {
            Http::error('Invalid email or password.', 401);
        }
        if (!empty($row['is_banned'])) {
            $reason = trim((string) ($row['ban_reason'] ?? 'Account suspended by administrator.'));
            Http::error($reason !== '' ? $reason : 'Account suspended.', 403);
        }

        unset($row['password_hash']);
        $row['role'] = RoleMiddleware::normalizeRole((string) ($row['role'] ?? 'student'));
        $token = TokenService::issue([
            'sub' => (int) $row['id'],
            'role' => (string) $row['role'],
            'email' => (string) $row['email'],
        ]);
        $csrf = SessionService::setUser($row);

        Http::json([
            'ok' => true,
            'token' => $token,
            'csrfToken' => $csrf,
            'user' => $row,
            'permissions' => RoleMiddleware::permissionsFor((string) $row['role']),
            'capabilities' => RoleMiddleware::capabilitiesFor((string) $row['role']),
        ]);
    }

    public function logout(): never
    {
        SessionService::clear();
        Http::json(['ok' => true]);
    }

    public function me(): never
    {
        $user = AuthMiddleware::requireUser();
        Http::json([
            'ok' => true,
            'user' => $user,
            'csrfToken' => SessionService::csrfToken(),
            'permissions' => RoleMiddleware::permissionsFor((string) $user['role']),
            'capabilities' => RoleMiddleware::capabilitiesFor((string) $user['role']),
        ]);
    }

    /**
     * One-time atomic admin bootstrap: only allowed when no admin account exists yet.
     * If ADMIN_SETUP_TOKEN is configured in .env, caller must present a matching token.
     */
    public function claimAdmin(): never
    {
        RateLimitMiddleware::check('auth_claim_admin', 10);
        $body = Http::jsonBody();

        $requiredToken = Env::get('ADMIN_SETUP_TOKEN', '');
        if ($requiredToken !== '') {
            $provided = (string) ($body['setupToken'] ?? '');
            if (!hash_equals($requiredToken, $provided)) {
                Http::error('Invalid admin setup token.', 403);
            }
        }

        $name = trim((string) ($body['name'] ?? 'Admin'));
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');

        if (filter_var($email, FILTER_VALIDATE_EMAIL) === false || strlen($password) < 10) {
            Http::error('Provide a valid email and a password of at least 10 characters.', 422);
        }

        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            $adminCount = (int) $pdo->query(
                "SELECT COUNT(*) FROM users WHERE role IN ('super_admin', 'admin')"
            )->fetchColumn();
            if ($adminCount > 0) {
                $pdo->rollBack();
                Http::error('Super Admin account has already been claimed.', 409);
            }

            $hash = password_hash($password, PASSWORD_DEFAULT);
            $existing = $pdo->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
            $existing->execute([':email' => $email]);
            $existingId = $existing->fetchColumn();

            if ($existingId !== false) {
                $upd = $pdo->prepare('UPDATE users SET role = :role, password_hash = :hash, is_banned = 0 WHERE id = :id');
                $upd->execute([':role' => 'super_admin', ':hash' => $hash, ':id' => (int) $existingId]);
                $userId = (int) $existingId;
            } else {
                $ins = $pdo->prepare(
                    'INSERT INTO users (name, email, password_hash, role, student_class, board, medium)
                     VALUES (:name, :email, :hash, :role, :class, :board, :medium)'
                );
                $ins->execute([
                    ':name' => mb_substr($name, 0, 120),
                    ':email' => $email,
                    ':hash' => $hash,
                    ':role' => 'super_admin',
                    ':class' => 'class12',
                    ':board' => 'bseb',
                    ':medium' => 'en',
                ]);
                $userId = (int) $pdo->lastInsertId();
            }

            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        $token = TokenService::issue([
            'sub' => $userId,
            'role' => 'super_admin',
            'email' => $email,
        ]);
        $user = ['id' => $userId, 'name' => $name, 'email' => $email, 'role' => 'super_admin'];
        $csrf = SessionService::setUser($user);

        Http::json([
            'ok' => true,
            'token' => $token,
            'csrfToken' => $csrf,
            'user' => $user,
            'permissions' => RoleMiddleware::permissionsFor('super_admin'),
            'capabilities' => RoleMiddleware::capabilitiesFor('super_admin'),
        ], 201);
    }

    public function adminSetupStatus(): never
    {
        $adminCount = (int) Database::pdo()->query(
            "SELECT COUNT(*) FROM users WHERE role IN ('super_admin', 'admin')"
        )->fetchColumn();
        Http::json([
            'ok' => true,
            'needsSetup' => $adminCount === 0,
            'requiresSetupToken' => Env::get('ADMIN_SETUP_TOKEN', '') !== '',
        ]);
    }
}
