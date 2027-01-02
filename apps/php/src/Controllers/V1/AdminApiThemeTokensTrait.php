<?php
declare(strict_types=1);

namespace App\Controllers\V1;

use App\Config\Database;
use App\Middleware\RoleMiddleware;
use App\Support\AuditLogger;
use App\Support\Http;
use App\Support\ThemeCss;
use App\Support\ThemeTokens;
use App\Support\IdempotencyHelper;
use InvalidArgumentException;
use PDO;

/**
 * Design tokens, custom CSS, and header/footer/navigation/CTA layout handlers for AdminApiController.
 */
trait AdminApiThemeTokensTrait
{
    /**
     * GET /api/v1/theme/tokens/schema
     */
    public function themeTokensSchema(): never
    {
        RoleMiddleware::requireCan('settings.read');
        Http::json(['ok' => true, 'schema' => ThemeTokens::descriptor()]);
    }

    /**
     * GET /api/v1/theme/tokens — returns draft if present else published else defaults.
     *
     * Phase 6.7: ?published=1 skips the draft and returns the published
     * theme_tokens only (falling back to the bundled defaults when nothing is
     * published) — the same source the portal emits in views/layout.php and
     * the builder preview applies to its canvas.
     */
    public function themeTokens(): never
    {
        RoleMiddleware::requireCan('settings.read');
        $publishedOnly = isset($_GET['published']) && (string) $_GET['published'] !== '0';
        $pdo = Database::pdo();
        $map = $this->readSiteSettingsMap($pdo, ['theme_tokens_draft', 'theme_tokens']);
        $hasDraft = !$publishedOnly && isset($map['theme_tokens_draft']);
        $source = $hasDraft ? 'draft' : (isset($map['theme_tokens']) ? 'published' : 'defaults');
        $raw = $hasDraft ? $map['theme_tokens_draft'] : ($map['theme_tokens'] ?? '');
        $decoded = $raw !== '' ? json_decode($raw, true) : null;
        $tokens = is_array($decoded) ? ThemeTokens::sanitize($decoded) : ThemeTokens::defaults('light');

        Http::json([
            'ok' => true,
            'source' => $source,
            'version' => $tokens['version'] ?? ThemeTokens::CURRENT_VERSION,
            'groups' => $tokens['groups'] ?? [],
            'tokens' => $this->flattenTokens($tokens),
        ]);
    }

    /**
     * GET /api/v1/theme/tokens/draft
     */
    public function themeTokensDraft(): never
    {
        RoleMiddleware::requireCan('settings.read');
        $pdo = Database::pdo();
        $map = $this->readSiteSettingsMap($pdo, ['theme_tokens_draft']);
        Http::json([
            'ok' => true,
            'source' => isset($map['theme_tokens_draft']) ? 'draft' : 'published',
        ]);
    }

    /**
     * POST|PUT /api/v1/theme/tokens — validates and saves draft tokens.
     */
    public function themeTokensSave(): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        $pdo = Database::pdo();
        // Phase 10.5: idempotency — Idempotency-Key header deduplication.
        $idempotency = IdempotencyHelper::check(IdempotencyHelper::requestKey());
        if ($idempotency['processed'] && $idempotency['response'] !== null) {
            IdempotencyHelper::replay($idempotency['response']);
        }
        $body = Http::jsonBody();
        $validation = ThemeTokens::validate($body);
        if (!$validation['valid']) {
            Http::error('Invalid design tokens.', 422, array_values($validation['details']));
        }
        $clean = ThemeTokens::sanitize($body);
        $json = json_encode($clean, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        if ($json === false) {
            Http::error('Failed to serialize tokens.', 500);
        }
        $this->upsertSiteSetting($pdo, 'theme_tokens_draft', $json);
        AuditLogger::record($actor, 'theme.tokens_save', 'settings', 'theme_tokens_draft', [
            'version' => $clean['version'] ?? ThemeTokens::CURRENT_VERSION,
        ], null, 'draft saved');

        $response = [
            'ok' => true,
            'source' => 'draft',
            'version' => $clean['version'] ?? ThemeTokens::CURRENT_VERSION,
            'groups' => $clean['groups'] ?? [],
        ];
        // Record idempotency result for replay protection.
        $key = IdempotencyHelper::requestKey();
        if ($key !== null) {
            IdempotencyHelper::record($key, 200, $response);
        }
        Http::json($response);
    }

