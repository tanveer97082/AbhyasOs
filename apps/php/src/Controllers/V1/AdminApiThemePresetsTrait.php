<?php
declare(strict_types=1);

namespace App\Controllers\V1;

use App\Config\Database;
use App\Middleware\RoleMiddleware;
use App\Support\AuditLogger;
use App\Support\Http;
use App\Support\ThemePresets;
use App\Support\ThemeTokens;

/**
 * Theme overview and theme preset CRUD, publish, import, and export handlers for AdminApiController.
 */
trait AdminApiThemePresetsTrait
{
    /**
     * GET /api/v1/theme — get theme settings (staff only).
     */
    public function theme(): never
    {
        RoleMiddleware::requireCan('settings.read');
        $pdo = Database::pdo();
        $rows = $pdo->query('SELECT setting_key, setting_value FROM site_settings')->fetchAll();
        $map = [];
        foreach ($rows as $r) {
            $map[(string) $r['setting_key']] = (string) $r['setting_value'];
        }
        $themeKeys = ['default_theme', 'site_logo', 'site_favicon', 'site_title', 'default_language'];
        $theme = [];
        foreach ($themeKeys as $k) {
            if (isset($map[$k])) {
                $theme[$k] = $map[$k];
            }
        }
        if ($theme === []) {
            $theme = ['default_theme' => 'light', 'site_title' => 'AbhyasOS', 'default_language' => 'hi'];
        }

        // Sub-phase 4.4: ETag + Cache-Control for relatively static theme settings (< 300 ms p95).
        Http::cachedJson([
            'ok' => true,
            'theme' => $theme,
            'settings' => $map,
        ], 300);
    }

    /**
     * GET /api/v1/theme/presets — get all presets (both light/draft+published).
     * settings.read; returns {ok, presets: array}.
     */
    public function themePresets(): never
    {
        RoleMiddleware::requireCan('settings.read');
        $pdo = Database::pdo();
        $rows = $pdo->query('SELECT setting_key, setting_value FROM site_settings')->fetchAll();
        $map = [];
        foreach ($rows as $r) {
            $map[(string) $r['setting_key']] = (string) $r['setting_value'];
        }

        $presets = [];

        // Load presets from site_settings JSON blob
        if (isset($map['theme_presets'])) {
            $stored = json_decode($map['theme_presets'], true);
            if (is_array($stored)) {
                foreach ($stored as $p) {
                    $presets[] = [
                        'id' => $p['id'] ?? '',
                        'name' => $p['name'] ?? '',
                        'group' => $p['group'] ?? 'light',
                        'version' => $p['version'] ?? ThemePresets::CURRENT_VERSION,
                        'isLight' => $p['isLight'] ?? true,
                        'tokensSnapshot' => $p['tokensSnapshot'] ?? [],
                        'createdAt' => $p['createdAt'] ?? '',
                        'modifiedAt' => $p['modifiedAt'] ?? '',
                    ];
                }
            }
        }

        // Also include bundled default presets
        foreach (ThemePresets::defaultPresets() as $default) {
            $already = false;
            foreach ($presets as $p) {
                if ($p['id'] === $default['id'] && $p['group'] === $default['group']) {
                    $already = true;
                    break;
                }
            }
            if (!$already) {
                $presets[] = [
                    'id' => $default['id'],
                    'name' => $default['name'],
                    'group' => $default['group'],
                    'version' => $default['version'],
                    'isLight' => $default['isLight'],
                    'tokensSnapshot' => $default['tokensSnapshot'],
                    'createdAt' => $default['createdAt'],
                    'modifiedAt' => $default['modifiedAt'],
                ];
            }
        }

        Http::json(['ok' => true, 'presets' => $presets]);
    }

    /**
     * GET /api/v1/theme/presets/schema — return presets descriptor.
     * Returns version, supported preset groups, preset types + their allowed token groups.
     */
    public function themePresetsSchema(): never
    {
        RoleMiddleware::requireCan('settings.read');
        Http::json(['ok' => true, 'schema' => ThemePresets::descriptor()]);
    }

