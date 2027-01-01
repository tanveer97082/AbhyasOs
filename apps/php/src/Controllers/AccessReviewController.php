<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Middleware\AuthMiddleware;
use App\Middleware\RoleMiddleware;
use App\Support\AuditLogger;
use App\Support\Http;

/**
 * Phase 9.2 — Access reviews (PHP panel).
 *
 * Endpoints (all server-side authorized; client-supplied roles/capabilities never trusted):
 *   GET    /api/admin/access/presets          list least-privilege role presets
 *   POST   /api/admin/access/presets/apply    apply a preset to a staff user (super_admin)
 *   GET    /api/admin/access/grants           list staff users with role grants & expiry
 *   POST   /api/admin/access/grants/expiry    set/remove expiry on a role grant (super_admin)
 *   GET    /api/admin/access/reviews          list access review cycles
 *   POST   /api/admin/access/reviews          create a new access review cycle (super_admin)
 *   GET    /api/admin/access/reviews/{id}/decisions   per-staff decisions for a review
 *   POST   /api/admin/access/reviews/{id}/decision    record/revise a decision (super_admin)
 *   POST   /api/admin/access/reviews/{id}/complete    complete/cancel a review cycle (super_admin)
 */
final class AccessReviewController
{
    /** Least-privilege preset role templates (minimal capability sets). */
    private const PRESETS = [
        'read_only_auditor' => [
            'display_name' => 'Read-Only Auditor',
            'description' => 'Can view dashboards and analytics only; no write capabilities.',
            'capabilities' => ['view_analytics'],
        ],
        'content_editor' => [
            'display_name' => 'Content Editor Only',
            'description' => 'Can edit chapter notes and taxonomy; cannot publish or manage users.',
            'capabilities' => ['edit_chapters'],
        ],
        'helpdesk' => [
            'display_name' => 'Helpdesk',
            'description' => 'Can view/reset users and view analytics; no content or settings access.',
            'capabilities' => ['manage_users', 'view_analytics'],
        ],
    ];

    public function listPresets(): never
    {
        RoleMiddleware::requireCan('roles.list');
        $out = [];
        foreach (self::PRESETS as $key => $meta) {
            $out[] = [
                'role_key' => $key,
                'is_preset' => true,
                'display_name' => $meta['display_name'],
                'description' => $meta['description'],
                'capabilities' => $meta['capabilities'],
            ];
        }
        Http::json(['ok' => true, 'presets' => $out]);
    }

    /**
     * Apply a least-privilege preset to a staff user.
     * Body: { userId, role_key: '<preset key>', expiresAt?, reason? }
     */
    public function applyPreset(): never
    {
        $actor = RoleMiddleware::requireSuperAdmin();
        $body = Http::jsonBody();
        $userId = Http::bodyInt($body, 'userId');
        $presetKey = strtolower(trim((string) ($body['role_key'] ?? '')));
        $expiresAt = trim((string) ($body['expiresAt'] ?? ''));
        $reason = substr(trim((string) ($body['reason'] ?? '')), 0, 255);

        if ($expiresAt !== '' && !preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/', $expiresAt)) {
            Http::error('expiresAt must be YYYY-MM-DD HH:MM:SS.', 422);
        }

        if ($userId <= 0) {
            Http::error('Valid userId required.', 422);
        }
        if (!isset(self::PRESETS[$presetKey])) {
            Http::error('Unknown preset role key.', 422);
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT id, name, email, role FROM users WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $userId]);
        $target = $stmt->fetch();
        if (!is_array($target)) {
            Http::error('User not found.', 404);
        }
        if ((string) $target['role'] === 'super_admin') {
            Http::error('Cannot apply a preset to a Super Admin account.', 409);
        }

        $meta = self::PRESETS[$presetKey];
        $capsJson = json_encode($meta['capabilities'], JSON_UNESCAPED_SLASHES);

