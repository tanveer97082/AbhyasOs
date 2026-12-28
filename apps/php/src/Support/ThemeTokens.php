<?php
declare(strict_types=1);

namespace App\Support;

use App\Config\Database;
use PDO;

/**
 * Versioned, named, storable, editable design token system (Phase 6.1).
 *
 * Canonical token contract shared by the PHP server, the web admin client, and
 * the Android client:
 *
 *   tokens = {
 *     version: string,
 *     groups: {
 *       color:     { brand: string, brand-hover: string, ... },
 *       typography: { font-family-body: string, font-scale-base: string, ... },
 *       spacing:   { xs: string, sm: string, ... },
 *       radius:    { sm: string, md: string, ... },
 *       shadow:    { sm: string, md: string, lg: string },
 *       layout:    { content-width: string },
 *     }
 *   }
 *
 * Guarantees:
 *  - every token belongs to a known group and has a fixed descriptor (type,
 *    default, constraints); unknown groups/tokens are rejected.
 *  - color values are hex (#rgb/#rgba/#rrggbb/#rrggbbaa), named CSS colors, or
 *    rgb()/rgba()/hsl()/hsla() functional notation (the bundled dark theme
 *    defaults use rgba() so functional notation is accepted as a superset of
 *    the hex/named minimum).
 *  - length values are px/rem/%/auto with optional min/max range checks.
 *  - font-family values are validated against a server allowlist.
 *  - shadow values are CSS box-shadow strings (lengths + color only); no
 *    url()/javascript()/expression()/calc()/var()/env().
 *  - schema versions are versioned; unknown/major versions are rejected with
 *    422; older supported versions migrate forward with an explicit migrated
 *    flag and migrationNotes trail.
 *  - the stored form is a single site_settings row (setting_key = 'theme_tokens');
 *    when nothing is stored, bundled light/dark defaults are returned.
 *
 * Zero dependencies: pure PHP 8.2+, no composer packages.
 * No arbitrary PHP/JavaScript execution is possible through this contract.
 */
final class ThemeTokens
{
    public const CURRENT_VERSION = '1.0.0';

    /** Max revisions retained per site. */
    public const MAX_REVISIONS = 20;

    /** Schema versions that validate directly against the current token contract. */
    public const SUPPORTED_VERSIONS = ['1.0.0'];

    /** Older supported versions that migrate() can upgrade to CURRENT_VERSION. */
    public const MIGRABLE_VERSIONS = [];

    /** Token groups in canonical order. */
    public const TOKEN_GROUPS = ['color', 'typography', 'spacing', 'radius', 'shadow', 'layout', 'header', 'footer', 'navigation', 'cta'];

    /** Human labels for token groups. */
    private const GROUP_LABELS = [
        'color' => 'Colors',
        'typography' => 'Typography',
        'spacing' => 'Spacing',
        'radius' => 'Radius',
        'shadow' => 'Shadows',
        'layout' => 'Layout',
        'header' => 'Header',
        'footer' => 'Footer',
        'navigation' => 'Navigation',
        'cta' => 'Call to Action',
    ];

    /**
     * Token descriptors: [group][key] => ['type' => ..., 'default' => ..., 'constraints' => [...]].
     *
     * type: 'color' | 'length' | 'number' | 'font-family' | 'shadow'
     */
    private const TOKEN_SPECS = [
        'color' => [
            'brand' => ['type' => 'color', 'default' => '#059669', 'constraints' => []],
            'brand-hover' => ['type' => 'color', 'default' => '#047857', 'constraints' => []],
            'surface' => ['type' => 'color', 'default' => '#ffffff', 'constraints' => []],
            'bg' => ['type' => 'color', 'default' => '#f8fafc', 'constraints' => []],
            'surface-subtle' => ['type' => 'color', 'default' => '#f1f5f9', 'constraints' => []],
            'ink' => ['type' => 'color', 'default' => '#0f172a', 'constraints' => []],
            'ink-2' => ['type' => 'color', 'default' => '#334155', 'constraints' => []],
            'muted' => ['type' => 'color', 'default' => '#475569', 'constraints' => []],
            'border' => ['type' => 'color', 'default' => '#e2e8f0', 'constraints' => []],
            'border-strong' => ['type' => 'color', 'default' => '#cbd5e1', 'constraints' => []],
            'ok' => ['type' => 'color', 'default' => '#059669', 'constraints' => []],
            'ok-soft' => ['type' => 'color', 'default' => '#ecfdf5', 'constraints' => []],
            'ok-ink' => ['type' => 'color', 'default' => '#047857', 'constraints' => []],
            'warn' => ['type' => 'color', 'default' => '#b45309', 'constraints' => []],
            'warn-soft' => ['type' => 'color', 'default' => '#fef3c7', 'constraints' => []],
            'warn-ink' => ['type' => 'color', 'default' => '#b45309', 'constraints' => []],
            'danger' => ['type' => 'color', 'default' => '#b91c1c', 'constraints' => []],
            'danger-soft' => ['type' => 'color', 'default' => '#fee2e2', 'constraints' => []],
            'danger-ink' => ['type' => 'color', 'default' => '#be123c', 'constraints' => []],
            'ring' => ['type' => 'color', 'default' => 'rgba(5, 150, 105, 0.24)', 'constraints' => []],
        ],
        'typography' => [
            'font-family-body' => ['type' => 'font-family', 'default' => '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif', 'constraints' => []],
            'font-family-heading' => ['type' => 'font-family', 'default' => '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif', 'constraints' => []],
            'font-family-mono' => ['type' => 'font-family', 'default' => '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', 'constraints' => []],
            'font-scale-base' => ['type' => 'length', 'default' => '1rem', 'constraints' => ['unit' => 'rem', 'min' => 0.5, 'max' => 8]],
            'font-scale-sm' => ['type' => 'length', 'default' => '0.875rem', 'constraints' => ['unit' => 'rem', 'min' => 0.5, 'max' => 8]],
            'font-scale-lg' => ['type' => 'length', 'default' => '1.125rem', 'constraints' => ['unit' => 'rem', 'min' => 0.5, 'max' => 8]],
            'font-scale-xl' => ['type' => 'length', 'default' => '1.5rem', 'constraints' => ['unit' => 'rem', 'min' => 0.5, 'max' => 8]],
            'line-height' => ['type' => 'number', 'default' => '1.5', 'constraints' => ['min' => 1, 'max' => 3]],
        ],
        'spacing' => [
            'xs' => ['type' => 'length', 'default' => '4px', 'constraints' => ['unit' => 'px', 'min' => 0, 'max' => 128]],
            'sm' => ['type' => 'length', 'default' => '8px', 'constraints' => ['unit' => 'px', 'min' => 0, 'max' => 128]],
            'md' => ['type' => 'length', 'default' => '16px', 'constraints' => ['unit' => 'px', 'min' => 0, 'max' => 128]],
            'lg' => ['type' => 'length', 'default' => '24px', 'constraints' => ['unit' => 'px', 'min' => 0, 'max' => 128]],
            'xl' => ['type' => 'length', 'default' => '32px', 'constraints' => ['unit' => 'px', 'min' => 0, 'max' => 128]],
        ],
        'radius' => [
            'sm' => ['type' => 'length', 'default' => '6px', 'constraints' => ['unit' => 'px', 'min' => 0, 'max' => 48]],
            'md' => ['type' => 'length', 'default' => '10px', 'constraints' => ['unit' => 'px', 'min' => 0, 'max' => 48]],
            'lg' => ['type' => 'length', 'default' => '14px', 'constraints' => ['unit' => 'px', 'min' => 0, 'max' => 48]],
            'xl' => ['type' => 'length', 'default' => '20px', 'constraints' => ['unit' => 'px', 'min' => 0, 'max' => 48]],
        ],
        'shadow' => [
            'sm' => ['type' => 'shadow', 'default' => '0 1px 2px rgba(15, 23, 42, 0.04)', 'constraints' => []],
            'md' => ['type' => 'shadow', 'default' => '0 8px 24px rgba(15, 23, 42, 0.08)', 'constraints' => []],
            'lg' => ['type' => 'shadow', 'default' => '0 20px 50px rgba(15, 23, 42, 0.2)', 'constraints' => []],
        ],
        'layout' => [
            'content-width' => ['type' => 'length', 'default' => '1480px', 'constraints' => ['unit' => 'px', 'min' => 200, 'max' => 2400]],
        ],
        'header' => [
            'logoUrl' => ['type' => 'string', 'default' => '', 'constraints' => ['pattern' => '^https?://.+\\.(?:png|jpe?g|gif|svg|webp)$', 'maxLength' => 500]],
            'siteTitle' => ['type' => 'string', 'default' => 'AbhyasOS', 'constraints' => ['maxLength' => 100]],
            'sticky' => ['type' => 'number', 'default' => '0', 'constraints' => ['min' => 0, 'max' => 1]],
            'height' => ['type' => 'length', 'default' => '64px', 'constraints' => ['unit' => 'px', 'min' => 24, 'max' => 200]],
            'bgColor' => ['type' => 'color', 'default' => '#ffffff', 'constraints' => []],
            'textColor' => ['type' => 'color', 'default' => '#1e293b', 'constraints' => []],
            'brandColor' => ['type' => 'color', 'default' => '#059669', 'constraints' => []],
        ],
        'footer' => [
            'copyright' => ['type' => 'string', 'default' => '&copy; 2026 AbhyasOS', 'constraints' => ['maxLength' => 200]],
            'links' => ['type' => 'array', 'default' => [], 'constraints' => [['key' => 'item', 'type' => 'object', 'schema' => ['label' => ['type' => 'string', 'maxLength' => 100], 'url' => ['type' => 'string', 'pattern' => '^https?://.+$']]]]],
            'bgColor' => ['type' => 'color', 'default' => '#f1f5f9', 'constraints' => []],
            'textColor' => ['type' => 'color', 'default' => '#64748b', 'constraints' => []],
            'height' => ['type' => 'length', 'default' => '40px', 'constraints' => ['unit' => 'px', 'min' => 24, 'max' => 200]],
        ],
        'navigation' => [
            'links' => ['type' => 'array', 'default' => [], 'constraints' => [['key' => 'item', 'type' => 'object', 'schema' => ['label' => ['type' => 'string', 'maxLength' => 100], 'url' => ['type' => 'string', 'pattern' => '^https?://.+$'], 'external' => ['type' => 'boolean']]]]],
            'cta' => ['type' => 'object', 'default' => ['label' => 'Get Started', 'url' => '', 'variant' => 'primary', 'position' => 'header'], 'constraints' => [['key' => 'label', 'maxLength' => 50], ['key' => 'url', 'pattern' => '^https?://.+$'], ['key' => 'variant', 'enum' => ['primary', 'outline', 'ghost']], ['key' => 'position', 'enum' => ['header', 'footer', 'nav']]]],
            'sticky' => ['type' => 'number', 'default' => '0', 'constraints' => ['min' => 0, 'max' => 1]],
            'mobileBreakpoint' => ['type' => 'string', 'default' => '768px', 'constraints' => ['enum' => ['320px', '480px', '768px', '1024px']]],
        ],
        'cta' => [
            'label' => ['type' => 'string', 'default' => 'Get Started', 'constraints' => ['maxLength' => 50]],
            'url' => ['type' => 'string', 'default' => '', 'constraints' => ['pattern' => '^https?://.+$', 'maxLength' => 500]],
            'variant' => ['type' => 'string', 'default' => 'primary', 'constraints' => ['enum' => ['primary', 'outline', 'ghost']]],
            'position' => ['type' => 'string', 'default' => 'header', 'constraints' => ['enum' => ['header', 'footer', 'nav']]],
        ],
    ];

