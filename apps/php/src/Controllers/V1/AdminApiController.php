<?php
declare(strict_types=1);

namespace App\Controllers\V1;

use App\Config\Database;
use App\Support\Http;
use PDO;

/**
 * Versioned API v1 — stable read contracts.
 *
 * Defines `/api/v1/*` contracts for notes, MCQs, notices, media, users/roles,
 * reports, builder, and theme — with auth scopes, pagination, filtering, and
 * consistent errors. Legacy `/api/*` routes remain untouched.
 */
final class AdminApiController
{
    use AdminApiContractTrait;
    use AdminApiOperationsTrait;
    use AdminApiContentTrait;
    use AdminApiBuilderTrait;
    use AdminApiThemePresetsTrait;
    use AdminApiThemeTokensTrait;

    public const VERSION = 'v1';
    private const DEFAULT_LIMIT = 20;
    private const MAX_LIMIT = 100;

    private const ALLOWED_TIERS = ['foundation', 'board', 'neet', 'jee'];
    private const LAYER_TO_TIER = [1 => 'foundation', 2 => 'board', 3 => 'neet', 4 => 'jee'];
    private const EXT_TO_MIME = [
        'pdf' => 'application/pdf',
        'png' => 'image/png',
        'jpg' => 'image/jpeg',
        'jpeg' => 'image/jpeg',
        'webp' => 'image/webp',
    ];

