<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Middleware\RoleMiddleware;
use App\Support\AuditLogger;
use App\Support\Http;

/**
 * Phase 9.4 — Secrets and incident readiness.
 *
 * Secret rotation, secure headers/cookie settings, incident checklist,
 * credential revocation, and evidence-preserving audit retention.
 * All endpoints are server-side authorized; client-supplied role/capability is never trusted.
 */
final class SecuritySettingsController
{
    /** GET /api/admin/security/secrets — secret rotation registry */
    public function secrets(): never
    {
        RoleMiddleware::requireCan('security.secrets');
        $pdo = Database::pdo();
        $rows = $pdo->query(
            'SELECT id, secret_name, current_version, previous_version, last_rotated_at,
                    next_due_at, rotated_by, notes, created_at, updated_at
             FROM secret_rotation
             ORDER BY secret_name ASC'
        )->fetchAll();
        $items = [];
        foreach ($rows as $r) {
            $items[] = [
                'id' => (int) $r['id'],
                'secretName' => (string) $r['secret_name'],
                'currentVersion' => (int) $r['current_version'],
                'previousVersion' => $r['previous_version'] !== null ? (int) $r['previous_version'] : null,
                'lastRotatedAt' => $r['last_rotated_at'] !== null ? (string) $r['last_rotated_at'] : null,
                'nextDueAt' => $r['next_due_at'] !== null ? (string) $r['next_due_at'] : null,
                'rotatedBy' => $r['rotated_by'] !== null ? (int) $r['rotated_by'] : null,
                'notes' => $r['notes'] !== null ? (string) $r['notes'] : null,
                'createdAt' => (string) $r['created_at'],
                'updatedAt' => (string) $r['updated_at'],
            ];
        }
        Http::json(['ok' => true, 'secrets' => $items]);
    }