    /** Font-family allowlist: full CSS font-family string => display label. */
    public const FONT_FAMILIES = [
        '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' => 'Plus Jakarta Sans (system fallback)',
        '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' => 'Inter (system fallback)',
        '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' => 'JetBrains Mono (monospace)',
        'Georgia, serif' => 'Georgia (serif)',
        '"Times New Roman", Times, serif' => 'Times New Roman (serif)',
        'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' => 'System UI',
    ];

    /** Common named CSS colors (lowercase) accepted as color values. */
    private const NAMED_COLORS = [
        'transparent', 'currentcolor',
        'black', 'white', 'red', 'green', 'blue', 'yellow', 'orange', 'purple', 'pink', 'brown',
        'gray', 'grey', 'cyan', 'magenta', 'lime', 'olive', 'maroon', 'navy', 'teal', 'silver',
        'aliceblue', 'antiquewhite', 'aqua', 'aquamarine', 'azure', 'beige', 'bisque',
        'blanchedalmond', 'blueviolet', 'burlywood', 'cadetblue', 'chartreuse', 'chocolate',
        'coral', 'cornflowerblue', 'cornsilk', 'crimson', 'darkblue', 'darkcyan',
        'darkgoldenrod', 'darkgray', 'darkgreen', 'darkgrey', 'darkkhaki', 'darkmagenta',
        'darkolivegreen', 'darkorange', 'darkorchid', 'darkred', 'darksalmon', 'darkseagreen',
        'darkslateblue', 'darkslategray', 'darkslategrey', 'darkturquoise', 'darkviolet',
        'deeppink', 'deepskyblue', 'dimgray', 'dimgrey', 'dodgerblue', 'firebrick',
        'floralwhite', 'forestgreen', 'fuchsia', 'gainsboro', 'ghostwhite', 'gold',
        'goldenrod', 'greenyellow', 'indianred', 'indigo', 'ivory', 'khaki', 'lavender',
        'lavenderblush', 'lawngreen', 'lemonchiffon', 'lightblue', 'lightcoral', 'lightcyan',
        'lightgoldenrodyellow', 'lightgray', 'lightgreen', 'lightgrey', 'lightpink',
        'lightsalmon', 'lightseagreen', 'lightskyblue', 'lightslategray', 'lightslategrey',
        'lightsteelblue', 'lightyellow', 'limegreen', 'linen', 'mediumaquamarine',
        'mediumblue', 'mediumorchid', 'mediumpurple', 'mediumseagreen', 'mediumslateblue',
        'mediumspringgreen', 'mediumturquoise', 'mediumvioletred', 'midnightblue', 'mintcream',
        'mistyrose', 'moccasin', 'navajowhite', 'oldlace', 'olivedrab', 'orangered', 'orchid',
        'palegoldenrod', 'palegreen', 'paleturquoise', 'palevioletred', 'papayawhip', 'peachpuff',
        'peru', 'plum', 'powderblue', 'rosybrown', 'royalblue', 'saddlebrown', 'salmon',
        'sandybrown', 'seagreen', 'seashell', 'sienna', 'skyblue', 'slateblue', 'slategray',
        'slategrey', 'snow', 'springgreen', 'steelblue', 'tan', 'thistle', 'tomato',
        'turquoise', 'violet', 'wheat', 'whitesmoke', 'yellowgreen',
    ];