    /**
     * Route a `/api/v1/*` request to the matching contract handler.
     */
    public function dispatch(string $path, string $method): never
    {
        $resource = trim(str_replace('/api/v1', '', $path), '/');
        $writeResources = [
            'builder',
            'builder/restore',
            'builder/template/save',
            'builder/template/delete',
            'deploy/rollback',
            'theme/tokens',
            'theme/tokens/publish',
            'theme/tokens/reset-draft',
            'theme/tokens/restore-revision',
            'theme/presets',
            'theme/presets/publish',
            'theme/presets/import',
            'theme/presets/export',
            'theme/presets/reset-draft',
            'theme/css',
            'theme/css/publish',
            'theme/css/restore-revision',
            'theme/layout',
            'theme/layout/header/publish',
            'theme/layout/footer/publish',
            'theme/layout/navigation/publish',
            'theme/layout/cta/publish',
            'theme/layout/header/reset-draft',
            'theme/layout/footer/reset-draft',
            'theme/layout/navigation/reset-draft',
            'theme/layout/cta/reset-draft',
            'admin/account-links',
        ];
        $isAllowedWrite = in_array($resource, $writeResources, true) && in_array($method, ['POST', 'PUT'], true);
        if ($method !== 'GET' && !$isAllowedWrite) {
            Http::error('Method not allowed.', 405);
        }

        match (true) {
            $resource === '' => $this->index(),
            $resource === 'health' => $this->health(),
            $resource === 'jobs' => $this->jobs(),
            $resource === 'deploy/version' => $this->deployVersion(),
            $resource === 'deploy/preflight' => $method === 'GET' ? $this->deployPreflight() : Http::error('Method not allowed. Use GET.', 405),
            $resource === 'deploy/rollback' => $method === 'POST' ? $this->deployRollback() : Http::error('Method not allowed. Use POST.', 405),
            $resource === 'backup/trigger' => $method === 'POST' ? $this->backupTrigger() : Http::error('Method not allowed. Use POST.', 405),
            $resource === 'backup/status' => $method === 'GET' ? $this->backupStatus() : Http::error('Method not allowed. Use GET.', 405),
            $resource === 'backup' => match (true) {
                $method === 'GET' => $this->backupStatus(),
                $method === 'POST' => $this->backupTrigger(),
                default => Http::error('Method not allowed.', 405),
            },
            $resource === 'notes' => $this->notes(),
            $resource === 'mcqs' => $this->mcqs(),
            $resource === 'notices' => $this->notices(),
            $resource === 'media' => $this->media(),
            $resource === 'users' => $this->users(),
            $resource === 'reports' => $this->reports(),
            $resource === 'theme' => $this->theme(),
            $resource === 'theme/tokens' => $method === 'GET' ? $this->themeTokens() : $this->themeTokensSave(),
            $resource === 'theme/tokens/schema' => $this->themeTokensSchema(),
            $resource === 'theme/tokens/draft' => $this->themeTokensDraft(),
            $resource === 'theme/tokens/publish' => $this->themeTokensPublish(),
            $resource === 'theme/tokens/reset-draft' => $this->themeTokensResetDraft(),
            $resource === 'theme/tokens/revisions' => $this->themeTokenRevisions(),
            $resource === 'theme/tokens/restore-revision' => $this->themeTokenRestoreRevision(),
            $resource === 'theme/css' => $method === 'GET' ? $this->themeCss() : $this->themeCssSave(),
            $resource === 'theme/css/publish' => $this->themeCssPublish(),
            $resource === 'theme/css/schema' => $this->themeCssSchema(),
            $resource === 'theme/css/revisions' => $method === 'GET' ? $this->themeCssRevisions() : Http::error('Method not allowed. Use GET.', 405),
            $resource === 'theme/css/restore-revision' => in_array($method, ['POST', 'PUT'], true) ? $this->themeCssRestoreRevision() : Http::error('Method not allowed. Use POST or PUT.', 405),
            $resource === 'theme/layout/schema' => $this->themeLayoutSchema(),
            $resource === 'theme/layout' => $method === 'GET' ? $this->themeLayout() : $this->themeLayoutSave(),
            preg_match('#^theme/layout/(header|footer|navigation|cta)/(publish|reset-draft)$#', $resource, $lm) === 1 => $lm[2] === 'publish'
                ? $this->themeLayoutPublish($lm[1])
                : $this->themeLayoutResetDraft($lm[1]),
            $resource === 'builder' => $method === 'GET' ? $this->builder() : $this->builder_save(),
            $resource === 'builder/schema' => $method === 'GET' ? $this->builderSchema() : Http::error('Method not allowed. Use GET.', 405),
            $resource === 'builder/preview' => $method === 'GET' ? $this->builderPreview() : Http::error('Method not allowed. Use GET.', 405),
            $resource === 'builder/revisions' => $method === 'GET' ? $this->builderRevisions() : Http::error('Method not allowed. Use GET.', 405),
            $resource === 'builder/restore' => $method === 'POST' ? $this->builderRestore() : Http::error('Method not allowed. Use POST.', 405),
            $resource === 'builder/templates' => $method === 'GET' ? $this->builderTemplates() : Http::error('Method not allowed. Use GET.', 405),
            $resource === 'builder/template/save' => $method === 'POST' ? $this->builderTemplateSave() : Http::error('Method not allowed. Use POST.', 405),
            $resource === 'builder/template/delete' => $method === 'POST' ? $this->builderTemplateDelete() : Http::error('Method not allowed. Use POST.', 405),
            $resource === 'builder/render' => $method === 'GET' ? $this->builderRender() : Http::error('Method not allowed. Use GET.', 405),
            $resource === 'theme/presets' => match (true) {
                $method === 'GET' => $this->themePresets(),
                in_array($method, ['POST', 'PUT'], true) => $this->themePresetsSave(),
                default => Http::error('Method not allowed. Use GET, POST or PUT.', 405),
            },
            $resource === 'theme/presets/schema' => match (true) {
                $method === 'GET' => $this->themePresetsSchema(),
                default => Http::error('Method not allowed. Use GET.', 405),
            },
            $resource === 'theme/presets/publish' => match (true) {
                in_array($method, ['POST', 'PUT'], true) => $this->themePresetsPublish(),
                default => Http::error('Method not allowed. Use POST or PUT.', 405),
            },
            $resource === 'theme/presets/import' => match (true) {
                in_array($method, ['POST', 'PUT'], true) => $this->themePresetsImport(),
                default => Http::error('Method not allowed. Use POST or PUT.', 405),
            },
            $resource === 'theme/presets/export' => match (true) {
                $method === 'GET' || $method === 'POST' || $method === 'PUT' => $this->themePresetsExport(),
                default => Http::error('Method not allowed. Use GET, POST or PUT.', 405),
            },
            $resource === 'theme/presets/reset-draft' => match (true) {
                in_array($method, ['POST', 'PUT'], true) => $this->themePresetsResetDraft(),
                default => Http::error('Method not allowed. Use POST or PUT.', 405),
            },
            // Phase 0 — Shared Admin API (/api/v1/admin/*): one envelope, one auth
            // resolver (PHP session/JWT or verified Firebase ID token), one
            // capability decision (RoleMiddleware::can), one audit envelope.
            $resource === 'admin/contract' => $method === 'GET' ? $this->adminContract() : Http::error('Method not allowed. Use GET.', 405),
            $resource === 'admin/ownership' => $method === 'GET' ? $this->adminOwnership() : Http::error('Method not allowed. Use GET.', 405),
            $resource === 'admin/schemas' || str_starts_with($resource, 'admin/schemas/')
                => $method === 'GET' ? $this->adminSchemas($resource) : Http::error('Method not allowed. Use GET.', 405),
            $resource === 'admin/me' => $method === 'GET' ? $this->adminMe() : Http::error('Method not allowed. Use GET.', 405),
            $resource === 'admin/audit' => $method === 'GET' ? $this->adminAudit() : Http::error('Method not allowed. Use GET.', 405),
            $resource === 'admin/account-links' => match (true) {
                $method === 'GET' => $this->adminAccountLinksList(),
                $method === 'POST' => $this->adminAccountLinkCreate(),
                default => Http::error('Method not allowed. Use GET or POST.', 405),
            },
            default => Http::error('API endpoint not found.', 404),
        };
    }