    /**
     * POST /api/admin/security/secrets — rotate or register a secret (super_admin only).
     * Body: { secretName, notes?, rotateNow?: true }
     */
    public function rotateSecret(): never
    {
        $actor = RoleMiddleware::requireCan('security.secrets');
        RoleMiddleware::requireReauth();
        $body = Http::jsonBody();

        $secretName = strtolower(trim((string) ($body['secretName'] ?? '')));
        $notes = substr(trim((string) ($body['notes'] ?? '')), 0, 500);
        $rotateNow = (bool) ($body['rotateNow'] ?? false);

        if ($secretName === '') {
            Http::error('secretName is required.', 422);
        }

        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            $exists = $pdo->prepare('SELECT id, current_version FROM secret_rotation WHERE secret_name = :name LIMIT 1');
            $exists->execute([':name' => $secretName]);
            $row = $exists->fetch();

            $now = Database::driver() === 'mysql' ? 'CURRENT_TIMESTAMP' : 'datetime(\'now\')';
            $nextDue = Database::driver() === 'mysql' ? "DATE_ADD($now, INTERVAL 90 DAY)" : "datetime($now, '+90 days')";

            if (is_array($row)) {
                $newVersion = (int) $row['current_version'] + 1;
                if ($rotateNow) {
                    $stmt = $pdo->prepare(
                        'UPDATE secret_rotation SET previous_version = current_version, current_version = :ver,
                         last_rotated_at = ' . $now . ', next_due_at = ' . $nextDue . ',
                         rotated_by = :actor, notes = :notes, updated_at = ' . $now .
                         ' WHERE secret_name = :name'
                    );
                    $stmt->execute([
                        ':ver' => $newVersion,
                        ':actor' => (int) $actor['id'],
                        ':notes' => $notes === '' ? null : $notes,
                        ':name' => $secretName,
                    ]);
                } else {
                    $stmt = $pdo->prepare(
                        'UPDATE secret_rotation SET next_due_at = ' . $nextDue . ',
                         rotated_by = :actor, notes = :notes, updated_at = ' . $now .
                         ' WHERE secret_name = :name'
                    );
                    $stmt->execute([
                        ':actor' => (int) $actor['id'],
                        ':notes' => $notes === '' ? null : $notes,
                        ':name' => $secretName,
                    ]);
                }
            } else {
                $stmt = Database::driver() === 'mysql'
                    ? $pdo->prepare(
                        'INSERT INTO secret_rotation (secret_name, current_version, next_due_at, rotated_by, notes, created_at, updated_at)
                         VALUES (:name, 1, ' . $nextDue . ', :actor, :notes, ' . $now . ', ' . $now . ')'
                    )
                    : $pdo->prepare(
                        'INSERT INTO secret_rotation (secret_name, current_version, next_due_at, rotated_by, notes, created_at, updated_at)
                         VALUES (:name, 1, ' . $nextDue . ', :actor, :notes, ' . $now . ', ' . $now . ')'
                    );
                $stmt->execute([
                    ':name' => $secretName,
                    ':actor' => (int) $actor['id'],
                    ':notes' => $notes === '' ? null : $notes,
                ]);
            }

            $pdo->commit();

            AuditLogger::record($actor, 'security.secret.rotate', 'secret_rotation', $secretName, [
                'rotateNow' => $rotateNow,
                'notes' => $notes,
            ]);
            Http::json(['ok' => true]);
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    /** GET /api/admin/security/headers — secure headers/cookie settings */
    public function headers(): never
    {
        RoleMiddleware::requireCan('security.headers');
        $pdo = Database::pdo();
        $rows = $pdo->query(
            'SELECT setting_key, setting_value, is_enabled, updated_by, updated_at
             FROM security_headers_config
             ORDER BY setting_key ASC'
        )->fetchAll();
        $items = [];
        foreach ($rows as $r) {
            $items[] = [
                'key' => (string) $r['setting_key'],
                'value' => (string) $r['setting_value'],
                'enabled' => (int) $r['is_enabled'] === 1,
                'updatedBy' => $r['updated_by'] !== null ? (int) $r['updated_by'] : null,
                'updatedAt' => (string) $r['updated_at'],
            ];
        }
        Http::json(['ok' => true, 'headers' => $items]);
    }

    /**
     * POST /api/admin/security/headers — upsert a security header/cookie setting.
     * Body: { settingKey, settingValue, isEnabled? }
     */
    public function saveHeader(): never
    {
        $actor = RoleMiddleware::requireCan('security.headers');
        RoleMiddleware::requireReauth();
        $body = Http::jsonBody();

        $key = strtolower(trim((string) ($body['settingKey'] ?? '')));
        $value = trim((string) ($body['settingValue'] ?? ''));
        $enabled = (bool) ($body['isEnabled'] ?? true);

        if ($key === '' || $value === '') {
            Http::error('settingKey and settingValue are required.', 422);
        }

        $pdo = Database::pdo();
        $sql = Database::driver() === 'mysql'
            ? 'INSERT INTO security_headers_config (setting_key, setting_value, is_enabled, updated_by, updated_at)
               VALUES (:k, :v, :e, :uid, CURRENT_TIMESTAMP)
               ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), is_enabled = VALUES(is_enabled),
                                        updated_by = VALUES(updated_by), updated_at = CURRENT_TIMESTAMP'
            : 'INSERT INTO security_headers_config (setting_key, setting_value, is_enabled, updated_by, updated_at)
               VALUES (:k, :v, :e, :uid, datetime(\'now\'))
               ON CONFLICT(setting_key) DO UPDATE SET
                                            setting_value = excluded.setting_value,
                                            is_enabled = excluded.is_enabled,
                                            updated_by = excluded.updated_by,
                                            updated_at = datetime(\'now\')';
        $stmt = $pdo->prepare($sql);
        $stmt->execute([
            ':k' => $key,
            ':v' => $value,
            ':e' => $enabled ? 1 : 0,
            ':uid' => (int) $actor['id'],
        ]);

        AuditLogger::record($actor, 'security.header.save', 'security_headers_config', $key, [
            'value' => $value,
            'enabled' => $enabled,
        ]);
        Http::json(['ok' => true]);
    }

    /** GET /api/admin/security/incidents — incident records */
    public function incidents(): never
    {
        RoleMiddleware::requireCan('security.incidents');
        $pdo = Database::pdo();
        $rows = $pdo->query(
            'SELECT id, title, severity, status, description, reported_by, r.name AS reporter_name,
                    reported_at, resolved_at, resolution_note
             FROM security_incidents
             JOIN users r ON r.id = reported_by
             ORDER BY reported_at DESC'
        )->fetchAll();
        $items = [];
        foreach ($rows as $r) {
            $items[] = [
                'id' => (int) $r['id'],
                'title' => (string) $r['title'],
                'severity' => (string) $r['severity'],
                'status' => (string) $r['status'],
                'description' => $r['description'] !== null ? (string) $r['description'] : null,
                'reportedBy' => (int) $r['reported_by'],
                'reportedByName' => (string) $r['reporter_name'],
                'reportedAt' => (string) $r['reported_at'],
                'resolvedAt' => $r['resolved_at'] !== null ? (string) $r['resolved_at'] : null,
                'resolutionNote' => $r['resolution_note'] !== null ? (string) $r['resolution_note'] : null,
            ];
        }
        Http::json(['ok' => true, 'incidents' => $items]);
    }

    /**
     * POST /api/admin/security/incidents — create or update an incident record.
     * Body: { title, severity?, description?, status?, resolutionNote?, id? }
     */
    public function saveIncident(): never
    {
        $actor = RoleMiddleware::requireCan('security.incidents');
        RoleMiddleware::requireReauth();
        $body = Http::jsonBody();

        $id = isset($body['id']) ? (int) ($body['id'] ?? 0) : 0;
        $title = substr(trim((string) ($body['title'] ?? '')), 0, 200);
        $severity = strtolower(trim((string) ($body['severity'] ?? 'medium')));
        $description = isset($body['description']) ? (string) ($body['description'] ?? '') : null;
        $status = strtolower(trim((string) ($body['status'] ?? 'open')));
        $resolutionNote = isset($body['resolutionNote']) ? substr(trim((string) ($body['resolutionNote'] ?? '')), 0, 1000) : null;

        if ($title === '') {
            Http::error('title is required.', 422);
        }
        if (!in_array($severity, ['low', 'medium', 'high', 'critical'], true)) {
            Http::error('Invalid severity.', 422);
        }
        if (!in_array($status, ['open', 'investigating', 'contained', 'resolved', 'closed'], true)) {
            Http::error('Invalid status.', 422);
        }

        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            $now = Database::driver() === 'mysql' ? 'CURRENT_TIMESTAMP' : 'datetime(\'now\')';

            if ($id > 0) {
                $exists = $pdo->prepare('SELECT id FROM security_incidents WHERE id = :id LIMIT 1');
                $exists->execute([':id' => $id]);
                if ($exists->fetchColumn() === false) {
                    $pdo->rollBack();
                    Http::error('Incident not found.', 404);
                }
                $resolvedAt = ($status === 'resolved' || $status === 'closed') ? $now : 'NULL';
                $resolvedAtSql = ($status === 'resolved' || $status === 'closed') ? $now : 'resolved_at';
                $stmt = $pdo->prepare(
                    'UPDATE security_incidents SET title = :t, severity = :s, description = :d,
                     status = :st, resolution_note = :note, resolved_at = CASE WHEN :st IN (\'resolved\',\'closed\') THEN ' . $now . ' ELSE resolved_at END
                     WHERE id = :id'
                );
                $stmt->execute([
                    ':t' => $title,
                    ':s' => $severity,
                    ':d' => $description,
                    ':st' => $status,
                    ':note' => $resolutionNote,
                    ':id' => $id,
                ]);
            } else {
                $stmt = Database::driver() === 'mysql'
                    ? $pdo->prepare(
                        'INSERT INTO security_incidents (title, severity, description, status, reported_by, reported_at)
                         VALUES (:t, :s, :d, :st, :actor, ' . $now . ')'
                    )
                    : $pdo->prepare(
                        'INSERT INTO security_incidents (title, severity, description, status, reported_by, reported_at)
                         VALUES (:t, :s, :d, :st, :actor, ' . $now . ')'
                    );
                $stmt->execute([
                    ':t' => $title,
                    ':s' => $severity,
                    ':d' => $description,
                    ':st' => $status,
                    ':actor' => (int) $actor['id'],
                ]);
                $id = (int) $pdo->lastInsertId();
            }

            $pdo->commit();

            AuditLogger::record($actor, 'security.incident.save', 'security_incidents', (string) $id, [
                'title' => $title,
                'severity' => $severity,
                'status' => $status,
            ]);
            Http::json(['ok' => true, 'id' => $id]);
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    /**
     * POST /api/admin/security/credential-revoke — revoke credentials for a user (super_admin only).
     * Body: { userId, credentialType, reason?, scope? }
     */
    public function revokeCredential(): never
    {
        $actor = RoleMiddleware::requireCan('security.credential-revoke');
        RoleMiddleware::requireReauth();
        $body = Http::jsonBody();

        $userId = (int) ($body['userId'] ?? 0);
        $type = strtolower(trim((string) ($body['credentialType'] ?? '')));
        $reason = substr(trim((string) ($body['reason'] ?? '')), 0, 255);
        $scope = isset($body['scope']) ? trim((string) ($body['scope'] ?? '')) : null;

        if ($userId <= 0) {
            Http::error('Invalid user id.', 422);
        }
        if ($type === '') {
            Http::error('credentialType is required.', 422);
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            'INSERT INTO credential_revocation (user_id, credential_type, revoked_by, reason, scope, revoked_at)
             VALUES (:uid, :type, :actor, :reason, :scope, CURRENT_TIMESTAMP)'
        );
        $stmt->execute([
            ':uid' => $userId,
            ':type' => $type,
            ':actor' => (int) $actor['id'],
            ':reason' => $reason === '' ? null : $reason,
            ':scope' => $scope,
        ]);

        AuditLogger::record($actor, 'security.credential.revoke', 'credential_revocation', (string) $userId, [
            'credentialType' => $type,
            'reason' => $reason,
            'scope' => $scope,
        ]);
        Http::json(['ok' => true]);
    }

    /** GET /api/admin/security/audit-retention — audit retention policies */
    public function auditRetention(): never
    {
        RoleMiddleware::requireCan('security.audit-retention');
        $pdo = Database::pdo();
        $rows = $pdo->query(
            'SELECT log_type, retention_days, archive_before_delete, last_purged_at, updated_by, updated_at
             FROM audit_retention_policy
             ORDER BY log_type ASC'
        )->fetchAll();
        $items = [];
        foreach ($rows as $r) {
            $items[] = [
                'logType' => (string) $r['log_type'],
                'retentionDays' => (int) $r['retention_days'],
                'archiveBeforeDelete' => (int) $r['archive_before_delete'] === 1,
                'lastPurgedAt' => $r['last_purged_at'] !== null ? (string) $r['last_purged_at'] : null,
                'updatedBy' => $r['updated_by'] !== null ? (int) $r['updated_by'] : null,
                'updatedAt' => (string) $r['updated_at'],
            ];
        }
        Http::json(['ok' => true, 'policies' => $items]);
    }

    /**
     * POST /api/admin/security/audit-retention — upsert a retention policy (super_admin only).
     * Body: { logType, retentionDays, archiveBeforeDelete? }
     */
    public function saveAuditRetention(): never
    {
        $actor = RoleMiddleware::requireCan('security.audit-retention');
        RoleMiddleware::requireReauth();
        $body = Http::jsonBody();

        $logType = strtolower(trim((string) ($body['logType'] ?? '')));
        $retentionDays = (int) ($body['retentionDays'] ?? 0);
        $archive = (bool) ($body['archiveBeforeDelete'] ?? true);

        if ($logType === '' || $retentionDays <= 0) {
            Http::error('logType and positive retentionDays are required.', 422);
        }

        $pdo = Database::pdo();
        $sql = Database::driver() === 'mysql'
            ? 'INSERT INTO audit_retention_policy (log_type, retention_days, archive_before_delete, updated_by, updated_at)
               VALUES (:t, :d, :a, :uid, CURRENT_TIMESTAMP)
               ON DUPLICATE KEY UPDATE retention_days = VALUES(retention_days),
                                        archive_before_delete = VALUES(archive_before_delete),
                                        updated_by = VALUES(updated_by), updated_at = CURRENT_TIMESTAMP'
            : 'INSERT INTO audit_retention_policy (log_type, retention_days, archive_before_delete, updated_by, updated_at)
               VALUES (:t, :d, :a, :uid, datetime(\'now\'))
               ON CONFLICT(log_type) DO UPDATE SET
                                            retention_days = excluded.retention_days,
                                            archive_before_delete = excluded.archive_before_delete,
                                            updated_by = excluded.updated_by,
                                            updated_at = datetime(\'now\')';
        $stmt = $pdo->prepare($sql);
        $stmt->execute([
            ':t' => $logType,
            ':d' => $retentionDays,
            ':a' => $archive ? 1 : 0,
            ':uid' => (int) $actor['id'],
        ]);

        AuditLogger::record($actor, 'security.audit.retention.save', 'audit_retention_policy', $logType, [
            'retentionDays' => $retentionDays,
            'archiveBeforeDelete' => $archive,
        ]);
        Http::json(['ok' => true]);
    }
}