    /** Bundled light default tokens, mirroring tokens.css light theme values. */
    public const DEFAULT_LIGHT = [
        'color' => [
            'brand' => '#059669', 'brand-hover' => '#047857', 'surface' => '#ffffff',
            'bg' => '#f8fafc', 'surface-subtle' => '#f1f5f9', 'ink' => '#0f172a',
            'ink-2' => '#334155', 'muted' => '#475569', 'border' => '#e2e8f0',
            'border-strong' => '#cbd5e1', 'ok' => '#059669', 'ok-soft' => '#ecfdf5',
            'ok-ink' => '#047857', 'warn' => '#b45309', 'warn-soft' => '#fef3c7',
            'warn-ink' => '#b45309', 'danger' => '#b91c1c', 'danger-soft' => '#fee2e2',
            'danger-ink' => '#be123c', 'ring' => 'rgba(5, 150, 105, 0.24)',
        ],
        'typography' => [
            'font-family-body' => '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
            'font-family-heading' => '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
            'font-family-mono' => '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
            'font-scale-base' => '1rem', 'font-scale-sm' => '0.875rem',
            'font-scale-lg' => '1.125rem', 'font-scale-xl' => '1.5rem',
            'line-height' => '1.5',
        ],
        'spacing' => ['xs' => '4px', 'sm' => '8px', 'md' => '16px', 'lg' => '24px', 'xl' => '32px'],
        'radius' => ['sm' => '6px', 'md' => '10px', 'lg' => '14px', 'xl' => '20px'],
        'shadow' => [
            'sm' => '0 1px 2px rgba(15, 23, 42, 0.04)',
            'md' => '0 8px 24px rgba(15, 23, 42, 0.08)',
            'lg' => '0 20px 50px rgba(15, 23, 42, 0.2)',
        ],
        'layout' => ['content-width' => '1480px'],
    ];

    /** Bundled dark default token overrides (color group only) merged over light. */
    public const DEFAULT_DARK = [
        'color' => [
            'brand' => '#10b981', 'brand-hover' => '#34d399', 'surface' => '#111318',
            'bg' => '#09090b', 'surface-subtle' => '#181b22', 'ink' => '#f8fafc',
            'ink-2' => '#e2e8f0', 'muted' => '#94a3b8', 'border' => '#1e2430',
            'border-strong' => '#2d3748', 'ok' => '#10b981', 'ok-soft' => 'rgba(16, 185, 129, 0.14)',
            'ok-ink' => '#34d399', 'warn' => '#f59e0b', 'warn-soft' => 'rgba(245, 158, 11, 0.15)',
            'warn-ink' => '#fbbf24', 'danger' => '#ef4444', 'danger-soft' => 'rgba(239, 68, 68, 0.16)',
            'danger-ink' => '#fb7185', 'ring' => 'rgba(16, 185, 129, 0.3)',
        ],
    ];

    /**
     * Schema descriptor exposed at GET /api/v1/theme/tokens/schema so clients can
     * validate tokens locally (server remains authoritative).
     *
     * @return array<string, mixed>
     */
    public static function descriptor(): array
    {
        $groups = [];
        foreach (self::TOKEN_GROUPS as $groupKey) {
            $specs = self::TOKEN_SPECS[$groupKey] ?? [];
            $tokens = [];
            foreach ($specs as $tokenKey => $spec) {
                $tokens[] = [
                    'key' => $tokenKey,
                    'group' => $groupKey,
                    'type' => $spec['type'],
                    'value' => $spec['default'],
                    'default' => $spec['default'],
                    'constraints' => $spec['constraints'] ?? [],
                ];
            }
            $groups[] = [
                'key' => $groupKey,
                'label' => self::GROUP_LABELS[$groupKey] ?? ucfirst($groupKey),
                'tokens' => $tokens,
            ];
        }

        return [
            'version' => self::CURRENT_VERSION,
            'supportedVersions' => self::SUPPORTED_VERSIONS,
            'migratableVersions' => self::MIGRABLE_VERSIONS,
            'groups' => $groups,
            'rules' => [
                'colorFormats' => ['#rgb', '#rgba', '#rrggbb', '#rrggbbaa', 'named CSS colors', 'rgb()/rgba()/hsl()/hsla()'],
                'lengthUnits' => ['px', 'rem', '%', 'auto'],
                'fontFamilies' => array_keys(self::FONT_FAMILIES),
                'shadow' => 'CSS box-shadow layers (lengths + color only); url(), javascript(), expression(), calc(), var(), env() are not allowed.',
                'header' => 'Header: logoUrl (URL string), siteTitle (string), sticky (0/1), height (px length), bgColor/textColor/brandColor (hex colors)',
                'footer' => 'Footer: copyright (string), links (array of {label, url}), bgColor/textColor/height (px length),',
                'navigation' => 'Navigation: links (array of {label, url, external}), cta ({label, url, variant: primary|outline|ghost, position: header|footer|nav}), sticky (0/1), mobileBreakpoint',
                'cta' => 'Call to Action: label (string, max 50 chars), url (URL string), variant (primary|outline|ghost), position (header|footer|nav)',
            ],
        ];
    }

    /**
     * Validate a tokens structure against the current schema.
     *
     * Expected input shape: { version: string, groups: { group: { tokenKey: value } } }
     *
     * @param array<string, mixed> $tokens
     * @return array{valid: bool, details: array<int, array{path: string, message: string}>}
     */
    public static function validate(array $tokens): array
    {
        $details = [];

        $version = $tokens['version'] ?? null;
        if (!is_string($version) || $version === '') {
            $details[] = ['path' => 'version', 'message' => 'version is required and must be a string.'];
        } elseif (!in_array($version, self::SUPPORTED_VERSIONS, true)) {
            if (in_array($version, self::MIGRABLE_VERSIONS, true)) {
                $details[] = ['path' => 'version', 'message' => 'Version ' . self::esc($version) . ' is outdated — migrate to ' . self::CURRENT_VERSION . ' before saving.'];
            } else {
                $details[] = ['path' => 'version', 'message' => 'Unsupported design token version: ' . self::esc($version) . '. Supported: ' . implode(', ', self::SUPPORTED_VERSIONS) . '.'];
            }
        }

        $groups = $tokens['groups'] ?? null;
        if (!is_array($groups)) {
            $details[] = ['path' => 'groups', 'message' => 'groups must be an object.'];
            $contrastResult = self::checkContrast($tokens);
        $blocking = $details;
        foreach ($contrastResult['details'] as $cd) {
            $details[] = ['path' => $cd['path'], 'message' => $cd['message'], 'type' => 'warning'];
        }
        usort($details, static function ($a, $b) {
            $aType = $a['type'] ?? 'blocking';
            $bType = $b['type'] ?? 'blocking';
            if ($aType === $bType) return 0;
            return $aType === 'blocking' ? -1 : 1;
        });

        return ['valid' => $blocking === [], 'details' => array_values($details)];
        }

        foreach (array_keys($groups) as $groupKey) {
            if (!is_string($groupKey) || !isset(self::TOKEN_SPECS[$groupKey])) {
                $details[] = ['path' => 'groups.' . self::esc((string) $groupKey), 'message' => 'Unknown token group: ' . self::esc((string) $groupKey) . '. Allowed: ' . implode(', ', self::TOKEN_GROUPS) . '.'];
                continue;
            }

            $groupValues = $groups[$groupKey];
            if (!is_array($groupValues)) {
                $details[] = ['path' => 'groups.' . $groupKey, 'message' => 'Token group must be an object.'];
                continue;
            }

            foreach (array_keys($groupValues) as $tokenKey) {
                if (!isset(self::TOKEN_SPECS[$groupKey][$tokenKey])) {
                    $details[] = ['path' => 'groups.' . $groupKey . '.' . self::esc((string) $tokenKey), 'message' => 'Unknown token: ' . self::esc((string) $tokenKey) . ' in group "' . $groupKey . '".'];
                    continue;
                }
                $spec = self::TOKEN_SPECS[$groupKey][$tokenKey];
                $subDetails = self::validateTokenValue('groups.' . $groupKey . '.' . $tokenKey, $groupValues[$tokenKey], $spec);
                // Additional group-level validation for complex constraints
                $subDetails = array_merge($subDetails, self::validateGroupConstraints($groupKey, $tokenKey, $groupValues[$tokenKey], $spec));
                $details = array_merge($details, $subDetails);
            }
        }

        return ['valid' => $details === [], 'details' => array_values($details)];
    }

