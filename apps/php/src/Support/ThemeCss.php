<?php
declare(strict_types=1);

namespace App\Support;

use App\Config\Database;
use InvalidArgumentException;
use PDO;

/**
 * Safe custom CSS support (Phase 6.6 — safe customization).
 *
 * Optional custom CSS for the theme editor: restricted, size-limited,
 * sanitized, and revisioned. Pure PHP 8.2+ — no DOMDocument, no external
 * parser, no arbitrary PHP/JavaScript execution surface.
 *
 * Storage contract (site_settings rows):
 *   - theme_custom_css          published custom CSS (consumed by the theme)
 *   - theme_custom_css_draft    unpublished draft (saved by the editor)
 *   - theme_custom_css_revisions  JSON revision history (max 20, newest first)
 *
 * Security model:
 *   - Max 10 KB (10240 bytes) of raw CSS.
 *   - Rejected outright: @import, url(javascript:/vbscript:/data:),
 *     expression(...), -moz-binding, behavior:, <script>/<iframe>/<object>/
 *     <embed>/<applet> tags, control characters, unbalanced braces, and
 *     disallowed at-rules (@charset, @namespace, @document, ...).
 *   - Allowed at-rules: @media, @supports, @keyframes (and -webkit-/-moz-
 *     variants), @font-face.
 *   - Selectors are restricted to standard CSS selector syntax (type, .class,
 *     #id, > + ~ * combinators, :hover/:focus/:not(...)/::before pseudo
 *     classes/pseudo-elements, [attr] attribute selectors, , lists).
 *   - !important is stripped from user CSS (admin overrides never need it).
 *   - Comments are stripped before pattern checks so payloads split across
 *     comment boundaries cannot slip through.
 *   - Declaration values may not contain < > ; { } (HTML-injection defence).
 *
 * Validation is authoritative on the server (POST /api/v1/theme/css returns
 * 422 with {path, message} details); sanitizeCss() re-checks defensively and
 * throws InvalidArgumentException when the input is not safe.
 */
final class ThemeCss
{
    /** Maximum raw CSS size in bytes (10 KB). */
    public const MAX_CSS_BYTES = 10240;

    /** Maximum revisions retained per site. */
    public const MAX_REVISIONS = 20;

    /** site_settings key for the published custom CSS. */
    public const STORAGE_KEY = 'theme_custom_css';

    /** site_settings key for the unpublished draft custom CSS. */
    public const DRAFT_KEY = 'theme_custom_css_draft';

    /** site_settings key for the revision history JSON blob. */
    public const REVISIONS_KEY = 'theme_custom_css_revisions';

    /** At-rule names allowed in user CSS (lowercase, without @). */
    public const ALLOWED_AT_RULES = ['media', 'supports', 'keyframes', '-webkit-keyframes', '-moz-keyframes', 'font-face'];

    /**
     * site_settings key for custom CSS (published form).
     */
    public static function getCssStorageKey(): string
    {
        return self::STORAGE_KEY;
    }

    /** Per-request memo of the published custom CSS (null = not loaded yet). */
    private static ?string $publishedCache = null;

    /**
     * Published custom CSS for portal output (Phase 6.7 — cross-platform
     * application).
     *
     * Reads site_settings.theme_custom_css — the same key the theme editor
     * publishes to (POST /api/v1/theme/css/publish), the builder preview
     * fetches (GET /api/v1/theme/css?published=1) and the Android app reads
     * (AdminPanelManager.fetchThemeCss), so every surface renders the same
     * published theme.
     *
     * Fallback contract (Phase 6.7 deliverable 4): when the key is missing,
     * empty, or the database is unavailable (fresh install), this returns ''
     * and callers emit no custom <style> overlay — the bundled base styles
     * (assets/css/tokens.css + app.css) then apply unchanged, exactly like
     * the bundled light/dark defaults in ThemeTokens cover missing tokens.
     *
     * The value was sanitized on write (sanitizeCss()); on read we only add a
     * defensive strip of any "</style>" close sequence. The result is memoized
     * per request so repeated calls (layout + partials) cost one query.
     */
    public static function getPublishedCss(): string
    {
        if (self::$publishedCache !== null) {
            return self::$publishedCache;
        }
        $css = '';
        try {
            $pdo = Database::pdo();
            $stmt = $pdo->prepare('SELECT setting_value FROM site_settings WHERE setting_key = :k');
            $stmt->execute([':k' => self::STORAGE_KEY]);
            $value = $stmt->fetchColumn();
            if (is_string($value)) {
                $css = trim($value);
            }
        } catch (\Throwable $e) {
            // site_settings may not exist yet (fresh install) or the DB may be
            // unreachable; fall back to "no custom CSS" (bundled base styles).
            $css = '';
        }
        $css = str_replace('</style>', '', $css);
        self::$publishedCache = $css;
        return $css;
    }

