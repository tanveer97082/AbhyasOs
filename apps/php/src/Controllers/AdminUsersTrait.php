<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Middleware\RoleMiddleware;
use App\Support\AuditLogger;
use App\Support\Catalog;
use App\Support\Http;

/**
 * User listing, creation, role changes, suspension, and helpdesk reset handlers for AdminController.
 */
trait AdminUsersTrait
{
    public function users(): never
    {
        RoleMiddleware::requireCan('users.list');
        $q = trim((string) ($_GET['q'] ?? ''));
        $role = strtolower(trim((string) ($_GET['role'] ?? '')));
        $banned = trim((string) ($_GET['banned'] ?? ''));

        $where = [];
        $params = [];
        if ($q !== '') {
            $where[] = '(name LIKE :q OR email LIKE :q)';
            $params[':q'] = '%' . $q . '%';
        }
        if ($role !== '' && preg_match('/^[a-z0-9_]{2,48}$/', $role) === 1) {
            $where[] = 'role = :role';
            $params[':role'] = $role;
        }
        if ($banned === '0' || $banned === '1') {
            $where[] = 'is_banned = :banned';
            $params[':banned'] = (int) $banned;
        }

        $sql = 'SELECT id, name, email, role, is_banned, ban_reason, student_class, board, medium, created_at FROM users';
        if ($where !== []) {
            $sql .= ' WHERE ' . implode(' AND ', $where);
        }
        $sql .= ' ORDER BY created_at DESC LIMIT 100';

        $stmt = Database::pdo()->prepare($sql);
        $stmt->execute($params);
        $users = $stmt->fetchAll();

        foreach ($users as &$u) {
            $u['role'] = RoleMiddleware::normalizeRole((string) ($u['role'] ?? 'student'));
            $u['is_banned'] = (int) ($u['is_banned'] ?? 0) === 1;
        }
        unset($u);

        Http::json(['ok' => true, 'count' => count($users), 'users' => $users]);
    }

    public function updateUserRole(): never
    {
        $actor = RoleMiddleware::requireCan('users.role_change');
        // Phase 9.1: re-authentication required before changing a user's role.
        RoleMiddleware::requireReauth();
        $body = Http::jsonBody();

        $userId = Http::bodyInt($body, 'userId');
        $newRole = RoleMiddleware::normalizeRole(Http::bodyString($body, 'role'));
        $allRoles = RoleMiddleware::loadRoles();

        if ($userId <= 0 || !isset($allRoles[$newRole])) {
            Http::error('Valid userId and defined role are required.', 422);
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT id, email, role FROM users WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $userId]);
        $target = $stmt->fetch();
        if (!is_array($target)) {
            Http::error('User not found.', 404);
        }

        $oldRole = RoleMiddleware::normalizeRole((string) $target['role']);
        if ($userId === (int) $actor['id'] && $newRole !== 'super_admin') {
            Http::error('You cannot demote your own Super Admin account.', 409);
        }
        if ($oldRole === 'super_admin' && $newRole !== 'super_admin') {
            $cnt = (int) $pdo->query("SELECT COUNT(*) FROM users WHERE role = 'super_admin'")->fetchColumn();
            if ($cnt <= 1) {
                Http::error('Cannot demote the last remaining Super Admin.', 409);
            }
        }

        $upd = $pdo->prepare('UPDATE users SET role = :role WHERE id = :id');
        $upd->execute([':role' => $newRole, ':id' => $userId]);

        // Record a role grant so temporary expiry (Phase 9.2) can be enforced on this role.
        $pdo->prepare(
            'INSERT INTO role_grants (user_id, role_key, granted_by, granted_at, reason)
             VALUES (:uid, :rk, :by, :ga, :reason)'
        )->execute([
            ':uid' => $userId,
            ':rk' => $newRole,
            ':by' => (int) $actor['id'],
            ':ga' => date('Y-m-d H:i:s'),
            ':reason' => "Role changed {$oldRole} -> {$newRole} by user {$actor['id']}",
        ]);

        AuditLogger::record($actor, 'user.role_change', 'user', (string) $userId, ['from' => $oldRole, 'to' => $newRole], $oldRole, $newRole);