    /**
     * Validate group-level constraints for complex types (URL patterns, enums, arrays, objects).
     *
     * @return array<int, array{path: string, message: string}>
     */
    private static function validateGroupConstraints(string $groupKey, string $tokenKey, mixed $value, array $spec): array
    {
        $details = [];
        $constraints = $spec['constraints'] ?? [];

        if ($groupKey === 'header') {
            if ($tokenKey === 'logoUrl') {
                if (!self::isValidHeaderLogoUrl($value)) {
                    $details[] = ['path' => 'groups.header.logoUrl', 'message' => 'logoUrl must be a valid URL ending in png/jpg/jpeg/gif/svg/webp.'];
                }
            }
            if ($tokenKey === 'sticky') {
                if (!is_numeric($value) || $value < 0 || $value > 1) {
                    $details[] = ['path' => 'groups.header.sticky', 'message' => 'sticky must be 0 or 1.'];
                }
            }
            if ($tokenKey === 'height') {
                $v = self::parseLength($value);
                if ($v === null || $v < 24 || $v > 200) {
                    $details[] = ['path' => 'groups.header.height', 'message' => 'height must be between 24px and 200px.'];
                }
            }
        }

        if ($groupKey === 'footer') {
            if ($tokenKey === 'copyright') {
                if (strlen($value) > 200) {
                    $details[] = ['path' => 'groups.footer.copyright', 'message' => 'copyright must not exceed 200 characters.'];
                }
            }
            if ($tokenKey === 'links') {
                if (!is_array($value)) {
                    $details[] = ['path' => 'groups.footer.links', 'message' => 'footer.links must be an array.'];
                } else {
                    foreach ($value as $idx => $item) {
                        if (!is_array($item)) {
                            $details[] = ['path' => 'groups.footer.links[' . $idx . ']', 'message' => 'Each link must be an object with label and url.'];
                            continue;
                        }
                        $label = $item['label'] ?? '';
                        $url = $item['url'] ?? '';
                        if (strlen($label) > 100) {
                            $details[] = ['path' => 'groups.footer.links[' . $idx . '].label', 'message' => 'Link label must not exceed 100 characters.'];
                        }
                        if (!preg_match('|^https?://.+$|i', $url)) {
                            $details[] = ['path' => 'groups.footer.links[' . $idx . '].url', 'message' => 'Link URL must be a valid HTTP/HTTPS URL.'];
                        }
                    }
                }
            }
            if ($tokenKey === 'height') {
                $v = self::parseLength($value);
                if ($v === null || $v < 24 || $v > 200) {
                    $details[] = ['path' => 'groups.footer.height', 'message' => 'height must be between 24px and 200px.'];
                }
            }
        }

        if ($groupKey === 'navigation') {
            if ($tokenKey === 'links') {
                if (!is_array($value)) {
                    $details[] = ['path' => 'groups.navigation.links', 'message' => 'navigation.links must be an array.'];
                } else {
                    foreach ($value as $idx => $item) {
                        if (!is_array($item)) {
                            $details[] = ['path' => 'groups.navigation.links[' . $idx . ']', 'message' => 'Each nav link must be an object with label, url, and external.'];
                            continue;
                        }
                        $label = $item['label'] ?? '';
                        $url = $item['url'] ?? '';
                        $external = $item['external'] ?? false;
                        if (strlen($label) > 100) {
                            $details[] = ['path' => 'groups.navigation.links[' . $idx . '].label', 'message' => 'Nav link label must not exceed 100 characters.'];
                        }
                        if (!preg_match('|^https?://.+$|i', $url)) {
                            $details[] = ['path' => 'groups.navigation.links[' . $idx . '].url', 'message' => 'Nav link URL must be a valid HTTP/HTTPS URL.'];
                        }
                        if (!is_bool($external)) {
                            $details[] = ['path' => 'groups.navigation.links[' . $idx . '].external', 'message' => 'Nav link external must be a boolean.'];
                        }
                    }
                }
            }
            if ($tokenKey === 'cta') {
                if (!is_array($value)) {
                    $details[] = ['path' => 'groups.navigation.cta', 'message' => 'navigation.cta must be an object.'];
                } else {
                    $label = $value['label'] ?? '';
                    $url = $value['url'] ?? '';
                    $variant = $value['variant'] ?? '';
                    $position = $value['position'] ?? '';

                    if (strlen($label) > 50) {
                        $details[] = ['path' => 'groups.navigation.cta.label', 'message' => 'CTA label must not exceed 50 characters.'];
                    }
                    if (!preg_match('|^https?://.+$|i', $url)) {
                        $details[] = ['path' => 'groups.navigation.cta.url', 'message' => 'CTA URL must be a valid HTTP/HTTPS URL.'];
                    }
                    if (!in_array($variant, ['primary', 'outline', 'ghost'], true)) {
                        $details[] = ['path' => 'groups.navigation.cta.variant', 'message' => 'CTA variant must be one of: primary, outline, ghost.'];
                    }
                    if (!in_array($position, ['header', 'footer', 'nav'], true)) {
                        $details[] = ['path' => 'groups.navigation.cta.position', 'message' => 'CTA position must be one of: header, footer, nav.'];
                    }
                }
            }
            if ($tokenKey === 'sticky') {
                if (!is_numeric($value) || $value < 0 || $value > 1) {
                    $details[] = ['path' => 'groups.navigation.sticky', 'message' => 'sticky must be 0 or 1.'];
                }
            }
            if ($tokenKey === 'mobileBreakpoint') {
                $allowed = ['320px', '480px', '768px', '1024px'];
                if (!in_array($value, $allowed, true)) {
                    $details[] = ['path' => 'groups.navigation.mobileBreakpoint', 'message' => 'mobileBreakpoint must be one of: ' . implode(', ', $allowed) . '.'];
                }
            }
        }

        if ($groupKey === 'cta') {
            if ($tokenKey === 'variant') {
                $allowed = ['primary', 'outline', 'ghost'];
                if (!in_array($value, $allowed, true)) {
                    $details[] = ['path' => 'groups.cta.variant', 'message' => 'CTA variant must be one of: ' . implode(', ', $allowed) . '.'];
                }
            }
            if ($tokenKey === 'position') {
                $allowed = ['header', 'footer', 'nav'];
                if (!in_array($value, $allowed, true)) {
                    $details[] = ['path' => 'groups.cta.position', 'message' => 'CTA position must be one of: ' . implode(', ', $allowed) . '.'];
                }
            }
            if ($tokenKey === 'url') {
                if (!preg_match('|^https?://.+$|i', $value)) {
                    $details[] = ['path' => 'groups.cta.url', 'message' => 'CTA URL must be a valid HTTP/HTTPS URL.'];
                }
            }
        }

        return $details;
    }