    /**
     * GET /api/v1 — discovery root: lists available v1 resources and their contracts.
     */
    public function index(): never
    {
        Http::json([
            'ok' => true,
            'version' => self::VERSION,
            'basePath' => '/api/v1',
            'auth' => 'Session cookie or Bearer JWT (Authorization: Bearer <token>).',
            'errors' => '{ ok: false, error: string, details?: array }. Validation 422, auth 401/403, not found 404.',
            'pagination' => '{ page, limit, total, totalPages }',
            'resources' => [
                ['path' => '/api/v1/notes', 'method' => 'GET', 'auth' => 'requireUser', 'filters' => ['subject', 'class', 'status', 'q'], 'description' => 'List notes/chapters with pagination, filtering, and search.'],
                ['path' => '/api/v1/health', 'method' => 'GET', 'auth' => 'public read-only', 'filters' => [], 'description' => 'System health/readiness status. Returns { ok, checkedAt, requestId, checks[] }. Degrades gracefully, never 500 for a single dependency.'],
                ['path' => '/api/v1/jobs', 'method' => 'GET', 'auth' => 'requireUser + staff', 'filters' => [], 'description' => 'Job visibility: last status, retries, errors, alerts for cron/backup/publish/feed/bundle jobs.'],
                ['path' => '/api/v1/backup/trigger', 'method' => 'POST', 'auth' => 'requireCan(settings.save) — manage_options (admin only)', 'body' => '{ }', 'description' => 'Trigger an on-demand encrypted DB backup (deploy/backup-db.sh). Returns job started + output.'],
                ['path' => '/api/v1/backup/status', 'method' => 'GET', 'auth' => 'requireCan(settings.save) — manage_options (admin only)', 'filters' => [], 'description' => 'Last backup status: ok/failed/running, timestamp, path, size, encryption flag, integrity result, recovery time.'],
                ['path' => '/api/v1/backup', 'method' => 'GET|POST', 'auth' => 'requireUser + staff', 'filters' => [], 'description' => 'Backup status (GET) and trigger backup (POST) for restore drills.'],
                ['path' => '/api/v1/mcqs', 'method' => 'GET', 'auth' => 'requireUser', 'filters' => ['tier', 'topic', 'difficulty', 'q'], 'description' => 'List MCQs with pagination, filtering, and search.'],
                ['path' => '/api/v1/notices', 'method' => 'GET', 'auth' => 'requireUser', 'filters' => [], 'description' => 'List official notices with pagination.'],
                ['path' => '/api/v1/media', 'method' => 'GET', 'auth' => 'requireUser', 'filters' => ['folder', 'mime'], 'description' => 'List uploaded media files with pagination, filtering.'],
                ['path' => '/api/v1/users', 'method' => 'GET', 'auth' => 'requireCan(users.list) — manage_users', 'filters' => ['role', 'status', 'q'], 'description' => 'List users (admin only) with pagination, filtering.'],
                ['path' => '/api/v1/reports', 'method' => 'GET', 'auth' => 'requireCan(reports.list) — moderate_reports', 'filters' => ['status', 'q'], 'description' => 'List moderation reports (admin only) with pagination.'],
                ['path' => '/api/v1/theme', 'method' => 'GET', 'auth' => 'requireCan(settings.read) — manage_options', 'filters' => [], 'description' => 'Get theme settings.'],
                ['path' => '/api/v1/builder', 'method' => 'GET', 'auth' => 'requireCan(settings.read) — manage_options', 'filters' => [], 'description' => 'Get page builder layout/schema.'],
                ['path' => '/api/v1/builder', 'method' => 'POST|PUT', 'auth' => 'requireCan(settings.save) — manage_options', 'body' => '{ layout, version?, page?, draft?, expectedVersion? }', 'description' => 'Save page builder layout JSON to site_settings (builder_layout or builder_layout_draft key) with revision history.'],
                // Preset endpoints (Phase 6.4)
                ['path' => '/api/v1/theme/presets', 'method' => 'GET', 'auth' => 'requireCan(settings.read) — manage_options', 'filters' => [], 'description' => 'List all presets (light/draft+published)'],
                ['path' => '/api/v1/theme/presets/schema', 'method' => 'GET', 'auth' => 'requireCan(settings.read) — manage_options', 'filters' => [], 'description' => 'Get the presets schema (version, types, allowed token groups)'],
                ['path' => '/api/v1/theme/presets', 'method' => 'POST|PUT', 'auth' => 'requireCan(settings.save) — manage_options', 'body' => '{ preset: {id, name, group, version, isLight, tokensSnapshot} }', 'description' => 'Save or update a preset'],
                ['path' => '/api/v1/theme/presets/publish', 'method' => 'POST|PUT', 'auth' => 'requireCan(settings.save) — manage_options', 'body' => '{ presetId }', 'description' => 'Promote the preset\'s tokens to the published theme (theme_tokens) and clear its draft.'],
                ['path' => '/api/v1/theme/presets/import', 'method' => 'POST|PUT', 'auth' => 'requireCan(settings.save) — manage_options', 'body' => '{ json }', 'description' => 'Import a preset from a JSON blob (validated/sanitized/migrated)'],
                ['path' => '/api/v1/theme/presets/export', 'method' => 'GET|POST|PUT', 'auth' => 'requireCan(settings.read) — manage_options', 'description' => 'Export a preset JSON for download.'],
                // Theme tokens (GET supports ?published=1 — Phase 6.7)
                ['path' => '/api/v1/theme/tokens', 'method' => 'GET', 'auth' => 'requireCan(settings.read) — manage_options', 'filters' => ['published=1 — published only, skip draft (Phase 6.7)'], 'description' => 'Get design tokens (draft when one exists, else published, else bundled defaults; ?published=1 forces published). Returns {ok, source, version, groups, tokens}'],
                // Theme token revisions (Phase 6.5)
                ['path' => '/api/v1/theme/tokens/revisions', 'method' => 'GET', 'auth' => 'requireCan(settings.read) — manage_options', 'filters' => [], 'description' => 'List all saved theme token revisions'],
                ['path' => '/api/v1/theme/tokens/restore-revision', 'method' => 'POST|PUT', 'auth' => 'requireCan(settings.save) — manage_options', 'body' => '{ index }', 'description' => 'Restore a theme token revision by index; sets as new draft'],
                ['path' => '/api/v1/theme/tokens/publish', 'method' => 'POST|PUT', 'auth' => 'requireCan(settings.save) — manage_options', 'body' => '{ }', 'description' => 'Publish theme tokens; creates a revision before overwriting; also promotes a pending custom CSS draft'],
                // Custom CSS (Phase 6.6)
                ['path' => '/api/v1/theme/css', 'method' => 'GET', 'auth' => 'requireCan(settings.read) — manage_options', 'filters' => ['published=1 — published only, skip draft (Phase 6.7)'], 'description' => 'Get custom CSS (draft when one exists, else published; ?published=1 forces published). Returns {ok, css, source, sizeBytes, maxBytes}'],
                ['path' => '/api/v1/theme/css', 'method' => 'POST|PUT', 'auth' => 'requireCan(settings.save) — manage_options', 'body' => '{ css }', 'description' => 'Validate, sanitize and persist custom CSS as a draft (max 10 KB; @import/javascript:/expression()/-moz-binding rejected; !important stripped). Returns {ok, css, sizeBytes, source}'],
                ['path' => '/api/v1/theme/css/publish', 'method' => 'POST|PUT', 'auth' => 'requireCan(settings.save) — manage_options', 'body' => '{ }', 'description' => 'Promote the custom CSS draft to the published theme_custom_css (revision created). Returns {ok, published, css, sizeBytes}'],
                ['path' => '/api/v1/theme/css/schema', 'method' => 'GET', 'auth' => 'requireCan(settings.read) — manage_options', 'filters' => [], 'description' => 'Get the custom CSS constraints descriptor (max bytes, blocked patterns, allowed at-rules)'],
            ],
        ]);
    }

