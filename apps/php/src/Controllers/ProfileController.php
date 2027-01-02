<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Config\Env;
use App\Middleware\AuthMiddleware;
use App\Middleware\RateLimitMiddleware;
use App\Support\Catalog;
use App\Support\Http;
use App\Support\SessionService;

/**
 * Student profile management (DB-backed with localStorage guest fallback on the client)
 * and self-service password reset.
 */
final class ProfileController
{
    public function options(): never
    {
        Http::cachedJson([
            'ok' => true,
            'avatars' => Catalog::studentAvatars(),
            'biharDistricts' => Catalog::biharDistricts(),
        ], 3600);
    }

    public function getProfile(): never
    {
        $user = AuthMiddleware::requireUser();
        $userId = (int) $user['id'];

        $pdo = Database::pdo();
        $isMysql = Database::driver() === 'mysql';
        $nowSql = $isMysql ? 'NOW()' : "datetime('now')";

        $row = $pdo->prepare(
            "SELECT u.id, u.name, u.email, u.student_class, u.board, u.medium, u.role,
                    p.avatar, p.bihar_district, p.target_exam, p.daily_goal, p.phone, p.city
             FROM users u
             LEFT JOIN user_profiles p ON p.user_id = u.id
             WHERE u.id = :uid LIMIT 1"
        );
        $row->execute([':uid' => $userId]);
        $profile = $row->fetch();
        if (!is_array($profile)) {
            Http::error('Profile not found.', 404);
        }
        unset($profile['password_hash']);

        Http::json(['ok' => true, 'profile' => $profile]);
    }

    public function updateProfile(): never
    {
        $user = AuthMiddleware::requireUser();
        $userId = (int) $user['id'];
        $body = Http::jsonBody();

        $name = trim((string) ($body['name'] ?? ''));
        $studentClass = strtolower(trim((string) ($body['studentClass'] ?? $body['class'] ?? '')));
        $board = strtolower(trim((string) ($body['board'] ?? 'bseb')));
        $medium = strtolower(trim((string) ($body['medium'] ?? 'hi'))) === 'en' ? 'en' : 'hi';
        $hasAvatar = array_key_exists('avatar', $body);
        $hasDistrict = array_key_exists('biharDistrict', $body);
        $hasTargetExam = array_key_exists('targetExam', $body);
        $hasDailyGoal = array_key_exists('dailyGoal', $body);
        $hasPhone = array_key_exists('phone', $body);
        $hasCity = array_key_exists('city', $body);

        $avatar = trim((string) ($body['avatar'] ?? ''));
        if ($avatar !== '' && \App\Support\UrlValidator::http($avatar) === '') {
            Http::error('Invalid avatar URL.', 422);
        }
        $biharDistrict = trim((string) ($body['biharDistrict'] ?? ''));
        $targetExam = trim((string) ($body['targetExam'] ?? ''));
        $dailyGoal = isset($body['dailyGoal']) && $body['dailyGoal'] !== '' ? max(0, min(600, (int) $body['dailyGoal'])) : null;
        $phone = trim((string) ($body['phone'] ?? ''));
        $city = trim((string) ($body['city'] ?? ''));

        if ($name !== '' && (mb_strlen($name) < 2 || mb_strlen($name) > 120)) {
            Http::error('Name must be 2-120 characters.', 422);
        }
        if ($studentClass !== '' && !Catalog::isValid($studentClass)) {
            $studentClass = (string) ($user['student_class'] ?? 'class12');
        }
        $allowedBoards = ['bseb', 'cbse', 'neet', 'jee'];
        if ($board !== '' && !in_array($board, $allowedBoards, true)) {
            $board = 'bseb';
        }

        $pdo = Database::pdo();
        $isMysql = Database::driver() === 'mysql';

        // Update core users fields
        $updates = [];
        $params = [':uid' => $userId];
        if ($name !== '') { $updates[] = 'name = :name'; $params[':name'] = mb_substr($name, 0, 120); }
        if ($studentClass !== '') { $updates[] = 'student_class = :class'; $params[':class'] = $studentClass; }
        if ($board !== '') { $updates[] = 'board = :board'; $params[':board'] = $board; }
        if ($medium !== '') { $updates[] = 'medium = :medium'; $params[':medium'] = $medium; }

        if ($updates !== []) {
            $sql = $isMysql
                ? 'UPDATE users SET ' . implode(', ', $updates) . ', updated_at = NOW() WHERE id = :uid'
                : 'UPDATE users SET ' . implode(', ', $updates) . ', updated_at = datetime(\'now\') WHERE id = :uid';
            $pdo->prepare($sql)->execute($params);
        }

        // Upsert user_profiles
        $existing = $pdo->prepare('SELECT id FROM user_profiles WHERE user_id = :uid LIMIT 1');
        $existing->execute([':uid' => $userId]);
        $hasProfile = $existing->fetchColumn() !== false;

        if ($hasProfile) {
            $fields = [];
            $pvals = [':uid' => $userId];
            if ($hasAvatar) { $fields[] = 'avatar = :avatar'; $pvals[':avatar'] = $avatar === '' ? null : mb_substr($avatar, 0, 64); }
            if ($hasDistrict) { $fields[] = 'bihar_district = :bihar'; $pvals[':bihar'] = $biharDistrict === '' ? null : mb_substr($biharDistrict, 0, 80); }
            if ($hasTargetExam) { $fields[] = 'target_exam = :exam'; $pvals[':exam'] = $targetExam === '' ? null : mb_substr($targetExam, 0, 80); }
            if ($hasDailyGoal) { $fields[] = 'daily_goal = :goal'; $pvals[':goal'] = $dailyGoal; }
            if ($hasPhone) { $fields[] = 'phone = :phone'; $pvals[':phone'] = $phone === '' ? null : mb_substr($phone, 0, 32); }
            if ($hasCity) { $fields[] = 'city = :city'; $pvals[':city'] = $city === '' ? null : mb_substr($city, 0, 80); }
            if ($fields !== []) {
                $fields[] = 'updated_at = ' . ($isMysql ? 'NOW()' : "datetime('now')");
                $pdo->prepare('UPDATE user_profiles SET ' . implode(', ', $fields) . ' WHERE user_id = :uid')->execute($pvals);
            }
        } else {
            $pdo->prepare(
                'INSERT INTO user_profiles (user_id, avatar, bihar_district, target_exam, daily_goal, phone, city)
                 VALUES (:uid, :avatar, :bihar, :exam, :goal, :phone, :city)'
            )->execute([
                ':uid' => $userId,
                ':avatar' => $avatar === '' ? null : mb_substr($avatar, 0, 64),
                ':bihar' => $biharDistrict === '' ? null : mb_substr($biharDistrict, 0, 80),
                ':exam' => $targetExam === '' ? null : mb_substr($targetExam, 0, 80),
                ':goal' => $dailyGoal,
                ':phone' => $phone === '' ? null : mb_substr($phone, 0, 32),
                ':city' => $city === '' ? null : mb_substr($city, 0, 80),
            ]);
        }

        // Refresh profile for response
        $row = $pdo->prepare(
            "SELECT u.id, u.name, u.email, u.student_class, u.board, u.medium, u.role,
                    p.avatar, p.bihar_district, p.target_exam, p.daily_goal, p.phone, p.city
             FROM users u
             LEFT JOIN user_profiles p ON p.user_id = u.id
             WHERE u.id = :uid LIMIT 1"
        );
        $row->execute([':uid' => $userId]);
        $profile = $row->fetch();
        if (!is_array($profile)) {
            Http::error('Profile not found.', 404);
        }

        Http::json(['ok' => true, 'profile' => $profile, 'message' => 'Profile saved.']);
    }