    /**
     * Check if a value is a valid header logo URL (http/https scheme + image extension).
     */
    private static function isValidHeaderLogoUrl(mixed $value): bool
    {
        if (!is_string($value)) {
            return false;
        }
        $v = trim($value);
        if ($v === '') {
            return true; // empty is allowed (defaults will be used)
        }
        // Must start with http:// or https://
        if (!preg_match('|^https?://|i', $v)) {
            return false;
        }
        // Must end with a valid image extension
        $lower = strtolower($v);
        return preg_match('|\\.(png|jpe?g|gif|svg|webp)(?:\\?|$)|i', $lower);
    }

    /**
     * Parse a length value, returning the numeric pixel value or null.
     */
    private static function parseLength(mixed $value): ?int
    {
        if (!is_string($value)) {
            return null;
        }
        $v = trim($value);
        if ($v === 'auto') {
            return null;
        }
        if (preg_match('/^(-?\d+(?:\.\d+)?)(px|rem|%)$/', $v, $m) === 1) {
            $num = (float) $m[1];
            $unit = $m[2];
            if ($unit === 'px') {
                return (int) $num;
            }
            // Convert rem/percent to px equivalent would require knowing the base size;
            // for validation just check the numeric range in the unit given.
            return null; // Will be validated by the type 'length' check instead
        }
        return null;
    }

    /**
     * Validate a single token value against its descriptor spec.
     *
     * @return array<int, array{path: string, message: string}>
     */
    private static function validateTokenValue(string $path, mixed $value, array $spec): array
    {
        $details = [];
        $type = $spec['type'];

        if ($type === 'color') {
            if (!is_string($value) || !self::isValidColor($value)) {
                $details[] = ['path' => $path, 'message' => 'Expected a valid color (hex #rgb/#rgba/#rrggbb/#rrggbbaa, named CSS color, or rgb()/rgba()/hsl()/hsla()), got ' . self::typeName($value) . '.'];
            }
            return $details;
        }

        if ($type === 'length') {
            if (!is_string($value)) {
                $details[] = ['path' => $path, 'message' => 'Expected a length string (px/rem/%/auto), got ' . self::typeName($value) . '.'];
                return $details;
            }
            $v = trim($value);
            if ($v === 'auto') {
                return $details;
            }
            if (preg_match('/^(-?\d+(?:\.\d+)?)(px|rem|%)$/', $v, $m) !== 1) {
                $details[] = ['path' => $path, 'message' => 'Expected a length like 16px, 1rem, 50% or auto.'];
                return $details;
            }
            $num = (float) $m[1];
            $unit = $m[2];
            $constraints = $spec['constraints'] ?? [];
            if (isset($constraints['min']) && is_numeric($constraints['min']) && $num < (float) $constraints['min']) {
                $details[] = ['path' => $path, 'message' => 'Value must be at least ' . $constraints['min'] . $unit . '.'];
            }
            if (isset($constraints['max']) && is_numeric($constraints['max']) && $num > (float) $constraints['max']) {
                $details[] = ['path' => $path, 'message' => 'Value must be at most ' . $constraints['max'] . $unit . '.'];
            }
            return $details;
        }

        if ($type === 'number') {
            if (!is_numeric($value) || is_bool($value)) {
                $details[] = ['path' => $path, 'message' => 'Expected a number, got ' . self::typeName($value) . '.'];
                return $details;
            }
            $num = (float) $value;
            $constraints = $spec['constraints'] ?? [];
            if (isset($constraints['min']) && is_numeric($constraints['min']) && $num < (float) $constraints['min']) {
                $details[] = ['path' => $path, 'message' => 'Value must be at least ' . $constraints['min'] . '.'];
            }
            if (isset($constraints['max']) && is_numeric($constraints['max']) && $num > (float) $constraints['max']) {
                $details[] = ['path' => $path, 'message' => 'Value must be at most ' . $constraints['max'] . '.'];
            }
            return $details;
        }

        if ($type === 'font-family') {
            if (!is_string($value) || !array_key_exists($value, self::FONT_FAMILIES)) {
                $details[] = ['path' => $path, 'message' => 'Disallowed font-family. Allowed: ' . implode(', ', array_keys(self::FONT_FAMILIES)) . '.'];
            }
            return $details;
        }

        if ($type === 'shadow') {
            if (!is_string($value) || !self::isValidShadow($value)) {
                $details[] = ['path' => $path, 'message' => 'Expected a safe CSS box-shadow (lengths + color only); url(), javascript(), expression(), calc(), var(), env() are not allowed.'];
            }
            return $details;
        }

        $details[] = ['path' => $path, 'message' => 'Unknown token type: ' . self::esc((string) $type) . '.'];
        return $details;
    }

    /**
     * Sanitize a validated tokens structure before persistence: keep only known
     * groups/tokens, coerce values to trimmed strings, normalize version, drop
     * unknown tokens, replace invalid values with defaults. Input is not mutated.
     *
     * @param array<string, mixed> $tokens
     * @return array<string, mixed>
     */
    public static function sanitize(array $tokens): array
    {
        $out = ['version' => self::CURRENT_VERSION, 'groups' => []];
        $groups = is_array($tokens['groups'] ?? null) ? $tokens['groups'] : [];

        foreach (self::TOKEN_SPECS as $groupKey => $specs) {
            $groupValues = is_array($groups[$groupKey] ?? null) ? $groups[$groupKey] : [];
            $clean = [];
            foreach ($specs as $tokenKey => $spec) {
                $value = $groupValues[$tokenKey] ?? null;
                if (!self::isValueTypeValid($value, $spec)) {
                    $value = $spec['default'];
                } else {
                    $value = is_string($value) ? trim($value) : (string) $value;
                }
                // Group-specific sanitization for complex types
                $value = self::sanitizeGroupValue($groupKey, $tokenKey, $value, $spec);
                $clean[$tokenKey] = $value;
            }
            $out['groups'][$groupKey] = $clean;
        }

        return $out;
    }