    /**
     * site_settings key for the draft custom CSS.
     */
    public static function getCssDraftStorageKey(): string
    {
        return self::DRAFT_KEY;
    }

    /**
     * Validate raw custom CSS. Returns {valid, details} where each detail is
     * {path, code, message}. Mirrors the client-side checks in
     * admin/14-theme-css.js, but the server remains authoritative.
     *
     * @return array{valid: bool, details: array<int, array{path: string, code: string, message: string}>}
     */
    public static function validateCss(string $css): array
    {
        $details = [];
        $bytes = strlen($css);

        if ($bytes > self::MAX_CSS_BYTES) {
            $details[] = [
                'path' => 'css',
                'code' => 'too_large',
                'message' => 'Custom CSS exceeds the 10 KB limit (' . $bytes . ' bytes given, ' . self::MAX_CSS_BYTES . ' allowed).',
            ];
        }

        // Control characters (keep \t \n \r) — null bytes and friends are never valid CSS.
        if (preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', $css) === 1) {
            $details[] = [
                'path' => 'css',
                'code' => 'control_chars',
                'message' => 'Custom CSS contains control characters.',
            ];
        }

        // Strip comments before pattern checks so obfuscated payloads
        // (expr/**/ession, @im/**/port) cannot slip through.
        $stripped = self::stripComments($css);
        $dangerous = self::dangerousPatterns();
        foreach ($dangerous as $rule) {
            if (preg_match($rule['re'], $stripped) === 1) {
                $details[] = [
                    'path' => 'css',
                    'code' => $rule['code'],
                    'message' => $rule['message'],
                ];
            }
        }

        // Structural checks: balanced braces, allowed at-rules, well-formed
        // declarations, standard selector syntax.
        foreach (self::checkStructure($stripped) as $detail) {
            $details[] = $detail;
        }

        return ['valid' => $details === [], 'details' => array_values($details)];
    }

    /**
     * Sanitize raw custom CSS for persistence. Throws InvalidArgumentException
     * when the CSS is invalid or unsafe (validateCss() details are joined into
     * the message); otherwise returns the cleaned CSS (comments stripped,
     * control characters removed, !important removed, whitespace normalised).
     *
     * Empty input is valid and returns an empty string (the Reset flow).
     *
     * @throws InvalidArgumentException
     */
    public static function sanitizeCss(string $css): string
    {
        $validation = self::validateCss($css);
        if (!$validation['valid']) {
            $messages = [];
            foreach ($validation['details'] as $detail) {
                $messages[] = $detail['message'];
            }
            throw new InvalidArgumentException(implode(' ', $messages));
        }

        $out = self::stripComments($css);
        $out = self::stripControlChars($out);
        // Strip !important (admin overrides never need it); comments are gone
        // so "!im/**/portant" cannot survive as "!important" after stripping.
        $out = (string) preg_replace('/\s*!\s*important\s*/i', '', $out);
        // Normalise whitespace: collapse runs of spaces/tabs, trim line ends,
        // collapse 3+ newlines into a blank line separator.
        $out = (string) preg_replace('/[ \t]+/', ' ', $out);
        $out = (string) preg_replace('/ *\n */', "\n", $out);
        $out = (string) preg_replace('/\n{3,}/', "\n\n", $out);
        $out = trim($out);

        // Defensive re-check: never persist anything dangerous, even if the
        // input changed shape during cleaning.
        foreach (self::dangerousPatterns() as $rule) {
            if (preg_match($rule['re'], $out) === 1) {
                throw new InvalidArgumentException($rule['message']);
            }
        }
        if (strlen($out) > self::MAX_CSS_BYTES) {
            throw new InvalidArgumentException('Custom CSS exceeds the 10 KB limit after sanitization.');
        }

        return $out;
    }

