<?php
declare(strict_types=1);

namespace App\Controllers\V1;

use App\Config\Database;
use App\Middleware\RoleMiddleware;
use App\Support\AuditLogger;
use App\Support\BuilderSchema;
use App\Support\Http;

/**
 * Page builder layout, revisions, templates, and safe HTML rendering handlers for AdminApiController.
 */
trait AdminApiBuilderTrait
{
    /**
     * GET /api/v1/builder — get page builder layout/schema (staff only).
     */
    public function builder(): never
    {
        RoleMiddleware::requireCan('settings.read');
        $pdo = Database::pdo();
        $rows = $pdo->query('SELECT setting_key, setting_value FROM site_settings')->fetchAll();
        $map = [];
        foreach ($rows as $r) {
            $map[(string) $r['setting_key']] = (string) $r['setting_value'];
        }

        $layout = null;
        if (isset($map['builder_layout'])) {
            $decoded = json_decode($map['builder_layout'], true);
            $layout = is_array($decoded) ? $decoded : null;
        }
        if ($layout === null) {
            $layout = [
                'version' => '1.0.0',
                'page' => 'home',
                'widgets' => [
                    ['type' => 'heading', 'props' => ['text' => 'AbhyasOS', 'level' => 1]],
                    ['type' => 'notice', 'props' => ['message' => 'Welcome to AbhyasOS Admin']],
                ],
            ];
        }

        // Sub-phase 4.4: ETag + Cache-Control for relatively static builder layout (< 300 ms p95).
        Http::cachedJson([
            'ok' => true,
            'builder' => [
                'version' => '1.0.0',
                'source' => isset($map['builder_layout']) ? 'settings' : 'default',
                'layout' => $layout,
            ],
        ], 300);
    }

    /**
     * GET /api/v1/builder/schema — return the versioned builder layout schema
     * descriptor so clients can validate locally (server remains authoritative).
     */
    public function builderSchema(): never
    {
        RoleMiddleware::requireCan('settings.read');
        Http::cachedJson(['ok' => true, 'schema' => BuilderSchema::descriptor()], 300);
    }

    /**
     * POST|PUT /api/v1/builder — persist page builder layout JSON to site_settings.
     * Body: { layout: array, version?: string, page?: string }
     * Sub-phase 5.3: validates the layout against BuilderSchema before persisting.
     * On invalid → 422 with {ok:false, error, details:[{path, message}]}.
     * On valid → sanitize, save, record builder.layout_save audit entry.
     */
    public function builder_save(): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        $pdo = Database::pdo();
        $body = Http::jsonBody();
        $layout = $body['layout'] ?? null;
        if (!is_array($layout)) {
            Http::error('Invalid or missing "layout" array in request body.', 422);
        }
        $isDraft = !empty($body['draft']);
        $targetKey = $isDraft ? 'builder_layout_draft' : 'builder_layout';
        $expectedVersion = $body['expectedVersion'] ?? null;

        $version = is_string($body['version'] ?? null) && $body['version'] !== '' ? $body['version'] : BuilderSchema::CURRENT_VERSION;
        $page = is_string($body['page'] ?? null) && $body['page'] !== '' ? $body['page'] : 'home';

        // Normalize version/page into the layout before validation/migration.
        $layout['version'] = $version;
        $layout['page'] = $page;

        // Migration: upgrade older supported versions to the current schema.
        $migration = BuilderSchema::migrate($layout);
        if ($migration['migrated'] === false && $version !== BuilderSchema::CURRENT_VERSION) {
            // Unsupported / non-migratable version → 422.
            Http::error('Unsupported builder layout version: ' . self::esc((string) $version) . '. Supported: ' . implode(', ', BuilderSchema::SUPPORTED_VERSIONS) . '.', 422, [
                ['path' => 'version', 'message' => 'Unsupported builder layout version: ' . self::esc((string) $version) . '. Supported: ' . implode(', ', BuilderSchema::SUPPORTED_VERSIONS) . '.'],
            ]);
        }
        $layout = $migration['layout'];

