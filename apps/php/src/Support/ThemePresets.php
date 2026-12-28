<?php
declare(strict_types=1);

namespace App\Support;

/**
 * Versioned presets system for the Phase 6 theme editor.
 *
 * Named, importable/exportable presets (Corporate, Educational, Minimal,
 * plus admin-created) that capture a full snapshot of theme tokens.
 *
 * Storage: site_settings rows `theme_presets` (published) and
 * `theme_presets_draft` (draft); each row stores a JSON array of preset
 * objects keyed by preset id.
 *
 * Zero dependencies: pure PHP 8.2+, no composer packages.
 * No arbitrary PHP/JavaScript execution is possible through this contract.
 */
final class ThemePresets
{
    /** Current preset schema version. */
    public const CURRENT_VERSION = '1.0.0';

    /** Supported preset schema versions. */
    public const SUPPORTED_VERSIONS = [self::CURRENT_VERSION];

    /** Preset types that are pre-installed and immediately usable. */
    public const PRESET_TYPE_LIGHT = 'light';
    public const PRESET_TYPE_DARK = 'dark';

    /** Pre-built preset IDs (never deleted by admins). */
    public const PRESET_CORPORATE_LIGHT   = 'corporate-light';
    public const PRESET_CORPORATE_DARK    = 'corporate-dark';
    public const PRESET_EDUCATIONAL_LIGHT = 'educational-light';
    public const PRESET_EDUCATIONAL_DARK  = 'educational-dark';
    public const PRESET_MINIMAL_LIGHT     = 'minimal-light';
    public const PRESET_MINIMAL_DARK      = 'minimal-dark';

    /** All preset IDs that ship with the product. */
    public const SHIPPED_PRESETS = [
        self::PRESET_CORPORATE_LIGHT,
        self::PRESET_CORPORATE_DARK,
        self::PRESET_EDUCATIONAL_LIGHT,
        self::PRESET_EDUCATIONAL_DARK,
        self::PRESET_MINIMAL_LIGHT,
        self::PRESET_MINIMAL_DARK,
    ];

    /**
     * Preset descriptor exposed at GET /api/v1/theme/presets/schema.
     *
     * @return array{version:string, supportedVersions:string[], presetTypes:string[], presetGroups:array<string, array<array-key, mixed>>>}
     */
    public static function descriptor(): array
    {
        return [
            'version' => self::CURRENT_VERSION,
            'supportedVersions' => [self::CURRENT_VERSION],
            'presetTypes' => [self::PRESET_TYPE_LIGHT, self::PRESET_TYPE_DARK],
            'presetGroups' => [
                'color' => [
                    'brand', 'brand-hover', 'surface', 'bg', 'surface-subtle',
                    'ink', 'ink-2', 'muted', 'border', 'border-strong',
                    'ok', 'ok-soft', 'ok-ink', 'warn', 'warn-soft', 'warn-ink',
                    'danger', 'danger-soft', 'danger-ink', 'ring',
                ],
                'typography' => [
                    'font-family-body', 'font-family-heading', 'font-family-mono',
                    'font-scale-base', 'font-scale-sm', 'font-scale-lg', 'font-scale-xl',
                    'line-height',
                ],
                'spacing' => [
                    'spacing-xs', 'spacing-sm', 'spacing-md', 'spacing-lg', 'spacing-xl',
                ],
                'radius' => [
                    'radius-sm', 'radius-md', 'radius-lg', 'radius-xl',
                ],
                'shadow' => [
                    'shadow-sm', 'shadow-md', 'shadow-lg',
                ],
                'layout' => [
                    'content-width',
                ],
            ],
        ];
    }