    /**
     * POST|PUT /api/v1/theme/tokens/publish — publish theme tokens.
     * Creates a revision before overwriting theme_tokens, then publishes.
     * Phase 6.6: also promotes a pending custom CSS draft (theme_custom_css_draft)
     * to the published theme_custom_css, revisioning the previous CSS first.
     * Body empty; audit theme.presets_publish (+ theme.css_publish when a CSS
     * draft was promoted).
     */
    public function themeTokensPublish(): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            // Lock the theme_tokens row to prevent concurrent read-modify-write races.
            $lockStmt = $pdo->prepare("SELECT setting_value FROM site_settings WHERE setting_key = 'theme_tokens' FOR UPDATE");
            $lockStmt->execute();
            $lockStmt->fetch();

            // Step 1: Create a revision before overwriting theme_tokens
        $map = $this->readSiteSettingsMap($pdo, ['theme_tokens']);
        $currentTokens = [];
        if (isset($map['theme_tokens'])) {
            $stored = json_decode($map['theme_tokens'], true);
            if (is_array($stored)) {
                $currentTokens = $stored;
            }
        }
        // Create revision from current tokens
        if (!empty($currentTokens)) {
            ThemeTokens::createRevision($currentTokens);
        }

        // Step 2: Continue with normal publish flow
        $map = $this->readSiteSettingsMap($pdo, ['theme_tokens_draft', 'theme_tokens']);
        $raw = $map['theme_tokens_draft'] ?? $map['theme_tokens'] ?? '';
        if ($raw !== '') {
            $decoded = json_decode($raw, true);
            if (is_array($decoded)) {
                $clean = ThemeTokens::sanitize($decoded);
                $json = json_encode($clean, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
                if ($json !== false) {
                    $this->upsertSiteSetting($pdo, 'theme_tokens', $json);
                }
            }
        }
        $pdo->prepare('DELETE FROM site_settings WHERE setting_key = :k')->execute([':k' => 'theme_tokens_draft']);

        // Phase 6.6: promote a pending custom CSS draft alongside the tokens.
        // The CSS draft (theme_custom_css_draft) becomes the published
        // theme_custom_css; the previously published CSS is revisioned first.
        $cssPromoted = $this->promoteCustomCssDraft($pdo, $actor);

        // Audit the publish action (now includes revision creation)
        $auditDetails = [];
        if (!empty($currentTokens)) {
            $auditDetails['revisionCreated'] = true;
        }
        if ($cssPromoted) {
            $auditDetails['customCssPublished'] = true;
        }
        AuditLogger::record($actor, 'theme.presets_publish', 'settings', 'theme_tokens', $auditDetails, null, 'published with revision');
        $pdo->commit();
        Http::json(['ok' => true, 'published' => true, 'customCssPublished' => $cssPromoted]);
    } catch (\Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

    /**
     * Promote the custom CSS draft (theme_custom_css_draft) to the published
     * theme_custom_css, revisioning the previous published CSS first.
     *
     * Shared by POST /api/v1/theme/css/publish and the theme tokens publish
     * flow. Returns true when a draft was promoted, false when there was
     * nothing to promote.
     */
    private function promoteCustomCssDraft(PDO $pdo, array $actor): bool
    {
        $map = $this->readSiteSettingsMap($pdo, [ThemeCss::getCssDraftStorageKey(), ThemeCss::getCssStorageKey()]);
        $draft = $map[ThemeCss::getCssDraftStorageKey()] ?? null;
        if ($draft === null) {
            return false;
        }

        // Revision the current published CSS before overwriting it.
        $currentCss = $map[ThemeCss::getCssStorageKey()] ?? '';
        if ($currentCss !== '') {
            ThemeCss::createRevision($currentCss);
        }

        // Re-validate + sanitize the draft defensively before promoting.
        $validation = ThemeCss::validateCss($draft);
        if (!$validation['valid']) {
            // Drop an unsafe draft rather than promoting it.
            $pdo->prepare('DELETE FROM site_settings WHERE setting_key = :k')->execute([':k' => ThemeCss::getCssDraftStorageKey()]);
            return false;
        }
        try {
            $clean = ThemeCss::sanitizeCss($draft);
        } catch (InvalidArgumentException $e) {
            $pdo->prepare('DELETE FROM site_settings WHERE setting_key = :k')->execute([':k' => ThemeCss::getCssDraftStorageKey()]);
            return false;
        }

        $this->upsertSiteSetting($pdo, ThemeCss::getCssStorageKey(), $clean);
        $pdo->prepare('DELETE FROM site_settings WHERE setting_key = :k')->execute([':k' => ThemeCss::getCssDraftStorageKey()]);

        AuditLogger::record($actor, 'theme.css_publish', 'settings', ThemeCss::getCssStorageKey(), [
            'sizeBytes' => strlen($clean),
        ], null, 'custom CSS published');

        return true;
    }

    /**
     * POST|PUT /api/v1/theme/tokens/reset-draft
     */
    public function themeTokensResetDraft(): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        $pdo = Database::pdo();
        $pdo->prepare('DELETE FROM site_settings WHERE setting_key = :k')->execute([':k' => 'theme_tokens_draft']);
        AuditLogger::record($actor, 'theme.tokens_reset_draft', 'settings', 'theme_tokens_draft', [], null, 'draft reset');
        Http::json(['ok' => true, 'reset' => true]);
    }

