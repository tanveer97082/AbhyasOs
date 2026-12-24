<?php
declare(strict_types=1);

namespace App\Support;

use App\Config\Database;

/**
 * Persists immutable admin/moderation action logs into `admin_audit_logs`.
 */
final class AuditLogger
{
    /**
     * @param array<string, mixed> $actor
     * @param array<string, mixed> $details
     */
    public static function record(
        array $actor,
        string $action,
        string $targetType,
        string $targetId,
        array $details = []
    ): void {
        $stmt = Database::pdo()->prepare(
            'INSERT INTO admin_audit_logs (actor_user_id, actor_role, action, target_type, target_id, details_json, ip_hash)
             VALUES (:uid, :role, :action, :ttype, :tid, :details, :iph)'
        );
        $encoded = json_encode($details, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $stmt->execute([
            ':uid' => (int) ($actor['id'] ?? 0),
            ':role' => substr((string) ($actor['role'] ?? 'unknown'), 0, 32),
            ':action' => substr($action, 0, 80),
            ':ttype' => substr($targetType, 0, 48),
            ':tid' => substr($targetId, 0, 160),
            ':details' => $encoded !== false ? $encoded : '{}',
            ':iph' => hash('sha256', Http::clientIp()),
        ]);
    }
}