    /**
     * POST /api/auth/password-reset-request
     * Body: { email }
     * Issues a time-bound reset token stored on the user record (to be delivered
     * by email/OTP provider in production; returned here so the flow is testable).
     */
    public function passwordResetRequest(): never
    {
        RateLimitMiddleware::check('auth_password_reset', 5);
        $body = Http::jsonBody();
        $email = strtolower(trim((string) ($body['email'] ?? '')));

        if (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            Http::error('Please enter a valid email address.', 422);
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT id, name FROM users WHERE email = :email LIMIT 1');
        $stmt->execute([':email' => $email]);
        $user = $stmt->fetch();
        if (!is_array($user)) {
            // Don't reveal whether the email exists
            Http::json(['ok' => true, 'message' => 'If an account exists for this email, a reset link has been issued.']);
        }

        $token = bin2hex(random_bytes(24));
        $expires = gmdate('Y-m-d H:i:s', time() + 1800); // 30 minutes (UTC)
        $pdo->prepare('UPDATE users SET reset_token = :tok, reset_expires = :exp WHERE id = :uid')
            ->execute([':tok' => $token, ':exp' => $expires, ':uid' => (int) $user['id']]);

        $payload = [
            'ok' => true,
            'message' => 'If an account exists for this email, a reset link has been issued.',
            'reset_expires' => $expires,
        ];
        if (
            strtolower(Env::get('APP_ENV', 'production')) === 'local'
            && Env::get('PASSWORD_RESET_DEV_RETURN_TOKEN', '0') === '1'
        ) {
            $payload['dev_reset_token'] = $token;
        }
        Http::json($payload);
    }

    /**
     * POST /api/auth/password-reset
     * Body: { token, password }
     */
    public function passwordReset(): never
    {
        RateLimitMiddleware::check('auth_password_reset_submit', 5);
        $body = Http::jsonBody();
        $token = trim((string) ($body['token'] ?? ''));
        $password = (string) ($body['password'] ?? '');

        if ($token === '' || strlen($password) < 8 || strlen($password) > 128) {
            Http::error('Invalid token or password must be at least 8 characters.', 422);
        }

        $pdo = Database::pdo();
        $isMysql = Database::driver() === 'mysql';
        $nowSql = $isMysql ? 'NOW()' : "datetime('now')";

        $stmt = $pdo->prepare(
            'SELECT id, reset_expires FROM users WHERE reset_token = :tok LIMIT 1'
        );
        $stmt->execute([':tok' => $token]);
        $user = $stmt->fetch();
        $nowUtc = gmdate('Y-m-d H:i:s');
        if (!is_array($user) || empty($user['reset_expires']) || (string) $user['reset_expires'] <= $nowUtc) {
            Http::error('Invalid or expired reset token.', 401);
        }

        $hash = password_hash($password, PASSWORD_DEFAULT);
        $pdo->prepare(
            'UPDATE users SET password_hash = :hash, reset_token = NULL, reset_expires = NULL, updated_at = ' . $nowSql . ' WHERE id = :uid'
        )->execute([':hash' => $hash, ':uid' => (int) $user['id']]);

        // Invalidate existing session so the user must sign in again with the new password.
        SessionService::clear();

        Http::json(['ok' => true, 'message' => 'Password reset successfully. Please sign in again with your new password.']);
    }
}