    /**
     * Validate a preset against the schema.
     *
     * @param array<string, mixed> $preset
     * @return array{valid: bool, details: array<int, array{path: string, message: string}>}
     */
    public static function validate(array $preset): array
    {
        $details = [];

        // id
        if (!isset($preset['id']) || !is_string($preset['id']) || $preset['id'] === '') {
            $details[] = ['path' => 'id', 'message' => 'Preset id is required and must be a non-empty string.'];
        } elseif (preg_match('/^[A-Za-z0-9_-]+$/', $preset['id']) !== 1) {
            $details[] = ['path' => 'id', 'message' => 'Preset id may contain only letters, digits, underscore, and hyphen.'];
        } elseif (mb_strlen($preset['id'], '8bit') > 64) {
            $details[] = ['path' => 'id', 'message' => 'Preset id max 64 characters.'];
        }

        // name
        if (!isset($preset['name']) || !is_string($preset['name']) || $preset['name'] === '') {
            $details[] = ['path' => 'name', 'message' => 'Preset name is required and must be a non-empty string.'];
        } elseif (mb_strlen($preset['name'], '8bit') > 100) {
            $details[] = ['path' => 'name', 'message' => 'Preset name max 100 characters.'];
        }

        // type
        if (!isset($preset['type']) || !in_array($preset['type'], [self::PRESET_TYPE_LIGHT, self::PRESET_TYPE_DARK], true)) {
            $details[] = ['path' => 'type', 'message' => 'Preset type must be "light" or "dark".'];
        }

        // tokensSnapshot
        $tokens = $preset['tokensSnapshot'] ?? null;
        if (!is_array($tokens)) {
            $details[] = ['path' => 'tokensSnapshot', 'message' => 'tokensSnapshot must be an object (key/value map).'];
            return ['valid' => $details === [], 'details' => array_values($details)];
        }

        // Validate each token key/value
        $allowedGroups = [
            'color' => true,
            'typography' => true,
            'spacing' => true,
            'radius' => true,
            'shadow' => true,
            'layout' => true,
        ];

        foreach ($tokens as $key => $value) {
            // Parse group and token name from key format: "group-tokenkey"
            // e.g. "color-brand", "spacing-md", "font-family-body"
            $parts = explode('-', $key, 2);
            $group = $parts[0] ?? '';
            $token = $parts[1] ?? '';

            if (!isset($allowedGroups[$group])) {
                $details[] = ['path' => $key, 'message' => 'Token group "' . self::esc($group) . '" is not allowed.'];
                continue;
            }

            // Basic type checks
            if ($group === 'color' && !is_string($value)) {
                $details[] = ['path' => $key, 'message' => 'Color token must be a string.'];
            } elseif ($group === 'spacing' && !is_string($value)) {
                $details[] = ['path' => $key, 'message' => 'Spacing token must be a string.'];
            } elseif ($group === 'radius' && !is_string($value)) {
                $details[] = ['path' => $key, 'message' => 'Radius token must be a string.'];
            } elseif ($group === 'shadow' && !is_string($value)) {
                $details[] = ['path' => $key, 'message' => 'Shadow token must be a string.'];
            } elseif ($group === 'layout' && !is_string($value)) {
                $details[] = ['path' => $key, 'message' => 'Layout token must be a string.'];
            } elseif ($group === 'typography' && !is_string($value)) {
                $details[] = ['path' => $key, 'message' => 'Typography token must be a string.'];
            }
        }

        // Reject tokens with dangerous schemes
        foreach ($tokens as $key => $value) {
            if (is_string($value) && preg_match('/\b(javascript|data|vbscript):/i', $value) === 1) {
                $details[] = ['path' => $key, 'message' => 'Token value must not contain javascript:/data:/vbscript: URLs.'];
            }
        }

        return ['valid' => $details === [], 'details' => array_values($details)];
    }

    /**
     * Sanitize a preset before persistence: clean token values defensively.
     * Input is not mutated; a new array is returned.
     *
     * @param array<string, mixed> $preset
     * @return array<string, mixed>
     */
    public static function sanitize(array $preset): array
    {
        $out = $preset;
        $tokens = $out['tokensSnapshot'] ?? [];
        if (!is_array($tokens)) {
            return $out;
        }
        $clean = [];
        foreach ($tokens as $key => $value) {
            if (!is_string($value)) {
                $clean[$key] = '';
                continue;
            }
            // Defensive: strip javascript:/data:/vbscript: and protocol-relative
            $clean[$key] = preg_replace('/\b(javascript|data|vbscript):/i', '', $value);
            $clean[$key] = preg_replace('/^\/\//', '', $clean[$key]);
        }
        $out['tokensSnapshot'] = $clean;
        return $out;
    }

