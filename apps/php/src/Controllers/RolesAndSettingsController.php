<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Config\Env;
use App\Middleware\RoleMiddleware;
use App\Support\AuditLogger;
use App\Support\Http;
use App\Support\NotesRepository;

/**
 * Custom Role Builder (`role_permissions`), Appearance/Feature Flags & Settings (`site_settings`),
 * and Tools & Backup export/health check.
 */
final class RolesAndSettingsController
{
    private const ALLOWED_SETTINGS = [
        'site_title',
        'maintenance_mode',
        'countdown_banner_enabled',
        'countdown_banner_text',
        'guest_access_enabled',
        'default_cbt_tier',
        'default_cbt_count',
        'invite_base_url',
    ];

    /**
     * GET /api/admin/roles
     */
    public function listRoles(): never
    {
        RoleMiddleware::requireAnyCapability(['manage_users', 'manage_options']);
        Http::json([
            'ok' => true,
            'allCapabilities' => RoleMiddleware::ALL_CAPABILITIES,
            'roles' => array_values(RoleMiddleware::loadRoles()),
        ]);
    }

    /**
     * POST /api/admin/roles/save
     * Creates a new custom role, clones an existing role, or updates capabilities.
     * Body: { roleKey, displayName, description?, capabilities: [], cloneFrom? }
     */
    public function saveRole(): never
    {
        $actor = RoleMiddleware::requireSuperAdmin();
        $body = Http::jsonBody();

        $roleKey = strtolower(preg_replace('/[^a-z0-9_]/', '_', trim((string) ($body['roleKey'] ?? ''))) ?? '');
        $roleKey = trim($roleKey, '_');
        $displayName = substr(trim((string) ($body['displayName'] ?? '')), 0, 80);
        $description = substr(trim((string) ($body['description'] ?? '')), 0, 255);
        $cloneFrom = strtolower(trim((string) ($body['cloneFrom'] ?? '')));

        if (strlen($roleKey) < 2 || strlen($roleKey) > 48) {
            Http::error('Role key must be 2-48 lowercase letters, numbers, or underscores.', 422);
        }
        if ($displayName === '') {
            $displayName = ucwords(str_replace('_', ' ', $roleKey));
        }

        if ($cloneFrom !== '') {
            $caps = RoleMiddleware::capabilitiesFor($cloneFrom);
        } else {
            $rawCaps = is_array($body['capabilities'] ?? null) ? $body['capabilities'] : [];
            $caps = array_values(array_intersect(RoleMiddleware::ALL_CAPABILITIES, $rawCaps));
        }

        // Never lock out super_admin from platform ownership
        if ($roleKey === 'super_admin') {
            $caps = RoleMiddleware::ALL_CAPABILITIES;
        }

        $pdo = Database::pdo();
        $capsJson = json_encode($caps, JSON_UNESCAPED_SLASHES);

        $sql = Database::driver() === 'mysql'
            ? 'INSERT INTO role_permissions (role_key, display_name, description, capabilities_json, is_system)
               VALUES (:k, :n, :d, :c, 0)
               ON DUPLICATE KEY UPDATE display_name = VALUES(display_name), description = VALUES(description), capabilities_json = VALUES(capabilities_json)'
            : 'INSERT INTO role_permissions (role_key, display_name, description, capabilities_json, is_system, updated_at)
               VALUES (:k, :n, :d, :c, 0, datetime(\'now\'))
               ON CONFLICT(role_key) DO UPDATE SET display_name = excluded.display_name, description = excluded.description, capabilities_json = excluded.capabilities_json, updated_at = datetime(\'now\')';

        $stmt = $pdo->prepare($sql);
        $stmt->execute([
            ':k' => $roleKey,
            ':n' => $displayName,
            ':d' => $description,
            ':c' => $capsJson,
        ]);

        AuditLogger::record($actor, 'role.save', 'role', $roleKey, ['capabilities' => $caps, 'cloneFrom' => $cloneFrom]);
        Http::json(['ok' => true, 'roleKey' => $roleKey, 'capabilities' => $caps]);
    }

    /**
     * POST /api/admin/roles/delete  { roleKey }
     */
    public function deleteRole(): never
    {
        $actor = RoleMiddleware::requireSuperAdmin();
        $body = Http::jsonBody();
        $roleKey = strtolower(trim((string) ($body['roleKey'] ?? '')));

        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT is_system FROM role_permissions WHERE role_key = :k LIMIT 1');
        $stmt->execute([':k' => $roleKey]);
        $row = $stmt->fetch();

        if (!is_array($row)) {
            Http::error('Role not found.', 404);
        }
        if ((int) $row['is_system'] === 1) {
            Http::error('Built-in system roles cannot be deleted.', 409);
        }

        // Safely move any assigned users back to `student`
        $reassign = $pdo->prepare('UPDATE users SET role = :student WHERE role = :old');
        $reassign->execute([':student' => 'student', ':old' => $roleKey]);
        $reassigned = $reassign->rowCount();

        $del = $pdo->prepare('DELETE FROM role_permissions WHERE role_key = :k');
        $del->execute([':k' => $roleKey]);

        AuditLogger::record($actor, 'role.delete', 'role', $roleKey, ['reassignedUsers' => $reassigned]);
        Http::json(['ok' => true, 'roleKey' => $roleKey, 'reassignedUsers' => $reassigned]);
    }

    /**
     * GET /api/admin/settings
     */
    public function getSettings(): never
    {
        RoleMiddleware::requireCapability('manage_options');
        $rows = Database::pdo()->query('SELECT setting_key, setting_value FROM site_settings')->fetchAll();
        $map = [];
        foreach ($rows as $r) {
            $map[(string) $r['setting_key']] = (string) $r['setting_value'];
        }
        Http::json(['ok' => true, 'settings' => $map]);
    }

    /**
     * POST /api/admin/settings  { settings: { key: value } }
     */
    public function saveSettings(): never
    {
        $actor = RoleMiddleware::requireCapability('manage_options');
        $body = Http::jsonBody();
        $incoming = is_array($body['settings'] ?? null) ? $body['settings'] : $body;

        $pdo = Database::pdo();
        $sql = Database::driver() === 'mysql'
            ? 'INSERT INTO site_settings (setting_key, setting_value, updated_by)
               VALUES (:k, :v, :uid)
               ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)'
            : 'INSERT INTO site_settings (setting_key, setting_value, updated_by, updated_at)
               VALUES (:k, :v, :uid, datetime(\'now\'))
               ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_by = excluded.updated_by, updated_at = datetime(\'now\')';

        $stmt = $pdo->prepare($sql);
        $saved = [];
        foreach ($incoming as $k => $v) {
            if (!is_string($k) || !in_array($k, self::ALLOWED_SETTINGS, true)) {
                continue;
            }
            $val = substr(trim(is_bool($v) ? ($v ? '1' : '0') : (string) $v), 0, 500);
            $stmt->execute([':k' => $k, ':v' => $val, ':uid' => (int) $actor['id']]);
            $saved[$k] = $val;
        }

        AuditLogger::record($actor, 'settings.update', 'settings', 'site', $saved);
        Http::json(['ok' => true, 'saved' => $saved]);
    }

    /**
     * GET /api/admin/tools/health
     */
    public function healthCheck(): never
    {
        RoleMiddleware::requireAnyCapability(['manage_options', 'view_analytics']);
        $notes = new NotesRepository();
        $files = [
            'subjects_index.json',
            'topic_taxonomy.json',
            'bseb_2027_notices.json',
            'jee_official_feed.json',
            'neet_official_feed.json',
            'official_ebooks.json',
            'model_papers/index.json',
        ];
        $status = [];
        foreach ($files as $f) {
            $data = $notes->readSafeJson($f);
            $status[] = ['file' => $f, 'present' => $data !== null];
        }

        $sqlitePath = Env::resolvePath(Env::get('DB_SQLITE_PATH', 'database/abhyasos.sqlite'));
        Http::json([
            'ok' => true,
            'phpVersion' => PHP_VERSION,
            'dbDriver' => Database::driver(),
            'sqliteSizeBytes' => is_file($sqlitePath) ? (filesize($sqlitePath) ?: 0) : 0,
            'dataFiles' => $status,
        ]);
    }

    /**
     * GET /api/admin/tools/export (Super Admin only — downloads safe JSON backup without password hashes)
     */
    public function exportBackup(): never
    {
        $actor = RoleMiddleware::requireSuperAdmin();
        $pdo = Database::pdo();

        $tables = [
            'users' => 'SELECT id, name, email, role, is_banned, ban_reason, student_class, board, medium, created_at FROM users',
            'role_permissions' => 'SELECT * FROM role_permissions',
            'site_settings' => 'SELECT * FROM site_settings',
            'teams' => 'SELECT * FROM teams',
            'content_reports' => 'SELECT * FROM content_reports',
            'admin_audit_logs' => 'SELECT * FROM admin_audit_logs ORDER BY id DESC LIMIT 500',
        ];

        $backup = ['exportedAt' => gmdate('c'), 'driver' => Database::driver(), 'tables' => []];
        foreach ($tables as $name => $sql) {
            $backup['tables'][$name] = $pdo->query($sql)->fetchAll();
        }

        AuditLogger::record($actor, 'tools.export_backup', 'database', Database::driver(), []);

        $json = json_encode($backup, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}';
        Http::securityHeaders(false);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        header('Content-Disposition: attachment; filename="abhyasos-backup-' . gmdate('Ymd-His') . '.json"');
        echo $json;
        exit;
    }
}
