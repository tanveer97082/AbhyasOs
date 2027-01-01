<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Middleware\RoleMiddleware;
use App\Support\AuditLogger;
use App\Support\Http;

/**
 * Phase 9.3 — Privacy operations.
 *
 * Data inventory, retention schedule, export/correction/deletion requests (DSAR),
 * consent/preferences, and sensitive-data access audit. All endpoints are
 * server-side authorized; client-supplied role/capability is never trusted.
 */
final class PrivacyController
{
    /** GET /api/admin/privacy/inventory — data inventory list */
    public function inventory(): never
    {
        RoleMiddleware::requireCan('privacy.inventory');
        $pdo = Database::pdo();
        $rows = $pdo->query(
            'SELECT id, domain, table_name, column_name, data_category, contains_pii,
                    retention_days, lawful_basis, notes, created_at, updated_at
             FROM privacy_data_inventory
             ORDER BY domain, table_name, column_name'
        )->fetchAll();
        $items = [];
        foreach ($rows as $r) {
            $items[] = [
                'id' => (int) $r['id'],
                'domain' => (string) $r['domain'],
                'tableName' => (string) $r['table_name'],
                'columnName' => $r['column_name'] !== null ? (string) $r['column_name'] : null,
                'dataCategory' => (string) $r['data_category'],
                'containsPii' => (int) $r['contains_pii'] === 1,
                'retentionDays' => $r['retention_days'] !== null ? (int) $r['retention_days'] : null,
                'lawfulBasis' => $r['lawful_basis'] !== null ? (string) $r['lawful_basis'] : null,
                'notes' => $r['notes'] !== null ? (string) $r['notes'] : null,
                'createdAt' => (string) $r['created_at'],
                'updatedAt' => (string) $r['updated_at'],
            ];
        }
        Http::json(['ok' => true, 'inventory' => $items]);
    }