    private static function esc(string $s): string
    {
        return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }

    /**
     * Phase 10.5: Read a feature flag from site_settings. Defaults off (false)
     * when the flag key is missing — fail closed.
     *
     * @param string $flagKey e.g. 'ff_health_endpoint', 'ff_backup_endpoint'
     * @return bool
     */
    private function isFeatureFlagEnabled(string $flagKey): bool
    {
        $pdo = Database::pdo();
        $map = $this->readSiteSettingsMap($pdo, [$flagKey]);
        $val = $map[$flagKey] ?? '';
        return strtolower((string) $val) === '1';
    }

    /**
     * @return array{0: int, 1: int}
     */
    private function pageLimit(): array
    {
        $page = (int) ($_GET['page'] ?? 1);
        $limit = (int) ($_GET['limit'] ?? self::DEFAULT_LIMIT);
        if ($page < 1) {
            $page = 1;
        }
        if ($limit < 1) {
            $limit = self::DEFAULT_LIMIT;
        }
        if ($limit > self::MAX_LIMIT) {
            $limit = self::MAX_LIMIT;
        }
        return [$page, $limit];
    }

    /**
     * @param array<int, mixed> $items
     * @return array{items: array<int, mixed>, meta: array{page: int, limit: int, total: int, totalPages: int}}
     */
    private function paginate(array $items, int $page, int $limit): array
    {
        $total = count($items);
        $totalPages = (int) ceil($total / max(1, $limit));
        if ($totalPages === 0) {
            $totalPages = 1;
        }
        if ($page > $totalPages) {
            $page = $totalPages;
        }
        $offset = ($page - 1) * $limit;
        return [
            'items' => array_values(array_slice($items, $offset, $limit, true)),
            'meta' => $this->meta($page, $limit, $total),
        ];
    }