    /**
     * GET /api/v1/theme/tokens/revisions — listing saved theme token revisions.
     * settings.read; returns {ok, revisions: [...]}}.
     */
    public function themeTokenRevisions(): never
    {
        RoleMiddleware::requireCan('settings.read');
        $pdo = Database::pdo();
        $revisions = ThemeTokens::getRevisions();
        Http::json(['ok' => true, 'revisions' => $revisions]);
    }

    /**
     * POST|PUT /api/v1/theme/tokens/restore-revision — restore a theme token revision.
     * settings.save; body { index }; restores tokens from revision index → set as new draft;
     * audit theme.tokens_restore_revision; returns {ok, tokens}.
     */
    public function themeTokenRestoreRevision(): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        $pdo = Database::pdo();
        $body = Http::jsonBody();
        $index = $body['index'] ?? null;
        if (!is_numeric($index)) {
            Http::error('Revision index is required and must be a number.', 422, [
                ['path' => 'index', 'message' => 'Revision index is required and must be a number.'],
            ]);
        }

        // Get the revision tokens
        $tokens = ThemeTokens::restoreRevision((int) $index);

        // Set as draft (write to theme_tokens_draft)
        $json = json_encode($tokens, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        if ($json === false) {
            Http::error('Failed to serialize tokens.', 500);
        }
        $this->upsertSiteSetting($pdo, 'theme_tokens_draft', $json);

        // Audit the restore action
        $auditDetails = [
            'index' => (int) $index,
            'version' => $tokens['version'] ?? '1.0.0',
            'groups' => count($tokens['groups'] ?? []),
        ];
        AuditLogger::record($actor, 'theme.tokens_restore_revision', 'settings', 'theme_tokens_draft', $auditDetails, null, 'theme token revision restored: index ' . (int) $index);

        Http::json(['ok' => true, 'tokens' => $tokens]);
    }