        // Ensure the preset role exists in role_permissions (idempotent).
        $sql = Database::driver() === 'mysql'
            ? 'INSERT INTO role_permissions (role_key, display_name, description, capabilities_json, is_system)
               VALUES (:k, :n, :d, :c, 0)
               ON DUPLICATE KEY UPDATE display_name = VALUES(display_name), description = VALUES(description), capabilities_json = VALUES(capabilities_json)'
            : 'INSERT INTO role_permissions (role_key, display_name, description, capabilities_json, is_system, updated_at)
               VALUES (:k, :n, :d, :c, 0, datetime(\'now\'))
               ON CONFLICT(role_key) DO UPDATE SET display_name = excluded.display_name, description = excluded.description, capabilities_json = excluded.capabilities_json, updated_at = datetime(\'now\')';
        $pdo->prepare($sql)->execute([
            ':k' => $presetKey,
            ':n' => $meta['display_name'],
            ':d' => $meta['description'],
            ':c' => $capsJson,
        ]);

        $oldRole = RoleMiddleware::normalizeRole((string) $target['role']);

        // Set the user's role to the preset and record a time-bounded role grant.
        $upd = $pdo->prepare('UPDATE users SET role = :role WHERE id = :id');
        $upd->execute([':role' => $presetKey, ':id' => $userId]);

        $grantedAt = date('Y-m-d H:i:s');
        $expiresSql = $expiresAt !== '' ? ', expires_at = :ea' : '';
        $expiresParam = $expiresAt !== '' ? [':ea' => $expiresAt] : [];
        $insSql = Database::driver() === 'mysql'
            ? 'INSERT INTO role_grants (user_id, role_key, granted_by, granted_at, expires_at, reason)
               VALUES (:uid, :rk, :by, :ga, :ea, :reason)'
            : 'INSERT INTO role_grants (user_id, role_key, granted_by, granted_at, expires_at, reason)
               VALUES (:uid, :rk, :by, :ga, :ea, :reason)';
        $ins = $pdo->prepare($insSql);
        $ins->execute(array_merge([
            ':uid' => $userId,
            ':rk' => $presetKey,
            ':by' => (int) $actor['id'],
            ':ga' => $grantedAt,
            ':ea' => $expiresAt !== '' ? $expiresAt : null,
            ':reason' => $reason !== '' ? $reason : "Applied preset {$presetKey}",
        ], $expiresParam));

        AuditLogger::record($actor, 'access.preset_apply', 'user', (string) $userId, [
            'preset' => $presetKey,
            'capabilities' => $meta['capabilities'],
            'expires_at' => $expiresAt !== '' ? $expiresAt : null,
        ], $oldRole, $presetKey);

        Http::json([
            'ok' => true,
            'userId' => $userId,
            'role' => $presetKey,
            'capabilities' => $meta['capabilities'],
            'expires_at' => $expiresAt !== '' ? $expiresAt : null,
        ]);
    }

    /**
     * List staff users with their role, capabilities, active grant expiry, and last activity.
     */
    public function listGrants(): never
    {
        RoleMiddleware::requireCan('users.list');
        $pdo = Database::pdo();

        $rows = $pdo->query(
            'SELECT u.id, u.name, u.email, u.role, u.is_banned, u.created_at,
                    rg.expires_at, rg.revoked_at, rg.granted_at,
                    (SELECT MAX(s.last_seen_at) FROM user_sessions s WHERE s.user_id = u.id) AS last_seen_at
             FROM users u
             LEFT JOIN role_grants rg ON rg.user_id = u.id AND rg.role_key = u.role AND rg.revoked_at IS NULL
             ORDER BY u.created_at DESC
             LIMIT 200'
        )->fetchAll();

        $allRoles = RoleMiddleware::loadRoles();
        $out = [];
        foreach ($rows as $r) {
            $role = RoleMiddleware::normalizeRole((string) ($r['role'] ?? 'student'));
            $caps = $allRoles[$role]['capabilities'] ?? [];
            $isStaff = $caps !== [];
            $expires = (string) ($r['expires_at'] ?? '');
            $expired = $isStaff && $expires !== '' && strtotime($expires) <= time();
            $out[] = [
                'id' => (int) $r['id'],
                'name' => (string) $r['name'],
                'email' => (string) $r['email'],
                'role' => $role,
                'is_banned' => (int) ($r['is_banned'] ?? 0) === 1,
                'capabilities' => $caps,
                'is_staff' => $isStaff,
                'grant_expires_at' => $expires !== '' ? $expires : null,
                'grant_expired' => $expired,
                'grant_granted_at' => (string) ($r['granted_at'] ?? ''),
                'last_seen_at' => (string) ($r['last_seen_at'] ?? (string) ($r['created_at'] ?? '')),
            ];
        }
        Http::json(['ok' => true, 'grants' => $out]);
    }

    /**
     * Set or remove expiry on a staff user's active role grant.
     * Body: { userId, role_key, expiresAt: 'YYYY-MM-DD HH:MM:SS' | '' to clear }
     */
    public function setGrantExpiry(): never
    {
        $actor = RoleMiddleware::requireSuperAdmin();
        $body = Http::jsonBody();
        $userId = Http::bodyInt($body, 'userId');
        $roleKey = RoleMiddleware::normalizeRole(Http::bodyString($body, 'role_key'));
        $expiresAt = trim((string) ($body['expiresAt'] ?? ''));

        if ($expiresAt !== '' && !preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/', $expiresAt)) {
            Http::error('expiresAt must be YYYY-MM-DD HH:MM:SS.', 422);
        }

        if ($userId <= 0 || $roleKey === '') {
            Http::error('Valid userId and role_key required.', 422);
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT id FROM users WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $userId]);
        if (!$stmt->fetch()) {
            Http::error('User not found.', 404);
        }

        $now = date('Y-m-d H:i:s');
        $isMysql = Database::driver() === 'mysql';
        if ($expiresAt !== '') {
            $sql = $isMysql
                ? 'UPDATE role_grants SET expires_at = :ea WHERE user_id = :uid AND role_key = :rk AND revoked_at IS NULL'
                : 'UPDATE role_grants SET expires_at = :ea WHERE user_id = :uid AND role_key = :rk AND revoked_at IS NULL';
            $pdo->prepare($sql)->execute([':ea' => $expiresAt, ':uid' => $userId, ':rk' => $roleKey]);
        } else {
            $sql = $isMysql
                ? 'UPDATE role_grants SET expires_at = NULL WHERE user_id = :uid AND role_key = :rk AND revoked_at IS NULL'
                : 'UPDATE role_grants SET expires_at = NULL WHERE user_id = :uid AND role_key = :rk AND revoked_at IS NULL';
            $pdo->prepare($sql)->execute([':uid' => $userId, ':rk' => $roleKey]);
        }

        AuditLogger::record($actor, 'access.grant_expiry_set', 'role_grants', (string) $userId, [
            'role_key' => $roleKey,
            'expires_at' => $expiresAt !== '' ? $expiresAt : null,
        ]);

        Http::json(['ok' => true, 'userId' => $userId, 'role_key' => $roleKey, 'expires_at' => $expiresAt !== '' ? $expiresAt : null]);
    }

    /**
     * List access review cycles.
     */
    public function listReviews(): never
    {
        RoleMiddleware::requireCan('users.list');
        $pdo = Database::pdo();
        $rows = $pdo->query(
            'SELECT r.id, r.title, r.scope, r.started_by, r.started_at, r.completed_at,
                    r.decision_deadline, r.status, u.name AS started_by_name,
                    (SELECT COUNT(*) FROM access_review_decisions d WHERE d.review_id = r.id) AS decision_count
             FROM access_reviews r
             LEFT JOIN users u ON u.id = r.started_by
             ORDER BY r.started_at DESC
             LIMIT 100'
        )->fetchAll();
        $out = [];
        foreach ($rows as $r) {
            $out[] = [
                'id' => (int) $r['id'],
                'title' => (string) $r['title'],
                'scope' => (string) $r['scope'],
                'started_by' => (int) $r['started_by'],
                'started_by_name' => (string) ($r['started_by_name'] ?? ''),
                'started_at' => (string) $r['started_at'],
                'completed_at' => (string) ($r['completed_at'] ?? ''),
                'decision_deadline' => (string) ($r['decision_deadline'] ?? ''),
                'status' => (string) $r['status'],
                'decision_count' => (int) $r['decision_count'],
            ];
        }
        Http::json(['ok' => true, 'reviews' => $out]);
    }

    /**
     * Create a new access review cycle.
     * Body: { title, scope: 'all_staff', decisionDeadline? }
     */
    public function createReview(): never
    {
        $actor = RoleMiddleware::requireSuperAdmin();
        $body = Http::jsonBody();
        $title = substr(trim((string) ($body['title'] ?? '')), 0, 160);
        $scope = strtolower(trim((string) ($body['scope'] ?? 'all_staff')));
        $deadline = trim((string) ($body['decisionDeadline'] ?? ''));

        if ($title === '') {
            Http::error('Review title is required.', 422);
        }
        if ($scope !== 'all_staff') {
            Http::error('Only all_staff scope is supported.', 422);
        }

        $pdo = Database::pdo();
        $sql = Database::driver() === 'mysql'
            ? 'INSERT INTO access_reviews (title, scope, started_by, decision_deadline, status)
               VALUES (:t, :s, :by, :dd, \'open\')'
            : 'INSERT INTO access_reviews (title, scope, started_by, decision_deadline, status)
               VALUES (:t, :s, :by, :dd, \'open\')';
        $pdo->prepare($sql)->execute([
            ':t' => $title,
            ':s' => $scope,
            ':by' => (int) $actor['id'],
            ':dd' => $deadline !== '' ? $deadline : null,
        ]);
        $reviewId = (int) $pdo->lastInsertId();

        // Seed decisions for every current staff user.
        $this->seedReviewDecisions($pdo, $reviewId, (int) $actor['id']);

        AuditLogger::record($actor, 'access.review_start', 'access_reviews', (string) $reviewId, [
            'title' => $title,
            'scope' => $scope,
            'decision_deadline' => $deadline !== '' ? $deadline : null,
        ]);

        Http::json(['ok' => true, 'reviewId' => $reviewId, 'status' => 'open'], 201);
    }

    /**
     * Get per-staff decisions for a review cycle, with current role/capabilities.
     */
    public function reviewDecisions(string $reviewId): never
    {
        RoleMiddleware::requireCan('users.list');
        $rid = (int) $reviewId;
        if ($rid <= 0) {
            Http::error('Invalid review id.', 422);
        }
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT id, title, status FROM access_reviews WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $rid]);
        $review = $stmt->fetch();
        if (!is_array($review)) {
            Http::error('Review not found.', 404);
        }

        $allRoles = RoleMiddleware::loadRoles();
        $rows = $pdo->prepare(
            'SELECT d.id, d.user_id, d.current_role, d.decided_role, d.decision, d.decided_by, d.decided_at, d.note,
                    u.name, u.email, u.role
             FROM access_review_decisions d
             JOIN users u ON u.id = d.user_id
             WHERE d.review_id = :rid
             ORDER BY u.name ASC'
        );
        $rows->execute([':rid' => $rid]);
        $decisions = [];
        foreach ($rows->fetchAll() as $d) {
            $role = RoleMiddleware::normalizeRole((string) ($d['role'] ?? 'student'));
            $caps = $allRoles[$role]['capabilities'] ?? [];
            $decisions[] = [
                'id' => (int) $d['id'],
                'userId' => (int) $d['user_id'],
                'name' => (string) $d['name'],
                'email' => (string) $d['email'],
                'currentRole' => (string) $d['current_role'],
                'currentCapabilities' => $caps,
                'decidedRole' => (string) ($d['decided_role'] ?? ''),
                'decision' => (string) $d['decision'],
                'decidedBy' => (int) ($d['decided_by'] ?? 0),
                'decidedAt' => (string) ($d['decided_at'] ?? ''),
                'note' => (string) ($d['note'] ?? ''),
            ];
        }
        Http::json([
            'ok' => true,
            'review' => ['id' => $rid, 'title' => (string) $review['title'], 'status' => (string) $review['status']],
            'decisions' => $decisions,
        ]);
    }

    /**
     * Record or revise a reviewer decision for one staff user in a review.
     * Body: { userId, decision: 'confirm'|'downgrade'|'revoke'|'defer', decidedRole?, note? }
     */
    public function recordDecision(string $reviewId): never
    {
        $actor = RoleMiddleware::requireSuperAdmin();
        $rid = (int) $reviewId;
        if ($rid <= 0) {
            Http::error('Invalid review id.', 422);
        }
        $body = Http::jsonBody();
        $userId = Http::bodyInt($body, 'userId');
        $decision = strtolower(trim((string) ($body['decision'] ?? '')));
        $decidedRole = RoleMiddleware::normalizeRole(Http::bodyString($body, 'decided_role', 'student'));
        $note = substr(trim((string) ($body['note'] ?? '')), 0, 500);

        if ($userId <= 0) {
            Http::error('Valid userId required.', 422);
        }
        if (!in_array($decision, ['confirm', 'downgrade', 'revoke', 'defer'], true)) {
            Http::error('Invalid decision. Allowed: confirm, downgrade, revoke, defer.', 422);
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT id, status FROM access_reviews WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $rid]);
        $review = $stmt->fetch();
        if (!is_array($review) || (string) $review['status'] !== 'open') {
            Http::error('Review not found or not open.', 404);
        }

        $target = $pdo->prepare('SELECT id, name, email, role FROM users WHERE id = :id LIMIT 1');
        $target->execute([':id' => $userId]);
        $t = $target->fetch();
        if (!is_array($t)) {
            Http::error('User not found.', 404);
        }
        $currentRole = RoleMiddleware::normalizeRole((string) ($t['role'] ?? 'student'));

        $now = date('Y-m-d H:i:s');
        $allowedDecisionRoles = ['confirm' => $currentRole, 'defer' => $currentRole];
        $newRole = $allowedDecisionRoles[$decision] ?? $decidedRole;

        // Apply the decision to the user's access when it takes effect immediately.
        if ($decision === 'revoke') {
            $pdo->prepare('UPDATE users SET role = \'student\' WHERE id = :id')->execute([':id' => $userId]);
            $pdo->prepare('UPDATE role_grants SET revoked_at = :now, revoked_by = :by WHERE user_id = :uid AND revoked_at IS NULL')
                ->execute([':now' => $now, ':by' => (int) $actor['id'], ':uid' => $userId]);
            AuditLogger::record($actor, 'access.review_revoke', 'user', (string) $userId, [
                'review_id' => $rid,
                'from_role' => $currentRole,
            ], $currentRole, 'student');
        } elseif ($decision === 'downgrade' && $newRole !== $currentRole) {
            $pdo->prepare('UPDATE users SET role = :role WHERE id = :id')
                ->execute([':role' => $newRole, ':id' => $userId]);
            AuditLogger::record($actor, 'access.review_downgrade', 'user', (string) $userId, [
                'review_id' => $rid,
                'from_role' => $currentRole,
                'to_role' => $newRole,
            ], $currentRole, $newRole);
        }

        $sql = Database::driver() === 'mysql'
            ? 'INSERT INTO access_review_decisions (review_id, user_id, current_role, decided_role, decision, decided_by, decided_at, note)
               VALUES (:rid, :uid, :cr, :dr, :dec, :by, :da, :note)
               ON DUPLICATE KEY UPDATE decided_role = VALUES(decided_role), decision = VALUES(decision), decided_by = VALUES(decided_by), decided_at = VALUES(decided_at), note = VALUES(note)'
            : 'INSERT INTO access_review_decisions (review_id, user_id, current_role, decided_role, decision, decided_by, decided_at, note)
               VALUES (:rid, :uid, :cr, :dr, :dec, :by, :da, :note)
               ON CONFLICT(review_id, user_id) DO UPDATE SET decided_role = excluded.decided_role, decision = excluded.decision, decided_by = excluded.decided_by, decided_at = excluded.decided_at, note = excluded.note';
        $pdo->prepare($sql)->execute([
            ':rid' => $rid,
            ':uid' => $userId,
            ':cr' => $currentRole,
            ':dr' => $newRole,
            ':dec' => $decision,
            ':by' => (int) $actor['id'],
            ':da' => $now,
            ':note' => $note,
        ]);

        Http::json(['ok' => true, 'reviewId' => $rid, 'userId' => $userId, 'decision' => $decision, 'decidedRole' => $newRole]);
    }

