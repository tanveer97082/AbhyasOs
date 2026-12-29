<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Config\Env;
use App\Middleware\RoleMiddleware;
use App\Support\AuditLogger;
use App\Support\Http;
use App\Support\SessionService;

/**
 * Phase 9.1 — Staff account protection (PHP panel).
 *
 * Endpoints (all require an authenticated staff session + CSRF on mutations):
 *   GET    /api/admin/staff/sessions      list active sessions/devices
 *   POST   /api/admin/staff/sessions/revoke revoke one session by id (or all others)
 *   GET    /api/admin/staff/mfa           current MFA enrollment state
 *   POST   /api/admin/staff/mfa/toggle    enable/disable MFA for the actor
 *   GET    /api/admin/staff/alerts        login alerts for the actor
 *   POST   /api/admin/staff/alerts/ack    acknowledge an alert
 *   GET    /api/admin/staff/idle-timeout  effective idle timeout (minutes)
 *   POST   /api/admin/staff/reauth        re-authenticate password before a high-impact action
 *
 * Only the logged-in staff actor's own sessions/MFA/alerts are exposed; server-side
 * authorization is enforced by AuthMiddleware/RoleMiddleware — client-supplied
 * roles or capabilities are never trusted.
 */
final class StaffProtectionController
{
    public function sessions(): never
    {
        $actor = RoleMiddleware::requireStaff();
        $userId = (int) $actor['id'];
        $pdo = Database::pdo();

        $rows = $pdo->prepare(
            'SELECT id, device_name, user_agent, ip_hash, is_current, last_seen_at, created_at, expires_at, revoked_at
             FROM user_sessions WHERE user_id = :uid AND revoked_at IS NULL
             ORDER BY is_current DESC, last_seen_at DESC'
        );
        $rows->execute([':uid' => $userId]);
        $sessions = [];
        foreach ($rows->fetchAll() as $r) {
            $sessions[] = [
                'id' => (string) $r['id'],
                'device_name' => (string) ($r['device_name'] ?? ''),
                'user_agent' => (string) ($r['user_agent'] ?? ''),
                'ip_hash' => (string) $r['ip_hash'],
                'is_current' => (int) ($r['is_current'] ?? 0) === 1,
                'last_seen_at' => (string) ($r['last_seen_at'] ?? ''),
                'created_at' => (string) ($r['created_at'] ?? ''),
                'expires_at' => (string) ($r['expires_at'] ?? ''),
                'revoked_at' => (string) ($r['revoked_at'] ?? ''),
            ];
        }

        Http::json(['ok' => true, 'sessions' => $sessions]);
    }