        // Server-side validation against the schema.
        $validation = BuilderSchema::validate($layout);
        if (!$validation['valid']) {
            Http::error('Invalid builder layout.', 422, array_values($validation['details']));
        }

        // Load existing layout for optimistic concurrency check & revision snapshotting.
        $existingMap = $this->readSiteSettingsMap($pdo, [$targetKey, 'builder_layout', 'builder_layout_revisions']);
        $existingRaw = $existingMap[$targetKey] ?? ($isDraft ? ($existingMap['builder_layout'] ?? '') : '');
        $existing = $existingRaw !== '' ? json_decode($existingRaw, true) : null;
        if (!is_array($existing)) {
            $existing = null;
        }

        if ($expectedVersion !== null && $expectedVersion !== '' && $existing !== null) {
            $want = (string) $expectedVersion;
            $curLayoutVer = (string) ($existing['layoutVersion'] ?? '');
            $curRevId = (string) ($existing['revisionId'] ?? '');
            $curSchemaVer = (string) ($existing['version'] ?? '');
            if ($want !== $curLayoutVer && $want !== $curRevId && $want !== $curSchemaVer) {
                Http::error('Builder layout version conflict. Please reload and try again.', 409, [
                    ['path' => 'expectedVersion', 'message' => 'Current layout version does not match expectedVersion.'],
                ]);
            }
        }

        // Safe sanitization: clean HTML/URL props defensively before persistence.
        $layout = BuilderSchema::sanitize($layout);

        $now = gmdate('Y-m-d\TH:i:s\Z');
        $revisionId = Http::uuidV4();
        $nextLayoutVersion = ($existing !== null && isset($existing['layoutVersion']) && is_numeric($existing['layoutVersion']))
            ? ((int) $existing['layoutVersion']) + 1
            : 1;

        $payload = [
            'version' => $layout['version'],
            'page' => $layout['page'],
            'widgets' => array_values($layout['widgets'] ?? []),
            'status' => $isDraft ? 'draft' : 'published',
            'layoutVersion' => $nextLayoutVersion,
            'revisionId' => $revisionId,
            'updatedAt' => $now,
            'editedBy' => (int) ($actor['id'] ?? 0),
        ];
        $json = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        if ($json === false) {
            Http::error('Failed to serialize layout.', 500);
        }

        // Record revision snapshot in builder_layout_revisions (max 20, newest first).
        $revisions = [];
        if (isset($existingMap['builder_layout_revisions'])) {
            $decodedRevs = json_decode($existingMap['builder_layout_revisions'], true);
            if (is_array($decodedRevs)) {
                $revisions = array_values($decodedRevs);
            }
        }
        if ($existing !== null && $revisions === []) {
            array_unshift($revisions, [
                'revisionId' => (string) ($existing['revisionId'] ?? Http::uuidV4()),
                'status' => (string) ($existing['status'] ?? 'published'),
                'layoutVersion' => (int) ($existing['layoutVersion'] ?? 0),
                'savedAt' => (string) ($existing['updatedAt'] ?? $now),
                'editedBy' => (int) ($existing['editedBy'] ?? 0),
                'layout' => $existing,
            ]);
        }
        array_unshift($revisions, [
            'revisionId' => $revisionId,
            'status' => $payload['status'],
            'layoutVersion' => $nextLayoutVersion,
            'savedAt' => $now,
            'editedBy' => (int) ($actor['id'] ?? 0),
            'layout' => $payload,
        ]);
        if (count($revisions) > 20) {
            $revisions = array_slice($revisions, 0, 20);
        }
        $revisionsJson = json_encode($revisions, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);

        $this->upsertSiteSetting($pdo, $targetKey, $json);
        if ($revisionsJson !== false) {
            $this->upsertSiteSetting($pdo, 'builder_layout_revisions', $revisionsJson);
        }

        $auditDetails = [
            'version' => $payload['version'],
            'page' => $payload['page'],
            'widgets' => count($payload['widgets']),
            'status' => $payload['status'],
            'layoutVersion' => $nextLayoutVersion,
            'revisionId' => $revisionId,
            'draft' => $isDraft,
        ];
        if ($migration['migrated'] === true && $migration['migrationNotes'] !== []) {
            $auditDetails['migrated'] = true;
            $auditDetails['migrationNotes'] = $migration['migrationNotes'];
        }