    /**
     * @return array{page: int, limit: int, total: int, totalPages: int}
     */
    private function meta(int $page, int $limit, int $total): array
    {
        $totalPages = (int) ceil($total / max(1, $limit));
        if ($totalPages === 0) {
            $totalPages = 1;
        }
        return ['page' => $page, 'limit' => $limit, 'total' => $total, 'totalPages' => $totalPages];
    }

    /**
     * Upserts a site_settings row across MySQL (NOW()) and SQLite (datetime('now')).
     */
    private function upsertSiteSetting(PDO $pdo, string $key, string $value): void
    {
        $driver = Database::driver();
        $nowExpr = $driver === 'mysql' ? 'NOW()' : "datetime('now')";
        $stmt = $pdo->prepare("UPDATE site_settings SET setting_value = :v, updated_at = {$nowExpr} WHERE setting_key = :k");
        $stmt->execute([':k' => $key, ':v' => $value]);
        if ($stmt->rowCount() === 0) {
            $sql = $driver === 'mysql'
                ? 'INSERT INTO site_settings (setting_key, setting_value) VALUES (:k, :v)'
                : 'INSERT OR IGNORE INTO site_settings (setting_key, setting_value) VALUES (:k, :v)';
            $ins = $pdo->prepare($sql);
            $ins->execute([':k' => $key, ':v' => $value]);
        }
    }

    /**
     * @param array<int, string> $keys
     * @return array<string, string>
     */
    private function readSiteSettingsMap(PDO $pdo, array $keys): array
    {
        if ($keys === []) {
            return [];
        }
        $placeholders = implode(', ', array_fill(0, count($keys), '?'));
        $stmt = $pdo->prepare("SELECT setting_key, setting_value FROM site_settings WHERE setting_key IN ({$placeholders})");
        $stmt->execute($keys);
        $out = [];
        foreach ($stmt->fetchAll() as $row) {
            $k = (string) ($row['setting_key'] ?? '');
            if ($k !== '') {
                $out[$k] = (string) ($row['setting_value'] ?? '');
            }
        }
        return $out;
    }
}