    /**
     * GET /api/v1/theme/css — custom CSS (Phase 6.6, safe customization).
     * settings.read; returns the draft when one exists, else the published
     * theme_custom_css (empty string when neither exists).
     * Returns {ok, css, source, sizeBytes, maxBytes}.
     *
     * Phase 6.7: ?published=1 skips the draft and returns the published
     * theme_custom_css only (empty string when nothing is published) — the
     * same source the portal emits in views/layout.php and the builder
     * preview applies to its canvas.
     */
    public function themeCss(): never
    {
        RoleMiddleware::requireCan('settings.read');
        $publishedOnly = isset($_GET['published']) && (string) $_GET['published'] !== '0';
        $pdo = Database::pdo();
        $map = $this->readSiteSettingsMap($pdo, [ThemeCss::getCssDraftStorageKey(), ThemeCss::getCssStorageKey()]);
        // A draft row exists once the editor has saved (even an empty string —
        // the Reset flow saves an empty draft), so existence drives the source.
        $hasDraft = !$publishedOnly && isset($map[ThemeCss::getCssDraftStorageKey()]);
        $hasPublished = isset($map[ThemeCss::getCssStorageKey()]) && $map[ThemeCss::getCssStorageKey()] !== '';
        $source = $hasDraft ? 'draft' : ($hasPublished ? 'published' : 'none');
        $css = $hasDraft ? $map[ThemeCss::getCssDraftStorageKey()] : ($map[ThemeCss::getCssStorageKey()] ?? '');

        Http::json([
            'ok' => true,
            'css' => $css,
            'source' => $source,
            'sizeBytes' => strlen($css),
            'maxBytes' => ThemeCss::MAX_CSS_BYTES,
        ]);
    }

    /**
     * GET /api/v1/theme/css/schema — custom CSS constraints descriptor.
     * settings.read; returns {ok, schema} with maxBytes, blocked patterns and
     * allowed at-rules so the web editor can mirror validation locally.
     */
    public function themeCssSchema(): never
    {
        RoleMiddleware::requireCan('settings.read');
        Http::json(['ok' => true, 'schema' => ThemeCss::descriptor()]);
    }

    /**
     * POST|PUT /api/v1/theme/css — save custom CSS as a draft.
     * settings.save; body { css }; validates (422 with {path, code, message}
     * details on invalid/unsafe input), sanitizes, persists to
     * theme_custom_css_draft, audits theme.css_save.
     * Returns {ok, css, sizeBytes, source, maxBytes}.
     */
    public function themeCssSave(): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        $pdo = Database::pdo();
        $body = Http::jsonBody();
        $css = $body['css'] ?? null;
        if (!is_string($css)) {
            Http::error('Invalid or missing "css" string in request body.', 422, [
                ['path' => 'css', 'code' => 'missing', 'message' => 'css must be a string.'],
            ]);
        }

        $validation = ThemeCss::validateCss($css);
        if (!$validation['valid']) {
            Http::error('Invalid custom CSS.', 422, array_values($validation['details']));
        }

        try {
            $clean = ThemeCss::sanitizeCss($css);
        } catch (InvalidArgumentException $e) {
            Http::error('Invalid custom CSS.', 422, [
                ['path' => 'css', 'code' => 'unsafe', 'message' => $e->getMessage()],
            ]);
        }

        $this->upsertSiteSetting($pdo, ThemeCss::getCssDraftStorageKey(), $clean);
        AuditLogger::record($actor, 'theme.css_save', 'settings', ThemeCss::getCssDraftStorageKey(), [
            'sizeBytes' => strlen($clean),
        ], null, 'custom CSS draft saved');

