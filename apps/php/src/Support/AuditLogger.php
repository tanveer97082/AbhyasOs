<?php
declare(strict_types=1);

namespace App\Support;

use App\Config\Database;

/**
 * Persists immutable admin/moderation action logs into `admin_audit_logs`.
 *
 * Centralized audit service for all privileged PHP admin mutation paths.
 * Every entry records: typed PHP actor user id (never inferred identity),
 * action, target type/id, timestamp (created_at), IP hash, optional request id,
 * and a safe before/after summary with sensitive keys redacted.
 */
final class AuditLogger
{
    /** Keys whose values must never be stored in plaintext in the audit trail. */
    public const SENSITIVE_KEYS = [
        'password', 'passwd', 'pwd', 'secret', 'token', 'apikey', 'api_key',
        'access_token', 'refresh_token', 'private_key', 'secret_key',
        'session', 'cookie', 'authorization', 'cvv', 'credit_card', 'creditcard',
    ];

    /**
     * @param array<string, mixed> $data
     * @return array<string, mixed>
     */
    public static function redactArrayPublic(array $data): array
    {
        return self::redactArray($data);
    }

    public static function redactStringPublic(string $value): string
    {
        return self::redactString($value);
    }

    /**
     * @param array<string, mixed> $actor       Typed PHP actor from AuthMiddleware/RoleMiddleware (id, role, …)
     * @param array<string, mixed> $details     Operational context (non-sensitive)
     * @param string|null          $before      Safe before-state summary (redacted internally)
     * @param string|null          $after       Safe after-state summary (redacted internally)
     * @param string|null          $requestId   Optional server-generated request id; auto-generated when omitted
     */
    public static function record(
        array $actor,
        string $action,
        string $targetType,
        string $targetId,
        array $details = [],
        ?string $before = null,
        ?string $after = null,
        ?string $requestId = null
    ): void {
        $payload = self::redactArray($details);
        if ($before !== null) {
            $payload['before'] = self::redactString($before);
        }
        if ($after !== null) {
            $payload['after'] = self::redactString($after);
        }
        if ($requestId === null) {
            $requestId = Http::uuidV4();
        }
        $payload['request_id'] = $requestId;

        $stmt = Database::pdo()->prepare(
            'INSERT INTO admin_audit_logs (actor_user_id, actor_role, action, target_type, target_id, details_json, ip_hash, request_id)
             VALUES (:uid, :role, :action, :ttype, :tid, :details, :iph, :rid)'
        );
        $encoded = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $stmt->execute([
            ':uid' => (int) ($actor['id'] ?? 0),
            ':role' => substr((string) ($actor['role'] ?? 'unknown'), 0, 32),
            ':action' => substr($action, 0, 80),
            ':ttype' => substr($targetType, 0, 48),
            ':tid' => substr($targetId, 0, 160),
            ':details' => $encoded !== false ? $encoded : '{}',
            ':iph' => hash('sha256', Http::clientIp()),
            ':rid' => substr($requestId, 0, 128),
        ]);
    }

    /**
     * Phase 0.5 — record using the ONE shared audit envelope (AdminContract::auditEventSchema).
     * Accepts a SharedAuth actor (`_user` row + typed actorId). Requires a resolved
     * PHP user id (php actor or Firebase actor with a verified account link); an
     * unlinked Firebase actor has no SQL row to attach to (FK) and is not recorded here.
     *
     * @param array<string, mixed> $actor SharedAuth actor array
     * @param array<string, mixed> $details
     */
    public static function recordShared(
        array $actor,
        string $action,
        string $targetType,
        string $targetId,
        array $details = [],
        ?string $before = null,
        ?string $after = null,
        string $source = 'shared'
    ): void {
        $user = is_array($actor['_user'] ?? null) ? $actor['_user'] : [];
        $phpUserId = (int) ($actor['phpUserId'] ?? ($user['id'] ?? 0));
        if ($phpUserId <= 0) {
            return; // unlinked firebase actor: no FK-valid SQL row (documented in AdminContract)
        }
        $envelope = self::envelope($actor, $action, $targetType, $targetId, $source);
        $payload = self::redactArray(array_merge($envelope, $details));
        if ($before !== null) {
            $payload['before'] = self::redactString($before);
        }
        if ($after !== null) {
            $payload['after'] = self::redactString($after);
        }
        $requestId = (string) ($envelope['requestId'] ?? Http::uuidV4());
        $payload['request_id'] = $requestId;
        $encoded = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        try {
            $stmt = Database::pdo()->prepare(
                'INSERT INTO admin_audit_logs (actor_user_id, actor_role, actor_type, source, action, target_type, target_id, details_json, ip_hash, request_id)
                 VALUES (:uid, :role, :atype, :src, :action, :ttype, :tid, :details, :iph, :rid)'
            );
            $stmt->execute([
                ':uid' => $phpUserId,
                ':role' => substr((string) ($actor['role'] ?? ($user['role'] ?? 'unknown')), 0, 32),
                ':atype' => substr((string) ($actor['actorType'] ?? 'php_user'), 0, 32),
                ':src' => substr($source, 0, 32),
                ':action' => substr($action, 0, 80),
                ':ttype' => substr($targetType, 0, 48),
                ':tid' => substr($targetId, 0, 160),
                ':details' => $encoded !== false ? $encoded : '{}',
                ':iph' => hash('sha256', Http::clientIp()),
                ':rid' => substr($requestId, 0, 128),
            ]);
        } catch (\Throwable) {
            // Pre-migration DB without actor_type/source columns: legacy-shaped insert.
            self::record($user !== [] ? $user : ['id' => $phpUserId, 'role' => $actor['role'] ?? 'unknown'], $action, $targetType, $targetId, $payload, $before, $after, $requestId);
        }
    }

