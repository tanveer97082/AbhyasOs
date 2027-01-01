<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Config\Env;
use App\Middleware\RoleMiddleware;
use App\Support\AuditLogger;
use App\Support\Http;
use App\Support\NotesRepository;
use App\Support\UrlValidator;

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
        'admin_idle_timeout_minutes',
        'EMAIL_FROM',
        'EMAIL_FROM_NAME',
        'EMAIL_ADMIN_NOTIFY',
        'EMAIL_SUBJECT_PREFIX',
        'ADSSENSE_CLIENT_ID',
        'ADSSENSE_ENABLED',
        'SEO_TITLE',
        'SEO_DESCRIPTION',
        'SEO_KEYWORDS',
        'SEO_AUTHOR',
        'GA_MEASUREMENT_ID',
        'GOOGLE_CLIENT_ID',
        'GOOGLE_CLIENT_SECRET',
        'GOOGLE_OAUTH_REDIRECT_URI',
    ];

    /** Keys that must never be returned to the client or overwritten via the settings API. */
    private const SECRET_SETTINGS = [
        'GOOGLE_CLIENT_SECRET',
        'ADSSENSE_CLIENT_ID',
    ];

    /**
     * GET /api/admin/roles
     */
    public function listRoles(): never
    {
        RoleMiddleware::requireCan('roles.list');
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
        $actor = RoleMiddleware::requireCan('roles.save');
        // Phase 9.1: re-authentication required before changing role capabilities.
        RoleMiddleware::requireReauth();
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

        AuditLogger::record($actor, 'role.save', 'role', $roleKey, ['capabilities' => $caps, 'cloneFrom' => $cloneFrom], null, json_encode($caps));
        Http::json(['ok' => true, 'roleKey' => $roleKey, 'capabilities' => $caps]);
    }

    /**
     * POST /api/admin/roles/delete  { roleKey }
     */
    public function deleteRole(): never
    {
        $actor = RoleMiddleware::requireCan('roles.delete');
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
        RoleMiddleware::requireCan('settings.read');
        $rows = Database::pdo()->query('SELECT setting_key, setting_value FROM site_settings')->fetchAll();
        $map = [];
        foreach ($rows as $r) {
            $key = (string) $r['setting_key'];
            if (in_array($key, self::SECRET_SETTINGS, true)) {
                continue; // never leak secrets
            }
            $map[$key] = (string) $r['setting_value'];
        }
        Http::json(['ok' => true, 'settings' => $map]);
    }

    /**
     * POST /api/admin/settings  { settings: { key: value } }
     */
    public function saveSettings(): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        // Phase 9.1: re-authentication required before changing site settings.
        RoleMiddleware::requireReauth();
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
            if (in_array($k, self::SECRET_SETTINGS, true)) {
                continue; // never overwrite secrets via this endpoint
            }
            $raw = is_bool($v) ? ($v ? '1' : '0') : (string) $v;
            $val = substr(trim($raw), 0, 500);

            // URL-validated settings: reject javascript:/data:/vbscript:/protocol-relative.
            if (in_array($k, ['site_logo', 'site_favicon'], true)) {
                $val = UrlValidator::sanitize($val, [], true, true);
            } elseif ($k === 'invite_base_url') {
                $val = UrlValidator::http($val);
            } elseif (in_array($k, ['EMAIL_FROM', 'EMAIL_ADMIN_NOTIFY'], true)) {
                if ($val !== '' && filter_var($val, FILTER_VALIDATE_EMAIL) === false) {
                    Http::error("{$k} must be a valid email address.", 422);
                }
            }

            $stmt->execute([':k' => $k, ':v' => $val, ':uid' => (int) $actor['id']]);
            $saved[$k] = $val;
        }

        AuditLogger::record($actor, 'settings.update', 'settings', 'site', $saved, null, json_encode($saved));
        Http::json(['ok' => true, 'saved' => $saved]);
    }

    /**
     * GET /api/admin/tools/health
     */
    public function healthCheck(): never
    {
        RoleMiddleware::requireCan('tools.health');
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

        Http::json([
            'ok' => true,
            'storageHealthy' => true,
            'dataFiles' => $status,
        ]);
    }

    /**
     * GET /api/admin/tools/export (Super Admin only — downloads a single JSON backup with manifest)
     *
     * Covers: database tables (users without password hashes, roles, teams, reports, audit logs,
     * settings), notes/content files, media metadata, page builder layout, and theme config.
     * Response is a downloadable attachment whose body is:
     * { manifest: { version, createdAt, createdBy, driver, sections, recordCounts, checksums },
     *   database, settings, notes_content, media, layouts, theme }
     */
    public function exportBackup(): never
    {
        $actor = RoleMiddleware::requireCan('tools.export');
        // Backup/import are infrequent admin operations that embed the full
        // notes_data tree (can exceed the default 128 MB PHP memory limit),
        // so raise the limit for this request only.
        ini_set('memory_limit', '1024M');
        $pdo = Database::pdo();
        $driver = Database::driver();

        $sections = [];
        $counts = [];
        $checksums = [];

        // 1. Database tables (password hashes deliberately excluded).
        $dbTables = [
            'users' => 'SELECT id, name, email, role, is_banned, ban_reason, student_class, board, medium, created_at FROM users ORDER BY id',
            'role_permissions' => 'SELECT * FROM role_permissions ORDER BY role_key',
            'teams' => 'SELECT * FROM teams ORDER BY code',
            'content_reports' => 'SELECT * FROM content_reports ORDER BY id DESC',
            'admin_audit_logs' => 'SELECT * FROM admin_audit_logs ORDER BY id DESC LIMIT 1000',
        ];
        $database = [];
        foreach ($dbTables as $table => $sql) {
            $rows = $pdo->query($sql)->fetchAll();
            $database[$table] = $rows;
            $counts['database.' . $table] = count($rows);
        }
        $sections['database'] = $database;
        $counts['database'] = array_sum(array_map('count', $database));
        $checksums['database'] = self::sectionChecksum($database);

        // 2. Settings (site_settings) — includes branding, flags, and theme keys.
        $settings = [];
        $rows = $pdo->query('SELECT setting_key, setting_value FROM site_settings ORDER BY setting_key')->fetchAll();
        foreach ($rows as $r) {
            $settings[(string) $r['setting_key']] = (string) $r['setting_value'];
        }
        $sections['settings'] = $settings;
        $counts['settings'] = count($settings);
        $checksums['settings'] = self::sectionChecksum($settings);

        // 3. Page builder layout (builder_layout) — explicit section per the plan.
        $layouts = null;
        if (isset($settings['builder_layout'])) {
            $decoded = json_decode($settings['builder_layout'], true);
            $layouts = is_array($decoded) ? $decoded : ['version' => '1.0.0', 'page' => 'home', 'widgets' => []];
        } else {
            $layouts = ['version' => '1.0.0', 'page' => 'home', 'widgets' => []];
        }
        $sections['layouts'] = $layouts;
        $counts['layouts'] = 1;
        $checksums['layouts'] = self::sectionChecksum($layouts);

        // 4. Theme config (explicit section per the plan).
        $themeKeys = ['default_theme', 'site_logo', 'site_favicon', 'site_title', 'default_language'];
        $theme = [];
        foreach ($themeKeys as $k) {
            if (isset($settings[$k])) {
                $theme[$k] = $settings[$k];
            }
        }
        if ($theme === []) {
            $theme = ['default_theme' => 'light', 'site_title' => 'AbhyasOS', 'default_language' => 'hi'];
        }
        $sections['theme'] = $theme;
        $counts['theme'] = count($theme);
        $checksums['theme'] = self::sectionChecksum($theme);

        // 5. Notes / content (file-based under NOTES_DATA_DIR).
        $notesRepo = new NotesRepository();
        $noteFiles = [
            'subjects_index.json',
            'topic_taxonomy.json',
            'bseb_2027_notices.json',
            'official_ebooks.json',
            'competitive_pyq_sets.json',
            'exam_calendar.json',
            'exam_track_packs.json',
            'jnvst_pyq_sets.json',
            'under10_pyq_sets.json',
            'syllabus_scope.json',
        ];
        $subjectsIndex = $notesRepo->readSafeJson('subjects_index.json') ?: [];
        if (is_array($subjectsIndex)) {
            foreach ($subjectsIndex as $subjectEntry) {
                if (!is_array($subjectEntry)) {
                    continue;
                }
                foreach ($subjectEntry['c'] ?? [] as $ch) {
                    if (!is_array($ch) || !isset($ch['f']) || !is_string($ch['f'])) {
                        continue;
                    }
                    $f = (string) $ch['f'];
                    if ($f !== '' && !str_contains($f, '..') && str_ends_with($f, '.json') && !in_array($f, $noteFiles, true)) {
                        $noteFiles[] = $f;
                    }
                }
            }
        }
        $notesContent = [];
        foreach ($noteFiles as $f) {
            $notesContent[$f] = $notesRepo->readSafeJson($f);
        }
        $sections['notes_content'] = $notesContent;
        $counts['notes_content'] = count($notesContent);
        $checksums['notes_content'] = self::sectionChecksum($notesContent);

        // 6. Media metadata (public/uploads; binaries themselves are not embedded).
        $media = [];
        $uploadDir = Env::baseDir() . '/public/uploads';
        if (is_dir($uploadDir)) {
            foreach (scandir($uploadDir) ?: [] as $name) {
                if ($name === '.' || $name === '..' || str_starts_with($name, '.')) {
                    continue;
                }
                $full = $uploadDir . DIRECTORY_SEPARATOR . $name;
                if (!is_file($full)) {
                    continue;
                }
                $media[] = [
                    'name' => $name,
                    'url' => '/uploads/' . rawurlencode($name),
                    'sizeBytes' => filesize($full) ?: 0,
                    'mime' => mime_content_type($full) ?: 'application/octet-stream',
                    'modifiedAt' => date('Y-m-d H:i:s', filemtime($full) ?: time()),
                ];
            }
        }
        usort($media, static fn (array $a, array $b): int => strcmp((string) $b['modifiedAt'], (string) $a['modifiedAt']));
        $sections['media'] = $media;
        $counts['media'] = count($media);
        $checksums['media'] = self::sectionChecksum($media);

        $manifest = [
            'version' => '1.0',
            'createdAt' => gmdate('c'),
            'createdBy' => [
                'id' => (int) ($actor['id'] ?? 0),
                'email' => (string) ($actor['email'] ?? ''),
                'role' => (string) ($actor['role'] ?? ''),
            ],
            'driver' => $driver,
            'sections' => array_keys($sections),
            'recordCounts' => $counts,
            'checksums' => $checksums,
        ];

        AuditLogger::record($actor, 'tools.export_backup', 'database', $driver, [
            'sections' => array_keys($sections),
            'counts' => $counts,
        ]);

        $backup = ['manifest' => $manifest] + $sections;
        $json = json_encode($backup, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}';
        Http::securityHeaders(false);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        header('Content-Length: ' . (string) strlen($json));
        header('Content-Disposition: attachment; filename="abhyasos-backup-' . gmdate('Ymd-His') . '.json"');
        echo $json;
        exit;
    }

    /**
     * POST /api/admin/tools/import (Super Admin only — integrity-checked, selective restore)
     *
     * Accepts two body shapes:
     *  - New:  { backup: { manifest, database, settings, notes_content, media, layouts, theme },
     *            sections?: [...], dryRun?: true }
     *  - Legacy: { tables: { tableName: rows } }  (kept working for older backup files)
     *
     * With dryRun=true the backup is validated (structure + per-section checksums) and a preview
     * is returned without modifying anything. Otherwise the selected sections are restored.
     */
    public function importBackup(): never
    {
        $actor = RoleMiddleware::requireCan('tools.import');
        // See exportBackup(): importing embeds the full notes_data tree, so
        // raise the memory limit for this request only.
        ini_set('memory_limit', '1024M');
        $body = Http::jsonBody();
        $dryRun = !empty($body['dryRun']);

        $requestedSections = [];
        if (isset($body['sections']) && is_array($body['sections'])) {
            foreach ($body['sections'] as $s) {
                if (is_string($s) && $s !== '') {
                    $requestedSections[] = $s;
                }
            }
        }

        // Legacy format: { tables: {...} } — kept working for older backup files.
        if (isset($body['tables']) && is_array($body['tables'])) {
            $this->importLegacyTables($actor, $body['tables'], $dryRun);
        }

        // New format: { backup: { manifest, ...sections } }
        $backup = $body['backup'] ?? null;
        if (!is_array($backup) || !isset($backup['manifest']) || !is_array($backup['manifest'])) {
            Http::error('Invalid backup JSON: missing "backup" object with "manifest".', 422);
        }
        $manifest = $backup['manifest'];
        $version = (string) ($manifest['version'] ?? '');
        if ($version !== '1.0') {
            Http::error('Unsupported backup version: ' . ($version ?: 'missing'), 422);
        }

        $declaredChecksums = is_array($manifest['checksums'] ?? null) ? $manifest['checksums'] : [];
        $availableSections = ['database', 'settings', 'notes_content', 'media', 'layouts', 'theme'];

        $declaredSections = is_array($manifest['sections'] ?? null) ? $manifest['sections'] : [];
        if ($requestedSections !== []) {
            $toRestore = array_values(array_intersect($availableSections, $requestedSections));
        } else {
            $toRestore = array_values(array_intersect($availableSections, $declaredSections));
        }
        if ($toRestore === []) {
            Http::error('No restorable sections selected.', 422);
        }

        // Integrity check: structure + per-section checksums before anything is modified.
        $preview = [];
        foreach ($toRestore as $section) {
            if (!isset($backup[$section])) {
                Http::error("Backup is missing section: {$section}.", 422);
            }
            if (!is_array($backup[$section]) && $section !== 'layouts') {
                Http::error("Backup section '{$section}' must be an object.", 422);
            }
            $expected = (string) ($declaredChecksums[$section] ?? '');
            $actual = self::sectionChecksum($backup[$section]);
            if ($expected !== '' && $expected !== $actual) {
                Http::error("Integrity check failed: section '{$section}' checksum does not match (corrupt or incomplete backup).", 422);
            }
            self::validateSectionStructure($section, $backup[$section]);
            $preview[$section] = self::sectionPreviewCount($section, $backup[$section]);
        }

        if ($dryRun) {
            AuditLogger::record($actor, 'tools.import_backup_preview', 'database', Database::driver(), [
                'sections' => $toRestore,
                'dryRun' => true,
                'preview' => $preview,
            ]);
            Http::json([
                'ok' => true,
                'dryRun' => true,
                'version' => $version,
                'createdAt' => (string) ($manifest['createdAt'] ?? ''),
                'createdBy' => $manifest['createdBy'] ?? null,
                'sections' => $toRestore,
                'preview' => $preview,
                'message' => 'Backup is valid. Ready to restore ' . implode(', ', $toRestore) . '.',
            ]);
        }

        // Perform the restore inside one transaction.
        $pdo = Database::pdo();
        $isMysql = Database::driver() === 'mysql';
        $counts = [];
        $pdo->beginTransaction();
        try {
            if (in_array('database', $toRestore, true)) {
                $dbCounts = $this->restoreDatabaseTables($pdo, $backup['database'] ?? [], $isMysql, $actor);
                foreach ($dbCounts as $k => $v) {
                    $counts[$k] = $v;
                }
            }
            if (in_array('settings', $toRestore, true)) {
                $counts['settings'] = $this->restoreSettings($pdo, $backup['settings'] ?? [], $isMysql, $actor);
            }
            if (in_array('layouts', $toRestore, true)) {
                $counts['layouts'] = $this->restoreLayouts($pdo, $backup['layouts'] ?? null, $isMysql, $actor);
            }
            if (in_array('theme', $toRestore, true)) {
                $counts['theme'] = $this->restoreTheme($pdo, $backup['theme'] ?? [], $isMysql, $actor);
            }
            if (in_array('notes_content', $toRestore, true)) {
                $counts['notes_content'] = $this->restoreNotesContent($backup['notes_content'] ?? []);
            }
            // media is metadata-only: binaries cannot be recreated from JSON, so it is reported only.
            if (in_array('media', $toRestore, true)) {
                $counts['media'] = 0;
            }
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            Http::error('Backup restore failed: ' . $e->getMessage(), 500);
        }

        AuditLogger::record($actor, 'tools.import_backup', 'database', Database::driver(), [
            'sections' => $toRestore,
            'counts' => $counts,
        ]);
        Http::json([
            'ok' => true,
            'restored' => $toRestore,
            'imported' => $counts,
            'preview' => $preview,
        ]);
    }

    // ------------------------------------------------------------------
    // Backup helpers
    // ------------------------------------------------------------------

    private static function sectionChecksum(mixed $data): string
    {
        $json = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        return $json === false ? '' : hash('sha256', $json);
    }

    /**
     * Light structure validation per section. Throws Http::error on invalid shape.
     */
    /**
     * Light structure validation per section. Throws Http::error on invalid shape.
     */
    private static function validateSectionStructure(string $section, mixed $data): void
    {
        if ($section === 'database') {
            if (!is_array($data)) {
                Http::error("Backup section 'database' must be an object of tables.", 422);
            }
            foreach (['users', 'role_permissions', 'teams', 'content_reports', 'admin_audit_logs'] as $table) {
                if (!isset($data[$table]) || !is_array($data[$table])) {
                    Http::error("Backup section 'database' is missing table '{$table}'.", 422);
                }
            }
        } elseif ($section === 'settings' || $section === 'theme') {
            if (!is_array($data)) {
                Http::error("Backup section '{$section}' must be an object of key/value settings.", 422);
            }
        } elseif ($section === 'layouts') {
            if (!is_array($data)) {
                Http::error("Backup section 'layouts' must be an object.", 422);
            }
        } elseif ($section === 'notes_content') {
            if (!is_array($data)) {
                Http::error("Backup section 'notes_content' must be an object of files.", 422);
            }
        } elseif ($section === 'media') {
            if (!is_array($data)) {
                Http::error("Backup section 'media' must be an array of file metadata.", 422);
            }
        }
    }

    /**
     * Human-readable preview counts for a section (dry-run / restore summary).
     */
    private static function sectionPreviewCount(string $section, mixed $data): array
    {
        if ($section === 'database') {
            $perTable = [];
            foreach ($data as $table => $rows) {
                $perTable[$table] = is_array($rows) ? count($rows) : 0;
            }
            return ['kind' => 'database tables', 'details' => $perTable, 'total' => array_sum($perTable)];
        }
        if ($section === 'settings') {
            return ['kind' => 'settings', 'total' => count($data)];
        }
        if ($section === 'layouts') {
            return ['kind' => 'page builder layout', 'total' => 1];
        }
        if ($section === 'theme') {
            return ['kind' => 'theme config', 'total' => count($data)];
        }
        if ($section === 'notes_content') {
            return ['kind' => 'notes/content files', 'total' => count($data)];
        }
        if ($section === 'media') {
            return ['kind' => 'media metadata files', 'total' => count($data), 'note' => 'binaries are not restorable from JSON'];
        }
        return ['kind' => $section, 'total' => count($data)];
    }

    /**
     * Legacy import: { tables: {...} }. Kept for backward compatibility with older backups.
     */
    private function importLegacyTables(array $actor, array $tables, bool $dryRun): never
    {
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

        if ($dryRun) {
            $preview = [];
            foreach ($tables as $tbl => $rows) {
                $preview[$tbl] = ['kind' => 'database table', 'total' => is_array($rows) ? count($rows) : 0];
            }
            AuditLogger::record($actor, 'tools.import_backup_preview', 'database', Database::driver(), ['sections' => array_keys($tables), 'dryRun' => true, 'legacy' => true]);
            Http::json([
                'ok' => true,
                'dryRun' => true,
                'legacy' => true,
                'sections' => array_keys($tables),
                'preview' => $preview,
                'message' => 'Legacy backup is valid. Ready to restore ' . implode(', ', array_keys($tables)) . '.',
            ]);
        }

        $pdo = Database::pdo();
        $isMysql = Database::driver() === 'mysql';
        $counts = ['site_settings' => 0, 'role_permissions' => 0, 'teams' => 0, 'content_reports' => 0];

        $pdo->beginTransaction();
        try {
            if (isset($tables['site_settings']) && is_array($tables['site_settings'])) {
                $counts['site_settings'] = $this->restoreSettings($pdo, $tables['site_settings'], $isMysql, $actor);
            }
            if (isset($tables['role_permissions']) && is_array($tables['role_permissions'])) {
                $counts['role_permissions'] = $this->restoreRolePermissions($pdo, $tables['role_permissions'], $isMysql, $actor);
            }
            if (isset($tables['teams']) && is_array($tables['teams'])) {
                $counts['teams'] = $this->restoreTeams($pdo, $tables['teams'], $isMysql, $actor);
            }
            if (isset($tables['content_reports']) && is_array($tables['content_reports'])) {
                $counts['content_reports'] = $this->restoreContentReports($pdo, $tables['content_reports'], $actor);
            }
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            Http::error('Backup import failed: ' . $e->getMessage(), 500);
        }

        AuditLogger::record($actor, 'tools.import_backup', 'database', Database::driver(), ['sections' => array_keys($tables), 'counts' => $counts, 'legacy' => true]);
        Http::json(['ok' => true, 'restored' => array_keys($tables), 'imported' => $counts]);
    }

    /**
     * Restore all database tables from a `database` section. Returns per-table counts.
     */
    private function restoreDatabaseTables(PDO $pdo, array $database, bool $isMysql, array $actor): array
    {
        $counts = [];
        if (isset($database['users']) && is_array($database['users'])) {
            $counts['database.users'] = $this->restoreUsers($pdo, $database['users'], $isMysql, $actor);
        }
        if (isset($database['role_permissions']) && is_array($database['role_permissions'])) {
            $counts['database.role_permissions'] = $this->restoreRolePermissions($pdo, $database['role_permissions'], $isMysql, $actor);
        }
        if (isset($database['teams']) && is_array($database['teams'])) {
            $counts['database.teams'] = $this->restoreTeams($pdo, $database['teams'], $isMysql, $actor);
        }
        if (isset($database['content_reports']) && is_array($database['content_reports'])) {
            $counts['database.content_reports'] = $this->restoreContentReports($pdo, $database['content_reports'], $actor);
        }
        if (isset($database['admin_audit_logs']) && is_array($database['admin_audit_logs'])) {
            $counts['database.admin_audit_logs'] = $this->restoreAuditLogs($pdo, $database['admin_audit_logs'], $isMysql, $actor);
        }
        return $counts;
    }

    private function restoreUsers(PDO $pdo, array $users, bool $isMysql, array $actor): int
    {
        $count = 0;
        foreach ($users as $row) {
            if (!is_array($row)) {
                continue;
            }
            $email = (string) ($row['email'] ?? '');
            if ($email === '') {
                continue;
            }
            $name = substr(trim((string) ($row['name'] ?? '')), 0, 120);
            $role = RoleMiddleware::normalizeRole((string) ($row['role'] ?? 'student'));
            $isBanned = !empty($row['is_banned']) ? 1 : 0;
            $banReason = substr(trim((string) ($row['ban_reason'] ?? '')), 0, 255);
            $studentClass = substr(strtolower(trim((string) ($row['student_class'] ?? 'class12'))), 0, 24);
            $board = substr(strtolower(trim((string) ($row['board'] ?? 'bseb'))), 0, 24);
            $medium = in_array((string) ($row['medium'] ?? 'hi'), ['hi', 'en'], true) ? (string) $row['medium'] : 'hi';

            // Users are exported without password hashes. Inserted rows get an unusable hash so the
            // account cannot sign in until a password reset; existing rows keep their current hash.
            $sql = $isMysql
                ? 'INSERT INTO users (name, email, password_hash, role, is_banned, ban_reason, student_class, board, medium)
                   VALUES (:n, :e, :p, :r, :b, :br, :c, :bo, :m)
                   ON DUPLICATE KEY UPDATE name = VALUES(name), role = VALUES(role), is_banned = VALUES(is_banned),
                     ban_reason = VALUES(ban_reason), student_class = VALUES(student_class), board = VALUES(board),
                     medium = VALUES(medium), updated_at = NOW()'
                : 'INSERT INTO users (name, email, password_hash, role, is_banned, ban_reason, student_class, board, medium, created_at, updated_at)
                   VALUES (:n, :e, :p, :r, :b, :br, :c, :bo, :m, datetime(\'now\'), datetime(\'now\'))
                   ON CONFLICT(email) DO UPDATE SET name = excluded.name, role = excluded.role, is_banned = excluded.is_banned,
                     ban_reason = excluded.ban_reason, student_class = excluded.student_class, board = excluded.board,
                     medium = excluded.medium, updated_at = datetime(\'now\')';
            $stmt = $pdo->prepare($sql);
            $stmt->execute([
                ':n' => $name,
                ':e' => $email,
                ':p' => '!backup-restore-password-required!',
                ':r' => $role,
                ':b' => $isBanned,
                ':br' => $banReason,
                ':c' => $studentClass,
                ':bo' => $board,
                ':m' => $medium,
            ]);
            $count++;
        }
        return $count;
    }

    private function restoreRolePermissions(PDO $pdo, array $rows, bool $isMysql, array $actor): int
    {
        $count = 0;
        $sql = $isMysql
            ? 'INSERT INTO role_permissions (role_key, display_name, description, capabilities_json, is_system)
               VALUES (:k, :n, :d, :c, :sys)
               ON DUPLICATE KEY UPDATE display_name = VALUES(display_name), description = VALUES(description), capabilities_json = VALUES(capabilities_json)'
            : 'INSERT INTO role_permissions (role_key, display_name, description, capabilities_json, is_system, updated_at)
               VALUES (:k, :n, :d, :c, :sys, datetime(\'now\'))
               ON CONFLICT(role_key) DO UPDATE SET display_name = excluded.display_name, description = excluded.description, capabilities_json = excluded.capabilities_json, updated_at = datetime(\'now\')';
        $stmt = $pdo->prepare($sql);
        foreach ($rows as $row) {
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
            $count++;
        }
        return $count;
    }

    private function restoreTeams(PDO $pdo, array $rows, bool $isMysql, array $actor): int
    {
        $count = 0;
        $chk = $pdo->prepare('SELECT id FROM teams WHERE code = :code LIMIT 1');
        $ins = $pdo->prepare(
            'INSERT INTO teams (code, name, class_id, subject_id, tier, owner_user_id, max_members)
             VALUES (:code, :name, :cid, :sid, :tier, :owner, :maxm)'
        );
        $upd = $pdo->prepare(
            'UPDATE teams SET name = :name, class_id = :cid, subject_id = :sid, tier = :tier, max_members = :maxm WHERE code = :code'
        );
        foreach ($rows as $row) {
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
            $count++;
        }
        return $count;
    }

    private function restoreContentReports(PDO $pdo, array $rows, array $actor): int
    {
        $count = 0;
        $chk = $pdo->prepare('SELECT id FROM content_reports WHERE id = :id LIMIT 1');
        $upd = $pdo->prepare('UPDATE content_reports SET status = :st, resolution_note = :note WHERE id = :id');
        $ins = $pdo->prepare(
            'INSERT INTO content_reports (target_type, subject_id, chapter_id, item_ref, reason, message, status, resolution_note)
             VALUES (:tt, :sid, :chid, :iref, :reason, :msg, :st, :note)'
        );
        foreach ($rows as $row) {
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
                    $count++;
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
            $count++;
        }
        return $count;
    }

    private function restoreAuditLogs(PDO $pdo, array $rows, bool $isMysql, array $actor): int
    {
        // Audit logs are append-only history: preserve existing rows, insert missing ones by id.
        $count = 0;
        $exists = $pdo->prepare('SELECT id FROM admin_audit_logs WHERE id = :id LIMIT 1');
        $ins = $pdo->prepare(
            'INSERT INTO admin_audit_logs (id, actor_user_id, actor_role, action, target_type, target_id, details_json, ip_hash, created_at)
             VALUES (:id, :au, :ar, :ac, :tt, :ti, :dj, :ip, :ct)'
        );
        foreach ($rows as $row) {
            if (!is_array($row)) {
                continue;
            }
            $id = (int) ($row['id'] ?? 0);
            if ($id <= 0) {
                continue;
            }
            $exists->execute([':id' => $id]);
            if ($exists->fetchColumn() !== false) {
                continue;
            }
            $ins->execute([
                ':id' => $id,
                ':au' => (int) ($row['actor_user_id'] ?? 0),
                ':ar' => substr(trim((string) ($row['actor_role'] ?? '')), 0, 32),
                ':ac' => substr(trim((string) ($row['action'] ?? '')), 0, 100),
                ':tt' => substr(trim((string) ($row['target_type'] ?? '')), 0, 32),
                ':ti' => substr(trim((string) ($row['target_id'] ?? '')), 0, 128),
                ':dj' => is_string($row['details_json'] ?? null) ? (string) $row['details_json'] : null,
                ':ip' => substr(trim((string) ($row['ip_hash'] ?? '')), 0, 128),
                ':ct' => (string) ($row['created_at'] ?? date('Y-m-d H:i:s')),
            ]);
            $count++;
        }
        return $count;
    }

    private function restoreSettings(PDO $pdo, array $settings, bool $isMysql, array $actor): int
    {
        $count = 0;
        $sql = $isMysql
            ? 'INSERT INTO site_settings (setting_key, setting_value, updated_by)
               VALUES (:k, :v, :uid)
               ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)'
            : 'INSERT INTO site_settings (setting_key, setting_value, updated_by, updated_at)
               VALUES (:k, :v, :uid, datetime(\'now\'))
               ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_by = excluded.updated_by, updated_at = datetime(\'now\')';
        $stmt = $pdo->prepare($sql);
        foreach ($settings as $k => $v) {
            if (!is_string($k) || !in_array($k, self::ALLOWED_SETTINGS, true)) {
                continue;
            }
            $val = substr(trim((string) $v), 0, 500);
            if (in_array($k, ['site_logo', 'site_favicon'], true)) {
                $val = UrlValidator::sanitize($val, [], true, true);
            } elseif ($k === 'invite_base_url') {
                $val = UrlValidator::http($val);
            } elseif (in_array($k, ['EMAIL_FROM', 'EMAIL_ADMIN_NOTIFY'], true)) {
                if ($val !== '' && filter_var($val, FILTER_VALIDATE_EMAIL) === false) {
                    Http::error("{$k} must be a valid email address.", 422);
                }
            }
            $stmt->execute([':k' => $k, ':v' => $val, ':uid' => (int) $actor['id']]);
            $count++;
        }
        return $count;
    }

    private function restoreLayouts(PDO $pdo, $layouts, bool $isMysql, array $actor): int
    {
        if (!is_array($layouts)) {
            return 0;
        }
        $payload = ['version' => '1.0.0', 'page' => 'home', 'widgets' => array_values($layouts['widgets'] ?? [])];
        if (isset($layouts['version']) && is_string($layouts['version'])) {
            $payload['version'] = $layouts['version'];
        }
        if (isset($layouts['page']) && is_string($layouts['page'])) {
            $payload['page'] = $layouts['page'];
        }
        $json = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        if ($json === false) {
            return 0;
        }
        $nowExpr = $isMysql ? 'NOW()' : "datetime('now')";
        $stmt = $pdo->prepare("UPDATE site_settings SET setting_value = :v, updated_by = :uid, updated_at = {$nowExpr} WHERE setting_key = :k");
        $stmt->execute([':v' => $json, ':uid' => (int) $actor['id'], ':k' => 'builder_layout']);
        if ($stmt->rowCount() === 0) {
            $sql = $isMysql
                ? 'INSERT INTO site_settings (setting_key, setting_value, updated_by) VALUES (:k, :v, :uid)'
                : 'INSERT OR IGNORE INTO site_settings (setting_key, setting_value, updated_by, updated_at) VALUES (:k, :v, :uid, datetime(\'now\'))';
            $stmt = $pdo->prepare($sql);
            $stmt->execute([':k' => 'builder_layout', ':v' => $json, ':uid' => (int) $actor['id']]);
        }
        return 1;
    }

    private function restoreTheme(PDO $pdo, array $theme, bool $isMysql, array $actor): int
    {
        $count = 0;
        $themeKeys = ['default_theme', 'site_logo', 'site_favicon', 'site_title', 'default_language'];
        $sql = $isMysql
            ? 'INSERT INTO site_settings (setting_key, setting_value, updated_by)
               VALUES (:k, :v, :uid)
               ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)'
            : 'INSERT INTO site_settings (setting_key, setting_value, updated_by, updated_at)
               VALUES (:k, :v, :uid, datetime(\'now\'))
               ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_by = excluded.updated_by, updated_at = datetime(\'now\')';
        $stmt = $pdo->prepare($sql);
        foreach ($themeKeys as $k) {
            if (!isset($theme[$k])) {
                continue;
            }
            $val = substr(trim((string) $theme[$k]), 0, 500);
            if (in_array($k, ['site_logo', 'site_favicon'], true)) {
                $val = UrlValidator::sanitize($val, [], true, true);
            } elseif ($k === 'invite_base_url') {
                $val = UrlValidator::http($val);
            } elseif (in_array($k, ['EMAIL_FROM', 'EMAIL_ADMIN_NOTIFY'], true)) {
                if ($val !== '' && filter_var($val, FILTER_VALIDATE_EMAIL) === false) {
                    Http::error("{$k} must be a valid email address.", 422);
                }
            }
            $stmt->execute([':k' => $k, ':v' => $val, ':uid' => (int) $actor['id']]);
            $count++;
        }
        return $count;
    }

    /**
     * Restore notes/content files under NOTES_DATA_DIR. Returns number of files written.
     */
    private function restoreNotesContent(array $notesContent): int
    {
        $notesRepo = new NotesRepository();
        $written = 0;
        foreach ($notesContent as $file => $data) {
            if (!is_string($file) || $file === '' || str_contains($file, '..') || !str_ends_with(strtolower($file), '.json')) {
                continue;
            }
            if (!is_array($data)) {
                continue;
            }
            if ($notesRepo->writeSafeJson($file, $data)) {
                $written++;
            }
        }
        return $written;
    }
}