        Http::json([
            'ok' => true,
            'css' => $clean,
            'sizeBytes' => strlen($clean),
            'source' => 'draft',
            'maxBytes' => ThemeCss::MAX_CSS_BYTES,
        ]);
    }

    /**
     * POST|PUT /api/v1/theme/css/publish — promote the custom CSS draft to the
     * published theme_custom_css (previous published CSS is revisioned).
     * settings.save; body { }; audits theme.css_publish (via
     * promoteCustomCssDraft); returns {ok, published, css, sizeBytes}.
     */
    public function themeCssPublish(): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        $pdo = Database::pdo();

        $promoted = $this->promoteCustomCssDraft($pdo, $actor);
        if (!$promoted) {
            Http::error('No custom CSS draft to publish.', 409, [
                ['path' => 'css', 'code' => 'no_draft', 'message' => 'No custom CSS draft to publish.'],
            ]);
        }

        $map = $this->readSiteSettingsMap($pdo, [ThemeCss::getCssStorageKey()]);
        $css = $map[ThemeCss::getCssStorageKey()] ?? '';
        Http::json([
            'ok' => true,
            'published' => true,
            'css' => $css,
            'sizeBytes' => strlen($css),
        ]);
    }

    /**
     * GET /api/v1/theme/css/revisions — list saved custom CSS revisions.
     */
    public function themeCssRevisions(): never
    {
        RoleMiddleware::requireCan('settings.read');
        $revisions = ThemeCss::getRevisions();
        Http::json(['ok' => true, 'revisions' => $revisions]);
    }

    /**
     * POST|PUT /api/v1/theme/css/restore-revision — restore a custom CSS revision as draft.
     * Body: { index }
     */
    public function themeCssRestoreRevision(): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        $pdo = Database::pdo();
        $body = Http::jsonBody();
        $index = $body['index'] ?? null;
        if (!is_numeric($index)) {
            Http::error('Revision index is required and must be a number.', 422, [
                ['path' => 'index', 'message' => 'Revision index is required and must be a number.'],
            ]);
        }
        $idx = (int) $index;
        $revisions = ThemeCss::getRevisions();
        if ($idx < 0 || $idx >= count($revisions)) {
            Http::error('Custom CSS revision not found.', 404, [
                ['path' => 'index', 'message' => 'Revision index out of range.'],
            ]);
        }

        $rawCss = ThemeCss::restoreRevision($idx);
        try {
            $clean = ThemeCss::sanitizeCss($rawCss);
        } catch (InvalidArgumentException $e) {
            Http::error('Revision CSS failed validation.', 422, [
                ['path' => 'css', 'code' => 'unsafe', 'message' => $e->getMessage()],
            ]);
        }

        $this->upsertSiteSetting($pdo, ThemeCss::getCssDraftStorageKey(), $clean);
        AuditLogger::record($actor, 'theme.css_restore_revision', 'settings', ThemeCss::getCssDraftStorageKey(), [
            'index' => $idx,
            'sizeBytes' => strlen($clean),
        ], null, 'custom CSS revision restored: index ' . $idx);

        Http::json([
            'ok' => true,
            'css' => $clean,
            'source' => 'draft',
            'sizeBytes' => strlen($clean),
        ]);
    }

    /**
     * @param array<string, mixed> $tokens
     * @return array<int, array{group: string, key: string, value: string}>
     */
    private function flattenTokens(array $tokens): array
    {
        $flat = [];
        $groups = is_array($tokens['groups'] ?? null) ? $tokens['groups'] : [];
        foreach ($groups as $groupKey => $groupVals) {
            if (!is_array($groupVals)) {
                continue;
            }
            foreach ($groupVals as $k => $v) {
                $flat[] = [
                    'group' => (string) $groupKey,
                    'key' => (string) $k,
                    'value' => (string) $v,
                ];
            }
        }
        return $flat;
    }

    /**
     * Default layout settings extracted from ThemeTokens descriptor for header/footer/navigation/cta.
     * @return array<string, mixed>
     */
    private function defaultThemeLayoutGroups(): array
    {
        $desc = ThemeTokens::descriptor();
        $out = [];
        foreach (['header', 'footer', 'navigation', 'cta'] as $gKey) {
            $groupObj = [];
            foreach ($desc['groups'] ?? [] as $g) {
                if (($g['key'] ?? '') !== $gKey) {
                    continue;
                }
                foreach ($g['tokens'] ?? [] as $tok) {
                    $groupObj[(string) $tok['key']] = $tok['default'];
                }
            }
            $out[$gKey] = $groupObj;
        }
        return $out;
    }

    /**
     * @return array{published: array<string, mixed>, draft: array<string, mixed>|null, setting: array<string, mixed>, source: string, draftPerGroup: array<string, bool>}
     */
    private function readThemeLayoutState(PDO $pdo): array
    {
        $defaults = ['version' => ThemeTokens::CURRENT_VERSION, 'groups' => $this->defaultThemeLayoutGroups()];
        $map = $this->readSiteSettingsMap($pdo, ['theme_layout', 'theme_layout_draft']);
        $pubDecoded = isset($map['theme_layout']) ? json_decode($map['theme_layout'], true) : null;
        $hasPublished = is_array($pubDecoded) && is_array($pubDecoded['groups'] ?? null);
        $published = $hasPublished
            ? ['version' => (string) ($pubDecoded['version'] ?? ThemeTokens::CURRENT_VERSION), 'groups' => array_replace_recursive($defaults['groups'], $pubDecoded['groups'])]
            : $defaults;

        $draftDecoded = isset($map['theme_layout_draft']) ? json_decode($map['theme_layout_draft'], true) : null;
        $draft = is_array($draftDecoded) && is_array($draftDecoded['groups'] ?? null)
            ? ['version' => (string) ($draftDecoded['version'] ?? ThemeTokens::CURRENT_VERSION), 'groups' => array_replace_recursive($published['groups'], $draftDecoded['groups'])]
            : null;

        $draftPerGroup = ['header' => false, 'footer' => false, 'navigation' => false, 'cta' => false];
        if ($draft !== null) {
            foreach (array_keys($draftPerGroup) as $gk) {
                $draftPerGroup[$gk] = ($draft['groups'][$gk] ?? null) !== ($published['groups'][$gk] ?? null);
            }
        }

        return [
            'published' => $published,
            'draft' => $draft,
            'setting' => $draft ?? $published,
            'source' => $draft !== null ? 'draft' : ($hasPublished ? 'settings' : 'defaults'),
            'draftPerGroup' => $draftPerGroup,
        ];
    }

    public function themeLayoutSchema(): never
    {
        RoleMiddleware::requireCan('settings.read');
        $desc = ThemeTokens::descriptor();
        $schema = [];
        foreach (['header', 'footer', 'navigation', 'cta'] as $gKey) {
            $fields = [];
            foreach ($desc['groups'] ?? [] as $g) {
                if (($g['key'] ?? '') !== $gKey) {
                    continue;
                }
                foreach ($g['tokens'] ?? [] as $tok) {
                    $fields[(string) $tok['key']] = [
                        'type' => $tok['type'],
                        'default' => $tok['default'],
                        'constraints' => $tok['constraints'] ?? [],
                    ];
                }
            }
            $schema[$gKey] = $fields;
        }
        Http::json(['ok' => true, 'version' => ThemeTokens::CURRENT_VERSION, 'schema' => $schema]);
    }

    public function themeLayout(): never
    {
        RoleMiddleware::requireCan('settings.read');
        $state = $this->readThemeLayoutState(Database::pdo());
        Http::json([
            'ok' => true,
            'setting' => $state['setting'],
            'published' => $state['published'],
            'source' => $state['source'],
            'draftPerGroup' => $state['draftPerGroup'],
        ]);
    }

    public function themeLayoutSave(): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        $body = Http::jsonBody();
        $groups = is_array($body['groups'] ?? null) ? $body['groups'] : null;
        if ($groups === null) {
            Http::error('groups object is required.', 422, [['path' => 'groups', 'message' => 'groups must be an object.']]);
        }
        $allowed = ['header', 'footer', 'navigation', 'cta'];
        $filtered = array_intersect_key($groups, array_flip($allowed));
        $candidate = ['version' => (string) ($body['version'] ?? ThemeTokens::CURRENT_VERSION), 'groups' => $filtered];
        $check = ThemeTokens::validate($candidate);
        if (!$check['valid']) {
            Http::error('Invalid theme layout settings.', 422, $check['details']);
        }
        $clean = ThemeTokens::sanitize($candidate);
        $pdo = Database::pdo();
        $state = $this->readThemeLayoutState($pdo);
        $mergedGroups = $state['setting']['groups'];
        foreach ($allowed as $gk) {
            if (array_key_exists($gk, $filtered) && isset($clean['groups'][$gk])) {
                $mergedGroups[$gk] = $clean['groups'][$gk];
            }
        }
        $draftPayload = ['version' => ThemeTokens::CURRENT_VERSION, 'groups' => $mergedGroups];
        $this->upsertSiteSetting($pdo, 'theme_layout_draft', (string) json_encode($draftPayload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
        AuditLogger::record($actor, 'theme.layout_draft_save', 'theme', 'theme_layout_draft', ['groups' => array_keys($filtered)], null, 'layout draft saved');
        $next = $this->readThemeLayoutState($pdo);
        Http::json(['ok' => true, 'setting' => $next['setting'], 'published' => $next['published'], 'source' => $next['source'], 'draftPerGroup' => $next['draftPerGroup']]);
    }

    public function themeLayoutPublish(string $group): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        $pdo = Database::pdo();
        $state = $this->readThemeLayoutState($pdo);
        if ($state['draft'] === null) {
            Http::error('No layout draft to publish.', 409);
        }
        $pubGroups = $state['published']['groups'];
        $pubGroups[$group] = $state['draft']['groups'][$group] ?? $pubGroups[$group];
        $pubPayload = ['version' => ThemeTokens::CURRENT_VERSION, 'groups' => $pubGroups];
        $this->upsertSiteSetting($pdo, 'theme_layout', (string) json_encode($pubPayload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
        $remainingDraft = $state['draft'];
        $hasDiff = false;
        foreach (['header', 'footer', 'navigation', 'cta'] as $gk) {
            if (($remainingDraft['groups'][$gk] ?? null) !== ($pubGroups[$gk] ?? null)) {
                $hasDiff = true;
                break;
            }
        }
        if ($hasDiff) {
            $this->upsertSiteSetting($pdo, 'theme_layout_draft', (string) json_encode($remainingDraft, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
        } else {
            $del = $pdo->prepare('DELETE FROM site_settings WHERE setting_key = :k');
            $del->execute([':k' => 'theme_layout_draft']);
        }
        AuditLogger::record($actor, 'theme.layout_publish', 'theme', "theme_layout.{$group}", ['group' => $group], null, 'layout group published');
        $next = $this->readThemeLayoutState($pdo);
        Http::json(['ok' => true, 'published' => true, 'setting' => $next['setting'], 'source' => $next['source'], 'draftPerGroup' => $next['draftPerGroup']]);
    }

    public function themeLayoutResetDraft(string $group): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        $pdo = Database::pdo();
        $state = $this->readThemeLayoutState($pdo);
        if ($state['draft'] !== null) {
            $nextDraft = $state['draft'];
            $nextDraft['groups'][$group] = $state['published']['groups'][$group] ?? [];
            $hasDiff = false;
            foreach (['header', 'footer', 'navigation', 'cta'] as $gk) {
                if (($nextDraft['groups'][$gk] ?? null) !== ($state['published']['groups'][$gk] ?? null)) {
                    $hasDiff = true;
                    break;
                }
            }
            if ($hasDiff) {
                $this->upsertSiteSetting($pdo, 'theme_layout_draft', (string) json_encode($nextDraft, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
            } else {
                $del = $pdo->prepare('DELETE FROM site_settings WHERE setting_key = :k');
                $del->execute([':k' => 'theme_layout_draft']);
            }
        }
        AuditLogger::record($actor, 'theme.layout_reset_draft', 'theme', "theme_layout.{$group}", ['group' => $group], null, 'layout group draft reset');
        $next = $this->readThemeLayoutState($pdo);
        Http::json(['ok' => true, 'setting' => $next['setting'], 'published' => $next['published'], 'source' => $next['source'], 'draftPerGroup' => $next['draftPerGroup']]);
    }
}