    /**
     * Descriptor for clients (max bytes + the blocked pattern list) so the web
     * editor can mirror server validation locally.
     *
     * @return array<string, mixed>
     */
    public static function descriptor(): array
    {
        $patterns = [];
        foreach (self::dangerousPatterns() as $rule) {
            $patterns[] = ['code' => $rule['code'], 'message' => $rule['message']];
        }
        return [
            'maxBytes' => self::MAX_CSS_BYTES,
            'storageKey' => self::STORAGE_KEY,
            'draftStorageKey' => self::DRAFT_KEY,
            'allowedAtRules' => self::ALLOWED_AT_RULES,
            'blockedPatterns' => $patterns,
            'notes' => '!important is stripped; comments are removed; selectors are limited to standard CSS syntax.',
        ];
    }

    /**
     * Dangerous-pattern rules checked against comment-stripped CSS.
     *
     * @return array<int, array{re: string, code: string, message: string}>
     */
    private static function dangerousPatterns(): array
    {
        return [
            [
                're' => '/@import\b/i',
                'code' => 'import',
                'message' => '@import is not allowed in custom CSS.',
            ],
            [
                're' => '/@charset\b|@namespace\b|@document\b/i',
                'code' => 'at_rule',
                'message' => 'Only @media, @supports, @keyframes and @font-face at-rules are allowed.',
            ],
            [
                're' => '/url\s*\(\s*(?:"|\')?\s*(?:javascript|vbscript|data)\s*:/i',
                'code' => 'dangerous_url',
                'message' => 'url() may not reference javascript:, vbscript: or data: URIs.',
            ],
            [
                're' => '/(?:javascript|vbscript)\s*:/i',
                'code' => 'dangerous_scheme',
                'message' => 'javascript: and vbscript: URIs are not allowed in custom CSS.',
            ],
            [
                're' => '/expression\s*\(/i',
                'code' => 'expression',
                'message' => 'expression() is not allowed in custom CSS.',
            ],
            [
                're' => '/-moz-binding/i',
                'code' => 'moz_binding',
                'message' => '-moz-binding is not allowed in custom CSS.',
            ],
            [
                're' => '/behavior\s*:/i',
                'code' => 'behavior',
                'message' => 'behavior: is not allowed in custom CSS.',
            ],
            [
                're' => '/<\s*(?:script|iframe|object|embed|applet)\b/i',
                'code' => 'tag',
                'message' => 'HTML tags (script, iframe, object, embed, applet) are not allowed in custom CSS.',
            ],
        ];
    }

