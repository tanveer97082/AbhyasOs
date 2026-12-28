<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Config\Env;
use App\Middleware\AuthMiddleware;
use App\Middleware\RateLimitMiddleware;
use App\Middleware\RoleMiddleware;
use App\Support\Catalog;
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

        if (!Catalog::isValid($studentClass)) {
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
        // Revoke the presented Bearer token (if any) so it stops working
        // immediately, then destroy the PHP session cookie server-side.
        $authHeader = Http::header('Authorization');
        if (preg_match('/^Bearer\s+(.+)$/i', $authHeader, $matches) === 1) {
            TokenService::revoke(trim($matches[1]));
        }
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

    /**
     * Firebase / Google ID token login.
     * Frontend signs in with Firebase Auth (Google), sends the ID token here.
     * Server verifies it via Firebase Auth REST API, then creates/updates a local SQLite user
     * and issues the app's own JWT (same shape as /api/auth/login).
     */
    public function firebaseLogin(): never
    {
        RateLimitMiddleware::check('auth_firebase_login', Env::int('RATE_LIMIT_AUTH_MAX', 15));
        $body = Http::jsonBody();
        $idToken = trim((string) ($body['idToken'] ?? ''));
        $googleIdToken = trim((string) ($body['googleIdToken'] ?? ''));

        if ($idToken === '' && $googleIdToken === '') {
            Http::error('Firebase or Google ID token is required.', 422);
        }

        $identity = null;
        if ($idToken !== '') {
            $identity = $this->verifyFirebaseToken($idToken);
        }
        if ($identity === null && $googleIdToken !== '') {
            $identity = $this->verifyGoogleOneTapToken($googleIdToken);
        }
        if ($identity === null) {
            Http::error('Unable to verify Google/Firebase ID token.', 401);
        }

        $email = $identity['email'];
        $name = $identity['name'];

        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            'SELECT id, name, email, role, is_banned, ban_reason, student_class, board, medium FROM users WHERE email = :email LIMIT 1'
        );
        $stmt->execute([':email' => $email]);
        $row = $stmt->fetch();

        if (!is_array($row)) {
            // First-time Firebase user → create local student account
            $studentClass = 'class12';
            $board = 'bseb';
            $medium = 'hi';
            $hash = password_hash(bin2hex(random_bytes(16)), PASSWORD_DEFAULT);
            $ins = $pdo->prepare(
                'INSERT INTO users (name, email, password_hash, role, student_class, board, medium)
                 VALUES (:name, :email, :hash, :role, :class, :board, :medium)'
            );
            $ins->execute([
                ':name' => $name,
                ':email' => $email,
                ':hash' => $hash,
                ':role' => 'student',
                ':class' => $studentClass,
                ':board' => $board,
                ':medium' => $medium,
            ]);
            $userId = (int) $pdo->lastInsertId();
            $role = 'student';
        } else {
            if (!empty($row['is_banned'])) {
                $reason = trim((string) ($row['ban_reason'] ?? 'Account suspended by administrator.'));
                Http::error($reason !== '' ? $reason : 'Account suspended.', 403);
            }
            $userId = (int) $row['id'];
            $role = RoleMiddleware::normalizeRole((string) ($row['role'] ?? 'student'));
            $name = $row['name'] ?: $name;
            $studentClass = (string) ($row['student_class'] ?? 'class12');
            $board = (string) ($row['board'] ?? 'bseb');
            $medium = (string) ($row['medium'] ?? 'hi');
        }

        $user = [
            'id' => $userId,
            'name' => $name,
            'email' => $email,
            'role' => $role,
            'student_class' => $studentClass,
            'board' => $board,
            'medium' => $medium,
        ];
        $token = TokenService::issue([
            'sub' => $userId,
            'role' => $role,
            'email' => $email,
        ]);
        $csrf = SessionService::setUser($user);
        if ($csrf === '') {
            $csrf = SessionService::csrfToken();
        }

        Http::json([
            'ok' => true,
            'token' => $token,
            'csrfToken' => $csrf,
            'user' => $user,
            'permissions' => RoleMiddleware::permissionsFor($role),
            'capabilities' => RoleMiddleware::capabilitiesFor($role),
        ], 200);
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

    /**
     * @return array{email: string, name: string}|null
     */
    private function verifyFirebaseToken(string $idToken): ?array
    {
        $apiKey = Env::get('FIREBASE_API_KEY', '');
        if ($apiKey === '') {
            return null;
        }
        $verifyUrl = 'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' . rawurlencode($apiKey);
        $ch = curl_init();
        if ($ch === false) {
            return null;
        }
        curl_setopt_array($ch, [
            CURLOPT_URL => $verifyUrl,
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => json_encode(['idToken' => $idToken]),
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
            CURLOPT_TIMEOUT => 15,
            CURLOPT_CONNECTTIMEOUT => 8,
        ]);
        $response = curl_exec($ch);
        $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($httpCode !== 200 || !is_string($response)) {
            return null;
        }
        $data = json_decode($response, true);
        if (!is_array($data) || empty($data['users'][0])) {
            return null;
        }
        $firebaseUser = $data['users'][0];
        $email = strtolower(trim((string) ($firebaseUser['email'] ?? '')));
        $rawName = trim((string) ($firebaseUser['displayName'] ?? ''));
        $name = mb_substr($rawName !== '' ? $rawName : ($email !== '' ? $email : 'Firebase User'), 0, 120);
        if ($email === '' || filter_var($email, FILTER_VALIDATE_EMAIL) === false || empty($firebaseUser['emailVerified'])) {
            return null;
        }
        return ['email' => $email, 'name' => $name];
    }

    /**
     * Verifies a raw Google One Tap (GSI) ID token against Google's tokeninfo endpoint
     * and checks audience against GOOGLE_CLIENT_ID (or firebase-applet-config.json oAuthClientId).
     *
     * @return array{email: string, name: string}|null
     */
    private function verifyGoogleOneTapToken(string $googleIdToken): ?array
    {
        $clientId = Env::get('GOOGLE_CLIENT_ID', '');
        if ($clientId === '') {
            $appletPath = dirname(__DIR__, 3) . '/firebase-applet-config.json';
            if (is_file($appletPath)) {
                $parsed = json_decode((string) file_get_contents($appletPath), true);
                if (is_array($parsed) && is_string($parsed['oAuthClientId'] ?? null)) {
                    $clientId = trim($parsed['oAuthClientId']);
                }
            }
        }
        if ($clientId === '') {
            return null;
        }

        $verifyUrl = 'https://oauth2.googleapis.com/tokeninfo?id_token=' . rawurlencode($googleIdToken);
        $ch = curl_init();
        if ($ch === false) {
            return null;
        }
        curl_setopt_array($ch, [
            CURLOPT_URL => $verifyUrl,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 12,
            CURLOPT_CONNECTTIMEOUT => 8,
        ]);
        $response = curl_exec($ch);
        $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($httpCode !== 200 || !is_string($response)) {
            return null;
        }
        $info = json_decode($response, true);
        if (!is_array($info)) {
            return null;
        }
        $aud = trim((string) ($info['aud'] ?? ''));
        $iss = trim((string) ($info['iss'] ?? ''));
        $exp = (int) ($info['exp'] ?? 0);
        $verified = filter_var($info['email_verified'] ?? false, FILTER_VALIDATE_BOOLEAN);
        $email = strtolower(trim((string) ($info['email'] ?? '')));

        if ($aud === '' || !hash_equals($clientId, $aud)) {
            return null;
        }
        if (!in_array($iss, ['accounts.google.com', 'https://accounts.google.com'], true)) {
            return null;
        }
        if ($exp <= time() || !$verified || $email === '' || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            return null;
        }

        $rawName = trim((string) ($info['name'] ?? ''));
        $name = mb_substr($rawName !== '' ? $rawName : $email, 0, 120);
        return ['email' => $email, 'name' => $name];
    }
}
