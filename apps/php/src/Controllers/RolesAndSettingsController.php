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
        'countdown_banner_text_hi',
        'countdown_target_date',
        'guest_access_enabled',
        'default_cbt_tier',
        'default_cbt_count',
        'default_theme',
        'site_logo',
        'site_favicon',
        'default_language',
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

    /**
     * POST /api/admin/tools/import (Super Admin only — strict restore for settings, roles, teams, reports)
     */
    public function importBackup(): never
    {
        $actor = RoleMiddleware::requireSuperAdmin();
        $body = Http::jsonBody();
        $tables = $body['tables'] ?? null;
        if (!is_array($tables)) {
            Http::error('Invalid backup JSON: missing "tables" object.', 422);
        }

        $allowedTopTables = ['users', 'role_permissions', 'site_settings', 'teams', 'content_reports', 'admin_audit_logs'];
        $hasAnyValid = false;
        foreach (array_keys($tables) as $tbl) {
            if (!is_string($tbl) || !in_array($tbl, $allowedTopTables, true)) {
                Http::error('Backup contains unsupported table key: ' . (string) $tbl, 422);
            }
            if (!is_array($tables[$tbl])) {
                Http::error("Backup table '{$tbl}' must be an array.", 422);
            }
            $hasAnyValid = true;
        }
        if (!$hasAnyValid) {
            Http::error('Backup contains no importable tables.', 422);
        }

        $pdo = Database::pdo();
        $isMysql = Database::driver() === 'mysql';
        $counts = ['site_settings' => 0, 'role_permissions' => 0, 'teams' => 0, 'content_reports' => 0];

        $pdo->beginTransaction();
        try {
            if (isset($tables['site_settings']) && is_array($tables['site_settings'])) {
                $sql = $isMysql
                    ? 'INSERT INTO site_settings (setting_key, setting_value, updated_by)
                       VALUES (:k, :v, :uid)
                       ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)'
                    : 'INSERT INTO site_settings (setting_key, setting_value, updated_by, updated_at)
                       VALUES (:k, :v, :uid, datetime(\'now\'))
                       ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_by = excluded.updated_by, updated_at = datetime(\'now\')';
                $stmt = $pdo->prepare($sql);
                foreach ($tables['site_settings'] as $row) {
                    if (!is_array($row)) {
                        continue;
                    }
                    $k = (string) ($row['setting_key'] ?? '');
                    if (!in_array($k, self::ALLOWED_SETTINGS, true)) {
                        continue;
                    }
                    $v = substr(trim((string) ($row['setting_value'] ?? '')), 0, 500);
                    $stmt->execute([':k' => $k, ':v' => $v, ':uid' => (int) $actor['id']]);
                    $counts['site_settings']++;
                }
            }

            if (isset($tables['role_permissions']) && is_array($tables['role_permissions'])) {
                $sql = $isMysql
                    ? 'INSERT INTO role_permissions (role_key, display_name, description, capabilities_json, is_system)
                       VALUES (:k, :n, :d, :c, :sys)
                       ON DUPLICATE KEY UPDATE display_name = VALUES(display_name), description = VALUES(description), capabilities_json = VALUES(capabilities_json)'
                    : 'INSERT INTO role_permissions (role_key, display_name, description, capabilities_json, is_system, updated_at)
                       VALUES (:k, :n, :d, :c, :sys, datetime(\'now\'))
                       ON CONFLICT(role_key) DO UPDATE SET display_name = excluded.display_name, description = excluded.description, capabilities_json = excluded.capabilities_json, updated_at = datetime(\'now\')';
                $stmt = $pdo->prepare($sql);
                foreach ($tables['role_permissions'] as $row) {
                    if (!is_array($row)) {
                        continue;
                    }
                    $rk = RoleMiddleware::normalizeRole((string) ($row['role_key'] ?? ''));
                    if (strlen($rk) < 2 || $rk === 'super_admin') {
                        continue;
                    }
                    $rawCaps = is_string($row['capabilities_json'] ?? null)
                        ? json_decode((string) $row['capabilities_json'], true)
                        : ($row['capabilities'] ?? []);
                    $validCaps = is_array($rawCaps)
                        ? array_values(array_intersect(RoleMiddleware::ALL_CAPABILITIES, $rawCaps))
                        : [];
                    $stmt->execute([
                        ':k' => $rk,
                        ':n' => substr(trim((string) ($row['display_name'] ?? $rk)), 0, 80) ?: $rk,
                        ':d' => substr(trim((string) ($row['description'] ?? '')), 0, 255),
                        ':c' => json_encode($validCaps, JSON_UNESCAPED_SLASHES),
                        ':sys' => !empty($row['is_system']) ? 1 : 0,
                    ]);
                    $counts['role_permissions']++;
                }
            }

            if (isset($tables['teams']) && is_array($tables['teams'])) {
                $chk = $pdo->prepare('SELECT id FROM teams WHERE code = :code LIMIT 1');
                $ins = $pdo->prepare(
                    'INSERT INTO teams (code, name, class_id, subject_id, tier, owner_user_id, max_members)
                     VALUES (:code, :name, :cid, :sid, :tier, :owner, :maxm)'
                );
                $upd = $pdo->prepare(
                    'UPDATE teams SET name = :name, class_id = :cid, subject_id = :sid, tier = :tier, max_members = :maxm WHERE code = :code'
                );
                foreach ($tables['teams'] as $row) {
                    if (!is_array($row)) {
                        continue;
                    }
                    $code = strtoupper(preg_replace('/[^A-Z0-9]/', '', strtoupper((string) ($row['code'] ?? ''))) ?? '');
                    $name = substr(trim((string) ($row['name'] ?? '')), 0, 120);
                    if (strlen($code) < 4 || strlen($code) > 12 || $name === '') {
                        continue;
                    }
                    $cid = substr(strtolower(trim((string) ($row['class_id'] ?? 'class12'))), 0, 24);
                    $sid = substr(strtolower(trim((string) ($row['subject_id'] ?? 'physics'))), 0, 64);
                    $tier = in_array(strtolower((string) ($row['tier'] ?? 'board')), ['foundation', 'board', 'neet', 'jee'], true)
                        ? strtolower((string) $row['tier'])
                        : 'board';
                    $maxm = max(2, min(500, (int) ($row['max_members'] ?? 50)));
                    $chk->execute([':code' => $code]);
                    if ($chk->fetchColumn() !== false) {
                        $upd->execute([':name' => $name, ':cid' => $cid, ':sid' => $sid, ':tier' => $tier, ':maxm' => $maxm, ':code' => $code]);
                    } else {
                        $ins->execute([':code' => $code, ':name' => $name, ':cid' => $cid, ':sid' => $sid, ':tier' => $tier, ':owner' => (int) $actor['id'], ':maxm' => $maxm]);
                    }
                    $counts['teams']++;
                }
            }

            if (isset($tables['content_reports']) && is_array($tables['content_reports'])) {
                $chk = $pdo->prepare('SELECT id FROM content_reports WHERE id = :id LIMIT 1');
                $upd = $pdo->prepare('UPDATE content_reports SET status = :st, resolution_note = :note WHERE id = :id');
                $ins = $pdo->prepare(
                    'INSERT INTO content_reports (target_type, subject_id, chapter_id, item_ref, reason, message, status, resolution_note)
                     VALUES (:tt, :sid, :chid, :iref, :reason, :msg, :st, :note)'
                );
                foreach ($tables['content_reports'] as $row) {
                    if (!is_array($row)) {
                        continue;
                    }
                    $msg = substr(trim((string) ($row['message'] ?? '')), 0, 1000);
                    if ($msg === '') {
                        continue;
                    }
                    $st = in_array($row['status'] ?? '', ['pending', 'approved', 'rejected', 'resolved'], true)
                        ? (string) $row['status']
                        : 'pending';
                    $note = substr(trim((string) ($row['resolution_note'] ?? '')), 0, 500);
                    $rid = (int) ($row['id'] ?? 0);
                    if ($rid > 0) {
                        $chk->execute([':id' => $rid]);
                        if ($chk->fetchColumn() !== false) {
                            $upd->execute([':st' => $st, ':note' => $note, ':id' => $rid]);
                            $counts['content_reports']++;
                            continue;
                        }
                    }
                    $tt = in_array($row['target_type'] ?? '', ['mcq', 'chapter', 'team', 'other'], true) ? (string) $row['target_type'] : 'mcq';
                    $ins->execute([
                        ':tt' => $tt,
                        ':sid' => substr(trim((string) ($row['subject_id'] ?? '')), 0, 64),
                        ':chid' => max(0, (int) ($row['chapter_id'] ?? 0)),
                        ':iref' => substr(trim((string) ($row['item_ref'] ?? '')), 0, 160),
                        ':reason' => substr(trim((string) ($row['reason'] ?? 'mistake')), 0, 80),
                        ':msg' => $msg,
                        ':st' => $st,
                        ':note' => $note,
                    ]);
                    $counts['content_reports']++;
                }
            }

            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            Http::error('Backup import failed: ' . $e->getMessage(), 500);
        }

        AuditLogger::record($actor, 'tools.import_backup', 'database', Database::driver(), $counts);
        Http::json(['ok' => true, 'imported' => $counts]);
    }
}
