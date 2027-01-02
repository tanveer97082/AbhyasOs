<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Config\Env;
use App\Middleware\AuthMiddleware;
use App\Middleware\RateLimitMiddleware;
use App\Middleware\RoleMiddleware;
use App\Support\AuditLogger;
use App\Support\Catalog;
use App\Support\Http;
use App\Support\SessionService;
use App\Support\SharedAuth;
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

        $resolvedUserId = is_array($row) ? (int) ($row['id'] ?? 0) : 0;

        if (!is_array($row) || !password_verify($password, (string) $row['password_hash'])) {
            if ($resolvedUserId > 0) {
                $this->recordLoginEvent($resolvedUserId, 'login_failed', $email);
            }
            Http::error('Invalid email or password.', 401);
        }
        if (!empty($row['is_banned'])) {
            $reason = trim((string) ($row['ban_reason'] ?? 'Account suspended by administrator.'));
            $this->recordLoginEvent($resolvedUserId, 'login_failed', $email);
            Http::error($reason !== '' ? $reason : 'Account suspended.', 403);
        }

        unset($row['password_hash']);
        $row['role'] = RoleMiddleware::effectiveRole($row);

        // Phase 9.1 — MFA at login: if the account has TOTP enrolled, require a
        // second-factor code before issuing a full session. A short-lived pending
        // MFA state is stored in the PHP session; the full session/token is only
        // created after successful mfa-verify.
        $mfaEnabled = false;
        try {
            $mfaStmt = Database::pdo()->prepare('SELECT enabled, secret_enc FROM user_mfa WHERE user_id = :uid LIMIT 1');
            $mfaStmt->execute([':uid' => (int) $row['id']]);
            $mfaRow = $mfaStmt->fetch();
            $mfaEnabled = is_array($mfaRow) && (int) ($mfaRow['enabled'] ?? 0) === 1;
        } catch (\Throwable $e) {
            // user_mfa table may not exist yet; treat as MFA not enrolled.
            \App\Support\RequestLogger::log([], true, $e->getMessage());
        }

        if ($mfaEnabled) {
            SessionService::start();
            if (session_status() === PHP_SESSION_ACTIVE) {
                session_regenerate_id(true);
                unset($_SESSION['uid'], $_SESSION['role'], $_SESSION['issued_at'], $_SESSION['last_activity'], $_SESSION['reauth_at'], $_SESSION['reauth_action']);
                $_SESSION['mfa_pending_user_id'] = (int) $row['id'];
                $_SESSION['mfa_pending_challenge'] = bin2hex(random_bytes(16));
                $_SESSION['mfa_pending_at'] = time();
                SessionService::rotateCsrfToken();
            }

            Http::json([
                'ok' => true,
                'mfa_required' => true,
                'mfa_challenge' => (string) ($_SESSION['mfa_pending_challenge'] ?? ''),
                'csrfToken' => SessionService::csrfToken(),
                'user' => [
                    'id' => (int) $row['id'],
                    'name' => (string) ($row['name'] ?? ''),
                    'email' => (string) $row['email'],
                    'role' => (string) $row['role'],
                ],
            ]);
        }

        $token = TokenService::issue([
            'sub' => (int) $row['id'],
            'role' => (string) $row['role'],
            'email' => (string) $row['email'],
        ]);
        $csrf = SessionService::setUser($row);

        // Phase 9.1: record login alert and create a session/device record.
        $this->recordLoginEvent((int) $row['id'], 'login_success', $row['email'] ?? '');

        Http::json([
            'ok' => true,
            'token' => $token,
            'csrfToken' => $csrf,
            'user' => $row,
            'mfaEnrolled' => $mfaEnabled,
            'permissions' => RoleMiddleware::permissionsFor((string) $row['role']),
            'capabilities' => RoleMiddleware::capabilitiesFor((string) $row['role']),
        ]);
    }

    /**
     * Phase 9.1 — Verify TOTP code and upgrade the pending MFA session to a full
     * authenticated session. POST /api/auth/mfa-verify
     * Body: { mfa_challenge, totp_code }
     */
    public function mfaVerify(): never
    {
        RateLimitMiddleware::check('auth_mfa_verify', Env::int('RATE_LIMIT_AUTH_MAX', 15));
        SessionService::start();

        $pendingUserId = (int) ($_SESSION['mfa_pending_user_id'] ?? 0);
        $pendingChallenge = (string) ($_SESSION['mfa_pending_challenge'] ?? '');
        $pendingAt = (int) ($_SESSION['mfa_pending_at'] ?? 0);

        if ($pendingUserId <= 0 || $pendingChallenge === '' || $pendingAt === 0) {
            Http::error('No pending MFA challenge. Sign in again.', 400);
        }
        // Pending MFA expires after 5 minutes.
        if (time() - $pendingAt > 300) {
            $this->clearMfaPending();
            Http::error('MFA challenge expired. Sign in again.', 401);
        }

        $body = Http::jsonBody();
        $challenge = trim((string) ($body['mfa_challenge'] ?? ($body['challenge'] ?? '')));
        $totpCode = trim((string) ($body['totp_code'] ?? ($body['totpCode'] ?? ($body['code'] ?? ''))));

        if ($challenge === '' || !hash_equals($pendingChallenge, $challenge)) {
            Http::error('Invalid MFA challenge.', 401);
        }
        if ($totpCode === '' || !preg_match('/^\d{6}$/', $totpCode)) {
            Http::error('A 6-digit TOTP code is required.', 422);
        }

        // Fetch the enrolled user's TOTP secret.
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT u.id, u.name, u.email, u.role, u.is_banned, u.student_class, u.board, u.medium, um.secret_enc FROM user_mfa um JOIN users u ON u.id = um.user_id WHERE um.user_id = :uid AND um.enabled = 1 LIMIT 1');
        $stmt->execute([':uid' => $pendingUserId]);
        $mfaRow = $stmt->fetch();
        if (!is_array($mfaRow)) {
            Http::error('MFA not enrolled for this account.', 400);
        }
        if (!empty($mfaRow['is_banned'])) {
            $this->clearMfaPending();
            Http::error('Account suspended.', 403);
        }

        $secret = (string) ($mfaRow['secret_enc'] ?? '');
        if ($secret === '' || !self::totpVerify($secret, $totpCode)) {
            $this->recordLoginEvent($pendingUserId, 'login_failed', (string) ($mfaRow['email'] ?? ''));
            Http::error('Invalid TOTP code.', 401);
        }

        // Upgrade to a full authenticated session.
        $user = [
            'id' => $pendingUserId,
            'name' => (string) ($mfaRow['name'] ?? ''),
            'email' => (string) ($mfaRow['email'] ?? ''),
            'role' => RoleMiddleware::effectiveRole(['id' => $pendingUserId, 'role' => (string) ($mfaRow['role'] ?? 'student')]),
            'student_class' => (string) ($mfaRow['student_class'] ?? 'class12'),
            'board' => (string) ($mfaRow['board'] ?? 'bseb'),
            'medium' => (string) ($mfaRow['medium'] ?? 'hi'),
        ];
        $this->clearMfaPending();
        $token = TokenService::issue([
            'sub' => $pendingUserId,
            'role' => $user['role'],
            'email' => $user['email'],
        ]);
        $csrf = SessionService::setUser($user);

        // Record successful MFA login and create a session/device record.
        $this->recordLoginEvent($pendingUserId, 'login_success', $user['email']);

        Http::json([
            'ok' => true,
            'token' => $token,
            'csrfToken' => $csrf,
            'user' => $user,
            'mfaEnrolled' => true,
            'permissions' => RoleMiddleware::permissionsFor($user['role']),
            'capabilities' => RoleMiddleware::capabilitiesFor($user['role']),
        ]);
    }

    private function clearMfaPending(): void
    {
        unset($_SESSION['mfa_pending_user_id'], $_SESSION['mfa_pending_challenge'], $_SESSION['mfa_pending_at']);
    }

    // ---- Phase 9.1 — TOTP helpers (RFC 6238) ----

    /**
     * Verify a 6-digit TOTP code against a hex-encoded secret. Allows a +/-1
     * time-step (30s) clock-drift tolerance.
     *
     * @param string $secret Hex-encoded TOTP secret.
     * @param string $code   6-digit code supplied by the user.
     */
    private static function totpVerify(string $secret, string $code): bool
    {
        $key = hex2bin($secret);
        if ($key === false || $key === '') {
            return false;
        }
        $now = (int) floor(time() / 30);
        for ($step = $now - 1; $step <= $now + 1; $step++) {
            if (self::totpCompute($key, $step) === $code) {
                return true;
            }
        }
        return false;
    }

    private static function totpCompute(string $key, int $timeStep): string
    {
        // 8-byte big-endian counter.
        $counter = pack('NN', 0, $timeStep);
        $hash = hash_hmac('sha1', $counter, $key, true);
        if ($hash === false) {
            return '';
        }
        $bin = unpack('C*', $hash);
        $offset = $bin[20] & 0x0f; // last byte's low nibble (PHP 8: index 20 is the 21st byte)
        // PHP unpack is 1-based; bytes 21-24 (1-based) = offsets $offset..$offset+3 (0-based).
        $o1 = $bin[$offset + 1] ?? 0;
        $o2 = $bin[$offset + 2] ?? 0;
        $o3 = $bin[$offset + 3] ?? 0;
        $o4 = $bin[$offset + 4] ?? 0;
        $binary = (($o1 & 0x7f) << 24) | (($o2 & 0xff) << 16) | (($o3 & 0xff) << 8) | ($o4 & 0xff);
        $otp = $binary % 1000000;
        return str_pad((string) $otp, 6, '0', STR_PAD_LEFT);
    }

    public function logout(): never
    {
        $user = AuthMiddleware::requireUser();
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
        // Check outside transaction to avoid Http::error() being caught by catch below.
        $adminCount = (int) $pdo->query(
            "SELECT COUNT(*) FROM users WHERE role IN ('super_admin', 'admin')"
        )->fetchColumn();
        if ($adminCount > 0) {
            Http::error('Super Admin account has already been claimed.', 409);
        }

        $pdo->beginTransaction();
        try {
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
        $isAllowlistedAdmin = in_array(strtolower($email), $this->adminEmails(), true);

        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            'SELECT id, name, email, role, is_banned, ban_reason, student_class, board, medium FROM users WHERE email = :email LIMIT 1'
        );
        $stmt->execute([':email' => $email]);
        $row = $stmt->fetch();

        if (!is_array($row)) {
            // First-time Firebase user → create local account (allowlisted owners get super_admin)
            $studentClass = 'class12';
            $board = 'bseb';
            $medium = 'hi';
            $role = $isAllowlistedAdmin ? 'super_admin' : 'student';
            $hash = password_hash(bin2hex(random_bytes(16)), PASSWORD_DEFAULT);
            $ins = $pdo->prepare(
                'INSERT INTO users (name, email, password_hash, role, student_class, board, medium)
                 VALUES (:name, :email, :hash, :role, :class, :board, :medium)'
            );
            $ins->execute([
                ':name' => $name,
                ':email' => $email,
                ':hash' => $hash,
                ':role' => $role,
                ':class' => $studentClass,
                ':board' => $board,
                ':medium' => $medium,
            ]);
            $userId = (int) $pdo->lastInsertId();
        } else {
            if (!empty($row['is_banned'])) {
                $reason = trim((string) ($row['ban_reason'] ?? 'Account suspended by administrator.'));
                Http::error($reason !== '' ? $reason : 'Account suspended.', 403);
            }
            $userId = (int) $row['id'];
            $role = RoleMiddleware::normalizeRole((string) ($row['role'] ?? 'student'));
            // Keep allowlisted Owner/Admin Google accounts synced across Android and Web
            if ($isAllowlistedAdmin && $role === 'student') {
                $role = 'super_admin';
                $pdo->prepare('UPDATE users SET role = :role WHERE id = :id')
                    ->execute([':role' => $role, ':id' => $userId]);
            }
            $name = $row['name'] ?: $name;
            $studentClass = (string) ($row['student_class'] ?? 'class12');
            $board = (string) ($row['board'] ?? 'bseb');
            $medium = (string) ($row['medium'] ?? 'hi');
        }

        // Phase 0: remember the last verified Firebase UID on this PHP account.
        // Observational only — shared-API authority requires a verified account_links row.
        $firebaseUid = trim((string) ($identity['uid'] ?? ''));
        if ($firebaseUid !== '') {
            try {
                $pdo->prepare('UPDATE users SET firebase_uid = :fuid WHERE id = :id')
                    ->execute([':fuid' => $firebaseUid, ':id' => $userId]);
            } catch (\Throwable $e) {
                // Column lands with the Phase-0 migration; login must not fail without it.
                \App\Support\RequestLogger::log([], true, $e->getMessage());
            }
        }

        $role = RoleMiddleware::effectiveRole(['id' => $userId, 'role' => $role]);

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
        $this->recordLoginEvent($userId, 'login_success', $email);

        Http::json([
            'ok' => true,
            'token' => $token,
            'csrfToken' => $csrf,
            'user' => $user,
            'actorType' => 'php_user:' . $userId,
            'firebaseUid' => $firebaseUid !== '' ? $firebaseUid : null,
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
     * Allowlisted owner/admin emails (mirrors Android GoogleSignInManager.adminEmails).
     *
     * @return array<int, string>
     */
    private function adminEmails(): array
    {
        $raw = trim(Env::get('ADMIN_EMAILS', ''));
        $fallback = [
            'tanveeralam.lab@gmail.com',
            'tanveer25022@gmail.com',
            'admin.abhyasos@gmail.com',
        ];
        if ($raw === '') {
            return $fallback;
        }
        $parts = preg_split('/[\s,;]+/', strtolower($raw), -1, PREG_SPLIT_NO_EMPTY);
        return is_array($parts) && $parts !== [] ? array_values(array_unique($parts)) : $fallback;
    }

    /**
     * @return array{apiKey?: string, oAuthClientId?: string, projectId?: string}
     */
    private function loadFirebaseAppletConfig(): array
    {
        $candidates = [
            dirname(__DIR__, 2) . '/firebase-applet-config.json',
            dirname(__DIR__, 4) . '/firebase-applet-config.json',
        ];
        foreach ($candidates as $path) {
            if (is_file($path)) {
                $parsed = json_decode((string) file_get_contents($path), true);
                if (is_array($parsed)) {
                    return $parsed;
                }
            }
        }
        return [];
    }

    /**
     * @return array{email: string, name: string, uid: string}|null
     */
    private function verifyFirebaseToken(string $idToken): ?array
    {
        $apiKey = trim(Env::get('FIREBASE_API_KEY', ''));
        if ($apiKey === '') {
            $cfg = $this->loadFirebaseAppletConfig();
            if (is_string($cfg['apiKey'] ?? null)) {
                $apiKey = trim($cfg['apiKey']);
            }
        }
        if ($apiKey === '') {
            return SharedAuth::verifyFirebaseIdToken($idToken);
        }
        $verifyUrl = 'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' . rawurlencode($apiKey);
        $ch = curl_init();
        if ($ch === false) {
            return SharedAuth::verifyFirebaseIdToken($idToken);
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
            return SharedAuth::verifyFirebaseIdToken($idToken);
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
        // Phase 0: carry the verified Firebase UID. It is recorded on the user row
        // for observability only — it never by itself creates an account link or
        // grants shared-API capabilities (that requires account_links, see SharedAuth).
        return ['email' => $email, 'name' => $name, 'uid' => trim((string) ($firebaseUser['localId'] ?? ''))];
    }

    /**
     * Verifies a raw Google One Tap (GSI) ID token against Google's tokeninfo endpoint
     * and checks audience against GOOGLE_CLIENT_ID (or firebase-applet-config.json oAuthClientId).
     *
     * @return array{email: string, name: string}|null
     */
    private function verifyGoogleOneTapToken(string $googleIdToken): ?array
    {
        $clientId = trim(Env::get('GOOGLE_CLIENT_ID', ''));
        if ($clientId === '') {
            $cfg = $this->loadFirebaseAppletConfig();
            if (is_string($cfg['oAuthClientId'] ?? null)) {
                $clientId = trim($cfg['oAuthClientId']);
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

    /**
     * Phase 9.1 — Record a login alert event and (for successes) create/refresh
     * a session/device record. Flags new_device when no prior session exists for
     * this user with the same user-agent fingerprint.
     *
     * @param int $userId
     * @param string $event One of login_success, login_failed, new_device
     * @param string $email
     */
    private function recordLoginEvent(int $userId, string $event, string $email): void
    {
        if ($userId <= 0) {
            return;
        }

        try {
            $userAgent = Http::header('User-Agent');
            $trimmedUa = substr($userAgent, 0, 255);
            $deviceName = $this->deviceNameFromUserAgent($userAgent);
            $ipHash = hash('sha256', Http::clientIp());

            $pdo = Database::pdo();
            $pdo->prepare(
                'INSERT INTO login_alerts (user_id, event, device_name, user_agent, ip_hash)
                 VALUES (:uid, :event, :device, :ua, :iph)'
            )->execute([
                ':uid' => $userId,
                ':event' => $event,
                ':device' => $deviceName,
                ':ua' => $trimmedUa,
                ':iph' => $ipHash,
            ]);

            if ($event === 'login_success') {
                $isNewDeviceStmt = $pdo->prepare(
                    'SELECT COUNT(*) FROM user_sessions WHERE user_id = :uid AND user_agent = :ua AND revoked_at IS NULL'
                );
                $isNewDeviceStmt->execute([':uid' => $userId, ':ua' => $trimmedUa]);
                $isNewDevice = (int) $isNewDeviceStmt->fetchColumn() === 0;

                if ($isNewDevice) {
                    $pdo->prepare(
                        'INSERT INTO login_alerts (user_id, event, device_name, user_agent, ip_hash)
                         VALUES (:uid, \'new_device\', :device, :ua, :iph)'
                    )->execute([
                        ':uid' => $userId,
                        ':device' => $deviceName,
                        ':ua' => $trimmedUa,
                        ':iph' => $ipHash,
                    ]);
                }

                $this->createSession($userId, $deviceName, $trimmedUa, $ipHash);
            }
        } catch (\Throwable $e) {
            // Login alerts and device session tracking must never block authentication.
            \App\Support\RequestLogger::log([], true, $e->getMessage());
        }
    }

    private function createSession(int $userId, string $deviceName, string $userAgent, string $ipHash): void
    {
        $sessionId = SessionService::sessionRecordId();
        $ttl = Env::int('SESSION_TTL_SECONDS', 60 * 60 * 24 * 14);
        $expiresAt = date('Y-m-d H:i:s', time() + $ttl);
        $trimmedUa = substr($userAgent, 0, 255);

        $pdo = Database::pdo();
        // Mark any existing current session as not current.
        $pdo->prepare('UPDATE user_sessions SET is_current = 0 WHERE user_id = :uid AND is_current = 1')
            ->execute([':uid' => $userId]);

        $sql = Database::driver() === 'mysql'
            ? 'INSERT INTO user_sessions (id, user_id, device_name, user_agent, ip_hash, is_current, last_seen_at, expires_at)
               VALUES (:sid, :uid, :device, :ua, :iph, 1, NOW(), :exp)
               ON DUPLICATE KEY UPDATE
                 user_id = VALUES(user_id),
                 device_name = VALUES(device_name),
                 user_agent = VALUES(user_agent),
                 ip_hash = VALUES(ip_hash),
                 is_current = 1,
                 revoked_at = NULL,
                 last_seen_at = NOW(),
                 expires_at = VALUES(expires_at)'
            : 'INSERT INTO user_sessions (id, user_id, device_name, user_agent, ip_hash, is_current, last_seen_at, expires_at)
               VALUES (:sid, :uid, :device, :ua, :iph, 1, datetime(\'now\'), :exp)
               ON CONFLICT(id) DO UPDATE SET
                 user_id = excluded.user_id,
                 device_name = excluded.device_name,
                 user_agent = excluded.user_agent,
                 ip_hash = excluded.ip_hash,
                 is_current = 1,
                 revoked_at = NULL,
                 last_seen_at = datetime(\'now\'),
                 expires_at = excluded.expires_at';

        $pdo->prepare($sql)->execute([
            ':sid' => $sessionId,
            ':uid' => $userId,
            ':device' => $deviceName,
            ':ua' => $trimmedUa,
            ':iph' => $ipHash,
            ':exp' => $expiresAt,
        ]);
    }

    private function deviceNameFromUserAgent(string $userAgent): string
    {
        $ua = strtolower($userAgent);
        if (str_contains($ua, 'mobile')) {
            return 'Mobile Device';
        }
        if (str_contains($ua, 'tablet')) {
            return 'Tablet';
        }
        if (preg_match('/(windows|macintosh|linux|android)/', $ua, $m)) {
            return ucfirst($m[1]) . ' Device';
        }
        return 'Unknown Device';
    }
}