        Http::json(['ok' => true, 'userId' => $userId, 'role' => $newRole]);
    }

    public function toggleUserBan(): never
    {
        $actor = RoleMiddleware::requireCan('users.ban');
        // Phase 9.1: re-authentication required before suspending/unbanning an account.
        RoleMiddleware::requireReauth();
        $body = Http::jsonBody();
        $userId = Http::bodyInt($body, 'userId');
        $banned = !empty($body['banned']);
        $reason = substr(trim(Http::bodyString($body, 'reason')), 0, 255);

        if ($userId <= 0 || $userId === (int) $actor['id']) {
            Http::error('Valid target userId required (cannot suspend yourself).', 422);
        }

        $pdo = Database::pdo();
        if ($banned) {
            $sql = Database::driver() === 'mysql'
                ? 'UPDATE users SET is_banned = 1, ban_reason = :reason, banned_at = NOW() WHERE id = :id'
                : "UPDATE users SET is_banned = 1, ban_reason = :reason, banned_at = datetime('now') WHERE id = :id";
            $stmt = $pdo->prepare($sql);
            $stmt->execute([':reason' => $reason !== '' ? $reason : 'Suspended by administrator.', ':id' => $userId]);
        } else {
            $stmt = $pdo->prepare('UPDATE users SET is_banned = 0, ban_reason = NULL, banned_at = NULL WHERE id = :id');
            $stmt->execute([':id' => $userId]);
        }

        AuditLogger::record($actor, $banned ? 'user.ban' : 'user.unban', 'user', (string) $userId, ['reason' => $reason], $banned ? 'unbanned' : 'banned', $banned ? 'banned' : 'unbanned');
        Http::json(['ok' => true, 'userId' => $userId, 'banned' => $banned]);
    }

    /**
     * POST /api/admin/users/reset-progress (Helpdesk `support` + `super_admin` + `admin`)
     */
    public function resetUserProgress(): never
    {
        $actor = RoleMiddleware::requireCan('users.reset_progress');
        $body = Http::jsonBody();
        $userId = Http::bodyInt($body, 'userId');
        if ($userId <= 0) {
            Http::error('Valid userId required.', 422);
        }
        $pdo = Database::pdo();
        $pdo->prepare('DELETE FROM user_progress WHERE user_id = :uid')->execute([':uid' => $userId]);
        $pdo->prepare('DELETE FROM flashcard_mastery WHERE user_id = :uid')->execute([':uid' => $userId]);
        AuditLogger::record($actor, 'user.reset_progress', 'user', (string) $userId, []);
        Http::json(['ok' => true, 'userId' => $userId]);
    }

    /**
     * POST /api/admin/users/reset-password (Helpdesk `manage_users` — never logs plaintext password)
     */
    public function resetUserPassword(): never
    {
        $actor = RoleMiddleware::requireCan('users.reset_password');
        $body = Http::jsonBody();
        $userId = Http::bodyInt($body, 'userId');
        $newPassword = Http::bodyString($body, 'newPassword');
        if ($userId <= 0 || strlen($newPassword) < 8 || strlen($newPassword) > 128) {
            Http::error('Provide userId and a new password (8-128 chars).', 422);
        }
        $hash = password_hash($newPassword, PASSWORD_DEFAULT);
        Database::pdo()->prepare('UPDATE users SET password_hash = :hash WHERE id = :id')->execute([':hash' => $hash, ':id' => $userId]);
        AuditLogger::record($actor, 'user.reset_password', 'user', (string) $userId, []);
        Http::json(['ok' => true, 'userId' => $userId]);
    }

    /**
     * POST /api/admin/users
     * Creates a new user account (staff roles require super_admin).
     */
    public function createUser(): never
    {
        $actor = RoleMiddleware::requireCan('users.create');
        $body = Http::jsonBody();

        $name = trim(Http::bodyString($body, 'name'));
        $email = strtolower(trim(Http::bodyString($body, 'email')));
        $password = Http::bodyString($body, 'password');
        $role = RoleMiddleware::normalizeRole(Http::bodyString($body, 'role', 'student'));
        $studentClass = strtolower(trim(Http::bodyString($body, 'studentClass', Http::bodyString($body, 'class', 'class12'))));
        $board = strtolower(trim(Http::bodyString($body, 'board', 'bseb')));
        $medium = strtolower(trim((string) ($body['medium'] ?? 'hi'))) === 'en' ? 'en' : 'hi';

        if (mb_strlen($name) < 2 || mb_strlen($name) > 120) {
            Http::error('Name must be 2-120 characters.', 422);
        }
        if (filter_var($email, FILTER_VALIDATE_EMAIL) === false || strlen($email) > 190) {
            Http::error('Valid email address required.', 422);
        }
        if (strlen($password) < 8 || strlen($password) > 128) {
            Http::error('Password must be 8-128 characters.', 422);
        }

        $allRoles = RoleMiddleware::loadRoles();
        if (!isset($allRoles[$role])) {
            Http::error('Unknown role selected.', 422);
        }
        if ($role !== 'student' && !RoleMiddleware::can($actor, 'users.create_staff')) {
            Http::error('Only Super Admin can create staff accounts.', 403);
        }
        if (!Catalog::isValid($studentClass)) {
            $studentClass = 'class12';
        }
        if (!in_array($board, ['bseb', 'cbse', 'neet', 'jee'], true)) {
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
            ':role' => $role,
            ':class' => $studentClass,
            ':board' => $board,
            ':medium' => $medium,
        ]);
        $userId = (int) $pdo->lastInsertId();
        if (RoleMiddleware::capabilitiesFor($role) !== []) {
            try {
                $pdo->prepare(
                    'INSERT INTO role_grants (user_id, role_key, granted_by, reason) VALUES (:uid, :rk, :gb, :rsn)'
                )->execute([
                    ':uid' => $userId,
                    ':rk' => $role,
                    ':gb' => (int) $actor['id'],
                    ':rsn' => 'Created by admin user management',
                ]);
            } catch (\Throwable $e) {
                // Non-fatal if role_grants is absent in minimal setups.
                \App\Support\RequestLogger::log([], true, $e->getMessage());
            }
        }

        AuditLogger::record($actor, 'user.create', 'user', (string) $userId, [
            'email' => $email,
            'role' => $role,
            'is_demo' => !empty($body['isDemo']),
        ]);
        Http::json([
            'ok' => true,
            'user' => [
                'id' => $userId,
                'name' => $name,
                'email' => $email,
                'role' => $role,
                'is_banned' => false,
                'is_demo' => !empty($body['isDemo']),
                'student_class' => $studentClass,
                'board' => $board,
                'medium' => $medium,
            ],
        ], 201);
    }
}