    /**
     * POST|PUT /api/v1/theme/presets — save a preset.
     * Body: { preset: {...} }; validate/sanitize/migrate; persist; audit theme.presets_save.
     * Returns {ok, preset}.
     */
    public function themePresetsSave(): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        $pdo = Database::pdo();
        $body = Http::jsonBody();
        $preset = $body['preset'] ?? null;
        if (!is_array($preset)) {
            Http::error('Invalid or missing "preset" object in request body.', 422);
        }

        // Validate
        $validation = ThemePresets::validate($preset);
        if (!$validation['valid']) {
            Http::error('Invalid preset.', 422, array_values($validation['details']));
        }

        // Sanitize
        $sanitized = ThemePresets::sanitize($preset);

        // Migrate
        $migration = ThemePresets::migrate($sanitized);
        if ($migration['migrated'] === false && $sanitized['version'] !== ThemePresets::CURRENT_VERSION) {
            Http::error('Unsupported preset version: ' . self::esc((string) $sanitized['version']) . '. Supported: ' . implode(', ', ThemePresets::SUPPORTED_VERSIONS) . '.', 422, [
                ['path' => 'version', 'message' => 'Unsupported preset version: ' . self::esc((string) $sanitized['version']) . '. Supported: ' . implode(', ', ThemePresets::SUPPORTED_VERSIONS) . '.'],
            ]);
        }
        $preset = $migration['preset'] ?? $sanitized;

        $json = json_encode($preset, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        if ($json === false) {
            Http::error('Failed to serialize preset.', 500);
        }

        // Persist to site_settings as a JSON blob (theme_presets key)
        $this->upsertSiteSetting($pdo, 'theme_presets', $json);

        $auditDetails = [
            'id' => $preset['id'] ?? '',
            'name' => $preset['name'] ?? '',
            'version' => $preset['version'],
            'groups' => count($preset['tokensSnapshot'] ?? []),
        ];
        if ($migration['migrated'] === true && $migration['migrationNotes'] !== []) {
            $auditDetails['migrated'] = true;
            $auditDetails['migrationNotes'] = $migration['migrationNotes'];
        }
        AuditLogger::record($actor, 'theme.presets_save', 'settings', 'theme_presets', $auditDetails, null, 'preset saved: ' . self::esc($preset['id'] ?? 'unknown'));

        Http::json([
            'ok' => true,
            'preset' => $preset,
            'migrated' => $migration['migrated'],
            'migrationNotes' => $migration['migrationNotes'],
        ]);
    }

    /**
     * POST|PUT /api/v1/theme/presets/publish — publish a preset's tokens.
     * Body: { presetId }; that preset's tokens → published theme_tokens (for light/dark as appropriate),
     * clear presets draft, audit theme.presets_publish; 409 if preset not found or has no tokens.
     */
    public function themePresetsPublish(): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        $pdo = Database::pdo();
        $body = Http::jsonBody();
        $presetId = $body['presetId'] ?? null;
        if (!is_string($presetId) || $presetId === '') {
            Http::error('Preset id is required.', 422, [
                ['path' => 'presetId', 'message' => 'Preset id is required.'],
            ]);
        }

        // Load all settings to find the preset
        $rows = $pdo->query('SELECT setting_key, setting_value FROM site_settings')->fetchAll();
        $map = [];
        foreach ($rows as $r) {
            $map[(string) $r['setting_key']] = (string) $r['setting_value'];
        }

        // Check if preset exists in stored presets
        $preset = null;
        if (isset($map['theme_presets'])) {
            $stored = json_decode($map['theme_presets'], true);
            if (is_array($stored)) {
                foreach ($stored as $p) {
                    if ($p['id'] === $presetId) {
                        $preset = $p;
                        break;
                    }
                }
            }
        }

        // If not found in stored, check bundled defaults
        if ($preset === null) {
            foreach (ThemePresets::defaultPresets() as $default) {
                if ($default['id'] === $presetId) {
                    $preset = $default;
                    break;
                }
            }
        }

        if ($preset === null) {
            Http::error('Preset not found.', 409, [
                ['path' => 'presetId', 'message' => 'Preset not found.'],
            ]);
        }

        // Check that tokensSnapshot is present and non-empty
        $tokensSnapshot = $preset['tokensSnapshot'] ?? [];
        if (!is_array($tokensSnapshot) || $tokensSnapshot === []) {
            Http::error('Preset has no tokens.', 409, [
                ['path' => 'presetId', 'message' => 'Preset has no tokens to publish.'],
            ]);
        }