    /**
     * Lightweight structural CSS check (no DOMDocument): balanced braces,
     * allowed at-rules, declaration blocks shaped `property: value;`, and
     * selectors restricted to standard CSS selector syntax.
     *
     * @return array<int, array{path: string, code: string, message: string}>
     */
    private static function checkStructure(string $css): array
    {
        $details = [];
        $len = strlen($css);
        $i = 0;
        $depth = 0;
        $prelude = '';
        // Stack of block contexts: 'decl' (declaration block) or 'at:<name>'
        // (at-rule that may contain nested rules: media/supports/keyframes).
        $stack = [];

        while ($i < $len) {
            $ch = $css[$i];

            if ($ch === '{') {
                $trimmed = trim($prelude);
                $prelude = '';
                $context = $stack === [] ? null : $stack[count($stack) - 1];

                if ($trimmed === '') {
                    $details[] = ['path' => 'css', 'code' => 'empty_selector', 'message' => 'CSS rule is missing a selector.'];
                    $stack[] = 'decl';
                } elseif ($trimmed[0] === '@') {
                    $atName = '';
                    if (preg_match('/^@\s*([a-zA-Z-]+)/', $trimmed, $m) === 1) {
                        $atName = strtolower($m[1]);
                    }
                    if (!in_array($atName, self::ALLOWED_AT_RULES, true)) {
                        $details[] = [
                            'path' => 'css',
                            'code' => 'at_rule',
                            'message' => 'At-rule "' . $atName . '" is not allowed. Allowed: ' . implode(', ', self::ALLOWED_AT_RULES) . '.',
                        ];
                    }
                    // @keyframes blocks contain keyframe steps (selectors);
                    // @media/@supports contain nested rules; @font-face and
                    // everything else contain plain declarations.
                    $stack[] = in_array($atName, ['media', 'supports', 'keyframes', '-webkit-keyframes', '-moz-keyframes'], true)
                        ? 'at:' . $atName
                        : 'decl';
                } elseif ($context !== null && str_starts_with($context, 'at:')) {
                    // Nested rule inside @media/@supports/@keyframes: validate
                    // the selector list only.
                    foreach (self::checkSelectorList($trimmed) as $detail) {
                        $details[] = $detail;
                    }
                    $stack[] = 'decl';
                } elseif ($context === 'decl') {
                    $details[] = [
                        'path' => 'css',
                        'code' => 'nested_rule',
                        'message' => 'Rules cannot be nested outside @media, @supports or @keyframes.',
                    ];
                    $stack[] = 'decl';
                } else {
                    // Top-level rule selector list.
                    foreach (self::checkSelectorList($trimmed) as $detail) {
                        $details[] = $detail;
                    }
                    $stack[] = 'decl';
                }
                $depth++;
                $i++;
                continue;
            }

            if ($ch === '}') {
                if ($depth === 0) {
                    $details[] = ['path' => 'css', 'code' => 'unbalanced', 'message' => 'CSS contains an unbalanced "}" (closing without an opening "{").'];
                    return $details;
                }
                $depth--;
                $context = array_pop($stack);
                if ($context === 'decl') {
                    // Validate the declaration list accumulated in $prelude.
                    foreach (self::checkDeclarations($prelude) as $detail) {
                        $details[] = $detail;
                    }
                }
                $prelude = '';
                $i++;
                continue;
            }

            $prelude .= $ch;
            $i++;
        }

        if ($depth !== 0) {
            $details[] = ['path' => 'css', 'code' => 'unbalanced', 'message' => 'CSS contains unbalanced braces (missing "}").'];
        }
        $trailing = trim($prelude);
        if ($trailing !== '' && $depth === 0) {
            $details[] = ['path' => 'css', 'code' => 'trailing', 'message' => 'CSS contains stray content outside any rule: "' . self::esc(mb_substr($trailing, 0, 60)) . '".'];
        }

        return $details;
    }

    /**
     * Validate a selector list (comma-separated) against standard CSS selector
     * syntax: type selectors, .class, #id, > + ~ * combinators, :hover/:focus
     * and other pseudo-classes/pseudo-elements, [attr] selectors, and lists.
     *
     * @return array<int, array{path: string, code: string, message: string}>
     */
    private static function checkSelectorList(string $selectors): array
    {
        $details = [];
        // Allowed selector characters: letters, digits, whitespace, and the
        // CSS selector punctuation . , > * + ~ : # [ ] ( ) ' " = | ^ $ - _ %.
        // (< > in values are blocked elsewhere; < is never valid in a selector.)
        $allowed = '/^[A-Za-z0-9\s.,>*+~:#\[\]()\'"=|^$%\-_]+$/';
        foreach (explode(',', $selectors) as $one) {
            $one = trim($one);
            if ($one === '') {
                continue; // tolerate trailing/double commas
            }
            if (preg_match($allowed, $one) !== 1) {
                $details[] = [
                    'path' => 'css',
                    'code' => 'selector',
                    'message' => 'Unsupported selector syntax: "' . self::esc(mb_substr($one, 0, 60)) . '". Only standard CSS selectors are allowed.',
                ];
            }
        }
        return $details;
    }

    /**
     * Validate a declaration block body: each non-empty `;`-separated chunk
     * must be `property: value` with a standard property name and a value free
     * of < > ; { } (HTML-injection defence).
     *
     * @return array<int, array{path: string, code: string, message: string}>
     */
    private static function checkDeclarations(string $body): array
    {
        $details = [];
        $chunks = explode(';', $body);
        foreach ($chunks as $chunk) {
            $trimmed = trim($chunk);
            if ($trimmed === '') {
                continue; // tolerate empty chunks and missing trailing semicolons
            }
            if (preg_match('/^(-{0,2}[a-zA-Z-][a-zA-Z0-9_-]*)\s*:\s*(.*)$/s', $trimmed, $m) !== 1) {
                $details[] = [
                    'path' => 'css',
                    'code' => 'declaration',
                    'message' => 'Malformed declaration: "' . self::esc(mb_substr($trimmed, 0, 60)) . '". Expected property: value.',
                ];
                continue;
            }
            $property = $m[1];
            $value = $m[2];
            if (preg_match('/[<>]/', $value) === 1) {
                $details[] = [
                    'path' => 'css',
                    'code' => 'declaration',
                    'message' => 'Declaration value for "' . self::esc($property) . '" contains < or >, which is not allowed.',
                ];
            }
            if ($property === '' || preg_match('/^[a-zA-Z-]/', $property) !== 1) {
                $details[] = [
                    'path' => 'css',
                    'code' => 'declaration',
                    'message' => 'Invalid CSS property name: "' . self::esc($property) . '".',
                ];
            }
        }
        return $details;
    }