    public function revokeSession(): never
    {
        $actor = RoleMiddleware::requireStaff();
        $userId = (int) $actor['id'];
        $body = Http::jsonBody();
        $sessionId = trim((string) ($body['sessionId'] ?? ''));
        $revokeAllOthers = !empty($body['revokeAllOthers']);
        $nowExpr = Database::driver() === 'mysql' ? 'NOW()' : "datetime('now')";
        $currentRecordId = SessionService::sessionRecordId();

        if ($revokeAllOthers) {
            $pdo = Database::pdo();
            $pdo->prepare(
                "UPDATE user_sessions SET revoked_at = {$nowExpr} WHERE user_id = :uid AND id != :current AND revoked_at IS NULL"
            )->execute([':uid' => $userId, ':current' => $currentRecordId]);
            AuditLogger::record($actor, 'session.revoke_all_others', 'user_sessions', (string) $userId, []);
            Http::json(['ok' => true, 'revokedAllOthers' => true]);
        }

        if ($sessionId === '') {
            Http::error('sessionId or revokeAllOthers is required.', 422);
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT id, user_id FROM user_sessions WHERE id = :sid LIMIT 1');
        $stmt->execute([':sid' => $sessionId]);
        $row = $stmt->fetch();
        if (!is_array($row) || (int) $row['user_id'] !== $userId) {
            Http::error('Session not found.', 404);
        }

        $pdo->prepare("UPDATE user_sessions SET revoked_at = {$nowExpr} WHERE id = :sid AND user_id = :uid")
            ->execute([':sid' => $sessionId, ':uid' => $userId]);
        AuditLogger::record($actor, 'session.revoke', 'user_sessions', $sessionId, []);
        Http::json(['ok' => true, 'revokedSessionId' => $sessionId]);
    }

    public function mfa(): never
    {
        $actor = RoleMiddleware::requireStaff();
        $userId = (int) $actor['id'];
        $pdo = Database::pdo();

        $stmt = $pdo->prepare('SELECT enabled, method, created_at, updated_at FROM user_mfa WHERE user_id = :uid LIMIT 1');
        $stmt->execute([':uid' => $userId]);
        $row = $stmt->fetch();
        if (!is_array($row)) {
            Http::json(['ok' => true, 'mfa' => ['enabled' => false, 'method' => 'totp', 'enrolled' => false]]);
        }
        Http::json(['ok' => true, 'mfa' => [
            'enabled' => (int) ($row['enabled'] ?? 0) === 1,
            'method' => (string) ($row['method'] ?? 'totp'),
            'enrolled' => (int) ($row['enabled'] ?? 0) === 1,
            'created_at' => (string) ($row['created_at'] ?? ''),
            'updated_at' => (string) ($row['updated_at'] ?? ''),
        ]]);
    }

    public function mfaToggle(): never
    {
        $actor = RoleMiddleware::requireStaff();
        $userId = (int) $actor['id'];
        $body = Http::jsonBody();
        $enable = !empty($body['enable']);
        $method = strtolower(trim((string) ($body['method'] ?? 'totp')));
        if ($method !== 'totp') {
            Http::error('Only TOTP method is supported.', 422);
        }

        $pdo = Database::pdo();
        $isMysql = Database::driver() === 'mysql';
        if ($enable) {
            $secret = bin2hex(random_bytes(16)); // 128-bit TOTP secret
            $sql = $isMysql
                ? 'INSERT INTO user_mfa (user_id, enabled, method, secret_enc, created_at, updated_at)
                   VALUES (:uid, 1, :method, :secret, NOW(), NOW())
                   ON DUPLICATE KEY UPDATE enabled = 1, method = VALUES(method), secret_enc = VALUES(secret_enc), updated_at = NOW()'
                : 'INSERT INTO user_mfa (user_id, enabled, method, secret_enc, created_at, updated_at)
                   VALUES (:uid, 1, :method, :secret, datetime(\'now\'), datetime(\'now\'))
                   ON CONFLICT(user_id) DO UPDATE SET enabled = 1, method = excluded.method, secret_enc = excluded.secret_enc, updated_at = datetime(\'now\')';
            $stmt = $pdo->prepare($sql);
            $stmt->execute([':uid' => $userId, ':method' => $method, ':secret' => $secret]);
            $base32 = self::hexToBase32($secret);
            $label = rawurlencode('AbhyasOS:' . (string) ($actor['email'] ?? ('user-' . $userId)));
            $otpauthUri = 'otpauth://totp/' . $label . '?secret=' . $base32 . '&issuer=AbhyasOS';
            AuditLogger::record($actor, 'mfa_enabled', 'user_mfa', (string) $userId, ['method' => $method]);
            Http::json([
                'ok' => true,
                'mfa' => [
                    'enabled' => true,
                    'method' => $method,
                    'secretBase32' => $base32,
                    'otpauthUri' => $otpauthUri,
                ],
            ]);
        } else {
            $nowExpr = $isMysql ? 'NOW()' : "datetime('now')";
            $pdo->prepare("UPDATE user_mfa SET enabled = 0, updated_at = {$nowExpr} WHERE user_id = :uid")
                ->execute([':uid' => $userId]);
            AuditLogger::record($actor, 'mfa_disabled', 'user_mfa', (string) $userId, []);
            Http::json(['ok' => true, 'mfa' => ['enabled' => false, 'method' => $method]]);
        }
    }

    private static function hexToBase32(string $hex): string
    {
        $raw = hex2bin($hex);
        if ($raw === false || $raw === '') {
            return '';
        }
        $alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
        $bits = '';
        $len = strlen($raw);
        for ($i = 0; $i < $len; $i++) {
            $bits .= str_pad(decbin(ord($raw[$i])), 8, '0', STR_PAD_LEFT);
        }
        $out = '';
        for ($i = 0; $i < strlen($bits); $i += 5) {
            $chunk = str_pad(substr($bits, $i, 5), 5, '0', STR_PAD_RIGHT);
            $out .= $alphabet[bindec($chunk)];
        }
        return $out;
    }

    public function alerts(): never
    {
        $actor = RoleMiddleware::requireStaff();
        $userId = (int) $actor['id'];
        $pdo = Database::pdo();

        $rows = $pdo->prepare(
            'SELECT id, event, device_name, user_agent, ip_hash, occurred_at, acknowledged
             FROM login_alerts WHERE user_id = :uid
             ORDER BY occurred_at DESC LIMIT 50'
        );
        $rows->execute([':uid' => $userId]);
        $alerts = [];
        foreach ($rows->fetchAll() as $r) {
            $alerts[] = [
                'id' => (string) $r['id'],
                'event' => (string) $r['event'],
                'device_name' => (string) ($r['device_name'] ?? ''),
                'user_agent' => (string) ($r['user_agent'] ?? ''),
                'ip_hash' => (string) $r['ip_hash'],
                'occurred_at' => (string) ($r['occurred_at'] ?? ''),
                'acknowledged' => (int) ($r['acknowledged'] ?? 0) === 1,
            ];
        }
        Http::json(['ok' => true, 'alerts' => $alerts]);
    }

    public function ackAlert(): never
    {
        $actor = RoleMiddleware::requireStaff();
        $userId = (int) $actor['id'];
        $body = Http::jsonBody();
        $alertId = Http::bodyInt($body, 'alertId');
        if ($alertId <= 0) {
            Http::error('Valid alertId required.', 422);
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT id FROM login_alerts WHERE id = :aid AND user_id = :uid LIMIT 1');
        $stmt->execute([':aid' => $alertId, ':uid' => $userId]);
        if (!$stmt->fetch()) {
            Http::error('Alert not found.', 404);
        }
        $pdo->prepare('UPDATE login_alerts SET acknowledged = 1 WHERE id = :aid AND user_id = :uid')
            ->execute([':aid' => $alertId, ':uid' => $userId]);
        AuditLogger::record($actor, 'alert.acknowledge', 'login_alerts', (string) $alertId, []);
        Http::json(['ok' => true, 'alertId' => $alertId]);
    }

    public function idleTimeout(): never
    {
        $actor = RoleMiddleware::requireStaff();
        $pdo = Database::pdo();

        $stmt = $pdo->prepare("SELECT setting_value FROM site_settings WHERE setting_key = 'admin_idle_timeout_minutes' LIMIT 1");
        $stmt->execute();
        $row = $stmt->fetch();
        $minutes = $row !== false ? (int) ($row['setting_value'] ?? 30) : 30;
        if ($minutes <= 0) {
            $minutes = 30;
        }
        Http::json(['ok' => true, 'idleTimeoutMinutes' => $minutes]);
    }

    public function reauth(): never
    {
        $actor = RoleMiddleware::requireStaff();
        $body = Http::jsonBody();
        $password = (string) ($body['password'] ?? '');
        $action = trim((string) ($body['action'] ?? 'high_impact_action'));

        if ($password === '') {
            Http::error('Password is required for re-authentication.', 422);
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT id, password_hash, role FROM users WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => (int) $actor['id']]);
        $row = $stmt->fetch();
        if (!is_array($row) || !password_verify($password, (string) $row['password_hash'])) {
            AuditLogger::record($actor, 'reauth_failed', 'user', (string) $actor['id'], ['action' => $action]);
            Http::error('Invalid password.', 401);
        }

        // Mark a short-lived re-auth window in the session so high-impact actions
        // can proceed for a bounded period (default 5 minutes).
        SessionService::start();
        $_SESSION['reauth_at'] = time();
        $_SESSION['reauth_action'] = $action;

        AuditLogger::record($actor, 'reauth', 'user', (string) $actor['id'], ['action' => $action]);
        Http::json(['ok' => true, 'reauthenticated' => true, 'validUntilMinutes' => 5]);
    }
}