        // Determine light/dark based on the preset's group
        $isLight = $preset['isLight'] ?? true;

        // Merge preset tokens with appropriate defaults
        $baseTokens = ThemeTokens::defaults($isLight ? 'light' : 'dark');
        $merged = $baseTokens;
        $mergedGroups = is_array($merged['groups'] ?? null) ? $merged['groups'] : [];
        $presetTokens = is_array($tokensSnapshot['groups'] ?? null) ? $tokensSnapshot['groups'] : [];
        foreach ($presetTokens as $groupKey => $groupValues) {
            if (!is_array($groupValues)) continue;
            foreach ($groupValues as $tokenKey => $value) {
                $mergedGroups[$groupKey][$tokenKey] = $value;
            }
        }
        $merged['groups'] = $mergedGroups;

        // Validate merged tokens
        $validation = ThemeTokens::validate($merged);
        if (!$validation['valid']) {
            Http::error('Invalid design tokens from preset.', 422, array_values($validation['details']));
        }

        // Sanitize merged tokens
        $merged = ThemeTokens::sanitize($merged);

        $json = json_encode($merged, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        if ($json === false) {
            Http::error('Failed to serialize tokens.', 500);
        }

        // Write to theme_tokens (published)
        $this->upsertSiteSetting($pdo, 'theme_tokens', $json);

        // Clear any existing draft
        $pdo->prepare('DELETE FROM site_settings WHERE setting_key = :k')->execute([':k' => 'theme_tokens_draft']);

        $auditDetails = [
            'presetId' => $presetId,
            'isLight' => $isLight,
            'version' => $merged['version'],
            'groups' => count($merged['groups'] ?? []),
        ];
        AuditLogger::record($actor, 'theme.presets_publish', 'settings', 'theme_tokens', $auditDetails, null, 'preset published: ' . self::esc($presetId));

        Http::json([
            'ok' => true,
            'presetId' => $presetId,
            'published' => true,
        ]);
    }

    /**
     * POST|PUT /api/v1/theme/presets/import — import a preset from JSON.
     * Body: { json } (preset JSON, possibly from another install); validate/sanitize/migrate; persist; audit theme.presets_import; return {ok, preset}.
     */
    public function themePresetsImport(): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            // Lock the theme_presets row to prevent concurrent read-modify-write races.
            $lockStmt = $pdo->prepare("SELECT setting_value FROM site_settings WHERE setting_key = 'theme_presets' FOR UPDATE");
            $lockStmt->execute();
            $lockStmt->fetch();

            $body = Http::jsonBody();
        $json = $body['json'] ?? null;
        if (!is_string($json)) {
            Http::error('Invalid or missing "json" body.', 422);
        }

        // Decode the JSON
        $preset = json_decode($json, true);
        if (!is_array($preset)) {
            Http::error('Invalid preset JSON.', 422, [
                ['path' => 'json', 'message' => 'Preset JSON is not a valid object.'],
            ]);
        }

        // Validate against schema
        $validation = ThemePresets::validate($preset);
        if (!$validation['valid']) {
            Http::error('Invalid preset.', 422, array_values($validation['details']));
        }

        // Sanitize
        $sanitized = ThemePresets::sanitize($preset);

        // Migrate
        $migration = ThemePresets::migrate($sanitized);
        if ($migration['migrated'] === false && $sanitized['version'] !== ThemePresets::CURRENT_VERSION) {
            Http::error('Unsupported preset version: ' . self::esc((string) $sanitized['version']) . '. Supported: ' . implode(', ', ThemePresets::SUPPORTED_VERSIONS) . '.', 422, [
                ['path' => 'version', 'message' => 'Unsupported preset version: ' . self::esc((string) $sanitized['version']) . '. Supported: ' . implode(', ', ThemePresets::SUPPORTED_VERSIONS) . '.'],
            ]);
        }
        $preset = $migration['preset'] ?? $sanitized;