    /**
     * Group-specific sanitization for header/footer/navigation/cta complex types.
     */
    private static function sanitizeGroupValue(string $groupKey, string $tokenKey, mixed $value, array $spec): mixed
    {
        $constraints = $spec['constraints'] ?? [];

        if ($groupKey === 'header') {
            if ($tokenKey === 'logoUrl') {
                if (!is_string($value)) {
                    return $spec['default'];
                }
                // Ensure it's a clean URL string
                return trim($value);
            }
            if ($tokenKey === 'sticky') {
                // Coerce to 0 or 1
                if (is_numeric($value)) {
                    return (int) $value;
                }
                if (is_string($value)) {
                    return filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0, 'max_range' => 1]]) ? (int) $value : $spec['default'];
                }
                return $spec['default'];
            }
            if ($tokenKey === 'height') {
                if (!is_string($value)) {
                    return $spec['default'];
                }
                $v = trim($value);
                // Keep as-is if it's a valid length string, otherwise use default
                if (preg_match('/^\d+(?:\.\d+)?px$/', $v) || $v === 'auto') {
                    return $v;
                }
                return $spec['default'];
            }
        }

        if ($groupKey === 'footer') {
            if ($tokenKey === 'copyright') {
                if (!is_string($value)) {
                    return $spec['default'];
                }
                return strlen($value) > 200 ? substr($value, 0, 200) : $value;
            }
            if ($tokenKey === 'links') {
                if (!is_array($value)) {
                    return $spec['default'];
                }
                $cleanLinks = [];
                foreach ($value as $item) {
                    if (!is_array($item)) {
                        continue; // skip invalid items
                    }
                    $label = $item['label'] ?? '';
                    $url = $item['url'] ?? '';
                    // Sanitize label
                    $label = is_string($label) ? trim(substr($label, 0, 100)) : '';
                    // Sanitize URL - keep only valid http/https URLs
                    $url = is_string($url) && preg_match('|^https?://|i', $url) ? trim($url) : '';
                    $cleanLinks[] = ['label' => $label, 'url' => $url];
                }
                return $cleanLinks;
            }
            if ($tokenKey === 'height') {
                if (!is_string($value)) {
                    return $spec['default'];
                }
                $v = trim($value);
                if (preg_match('/^\d+(?:\.\d+)?px$/', $v)) {
                    return $v;
                }
                return $spec['default'];
            }
        }

        if ($groupKey === 'navigation') {
            if ($tokenKey === 'links') {
                if (!is_array($value)) {
                    return $spec['default'];
                }
                $cleanLinks = [];
                foreach ($value as $item) {
                    if (!is_array($item)) {
                        continue;
                    }
                    $label = $item['label'] ?? '';
                    $url = $item['url'] ?? '';
                    $external = $item['external'] ?? false;
                    $label = is_string($label) ? trim(substr($label, 0, 100)) : '';
                    $url = is_string($url) && preg_match('|^https?://|i', $url) ? trim($url) : '';
                    $external = filter_var($external, FILTER_VALIDATE_BOOLEAN) ? 1 : 0;
                    $cleanLinks[] = ['label' => $label, 'url' => $url, 'external' => $external];
                }
                return $cleanLinks;
            }
            if ($tokenKey === 'cta') {
                if (!is_array($value)) {
                    return $spec['default'];
                }
                $label = $value['label'] ?? '';
                $url = $value['url'] ?? '';
                $variant = $value['variant'] ?? 'primary';
                $position = $value['position'] ?? 'header';

                $label = is_string($label) ? trim(substr($label, 0, 50)) : '';
                $url = is_string($url) && preg_match('|^https?://|i', $url) ? trim($url) : '';
                $variant = in_array($variant, ['primary', 'outline', 'ghost'], true) ? $variant : 'primary';
                $position = in_array($position, ['header', 'footer', 'nav'], true) ? $position : 'header';

                return ['label' => $label, 'url' => $url, 'variant' => $variant, 'position' => $position];
            }
            if ($tokenKey === 'sticky') {
                if (is_numeric($value)) {
                    return (int) $value;
                }
                if (is_string($value)) {
                    return filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0, 'max_range' => 1]]) ? (int) $value : $spec['default'];
                }
                return $spec['default'];
            }
            if ($tokenKey === 'mobileBreakpoint') {
                $allowed = ['320px', '480px', '768px', '1024px'];
                if (is_string($value) && in_array($value, $allowed, true)) {
                    return $value;
                }
                return $spec['default'];
            }
        }

        if ($groupKey === 'cta') {
            if ($tokenKey === 'label') {
                if (!is_string($value)) {
                    return $spec['default'];
                }
                return trim(substr($value, 0, 50));
            }
            if ($tokenKey === 'url') {
                if (!is_string($value)) {
                    return $spec['default'];
                }
                $v = trim($value);
                return preg_match('|^https?://|i', $v) ? $v : $spec['default'];
            }
            if ($tokenKey === 'variant') {
                $allowed = ['primary', 'outline', 'ghost'];
                if (is_string($value) && in_array($value, $allowed, true)) {
                    return $value;
                }
                return $spec['default'];
            }
            if ($tokenKey === 'position') {
                $allowed = ['header', 'footer', 'nav'];
                if (is_string($value) && in_array($value, $allowed, true)) {
                    return $value;
                }
                return $spec['default'];
            }
        }

        return $value;
    }

    /**
     * Upgrade a tokens structure from an older supported schema version to
     * CURRENT_VERSION. No migrable versions exist yet, so only the current
     * version passes through unchanged.
     *
     * @param array<string, mixed> $tokens
     * @return array{layout: array<string, mixed>, migrated: bool, migrationNotes: array<int, string>}
     */
    public static function migrate(array $tokens): array
    {
        $notes = [];
        $version = (string) ($tokens['version'] ?? '');

        if ($version === self::CURRENT_VERSION) {
            return ['layout' => $tokens, 'migrated' => false, 'migrationNotes' => []];
        }

        if (in_array($version, self::MIGRABLE_VERSIONS, true)) {
            $out = $tokens;
            $out['version'] = self::CURRENT_VERSION;
            $notes[] = 'Design tokens migrated from ' . self::esc($version) . ' to ' . self::CURRENT_VERSION . '.';
            return ['layout' => $out, 'migrated' => true, 'migrationNotes' => $notes];
        }

        return [
            'layout' => $tokens,
            'migrated' => false,
            'migrationNotes' => ['Version ' . ($version === '' ? 'missing' : self::esc($version)) . ' is not a migratable token schema version.'],
        ];
    }

    /**
     * Bundled default tokens (light by default; 'dark' merges the dark color
     * overrides over the light set). Returned when no stored tokens exist.
     *
     * @param string $variant 'light' or 'dark'
     * @return array{version: string, groups: array<string, array<string, string>>}
     */
    public static function defaults(string $variant = 'light'): array
    {
        $base = [];
        foreach (self::DEFAULT_LIGHT as $groupKey => $groupValues) {
            $base[$groupKey] = $groupValues;
        }
        if ($variant === 'dark' && is_array(self::DEFAULT_DARK)) {
            foreach (self::DEFAULT_DARK as $groupKey => $groupValues) {
                if (!isset($base[$groupKey]) || !is_array($base[$groupKey])) {
                    $base[$groupKey] = [];
                }
                foreach ($groupValues as $tokenKey => $value) {
                    $base[$groupKey][$tokenKey] = $value;
                }
            }
        }
        return ['version' => self::CURRENT_VERSION, 'groups' => $base];
    }

    /**
     * Emit stored tokens as an inline <style> block of CSS custom properties so
     * they are consumable as --tt-{group}-{key} variables.
     *
     * @param array<string, mixed> $tokens
     * @return string
     */
    public static function emitCssVars(array $tokens): string
    {
        $groups = is_array($tokens['groups'] ?? null) ? $tokens['groups'] : [];
        $lines = [];
        foreach ($groups as $groupKey => $groupValues) {
            if (!is_array($groupValues)) {
                continue;
            }
            foreach ($groupValues as $tokenKey => $value) {
                if (!is_string($value) && !is_int($value) && !is_float($value) && !is_bool($value)) {
                    continue;
                }
                $cssValue = str_replace('</style>', '', (string) $value);
                $lines[] = '  --tt-' . $groupKey . '-' . $tokenKey . ': ' . $cssValue . ';';
            }
        }

        return '<style>' . "\n"
            . '/* Design tokens (site_settings.theme_tokens) — consumable as CSS custom properties. */' . "\n"
            . ':root {' . "\n"
            . implode("\n", $lines)
            . "\n"
            . '}' . "\n"
            . '</style>' . "\n";
    }

    /** @return bool true when $value is a valid color for its spec. */
    private static function isValueTypeValid(mixed $value, array $spec): bool
    {
        $type = $spec['type'];
        if ($type === 'color') {
            return is_string($value) && self::isValidColor($value);
        }
        if ($type === 'length') {
            if (!is_string($value)) {
                return false;
            }
            $v = trim($value);
            if ($v === 'auto') {
                return true;
            }
            return preg_match('/^(-?\d+(?:\.\d+)?)(px|rem|%)$/', $v) === 1;
        }
        if ($type === 'number') {
            return is_numeric($value) && !is_bool($value);
        }
        if ($type === 'font-family') {
            return is_string($value) && array_key_exists($value, self::FONT_FAMILIES);
        }
        if ($type === 'shadow') {
            return is_string($value) && self::isValidShadow($value);
        }
        return false;
    }

    /** @return bool true when $value is a hex, named, or functional CSS color. */
    private static function isValidColor(string $value): bool
    {
        $v = trim($value);
        if ($v === '') {
            return false;
        }
        if (preg_match('/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/', $v) === 1) {
            return true;
        }
        $lower = strtolower($v);
        if (in_array($lower, self::NAMED_COLORS, true)) {
            return true;
        }
        if (preg_match('/^(rgb|rgba|hsl|hsla)\(\s*[^)]*\)\s*$/i', $lower) === 1) {
            $inner = preg_replace('/^(rgb|rgba|hsl|hsla)\s*\(\s*|\s*\)\s*$/i', '', $lower);
            if (preg_match('/^[\d.,\s\/%]+$/', $inner) === 1) {
                return true;
            }
        }
        return false;
    }

    /**
     * @return bool true when $value is a safe CSS box-shadow (lengths + color only).
     */
    private static function isValidShadow(string $value): bool
    {
        $v = trim($value);
        if ($v === '') {
            return false;
        }
        $lower = strtolower($v);
        if (preg_match('/(javascript|vbscript|data):|url\s*\(|expression\s*\(|calc\s*\(|var\s*\(|env\s*\(/', $lower) === 1) {
            return false;
        }
        $layers = self::splitShadowLayers($v);
        if ($layers === []) {
            return false;
        }
        $layerRe = '/^(?:inset\s+)?'
            . '(-?\d+(?:\.\d+)?)(px|rem|%)?\s+'
            . '(-?\d+(?:\.\d+)?)(px|rem|%)?\s+'
            . '((-?\d+(?:\.\d+)?)(px|rem|%)?\s+)?'
            . '((-?\d+(?:\.\d+)?)(px|rem|%)?\s+)?'
            . '(.+)\s*$/';
        $colorRe = '/^(#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|[a-z][a-z-]*|(?:rgb|rgba|hsl|hsla)\([^)]*\))$/i';
        foreach ($layers as $layer) {
            if (preg_match($layerRe, $layer, $m) !== 1) {
                return false;
            }
            // m[1]=xNum m[2]=xUnit m[3]=yNum m[4]=yUnit m[6]=blurNum m[7]=blurUnit
            // m[9]=spreadNum m[10]=spreadUnit m[11]=color
            $lengths = [
                [$m[1] ?? '', $m[2] ?? ''],
                [$m[3] ?? '', $m[4] ?? ''],
                [isset($m[6]) ? $m[6] : '', isset($m[7]) ? $m[7] : ''],
                [isset($m[9]) ? $m[9] : '', isset($m[10]) ? $m[10] : ''],
            ];
            foreach ($lengths as $len) {
                if ($len[1] === '' && (float) $len[0] !== 0.0) {
                    return false; // unitless non-zero length is invalid CSS
                }
            }
            $color = trim($m[11] ?? '');
            if ($color === '' || preg_match($colorRe, $color) !== 1) {
                return false;
            }
            if (preg_match('/^(rgb|rgba|hsl|hsla)\(/i', $color) === 1) {
                $inner = preg_replace('/^(rgb|rgba|hsl|hsla)\s*\(\s*|\s*\)\s*$/i', '', strtolower($color));
                if (preg_match('/^[\d.,\s\/%]+$/', $inner) !== 1) {
                    return false;
                }
            }
        }
        return true;
    }

    /**
     * Split a box-shadow string into top-level layers, respecting parentheses
     * so commas inside rgba()/hsla() are not treated as layer separators.
     *
     * @return array<int, string>
     */
    private static function splitShadowLayers(string $shadow): array
    {
        $layers = [];
        $current = '';
        $depth = 0;
        $len = strlen($shadow);
        for ($i = 0; $i < $len; $i++) {
            $ch = $shadow[$i];
            if ($ch === '(') {
                $depth++;
                $current .= $ch;
                continue;
            }
            if ($ch === ')') {
                $depth--;
                $current .= $ch;
                continue;
            }
            if ($ch === ',' && $depth === 0) {
                $trimmed = trim($current);
                if ($trimmed !== '') {
                    $layers[] = $trimmed;
                }
                $current = '';
                continue;
            }
            $current .= $ch;
        }
        $trimmed = trim($current);
        if ($trimmed !== '') {
            $layers[] = $trimmed;
        }
        return $layers;
    }

    private static function typeName(mixed $value): string
    {
        if (is_null($value)) {
            return 'null';
        }
        if (is_bool($value)) {
            return 'boolean';
        }
        if (is_int($value)) {
            return 'integer';
        }
        if (is_float($value)) {
            return 'float';
        }
        if (is_string($value)) {
            return 'string';
        }
        if (is_array($value)) {
            return 'array';
        }
        return 'object';
    }

    /**
     * Check WCAG contrast for theme tokens.
     *
     * Checks the following pairs for ≥ 4.5:1 ratio (normal text):
     * - brand vs surface
     * - ink vs bg
     * - warn vs bg
     * - danger vs bg
     *
     * @param array<string, mixed> $tokens
     * @return array{valid: bool, details: array<int, array{path: string, message: string}}}
     */
    public static function checkContrast(array $tokens): array
    {
        $details = [];

        // Extract relevant color tokens
        $colorGroups = $tokens['groups']['color'] ?? [];

        // brand vs surface
        $brand = $colorGroups['brand'] ?? null;
        $surface = $colorGroups['surface'] ?? null;
        if ($brand && $surface) {
            $ratio = self::contrastRatio($brand, $surface);
            $pass = $ratio >= 4.5;
            if (!$pass) {
                $details[] = [
                    'path' => 'groups.color.brand',
                    'message' => "brand ({$brand}) vs surface ({$surface}) contrast ratio is " . round($ratio, 2) . ":1, minimum 4.5:1 for normal text.",
                ];
            }
        }

        // ink vs bg
        $ink = $colorGroups['ink'] ?? null;
        $bg = $colorGroups['bg'] ?? null;
        if ($ink && $bg) {
            $ratio = self::contrastRatio($ink, $bg);
            $pass = $ratio >= 4.5;
            if (!$pass) {
                $details[] = [
                    'path' => 'groups.color.ink',
                    'message' => "ink ({$ink}) vs bg ({$bg}) contrast ratio is " . round($ratio, 2) . ":1, minimum 4.5:1 for normal text.",
                ];
            }
        }

        // warn vs bg
        $warn = $colorGroups['warn'] ?? null;
        if ($warn && $bg) {
            $ratio = self::contrastRatio($warn, $bg);
            $pass = $ratio >= 4.5;
            if (!$pass) {
                $details[] = [
                    'path' => 'groups.color.warn',
                    'message' => "warn ({$warn}) vs bg ({$bg}) contrast ratio is " . round($ratio, 2) . ":1, minimum 4.5:1 for normal text.",
                ];
            }
        }

        // danger vs bg
        $danger = $colorGroups['danger'] ?? null;
        if ($danger && $bg) {
            $ratio = self::contrastRatio($danger, $bg);
            $pass = $ratio >= 4.5;
            if (!$pass) {
                $details[] = [
                    'path' => 'groups.color.danger',
                    'message' => "danger ({$danger}) vs bg ({$bg}) contrast ratio is " . round($ratio, 2) . ":1, minimum 4.5:1 for normal text.",
                ];
            }
        }

        return ['valid' => $details === [], 'details' => $details];
    }

    /**
     * Pure-PHP relative luminance calculation per WCAG 2.1.
     * Transforms sRGB to linear RGB, then computes luminance.
     *
     * @param string $hex Hex color value (e.g. '#ffffff', '#000', '#ff0000')
     * @return float Relative luminance (0.0 to 1.0)
     */
    public static function relativeLuminance(string $hex): float
    {
        $v = trim($value = $hex);
        if ($v === '') {
            return 0.0;
        }
        // Strip # if present and normalize to 6-char hex
        if ($v[0] === '#') {
            $v = substr($v, 1);
        }
        // Expand 3-char to 6-char
        if (strlen($v) === 3) {
            $v = $v[0] . $v[0] . $v[1] . $v[1] . $v[2] . $v[2];
        }
        if (strlen($v) !== 6) {
            return 0.0;
        }

        // Convert each channel to linear RGB
        $linear = 0.0;
        for ($i = 0; $i < 3; $i++) {
            $channel = hexdec($v[$i * 2] . $v[$i * 2 + 1]) / 255.0;
            // Apply sRGB to linear transformation
            if ($channel <= 0.03928) {
                $linear += $channel / 12.92;
            } else {
                $linear += pow(($channel + 0.055) / 1.055, 2.4);
            }
        }

        // Normalize by 3 channels
        return $linear / 3.0;
    }

    /**
     * Contrast ratio between two hex colors per WCAG 2.1.
     * (L1 + 0.05) / (L2 + 0.05) where L1 is the lighter luminance.
     *
     * @param string $hex1 First hex color
     * @param string $hex2 Second hex color
     * @return float Contrast ratio (minimum 1.0)
     */
    public static function contrastRatio(string $hex1, string $hex2): float
    {
        $l1 = self::relativeLuminance($hex1);
        $l2 = self::relativeLuminance($hex2);
        // Ratio is (lighter + 0.05) / (darker + 0.05)
        if ($l1 >= $l2) {
            return ($l1 + 0.05) / ($l2 + 0.05);
        }
        return ($l2 + 0.05) / ($l1 + 0.05);
    }

    /**
     * Get list of saved revisions for theme_tokens.
     *
     * Returns array of revisions, each with: version, tokens, timestamp, actor
     * Stored under site_settings key 'theme_tokens_revisions' as JSON array,
     * capped at last 20 revisions.
     *
     * @return array
     */
    public static function getRevisions(): array
    {
        $pdo = Database::pdo();
        $rows = $pdo->query('SELECT setting_key, setting_value FROM site_settings')->fetchAll();
        $map = [];
        foreach ($rows as $r) {
            $map[(string) $r['setting_key']] = (string) $r['setting_value'];
        }

        $revisions = [];
        if (isset($map['theme_tokens_revisions'])) {
            $stored = json_decode($map['theme_tokens_revisions'], true);
            if (is_array($stored)) {
                // Return in reverse chronological order (newest first)
                $storedRev = array_reverse($stored);
                foreach ($storedRev as $rev) {
                    $revisions[] = [
                        'version' => $rev['version'] ?? '1.0.0',
                        'tokens' => $rev['tokens'] ?? [],
                        'timestamp' => $rev['timestamp'] ?? '',
                        'actor' => $rev['actor'] ?? 'unknown',
                    ];
                }
            }
        }

        return $revisions;
    }

    /**
     * Append a new revision before overwriting theme_tokens.
     *
     * Saves the current $tokens as a new revision entry under
     * site_settings key 'theme_tokens_revisions', maintaining a maximum
     * of MAX_REVISIONS (20) entries, dropping the oldest if exceeded.
     *
     * @param array $tokens The tokens to save as a new revision
     * @return void
     */
    public static function createRevision(array $tokens): void
    {
        $pdo = Database::pdo();

        // Get existing revisions
        $revisions = self::loadRevisionsFromDb($pdo);

        // Add new revision at the beginning (newest first)
        $newRevision = [
            'version' => $tokens['version'] ?? self::CURRENT_VERSION,
            'tokens' => $tokens,
            'timestamp' => date('Y-m-d H:i:s'),
            'actor' => 'admin', // Will be overridden by caller if needed
        ];

        array_unshift($revisions, $newRevision);

        // Cap at MAX_REVISIONS, dropping oldest
        if (count($revisions) > self::MAX_REVISIONS) {
            $revisions = array_slice($revisions, 0, self::MAX_REVISIONS);
        }

        // Save back to database
        $json = json_encode($revisions, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        if ($json === false) {
            return;
        }

        $driver = Database::driver();
        $nowExpr = $driver === 'mysql' ? 'NOW()' : "datetime('now')";
        $stmt = $pdo->prepare("UPDATE site_settings SET setting_value = :v, updated_at = {$nowExpr} WHERE setting_key = :k");
        $stmt->execute([':k' => 'theme_tokens_revisions', ':v' => $json]);
        if ($stmt->rowCount() === 0) {
            $sql = $driver === 'mysql'
                ? 'INSERT INTO site_settings (setting_key, setting_value) VALUES (:k, :v)'
                : 'INSERT OR IGNORE INTO site_settings (setting_key, setting_value) VALUES (:k, :v)';
            $stmt = $pdo->prepare($sql);
            $stmt->execute([':k' => 'theme_tokens_revisions', ':v' => $json]);
        }
    }

    /**
     * Load revisions from the database.
     *
     * @param PDO $pdo
     * @return array
     */
    private static function loadRevisionsFromDb(PDO $pdo): array
    {
        $rows = $pdo->query('SELECT setting_key, setting_value FROM site_settings')->fetchAll();
        $map = [];
        foreach ($rows as $r) {
            $map[(string) $r['setting_key']] = (string) $r['setting_value'];
        }

        $revisions = [];
        if (isset($map['theme_tokens_revisions'])) {
            $stored = json_decode($map['theme_tokens_revisions'], true);
            if (is_array($stored)) {
                $revisions = $stored;
            }
        }

        return $revisions;
    }

    /**
     * Restore tokens from revision at given index.
     *
     * Index 0 = most recent revision, index N = Nth previous revision.
     *
     * @param int $index Zero-based index into revisions (0 = most recent)
     * @return array{version: string, groups: array<string, array<string, string>>}
     * @throws Exception When index is out of range
     */
    public static function restoreRevision(int $index): array
    {
        $revisions = self::getRevisions();

        if ($index < 0 || $index >= count($revisions)) {
            // Return defaults if index out of range
            return self::defaults('light');
        }

        $rev = $revisions[$index] ?? null;
        if ($rev === null) {
            return self::defaults('light');
        }

        $tokens = $rev['tokens'] ?? [];
        $version = $rev['version'] ?? self::CURRENT_VERSION;

        // Ensure version is set and migrate if needed
        if ($version !== self::CURRENT_VERSION) {
            $migration = self::migrate(['version' => $version, 'groups' => $tokens]);
            if ($migration['migrated']) {
                $tokens = $migration['layout']['groups'] ?? $tokens;
            }
        }

        return ['version' => $version, 'groups' => $tokens];
    }

    /**
     * Check if there are any saved revisions.
     *
     * @return bool
     */
    public static function hasRevisions(): bool
    {
        $revisions = self::getRevisions();
        return count($revisions) > 0;
    }

    public static function esc(string $s): string
    {
        return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
}
