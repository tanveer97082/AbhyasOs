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