        $jsonOut = json_encode($preset, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        if ($jsonOut === false) {
            Http::error('Failed to serialize preset.', 500);
        }

        // Persist: add or update in the theme_presets blob
        $rows = $pdo->query('SELECT setting_key, setting_value FROM site_settings')->fetchAll();
        $map = [];
        foreach ($rows as $r) {
            $map[(string) $r['setting_key']] = (string) $r['setting_value'];
        }

        $existing = [];
        if (isset($map['theme_presets'])) {
            $existing = json_decode($map['theme_presets'], true);
            if (!is_array($existing)) {
                $existing = [];
            }
        }

        // Replace or add the preset (by id)
        $found = false;
        foreach ($existing as $idx => $p) {
            if ($p['id'] === $preset['id']) {
                $existing[$idx] = $preset;
                $found = true;
                break;
            }
        }
        if (!$found) {
            $existing[] = $preset;
        }

        $newBlob = json_encode($existing, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        if ($newBlob === false) {
            Http::error('Failed to serialize presets blob.', 500);
        }

        $this->upsertSiteSetting($pdo, 'theme_presets', $newBlob);

        $auditDetails = [
            'importedId' => $preset['id'] ?? '',
            'source' => 'import',
            'version' => $preset['version'],
        ];
        AuditLogger::record($actor, 'theme.presets_import', 'settings', 'theme_presets', $auditDetails, null, 'preset imported: ' . self::esc($preset['id'] ?? 'unknown'));

        $pdo->commit();

        Http::json([
            'ok' => true,
            'preset' => $preset,
        ]);
    } catch (\Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

    /**
     * POST|PUT /api/v1/theme/presets/export — export a preset JSON for download.
     * Body: { presetId }; returns the preset JSON; audit theme.presets_export.
     */
    public function themePresetsExport(): never
    {
        $actor = RoleMiddleware::requireCan('settings.read');
        $pdo = Database::pdo();
        $body = Http::jsonBody();
        $presetId = $body['presetId'] ?? null;
        if (!is_string($presetId) || $presetId === '') {
            Http::error('Preset id is required.', 422, [
                ['path' => 'presetId', 'message' => 'Preset id is required.'],
            ]);
        }
        // Header-safe preset id: reject CR/LF and dangerous chars to prevent CRLF header injection.
        if (preg_match('/^[A-Za-z0-9_.\-]+$/', $presetId) !== 1) {
            Http::error('Invalid preset id.', 422, [
                ['path' => 'presetId', 'message' => 'Invalid preset id.'],
            ]);
        }

        // Load all settings to find the preset
        $rows = $pdo->query('SELECT setting_key, setting_value FROM site_settings')->fetchAll();
        $map = [];
        foreach ($rows as $r) {
            $map[(string) $r['setting_key']] = (string) $r['setting_value'];
        }

        // Check if preset exists in stored presets
        $preset = null;
        if (isset($map['theme_presets'])) {
            $stored = json_decode($map['theme_presets'], true);
            if (is_array($stored)) {
                foreach ($stored as $p) {
                    if ($p['id'] === $presetId) {
                        $preset = $p;
                        break;
                    }
                }
            }
        }

        // If not found in stored, check bundled defaults
        if ($preset === null) {
            foreach (ThemePresets::defaultPresets() as $default) {
                if ($default['id'] === $presetId) {
                    $preset = $default;
                    break;
                }
            }
        }

        if ($preset === null) {
            Http::error('Preset not found.', 404, [
                ['path' => 'presetId', 'message' => 'Preset not found.'],
            ]);
        }

        $json = json_encode($preset, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        if ($json === false) {
            Http::error('Failed to serialize preset.', 500);
        }

        // Set headers for file download
        header('Content-Type: application/json');
        header('Content-Disposition: attachment; filename="preset-' . $presetId . '.json"');
        header('Cache-Control: max-age=0, must-revalidate');
        header('Content-Length: ' . strlen($json));

        echo $json;
        exit;
    }

    /**
     * POST|PUT /api/v1/theme/presets/reset-draft — reset the presets draft.
     * Body: { presetId? }; deletes theme_presets_draft; audit theme.presets_reset_draft.
     */
    public function themePresetsResetDraft(): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        $pdo = Database::pdo();
        $pdo->prepare('DELETE FROM site_settings WHERE setting_key = :k')->execute([':k' => 'theme_presets_draft']);
        AuditLogger::record($actor, 'theme.presets_reset_draft', 'settings', 'theme_presets_draft', [], null, 'presets draft reset');
        Http::json(['ok' => true, 'reset' => true]);
    }
}