    /**
     * Build the shared envelope fields for an actor/action (also embedded in details_json).
     *
     * @param array<string, mixed> $actor
     * @return array<string, mixed>
     */
    public static function envelope(array $actor, string $action, string $targetType, string $targetId, string $source = 'shared'): array
    {
        return [
            'schemaVersion' => AdminContract::SCHEMA_VERSION,
            'source' => $source,
            'actorType' => (string) ($actor['actorType'] ?? 'php_user'),
            'actorId' => (string) ($actor['actorId'] ?? ('php_user:' . (int) ($actor['phpUserId'] ?? 0))),
            'actorRole' => (string) ($actor['role'] ?? 'unknown'),
            'action' => substr($action, 0, 80),
            'targetType' => substr($targetType, 0, 48),
            'targetId' => substr($targetId, 0, 160),
            'requestId' => Http::uuidV4(),
            'createdAt' => gmdate('Y-m-d\TH:i:s\Z'),
        ];
    }

    /**
     * Normalize a stored admin_audit_logs row into the shared envelope (0.5 read path).
     * Legacy rows (pre-envelope) get envelope defaults derived from their columns.
     *
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    public static function normalizeRow(array $row): array
    {
        $details = json_decode((string) ($row['details_json'] ?? ''), true);
        if (!is_array($details)) {
            $details = [];
        }
        $actorUserId = (int) ($row['actor_user_id'] ?? 0);
        return [
            'schemaVersion' => AdminContract::SCHEMA_VERSION,
            'source' => (string) ($row['source'] ?? ($details['source'] ?? 'php')),
            'actorType' => (string) ($row['actor_type'] ?? ($details['actorType'] ?? 'php_user')),
            'actorId' => (string) ($details['actorId'] ?? ('php_user:' . $actorUserId)),
            'actorUserId' => $actorUserId,
            'actorRole' => (string) ($row['actor_role'] ?? 'unknown'),
            'action' => (string) ($row['action'] ?? ''),
            'targetType' => (string) ($row['target_type'] ?? ''),
            'targetId' => (string) ($row['target_id'] ?? ''),
            'details' => $details,
            'requestId' => (string) ($row['request_id'] ?? ($details['request_id'] ?? '')),
            'createdAt' => isset($row['created_at']) ? gmdate('Y-m-d\TH:i:s\Z', strtotime((string) $row['created_at']) ?: time()) : '',
        ];
    }

    /**
     * Recursively redact sensitive keys in an array so tokens/passwords/secrets
     * never reach the audit trail.
     *
     * @param array<string, mixed> $data
     * @return array<string, mixed>
     */
    private static function redactArray(array $data): array
    {
        $result = [];
        foreach ($data as $k => $v) {
            $key = strtolower((string) $k);
            if (in_array($key, self::SENSITIVE_KEYS, true)) {
                $result[$k] = '[REDACTED]';
            } elseif (is_array($v)) {
                $result[$k] = self::redactArray($v);
            } else {
                $result[$k] = $v;
            }
        }
        return $result;
    }

    public static function redactString(string $value): string
    {
        $len = strlen($value);
        if ($len === 0) {
            return '';
        }
        if ($len <= 16) {
            return '[REDACTED]';
        }
        return substr($value, 0, 4) . '…[REDACTED]…' . substr($value, -4);
    }
}