    /**
     * Migrate a preset from an older supported version to CURRENT_VERSION.
     *
     * @param array<string, mixed> $preset
     * @return array{preset: array<string, mixed>, migrated: bool, migrationNotes: array<int, string>}
     */
    public static function migrate(array $preset): array
    {
        $notes = [];
        $version = (string) ($preset['version'] ?? '');

        if ($version !== self::CURRENT_VERSION && !in_array($version, ['0.9.0'], true)) {
            return [
                'preset' => $preset,
                'migrated' => false,
                'migrationNotes' => ['Version ' . self::esc($version) . ' is not a migratable preset schema version.'],
            ];
        }

        // Ensure required fields exist
        if (!isset($preset['id'])) {
            $preset['id'] = 'preset_mig_' . bin2hex(random_bytes(3));
            $notes[] = 'preset: added missing id (generated).';
        }
        if (!isset($preset['name'])) {
            $preset['name'] = 'New Preset';
            $notes[] = 'preset: added missing name (default).';
        }
        if (!isset($preset['type'])) {
            $preset['type'] = self::PRESET_TYPE_LIGHT;
            $notes[] = 'preset: added missing type (default light).';
        }
        if (!isset($preset['tokensSnapshot'])) {
            $preset['tokensSnapshot'] = [];
            $notes[] = 'preset: added empty tokensSnapshot.';
        } elseif (!is_array($preset['tokensSnapshot'])) {
            $preset['tokensSnapshot'] = [];
            $notes[] = 'preset: dropped invalid tokensSnapshot; using empty.';
        }

        // Ensure tokens are clean strings
        foreach ($preset['tokensSnapshot'] as $k => $v) {
            if (!is_string($v)) {
                $preset['tokensSnapshot'][$k] = (string) $v;
                $notes[] = "preset: coerced token '{$k}' to string.";
            }
        }

        return ['preset' => $preset, 'migrated' => true, 'migrationNotes' => $notes];
    }

    /**
     * Built-in shipped presets for Corporate, Educational, and Minimal styles.
     *
     * @return array<int, array<string, mixed>>
     */
    public static function defaultPresets(): array
    {
        $lightBase = ThemeTokens::defaults('light');
        $darkBase = ThemeTokens::defaults('dark');
        $defs = [
            [
                'id' => self::PRESET_EDUCATIONAL_LIGHT,
                'name' => 'Educational Light (Default)',
                'group' => self::PRESET_TYPE_LIGHT,
                'type' => self::PRESET_TYPE_LIGHT,
                'isLight' => true,
                'brand' => '#059669',
                'brandHover' => '#047857',
                'bg' => '#f8fafc',
            ],
            [
                'id' => self::PRESET_EDUCATIONAL_DARK,
                'name' => 'Educational Dark',
                'group' => self::PRESET_TYPE_DARK,
                'type' => self::PRESET_TYPE_DARK,
                'isLight' => false,
                'brand' => '#10b981',
                'brandHover' => '#059669',
                'bg' => '#0f172a',
            ],
            [
                'id' => self::PRESET_CORPORATE_LIGHT,
                'name' => 'Corporate Light',
                'group' => self::PRESET_TYPE_LIGHT,
                'type' => self::PRESET_TYPE_LIGHT,
                'isLight' => true,
                'brand' => '#2563eb',
                'brandHover' => '#1d4ed8',
                'bg' => '#f8fafc',
            ],
            [
                'id' => self::PRESET_CORPORATE_DARK,
                'name' => 'Corporate Dark',
                'group' => self::PRESET_TYPE_DARK,
                'type' => self::PRESET_TYPE_DARK,
                'isLight' => false,
                'brand' => '#3b82f6',
                'brandHover' => '#2563eb',
                'bg' => '#0b1120',
            ],
            [
                'id' => self::PRESET_MINIMAL_LIGHT,
                'name' => 'Minimal Light',
                'group' => self::PRESET_TYPE_LIGHT,
                'type' => self::PRESET_TYPE_LIGHT,
                'isLight' => true,
                'brand' => '#111827',
                'brandHover' => '#374151',
                'bg' => '#ffffff',
            ],
            [
                'id' => self::PRESET_MINIMAL_DARK,
                'name' => 'Minimal Dark',
                'group' => self::PRESET_TYPE_DARK,
                'type' => self::PRESET_TYPE_DARK,
                'isLight' => false,
                'brand' => '#e5e7eb',
                'brandHover' => '#d1d5db',
                'bg' => '#09090b',
            ],
        ];

        $out = [];
        foreach ($defs as $d) {
            $snapshot = $d['isLight'] ? $lightBase : $darkBase;
            $snapshot['groups']['color']['brand'] = $d['brand'];
            $snapshot['groups']['color']['brand-hover'] = $d['brandHover'];
            $snapshot['groups']['color']['bg'] = $d['bg'];
            $out[] = [
                'id' => $d['id'],
                'name' => $d['name'],
                'group' => $d['group'],
                'type' => $d['type'],
                'version' => self::CURRENT_VERSION,
                'isLight' => $d['isLight'],
                'tokensSnapshot' => $snapshot,
                'createdAt' => '2026-01-01T00:00:00Z',
                'modifiedAt' => '2026-01-01T00:00:00Z',
            ];
        }
        return $out;
    }

    public static function esc(string $s): string
    {
        return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
}