    /**
     * POST /api/admin/privacy/inventory — upsert a data inventory entry.
     * Body: { domain, tableName, columnName?, dataCategory, containsPii?, retentionDays?, lawfulBasis?, notes? }
     */
    public function saveInventory(): never
    {
        $actor = RoleMiddleware::requireCan('privacy.inventory');
        RoleMiddleware::requireReauth();
        $body = Http::jsonBody();

        $domain = strtolower(trim((string) ($body['domain'] ?? '')));
        $tableName = trim((string) ($body['tableName'] ?? ''));
        $columnName = isset($body['columnName']) ? trim((string) ($body['columnName'] ?? '')) : null;
        $dataCategory = strtolower(trim((string) ($body['dataCategory'] ?? '')));
        $containsPii = (bool) ($body['containsPii'] ?? false);
        $retentionDays = isset($body['retentionDays']) ? (int) ($body['retentionDays'] ?? null) : null;
        $lawfulBasis = isset($body['lawfulBasis']) ? trim((string) ($body['lawfulBasis'] ?? '')) : null;
        $notes = substr(trim((string) ($body['notes'] ?? '')), 0, 500);

        if ($domain === '' || $tableName === '' || $dataCategory === '') {
            Http::error('domain, tableName, and dataCategory are required.', 422);
        }

        $pdo = Database::pdo();
        $sql = Database::driver() === 'mysql'
            ? 'INSERT INTO privacy_data_inventory (domain, table_name, column_name, data_category, contains_pii, retention_days, lawful_basis, notes, updated_at)
               VALUES (:d, :t, :c, :cat, :pii, :ret, :basis, :notes, CURRENT_TIMESTAMP)
               ON DUPLICATE KEY UPDATE data_category = VALUES(data_category), contains_pii = VALUES(contains_pii),
                                        retention_days = VALUES(retention_days), lawful_basis = VALUES(lawful_basis),
                                        notes = VALUES(notes), updated_at = CURRENT_TIMESTAMP'
            : 'INSERT INTO privacy_data_inventory (domain, table_name, column_name, data_category, contains_pii, retention_days, lawful_basis, notes, updated_at)
               VALUES (:d, :t, :c, :cat, :pii, :ret, :basis, :notes, datetime(\'now\'))
               ON CONFLICT(domain, table_name, column_name) DO UPDATE SET
                                            data_category = excluded.data_category,
                                            contains_pii = excluded.contains_pii,
                                            retention_days = excluded.retention_days,
                                            lawful_basis = excluded.lawful_basis,
                                            notes = excluded.notes,
                                            updated_at = datetime(\'now\')';
        $stmt = $pdo->prepare($sql);
        $stmt->execute([
            ':d' => $domain,
            ':t' => $tableName,
            ':c' => $columnName,
            ':cat' => $dataCategory,
            ':pii' => $containsPii ? 1 : 0,
            ':ret' => $retentionDays,
            ':basis' => $lawfulBasis,
            ':notes' => $notes === '' ? null : $notes,
        ]);

        AuditLogger::record($actor, 'privacy.inventory.save', 'privacy_data_inventory', $domain . ':' . $tableName, [
            'columnName' => $columnName,
            'dataCategory' => $dataCategory,
            'containsPii' => $containsPii,
        ]);
        Http::json(['ok' => true]);
    }

    /** GET /api/admin/privacy/requests — list DSAR requests */
    public function requests(): never
    {
        RoleMiddleware::requireCan('privacy.requests');
        $pdo = Database::pdo();
        $rows = $pdo->query(
            'SELECT pr.id, pr.user_id, u.name, u.email, pr.request_type, pr.status,
                    pr.details_json, pr.resolved_by, r.name AS resolved_by_name,
                    pr.resolved_at, pr.completed_at, pr.created_at
             FROM privacy_requests pr
             JOIN users u ON u.id = pr.user_id
             LEFT JOIN users r ON r.id = pr.resolved_by
             ORDER BY pr.created_at DESC'
        )->fetchAll();
        $items = [];
        foreach ($rows as $r) {
            $items[] = [
                'id' => (int) $r['id'],
                'userId' => (int) $r['user_id'],
                'userName' => (string) $r['name'],
                'userEmail' => (string) $r['email'],
                'requestType' => (string) $r['request_type'],
                'status' => (string) $r['status'],
                'details' => $r['details_json'] !== null ? json_decode((string) $r['details_json'], true) : null,
                'resolvedBy' => $r['resolved_by'] !== null ? (int) $r['resolved_by'] : null,
                'resolvedByName' => $r['resolved_by_name'] !== null ? (string) $r['resolved_by_name'] : null,
                'resolvedAt' => $r['resolved_at'] !== null ? (string) $r['resolved_at'] : null,
                'completedAt' => $r['completed_at'] !== null ? (string) $r['completed_at'] : null,
                'createdAt' => (string) $r['created_at'],
            ];
        }
        Http::json(['ok' => true, 'requests' => $items]);
    }

    /**
     * POST /api/admin/privacy/requests — create a DSAR request (user or admin).
     * Body: { requestType: export|correct|delete|restrict, details? }
     */
    public function createRequest(): never
    {
        $actor = RoleMiddleware::requireStaff();
        $body = Http::jsonBody();

        $requestType = strtolower(trim((string) ($body['requestType'] ?? '')));
        $details = isset($body['details']) ? $body['details'] : null;

        if (!in_array($requestType, ['export', 'correct', 'delete', 'restrict'], true)) {
            Http::error('Invalid requestType.', 422);
        }

        $pdo = Database::pdo();
        $detailsJson = $details !== null ? json_encode($details, JSON_UNESCAPED_UNICODE) : null;
        $sql = Database::driver() === 'mysql'
            ? 'INSERT INTO privacy_requests (user_id, request_type, status, details_json, created_at)
               VALUES (:uid, :type, \'pending\', :details, CURRENT_TIMESTAMP)'
            : 'INSERT INTO privacy_requests (user_id, request_type, status, details_json, created_at)
               VALUES (:uid, :type, \'pending\', :details, datetime(\'now\'))';
        $stmt = $pdo->prepare($sql);
        $stmt->execute([
            ':uid' => (int) $actor['id'],
            ':type' => $requestType,
            ':details' => $detailsJson,
        ]);
        $requestId = (int) $pdo->lastInsertId();

        AuditLogger::record($actor, 'privacy.request.create', 'privacy_request', (string) $requestId, [
            'requestType' => $requestType,
        ]);
        Http::json(['ok' => true, 'requestId' => $requestId], 201);
    }

    /**
     * POST /api/admin/privacy/requests/{id}/resolve — resolve a DSAR request (admin).
     * Body: { status: completed|rejected|cancelled, resolutionNote? }
     */
    public function resolveRequest(string $requestId): never
    {
        $actor = RoleMiddleware::requireCan('privacy.requests');
        RoleMiddleware::requireReauth();
        $id = (int) $requestId;
        if ($id <= 0) {
            Http::error('Invalid request id.', 422);
        }
        $body = Http::jsonBody();

        $status = strtolower(trim((string) ($body['status'] ?? '')));
        if (!in_array($status, ['completed', 'rejected', 'cancelled'], true)) {
            Http::error('Invalid status.', 422);
        }

        $pdo = Database::pdo();
        $now = Database::driver() === 'mysql' ? 'CURRENT_TIMESTAMP' : 'datetime(\'now\')';
        $stmt = $pdo->prepare(
            'UPDATE privacy_requests SET status = :status, resolved_by = :actor, resolved_at = ' . $now .
            ', completed_at = CASE WHEN :status = \'completed\' THEN ' . $now . ' ELSE completed_at END
             WHERE id = :id'
        );
        $stmt->execute([
            ':status' => $status,
            ':actor' => (int) $actor['id'],
            ':id' => $id,
        ]);

        AuditLogger::record($actor, 'privacy.request.resolve', 'privacy_request', (string) $id, [
            'status' => $status,
        ]);
        Http::json(['ok' => true]);
    }

    /** GET /api/admin/privacy/consent — current user's consent/preferences */
    public function consent(): never
    {
        $actor = RoleMiddleware::requireStaff();
        $pdo = Database::pdo();
        $row = $pdo->prepare(
            'SELECT marketing, analytics, profile_sharing, essential, version, updated_at
             FROM privacy_consent WHERE user_id = :uid LIMIT 1'
        );
        $row->execute([':uid' => (int) $actor['id']]);
        $c = $row->fetch();
        if (!is_array($c)) {
            Http::json(['ok' => true, 'consent' => [
                'marketing' => false,
                'analytics' => false,
                'profileSharing' => false,
                'essential' => true,
                'version' => '1.0',
            ]]);
        }
        Http::json(['ok' => true, 'consent' => [
            'marketing' => (int) $c['marketing'] === 1,
            'analytics' => (int) $c['analytics'] === 1,
            'profileSharing' => (int) $c['profile_sharing'] === 1,
            'essential' => (int) $c['essential'] === 1,
            'version' => (string) ($c['version'] ?? '1.0'),
            'updatedAt' => (string) $c['updated_at'],
        ]]);
    }

    /**
     * POST /api/admin/privacy/consent — update user's consent/preferences.
     * Body: { marketing?, analytics?, profileSharing?, version? }
     */
    public function saveConsent(): never
    {
        $actor = RoleMiddleware::requireStaff();
        $body = Http::jsonBody();

        $marketing = (bool) ($body['marketing'] ?? false);
        $analytics = (bool) ($body['analytics'] ?? false);
        $profileSharing = (bool) ($body['profileSharing'] ?? false);
        $version = trim((string) ($body['version'] ?? '1.0'));

        $pdo = Database::pdo();
        $sql = Database::driver() === 'mysql'
            ? 'INSERT INTO privacy_consent (user_id, marketing, analytics, profile_sharing, essential, version, updated_at)
               VALUES (:uid, :m, :a, :p, 1, :v, CURRENT_TIMESTAMP)
               ON DUPLICATE KEY UPDATE marketing = VALUES(marketing), analytics = VALUES(analytics),
                                        profile_sharing = VALUES(profile_sharing), version = VALUES(version),
                                        updated_at = CURRENT_TIMESTAMP'
            : 'INSERT INTO privacy_consent (user_id, marketing, analytics, profile_sharing, essential, version, updated_at)
               VALUES (:uid, :m, :a, :p, 1, :v, datetime(\'now\'))
               ON CONFLICT(user_id) DO UPDATE SET
                                            marketing = excluded.marketing,
                                            analytics = excluded.analytics,
                                            profile_sharing = excluded.profile_sharing,
                                            version = excluded.version,
                                            updated_at = datetime(\'now\')';
        $stmt = $pdo->prepare($sql);
        $stmt->execute([
            ':uid' => (int) $actor['id'],
            ':m' => $marketing ? 1 : 0,
            ':a' => $analytics ? 1 : 0,
            ':p' => $profileSharing ? 1 : 0,
            ':v' => $version,
        ]);

        AuditLogger::record($actor, 'privacy.consent.update', 'privacy_consent', (string) $actor['id'], [
            'marketing' => $marketing,
            'analytics' => $analytics,
            'profileSharing' => $profileSharing,
            'version' => $version,
        ]);
        Http::json(['ok' => true]);
    }

    /** GET /api/admin/privacy/access-audit — sensitive-data access audit log */
    public function accessAudit(): never
    {
        RoleMiddleware::requireCan('privacy.access_audit');
        $pdo = Database::pdo();
        $rows = $pdo->query(
            'SELECT paa.id, paa.actor_user_id, a.name AS actor_name, paa.target_user_id,
                    t.name AS target_name, paa.domain, paa.action, paa.record_type, paa.record_id,
                    paa.ip_hash, paa.request_id, paa.created_at
             FROM privacy_access_audit paa
             JOIN users a ON a.id = paa.actor_user_id
             LEFT JOIN users t ON t.id = paa.target_user_id
             ORDER BY paa.created_at DESC
             LIMIT 200'
        )->fetchAll();
        $items = [];
        foreach ($rows as $r) {
            $items[] = [
                'id' => (int) $r['id'],
                'actorUserId' => (int) $r['actor_user_id'],
                'actorName' => (string) $r['actor_name'],
                'targetUserId' => $r['target_user_id'] !== null ? (int) $r['target_user_id'] : null,
                'targetName' => $r['target_name'] !== null ? (string) $r['target_name'] : null,
                'domain' => (string) $r['domain'],
                'action' => (string) $r['action'],
                'recordType' => $r['record_type'] !== null ? (string) $r['record_type'] : null,
                'recordId' => $r['record_id'] !== null ? (string) $r['record_id'] : null,
                'ipHash' => (string) $r['ip_hash'],
                'requestId' => $r['request_id'] !== null ? (string) $r['request_id'] : null,
                'createdAt' => (string) $r['created_at'],
            ];
        }
        Http::json(['ok' => true, 'accessAudit' => $items]);
    }

    /**
     * Internal helper: record a sensitive-data access audit entry.
     * Called by other controllers when accessing PII/sensitive records.
     *
     * @param array<string, mixed> $actor
     */
    public static function recordAccess(
        array $actor,
        string $domain,
        string $action,
        ?int $targetUserId,
        ?string $recordType,
        ?string $recordId,
        ?string $requestId = null
    ): void {
        try {
            $pdo = Database::pdo();
            $stmt = $pdo->prepare(
                'INSERT INTO privacy_access_audit (actor_user_id, target_user_id, domain, action, record_type, record_id, ip_hash, request_id)
                 VALUES (:uid, :tuid, :domain, :action, :rtype, :rid, :iph, :reqid)'
            );
            $stmt->execute([
                ':uid' => (int) ($actor['id'] ?? 0),
                ':tuid' => $targetUserId,
                ':domain' => $domain,
                ':action' => $action,
                ':rtype' => $recordType,
                ':rid' => $recordId,
                ':iph' => hash('sha256', \App\Support\Http::clientIp()),
                ':reqid' => $requestId,
            ]);
        } catch (\Throwable $e) {
            // Table may not exist yet; fail silently to not break the caller.
            \App\Support\RequestLogger::log([], true, $e->getMessage());
        }
    }
}