    /**
     * Complete or cancel a review cycle.
     * Body: { status: 'completed'|'cancelled' }
     */
    public function completeReview(string $reviewId): never
    {
        $actor = RoleMiddleware::requireSuperAdmin();
        $rid = (int) $reviewId;
        if ($rid <= 0) {
            Http::error('Invalid review id.', 422);
        }
        $body = Http::jsonBody();
        $status = strtolower(trim((string) ($body['status'] ?? '')));
        if (!in_array($status, ['completed', 'cancelled'], true)) {
            Http::error('Invalid status. Allowed: completed, cancelled.', 422);
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT id, status FROM access_reviews WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $rid]);
        $review = $stmt->fetch();
        if (!is_array($review)) {
            Http::error('Review not found.', 404);
        }
        if ((string) $review['status'] !== 'open') {
            Http::error('Review already resolved.', 409);
        }

        $now = date('Y-m-d H:i:s');
        $completed = $status === 'completed' ? $now : null;
        $pdo->prepare('UPDATE access_reviews SET status = :st, completed_at = :ca WHERE id = :id')
            ->execute([':st' => $status, ':ca' => $completed, ':id' => $rid]);

        AuditLogger::record($actor, 'access.review_' . $status, 'access_reviews', (string) $rid, []);

        Http::json(['ok' => true, 'reviewId' => $rid, 'status' => $status]);
    }

    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------

    private function seedReviewDecisions(PDO $pdo, int $reviewId, int $startedBy): void
    {
        $rows = $pdo->query(
            'SELECT u.id, u.role FROM users u
             WHERE u.role <> \'student\' AND u.is_banned = 0
             ORDER BY u.id'
        )->fetchAll();
        $now = date('Y-m-d H:i:s');
        $isMysql = Database::driver() === 'mysql';
        $sql = $isMysql
            ? 'INSERT IGNORE INTO access_review_decisions (review_id, user_id, current_role, decision, decided_by, decided_at, note)
               VALUES (:rid, :uid, :cr, \'defer\', :by, :da, \'Pending review\')'
            : 'INSERT OR IGNORE INTO access_review_decisions (review_id, user_id, current_role, decision, decided_by, decided_at, note)
               VALUES (:rid, :uid, :cr, \'defer\', :by, :da, \'Pending review\')';
        $ins = $pdo->prepare($sql);
        foreach ($rows as $r) {
            $ins->execute([
                ':rid' => $reviewId,
                ':uid' => (int) $r['id'],
                ':cr' => RoleMiddleware::normalizeRole((string) $r['role']),
                ':by' => $startedBy,
                ':da' => $now,
            ]);
        }
    }
}