    /**
     * Strip CSS comments (/* ... *\/) from the input.
     */
    private static function stripComments(string $css): string
    {
        return (string) preg_replace('!/\*.*?\*/!s', '', $css);
    }

    /**
     * Remove control characters except \t \n \r.
     */
    private static function stripControlChars(string $css): string
    {
        return (string) preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', '', $css);
    }

    /**
     * List saved custom CSS revisions (newest first).
     *
     * @return array<int, array{css: string, timestamp: string, actor: string}>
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
        if (isset($map[self::REVISIONS_KEY])) {
            $stored = json_decode($map[self::REVISIONS_KEY], true);
            if (is_array($stored)) {
                foreach (array_reverse($stored) as $rev) {
                    $revisions[] = [
                        'css' => (string) ($rev['css'] ?? ''),
                        'timestamp' => (string) ($rev['timestamp'] ?? ''),
                        'actor' => (string) ($rev['actor'] ?? 'unknown'),
                    ];
                }
            }
        }

        return $revisions;
    }

    /**
     * Append a revision of the current published custom CSS before it is
     * overwritten (called by the publish flow). Caps at MAX_REVISIONS.
     */
    public static function createRevision(string $css, string $actor = 'admin'): void
    {
        $pdo = Database::pdo();

        $rows = $pdo->query('SELECT setting_key, setting_value FROM site_settings')->fetchAll();
        $map = [];
        foreach ($rows as $r) {
            $map[(string) $r['setting_key']] = (string) $r['setting_value'];
        }

        $revisions = [];
        if (isset($map[self::REVISIONS_KEY])) {
            $stored = json_decode($map[self::REVISIONS_KEY], true);
            if (is_array($stored)) {
                $revisions = $stored;
            }
        }

        array_unshift($revisions, [
            'css' => $css,
            'timestamp' => date('Y-m-d H:i:s'),
            'actor' => $actor,
        ]);
        if (count($revisions) > self::MAX_REVISIONS) {
            $revisions = array_slice($revisions, 0, self::MAX_REVISIONS);
        }

        $json = json_encode($revisions, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        if ($json === false) {
            return;
        }

        self::upsertSetting($pdo, self::REVISIONS_KEY, $json);
    }

    /**
     * Restore the custom CSS from a revision (index 0 = newest). Returns the
     * revision CSS, or '' when the index is out of range.
     */
    public static function restoreRevision(int $index): string
    {
        $revisions = self::getRevisions();
        if ($index < 0 || $index >= count($revisions)) {
            return '';
        }
        return (string) ($revisions[$index]['css'] ?? '');
    }

    /**
     * Whether any custom CSS revisions exist.
     */
    public static function hasRevisions(): bool
    {
        return self::getRevisions() !== [];
    }

    /**
     * Upsert a site_settings row across MySQL (NOW()) and SQLite (datetime('now')).
     */
    private static function upsertSetting(PDO $pdo, string $key, string $value): void
    {
        $driver = Database::driver();
        $nowExpr = $driver === 'mysql' ? 'NOW()' : "datetime('now')";
        $stmt = $pdo->prepare("UPDATE site_settings SET setting_value = :v, updated_at = {$nowExpr} WHERE setting_key = :k");
        $stmt->execute([':k' => $key, ':v' => $value]);
        if ($stmt->rowCount() === 0) {
            $sql = $driver === 'mysql'
                ? 'INSERT INTO site_settings (setting_key, setting_value) VALUES (:k, :v)'
                : 'INSERT OR IGNORE INTO site_settings (setting_key, setting_value) VALUES (:k, :v)';
            $stmt = $pdo->prepare($sql);
            $stmt->execute([':k' => $key, ':v' => $value]);
        }
    }

    public static function esc(string $s): string
    {
        return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
}