        AuditLogger::record($actor, 'builder.layout_save', 'settings', $targetKey, $auditDetails, null, $isDraft ? 'page builder draft saved' : 'page builder layout saved');

        Http::json([
            'ok' => true,
            'builder' => [
                'version' => $payload['version'],
                'layoutVersion' => $nextLayoutVersion,
                'revisionId' => $revisionId,
                'status' => $payload['status'],
                'updatedAt' => $now,
                'source' => $isDraft ? 'draft' : 'settings',
                'layout' => $payload,
                'migrated' => $migration['migrated'],
                'migrationNotes' => $migration['migrationNotes'],
            ],
        ]);
    }

    /**
     * GET /api/v1/builder/preview — get authenticated preview of builder layout.
     * Prefers builder_layout_draft when present, falling back to builder_layout.
     */
    public function builderPreview(): never
    {
        RoleMiddleware::requireCan('settings.read');
        $pdo = Database::pdo();
        $map = $this->readSiteSettingsMap($pdo, ['builder_layout_draft', 'builder_layout']);
        $source = isset($map['builder_layout_draft']) ? 'draft' : 'published';
        $raw = $map['builder_layout_draft'] ?? ($map['builder_layout'] ?? '');
        $layout = $raw !== '' ? json_decode($raw, true) : null;
        if (!is_array($layout)) {
            $layout = [
                'version' => '1.0.0',
                'page' => 'home',
                'widgets' => [
                    ['type' => 'heading', 'props' => ['text' => 'AbhyasOS', 'level' => 1]],
                    ['type' => 'notice', 'props' => ['message' => 'Welcome to AbhyasOS Admin']],
                ],
            ];
            $source = 'default';
        }
        Http::json([
            'ok' => true,
            'preview' => [
                'status' => $layout['status'] ?? $source,
                'layoutVersion' => $layout['layoutVersion'] ?? null,
                'updatedAt' => $layout['updatedAt'] ?? null,
                'revisionId' => $layout['revisionId'] ?? null,
                'layout' => $layout,
            ],
        ]);
    }

    /**
     * GET /api/v1/builder/revisions — list builder layout revision snapshots.
     */
    public function builderRevisions(): never
    {
        RoleMiddleware::requireCan('settings.read');
        $pdo = Database::pdo();
        $rows = $pdo->query('SELECT setting_value FROM site_settings WHERE setting_key = \'builder_layout_revisions\' LIMIT 1')->fetchAll();
        $revisions = [];
        foreach ($rows as $r) {
            $decoded = json_decode((string) $r['setting_value'], true);
            if (is_array($decoded)) {
                $revisions = $decoded;
            }
        }
        Http::json(['ok' => true, 'revisions' => array_values($revisions)]);
    }

    /**
     * POST /api/v1/builder/restore — restore builder layout from a revision snapshot.
     * Body: { revisionId }
     */
    public function builderRestore(): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        $body = Http::jsonBody();
        $revisionId = trim((string) ($body['revisionId'] ?? ''));
        if ($revisionId === '') {
            Http::error('revisionId is required.', 422);
        }
        $pdo = Database::pdo();
        $rows = $pdo->query('SELECT setting_value FROM site_settings WHERE setting_key = \'builder_layout_revisions\' LIMIT 1')->fetchAll();
        $revisions = [];
        foreach ($rows as $r) {
            $decoded = json_decode((string) $r['setting_value'], true);
            if (is_array($decoded)) {
                $revisions = $decoded;
            }
        }
        $target = null;
        foreach ($revisions as $rev) {
            if (isset($rev['revisionId']) && (string) $rev['revisionId'] === $revisionId) {
                $target = $rev;
                break;
            }
        }
        if ($target === null || !isset($target['layout']) || !is_array($target['layout'])) {
            Http::error('Revision not found.', 404);
        }
        $restoredLayout = $target['layout'];
        $restoredLayout['status'] = 'draft';
        $restoredLayout['updatedAt'] = gmdate('Y-m-d\TH:i:s\Z');
        $restoredLayout['editedBy'] = (int) ($actor['id'] ?? 0);
        $restoredLayout['revisionId'] = Http::uuidV4();
        $json = json_encode($restoredLayout, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        if ($json === false) {
            Http::error('Failed to serialize layout.', 500);
        }
        $this->upsertSiteSetting($pdo, 'builder_layout', $json);

        AuditLogger::record($actor, 'builder.layout_restore', 'settings', 'builder_layout', [
            'fromRevisionId' => $revisionId,
            'status' => $restoredLayout['status'] ?? 'draft',
        ], null, 'page builder layout restored from revision');

        Http::json([
            'ok' => true,
            'builder' => [
                'version' => $restoredLayout['version'],
                'source' => 'settings',
                'status' => $restoredLayout['status'] ?? 'draft',
                'publishAt' => $restoredLayout['publishAt'] ?? null,
                'updatedAt' => $restoredLayout['updatedAt'],
                'revisionId' => $restoredLayout['revisionId'],
                'layout' => $restoredLayout,
            ],
        ]);
    }

    /**
     * GET /api/v1/builder/templates — list saved builder templates (staff only).
     */
    public function builderTemplates(): never
    {
        RoleMiddleware::requireCan('settings.read');
        $pdo = Database::pdo();
        $rows = $pdo->query('SELECT setting_value FROM site_settings WHERE setting_key = \'builder_templates\' LIMIT 1')->fetchAll();
        $templates = [];
        foreach ($rows as $r) {
            $decoded = json_decode((string) $r['setting_value'], true);
            if (is_array($decoded)) {
                $templates = $decoded;
            }
        }
        Http::json(['ok' => true, 'templates' => array_values($templates)]);
    }

    /**
     * POST /api/v1/builder/template/save — save a new builder template.
     * Body: { name, category, layout, description? }
     */
    public function builderTemplateSave(): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            // Lock the builder_templates row to prevent concurrent read-modify-write races.
            $lockStmt = $pdo->prepare("SELECT setting_value FROM site_settings WHERE setting_key = 'builder_templates' FOR UPDATE");
            $lockStmt->execute();
            $lockStmt->fetch();

            $body = Http::jsonBody();
        $name = trim((string) ($body['name'] ?? ''));
        $category = trim((string) ($body['category'] ?? 'untitled'));
        $layout = $body['layout'] ?? null;
        $description = trim((string) ($body['description'] ?? ''));

        if ($name === '') {
            Http::error('Template name is required.', 422);
        }
        if (!is_array($layout)) {
            Http::error('Layout array is required.', 422);
        }

        // Validate layout against schema first.
        $layout['version'] = is_string($body['version'] ?? null) && $body['version'] !== '' ? $body['version'] : BuilderSchema::CURRENT_VERSION;
        $layout['page'] = is_string($body['page'] ?? null) && $body['page'] !== '' ? $body['page'] : 'home';

        $migration = BuilderSchema::migrate($layout);
        if ($migration['migrated'] === false && $layout['version'] !== BuilderSchema::CURRENT_VERSION) {
            Http::error('Unsupported builder layout version: ' . self::esc((string) $layout['version']) . '. Supported: ' . implode(', ', BuilderSchema::SUPPORTED_VERSIONS) . '.', 422, [
                ['path' => 'version', 'message' => 'Unsupported builder layout version: ' . self::esc((string) $layout['version']) . '. Supported: ' . implode(', ', BuilderSchema::SUPPORTED_VERSIONS) . '.'],
            ]);
        }
        $layout = $migration['layout'];

        $validation = BuilderSchema::validate($layout);
        if (!$validation['valid']) {
            Http::error('Invalid builder layout.', 422, array_values($validation['details']));
        }

        $layout = BuilderSchema::sanitize($layout);

        $templateId = 'tm_' . bin2hex(random_bytes(4));
        $template = [
            'templateId' => $templateId,
            'name' => $name,
            'category' => $category,
            'description' => $description,
            'layout' => $layout,
            'createdAt' => gmdate('Y-m-d\TH:i:s\Z'),
            'createdBy' => (int) ($actor['id'] ?? 0),
        ];

        $rows = $pdo->query('SELECT setting_value FROM site_settings WHERE setting_key = \'builder_templates\' LIMIT 1')->fetchAll();
        $templates = [];
        foreach ($rows as $r) {
            $decoded = json_decode((string) $r['setting_value'], true);
            if (is_array($decoded)) {
                $templates = $decoded;
            }
        }
        array_unshift($templates, $template);
        if (count($templates) > 50) {
            $templates = array_slice($templates, 0, 50);
        }
        $templatesJson = json_encode($templates, JSON_UNESCAPED_UNICODE);
        if ($templatesJson === false) {
            Http::error('Failed to serialize templates.', 500);
        }
        $this->upsertSiteSetting($pdo, 'builder_templates', $templatesJson);

        AuditLogger::record($actor, 'builder.template_save', 'settings', 'builder_templates', [
            'templateId' => $templateId,
            'name' => $name,
            'category' => $category,
        ], null, 'builder template saved');

        $pdo->commit();

        Http::json([
            'ok' => true,
            'template' => $template,
        ]);
    } catch (\Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

    /**
     * POST /api/v1/builder/template/delete — delete a template by ID.
     * Body: { templateId }
     */
    public function builderTemplateDelete(): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            // Lock the builder_templates row to prevent concurrent read-modify-write races.
            $lockStmt = $pdo->prepare("SELECT setting_value FROM site_settings WHERE setting_key = 'builder_templates' FOR UPDATE");
            $lockStmt->execute();
            $lockStmt->fetch();

            $body = Http::jsonBody();
            $templateId = trim((string) ($body['templateId'] ?? ''));
            if ($templateId === '') {
                $pdo->rollBack();
                Http::error('templateId is required.', 422);
            }
            $rows = $pdo->query('SELECT setting_value FROM site_settings WHERE setting_key = \'builder_templates\' LIMIT 1')->fetchAll();
            $templates = [];
            foreach ($rows as $r) {
                $decoded = json_decode((string) $r['setting_value'], true);
                if (is_array($decoded)) {
                    $templates = $decoded;
                }
            }
            $filtered = array_filter($templates, function ($t) use ($templateId) {
                return isset($t['templateId']) && (string) $t['templateId'] !== $templateId;
            });
            $templatesJson = json_encode(array_values($filtered), JSON_UNESCAPED_UNICODE);
            if ($templatesJson === false) {
                $pdo->rollBack();
                Http::error('Failed to serialize templates.', 500);
            }
            $this->upsertSiteSetting($pdo, 'builder_templates', $templatesJson);

            AuditLogger::record($actor, 'builder.template_delete', 'settings', 'builder_templates', [
                'templateId' => $templateId,
            ], null, 'builder template deleted');

            $pdo->commit();

            Http::json(['ok' => true]);
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    /**
     * GET /api/v1/builder/render — render builder layout to HTML (staff only).
     * Returns fully rendered HTML for consistent output across web, PHP portal, and Android.
     * Unsupported widget types get a safe fallback div.
     */
    public function builderRender(): never
    {
        RoleMiddleware::requireCan('settings.read');
        $pdo = Database::pdo();
        $rows = $pdo->query('SELECT setting_value FROM site_settings WHERE setting_key = \'builder_layout\' LIMIT 1')->fetchAll();
        $layout = null;
        foreach ($rows as $r) {
            $decoded = json_decode((string) $r['setting_value'], true);
            if (is_array($decoded)) {
                $layout = $decoded;
                break;
            }
        }
        if ($layout === null) {
            $layout = [
                'version' => '1.0.0',
                'page' => 'home',
                'widgets' => [
                    ['type' => 'heading', 'props' => ['text' => 'AbhyasOS', 'level' => 1]],
                    ['type' => 'notice', 'props' => ['message' => 'Welcome to AbhyasOS Admin']],
                ],
            ];
        }
        $rendered = self::renderLayout($layout);
        Http::json(['ok' => true, 'rendered' => $rendered, 'layout' => $layout]);
    }

    /**
     * Render a builder layout array to HTML string.
     *
     * @param array $layout {version, page, widgets: [{id, type, props}] }
     * @return string safe HTML with fallback for unknown widget types
     */
    private static function renderLayout(array $layout): string
    {
        $html = '';
        $widgets = $layout['widgets'] ?? [];
        for ($i = 0; $i < count($widgets); $i++) {
            $w = $widgets[$i] ?? [];
            if (!is_array($w)) {
                $html .= '<div class="wp-widget wp-widget--fallback wp-widget--error" style="padding:12px;color:#b91c1c;">'
                    . '<strong>Unsupported widget type</strong>: null</div>';
                continue;
            }
            $type = $w['type'] ?? '';
            $props = $w['props'] ?? [];
            $html .= self::renderWidget($type, $props);
        }
        return $html;
    }

    /**
     * Render a single widget type to HTML.
     *
     * @param string $type widget type key
     * @param array $props widget properties
     * @return string safe HTML element
     */
    private static function renderWidget(string $type, array $props): string
    {
        $esc = function (string $s): string {
            return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        };

        switch ($type) {
            case 'heading':
                $lvl = isset($props['level']) && is_int($props['level']) && $props['level'] >= 1 && $props['level'] <= 6
                    ? $props['level'] : 2;
                $align = isset($props['align']) && in_array($props['align'], ['left', 'center', 'right'], true)
                    ? $props['align'] : 'center';
                return '<h' . $lvl . ' style="text-align:' . $align . ';margin:0;">' . $esc($props['text'] ?? '') . '</h' . $lvl . '>';

            case 'richtext':
                return '<div>' . BuilderSchema::sanitizeHtml((string) ($props['body'] ?? '')) . '</div>';

            case 'button':
                $text = $props['text'] ?? 'Button';
                $url = $props['url'] ?? '#';
                $variant = $props['variant'] ?? 'primary';
                $variantClasses = ['primary' => 'wp-btn-primary', 'outline' => 'wp-btn-outline', 'ghost' => 'wp-btn-ghost'];
                $variantClass = $variantClasses[$variant] ?? 'wp-btn-primary';
                return '<button type="button" class="wp-btn ' . $variantClass . '" style="display:inline-block;padding:8px 14px;border-radius:6px;">' . $esc($text) . '</button>';

            case 'card':
                $title = $props['title'] ?? '';
                $body = $props['body'] ?? '';
                return '<div class="wp-widget-card wp-widget" style="padding:12px;border:1px solid #e5e7eb;border-radius:8px;background:#fff;">'
                    . ($title ? '<h3 style="margin:0 0 6px;font-size:16px;">' . $esc($title) . '</h3>' : '')
                    . ($body ? '<p style="margin:0;color:#4b5563;">' . $esc($body) . '</p>' : '')
                    . '</div>';

            case 'notice':
                $kind = $props['type'] ?? 'info';
                $kindClasses = ['info' => 'wp-badge-neutral', 'warn' => 'wp-badge-warn', 'danger' => 'wp-badge-danger', 'success' => 'wp-badge-success'];
                $kindClass = $kindClasses[$kind] ?? 'wp-badge-neutral';
                $msg = $props['message'] ?? '';
                return '<div class="wp-widget-notice wp-widget wp-notice wp-notice--' . $kindClass . '" style="padding:10px 14px;border-radius:6px;border:1px solid #e5e7eb;display:flex;align-items:center;gap:10px;">'
                    . '<span style="font-size:11.5px;font-weight:600;">' . $esc($kind) . '</span>'
                    . '<span style="color:#374151;">' . $esc($msg) . '</span>'
                    . '</div>';

            case 'subjectgrid':
                $subjects = (string) ($props['subjects'] ?? '');
                $subjs = array_filter(array_map('trim', preg_split('/[,;\r\n]+/', $subjects) ?: []));
                if (! $subjs) $subjs = ['Subject'];
                $items = array_map(function ($s) use ($esc) {
                    return '<span style="border:1px solid #d1d5db;border-radius:6px;padding:6px 8px;background:#f9fafb;display:inline-block;margin:2px 4px;">' . $esc($s) . '</span>';
                }, $subjs);
                return '<div style="display:flex;flex-wrap:wrap;gap:6px;">' . implode('', $items) . '</div>';

            case 'faq':
                $questions = (string) ($props['questions'] ?? '');
                $pairs = [];
                foreach (explode("\n", $questions) as $line) {
                    $line = trim($line);
                    if (! $line) continue;
                    $sep = strpos($line, '::');
                    if ($sep !== false) {
                        $pairs[] = ['q' => trim(substr($line, 0, $sep)), 'a' => trim(substr($line, $sep + 2))];
                    } else {
                        $pairs[] = ['q' => $line, 'a' => ''];
                    }
                }
                if (! $pairs) {
                    return '<div style="color:#6b7280;font-size:12px;">(no FAQ items)</div>';
                }
                $outs = [];
                foreach ($pairs as $p) {
                    $outs[] = '<div style="border:1px solid #d1d5db;border-radius:6px;margin:6px 0;background:#fff;"><div style="font-weight:600;padding:8px 10px;">Q. ' . $esc($p['q']) . '</div><div style="padding:0 10px 8px;color:#4b5563;">A. ' . $esc($p['a']) . '</div></div>';
                }
                return implode('', $outs);

            case 'cta':
                $title = $props['title'] ?? '';
                $body = $props['body'] ?? '';
                $btnText = $props['buttonText'] ?? 'Action';
                $btnUrl = $props['buttonUrl'] ?? '#';
                return '<div class="wp-widget-cta wp-widget" style="padding:16px;text-align:center;background:#e3f2fd;border:1px solid #1565c0;border-radius:8px;">'
                    . ($title ? '<h3 style="margin:0 0 8px;font-size:18px;">' . $esc($title) . '</h3>' : '')
                    . ($body ? '<p style="margin:0 0 12px;color:#374151;">' . $esc($body) . '</p>' : '')
                    . '<a href="' . $esc($btnUrl) . '" style="padding:8px 14px;border-radius:6px;background:#1565c0;color:#fff;text-decoration:none;">' . $esc($btnText) . '</a>'
                    . '</div>';

            case 'image':
                $src = BuilderSchema::safeUrl((string) ($props['src'] ?? $props['url'] ?? ''));
                $alt = (string) ($props['alt'] ?? 'Image');
                $wAttr = isset($props['width']) && is_numeric($props['width']) && (int) $props['width'] > 0
                    ? (int) $props['width'] : 160;
                $hAttr = isset($props['height']) && is_numeric($props['height']) && (int) $props['height'] > 0
                    ? (int) $props['height'] : 120;
                if ($src !== '') {
                    return '<div style="text-align:center;"><img src="' . $esc($src) . '" alt="' . $esc($alt) . '" width="' . $wAttr . '" height="' . $hAttr . '" loading="lazy" decoding="async" style="max-width:160px;height:auto;border:1px solid #d1d5db;border-radius:6px;"></div>';
                }
                return '<div style="text-align:center;padding:24px 16px;border:2px dashed #d1d5db;border-radius:6px;color:#6b7280;">Image</div>';

            case 'iconlist':
                $items = (string) ($props['items'] ?? '');
                $lines = array_filter(array_map('trim', explode("\n", $items)));
                if (! $lines) $lines = ['Item 1', 'Item 2', 'Item 3'];
                $outs = [];
                foreach ($lines as $line) {
                    $parts = explode(' ', $line, 2);
                    $icon = $parts[0] ?? "\u{25aa}";
                    $text = $parts[1] ?? $line;
                    $outs[] = '<span style="margin-right:8px;font-size:16px;">' . $esc($icon) . '</span>'
                        . '<span style="font-size:14px;">' . $esc($text) . '</span>';
                }
                return '<div style="padding:8px 0;">' . implode('', $outs) . '</div>';

            default:
                return '<div class="wp-widget wp-widget--fallback" style="padding:12px;color:#6b7280;font-size:12px;">Unknown widget: ' . $esc($type) . '</div>';
        }
    }
}
