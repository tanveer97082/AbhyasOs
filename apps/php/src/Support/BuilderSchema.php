<?php
declare(strict_types=1);

namespace App\Support;

/**
 * Versioned, safe shared layout schema for the visual page builder (Phase 5.3).
 *
 * Canonical contract shared by the PHP server, the web client, and the Android client:
 *   layout = { version: string, page: string, widgets: [{id: string, type: string, props: object}] }
 *
 * Guarantees:
 *  - widget `type` is strictly allowlisted to the 10 widget types from sub-phase 5.1;
 *    no other type can reach the database.
 *  - every widget type has a fixed prop schema (allowed keys, types, required props,
 *    constraints such as heading.level in 1..6 or button.variant in an enum).
 *  - HTML/URL-bearing props are sanitized: no <script>, no on* event handlers,
 *    no javascript:/vbscript:/data: URLs (except safe inline images in rich text).
 *  - schema versions are versioned; unknown/major versions are rejected with 422;
 *    older supported versions migrate forward with an explicit `migrated` flag and
 *    `migrationNotes` trail.
 *
 * Zero dependencies: pure PHP 8.2+, no DOMDocument, no composer packages.
 * No arbitrary PHP/JavaScript execution is possible through this contract.
 */
final class BuilderSchema
{
    public const CURRENT_VERSION = '1.0.0';

    /** Schema versions that validate directly against the current prop contract. */
    public const SUPPORTED_VERSIONS = ['1.0.0'];

    /** Older supported versions that migrate() can upgrade to CURRENT_VERSION. */
    public const MIGRABLE_VERSIONS = ['0.9.0'];

    /** Widget allowlist — exactly the 10 types from sub-phase 5.1. */
    public const WIDGET_TYPES = [
        'heading', 'richtext', 'image', 'button', 'card',
        'iconlist', 'notice', 'subjectgrid', 'faq', 'cta',
    ];

    /**
     * Per-widget-type prop schema.
     *
     *   type      : 'string' | 'integer' | 'boolean'
     *   required  : listed in $required
     *   enum      : allowed values (string types)
     *   min/max   : integer bounds (integer types)
     *   maxLength : max string length in bytes
     *   url       : value must pass safeUrl() (http(s) or root-relative "/...")
     *   html      : value is HTML that passes through sanitizeHtml()
     */
    private const WIDGET_PROPS = [
        'heading' => [
            'required' => ['text', 'level'],
            'props' => [
                'text'  => ['type' => 'string', 'maxLength' => 500],
                'level' => ['type' => 'integer', 'min' => 1, 'max' => 6],
                'align' => ['type' => 'string', 'enum' => ['left', 'center', 'right']],
            ],
        ],
        'richtext' => [
            'required' => ['body'],
            'props' => [
                'body' => ['type' => 'string', 'html' => true, 'maxLength' => 20000],
            ],
        ],
        'image' => [
            'required' => [],
            'props' => [
                'url'   => ['type' => 'string', 'url' => true, 'maxLength' => 500],
                'alt'   => ['type' => 'string', 'maxLength' => 200],
                'width' => ['type' => 'string', 'enum' => ['auto', '50%', '100%']],
            ],
        ],
        'button' => [
            'required' => ['text', 'variant'],
            'props' => [
                'text'   => ['type' => 'string', 'maxLength' => 200],
                'url'    => ['type' => 'string', 'url' => true, 'maxLength' => 500],
                'variant'=> ['type' => 'string', 'enum' => ['primary', 'outline', 'ghost']],
            ],
        ],
        'card' => [
            'required' => ['title', 'body'],
            'props' => [
                'title' => ['type' => 'string', 'maxLength' => 200],
                'body'  => ['type' => 'string', 'maxLength' => 2000],
            ],
        ],
        'iconlist' => [
            'required' => ['items'],
            'props' => [
                'items' => ['type' => 'string', 'maxLength' => 1000],
            ],
        ],
        'notice' => [
            'required' => ['kind', 'message'],
            'props' => [
                'kind'   => ['type' => 'string', 'enum' => ['info', 'warn', 'danger']],
                'message'=> ['type' => 'string', 'maxLength' => 1000],
            ],
        ],
        'subjectgrid' => [
            'required' => ['subject', 'class'],
            'props' => [
                'subject' => ['type' => 'string', 'maxLength' => 100],
                'class'   => ['type' => 'string', 'maxLength' => 50],
            ],
        ],
        'faq' => [
            'required' => ['question', 'answer'],
            'props' => [
                'question' => ['type' => 'string', 'maxLength' => 300],
                'answer'   => ['type' => 'string', 'maxLength' => 2000],
            ],
        ],
        'cta' => [
            'required' => ['title', 'body', 'btnText', 'btnUrl'],
            'props' => [
                'title'   => ['type' => 'string', 'maxLength' => 200],
                'body'    => ['type' => 'string', 'maxLength' => 2000],
                'btnText' => ['type' => 'string', 'maxLength' => 200],
                'btnUrl'  => ['type' => 'string', 'url' => true, 'maxLength' => 500],
            ],
        ],
    ];

    /** HTML elements allowed in HTML-bearing props (richtext.body, …). */
    private const ALLOWED_ELEMENTS = [
        'p' => [], 'b' => [], 'i' => [], 'u' => [], 'strong' => [], 'em' => [], 'br' => [],
        'ul' => [], 'ol' => [], 'li' => [],
        'h1' => [], 'h2' => [], 'h3' => [], 'h4' => [], 'h5' => [], 'h6' => [],
        'a' => ['href'], 'img' => ['src', 'alt'],
        'table' => [], 'tr' => [], 'td' => [], 'th' => [],
        'blockquote' => [], 'code' => [], 'pre' => [],
    ];

    /** Elements whose tag and entire subtree are removed when encountered. */
    private const DROP_SUBTREE_ELEMENTS = [
        'script', 'style', 'iframe', 'object', 'embed', 'applet', 'form', 'input',
        'button', 'select', 'textarea', 'link', 'meta', 'svg', 'math', 'canvas',
        'video', 'audio', 'source', 'track', 'frame', 'frameset',
    ];

    /** Attributes always stripped from every element (event handlers + dangerous vectors). */
    private const GLOBAL_STRIP_ATTRIBUTES = [
        'onclick', 'ondblclick', 'onmousedown', 'onmouseup', 'onmouseover', 'onmousemove',
        'onmouseout', 'onmouseleave', 'onmouseenter', 'onkeydown', 'onkeyup', 'onkeypress',
        'onfocus', 'onblur', 'onfocusin', 'onfocusout', 'onload', 'onunload', 'onchange',
        'onsubmit', 'onreset', 'onselect', 'onabort', 'onerror', 'oncontextmenu',
        'ondrag', 'ondragstart', 'ondragend', 'ondragover', 'ondragleave', 'ondrop',
        'oncopy', 'oncut', 'onpaste', 'onbeforeunload', 'onhashchange', 'onmessage',
        'onoffline', 'ononline', 'onpagehide', 'onpageshow', 'onpopstate', 'onresize',
        'onstorage', 'ontoggle', 'onwheel',
        'onanimationstart', 'onanimationend', 'onanimationiteration',
        'ontransitionrun', 'ontransitionstart', 'ontransitionend',
        'onpointerdown', 'onpointerup', 'onpointermove', 'onpointerenter', 'onpointerleave',
        'onpointercancel', 'ongotpointercapture', 'onlostpointercapture',
        'style', 'id', 'name', 'target', 'rel', 'rev', 'charset', 'contenteditable',
        'data-src', 'xlink:href',
    ];

    /**
     * Schema descriptor exposed at GET /api/v1/builder/schema so clients can
     * validate layouts locally (server remains authoritative).
     *
     * @return array<string, mixed>
     */
    public static function descriptor(): array
    {
        $widgetTypes = [];
        foreach (self::WIDGET_TYPES as $typeId) {
            $spec = self::WIDGET_PROPS[$typeId] ?? ['required' => [], 'props' => []];
            $props = [];
            foreach ($spec['props'] as $key => $rule) {
                $prop = [
                    'key' => $key,
                    'type' => $rule['type'] ?? 'string',
                    'required' => in_array($key, $spec['required'], true),
                ];
                if (isset($rule['enum'])) {
                    $prop['enum'] = $rule['enum'];
                }
                if (isset($rule['min'])) {
                    $prop['min'] = $rule['min'];
                }
                if (isset($rule['max'])) {
                    $prop['max'] = $rule['max'];
                }
                if (isset($rule['maxLength'])) {
                    $prop['maxLength'] = $rule['maxLength'];
                }
                if (!empty($rule['url'])) {
                    $prop['url'] = true;
                }
                if (!empty($rule['html'])) {
                    $prop['html'] = true;
                }
                $props[] = $prop;
            }
            $widgetTypes[] = ['id' => $typeId, 'props' => $props];
        }

        return [
            'version' => self::CURRENT_VERSION,
            'supportedVersions' => self::SUPPORTED_VERSIONS,
            'migratableVersions' => self::MIGRABLE_VERSIONS,
            'widgetTypes' => $widgetTypes,
            'rules' => [
                'noArbitraryCode' => true,
                'widgetTypeAllowlist' => self::WIDGET_TYPES,
                'safeUrlSchemes' => ['http', 'https'],
                'safeUrlRelative' => 'root-relative paths starting with "/" only; same-page anchor "#" allowed',
            ],
        ];
    }

    /**
     * Validate a builder layout against the current schema.
     *
     * @param array<string, mixed> $layout
     * @return array{valid: bool, details: array<int, array{path: string, message: string}>}
     */
    public static function validate(array $layout): array
    {
        $details = [];

        if (!isset($layout['version']) || !is_string($layout['version'])) {
            $details[] = ['path' => 'version', 'message' => 'version is required and must be a string.'];
        } elseif (!in_array($layout['version'], self::SUPPORTED_VERSIONS, true)) {
            if (in_array($layout['version'], self::MIGRABLE_VERSIONS, true)) {
                $details[] = ['path' => 'version', 'message' => 'Version ' . self::esc($layout['version']) . ' is outdated — migrate to ' . self::CURRENT_VERSION . ' before saving.'];
            } else {
                $details[] = ['path' => 'version', 'message' => 'Unsupported builder layout version: ' . self::esc($layout['version']) . '. Supported: ' . implode(', ', self::SUPPORTED_VERSIONS) . '.'];
            }
        }

        if (!isset($layout['page']) || !is_string($layout['page']) || $layout['page'] === '') {
            $details[] = ['path' => 'page', 'message' => 'page is required and must be a non-empty string.'];
        } elseif (mb_strlen($layout['page'], '8bit') > 100 || preg_match('/^[A-Za-z0-9_\-:\.]+$/', $layout['page']) !== 1) {
            $details[] = ['path' => 'page', 'message' => 'page must be at most 100 characters and contain only letters, digits, _, -, :, and .'];
        }

        foreach (array_keys($layout) as $k) {
            if (!in_array($k, ['version', 'page', 'widgets'], true)) {
                $details[] = ['path' => $k, 'message' => 'Unknown layout property: ' . self::esc((string) $k) . '.'];
            }
        }

        $widgets = $layout['widgets'] ?? null;
        if (!is_array($widgets)) {
            $details[] = ['path' => 'widgets', 'message' => 'widgets must be an array.'];
            return ['valid' => $details === [], 'details' => array_values($details)];
        }

        $seenIds = [];
        foreach ($widgets as $index => $widget) {
            $prefix = 'widgets[' . $index . ']';

            if (!is_array($widget)) {
                $details[] = ['path' => $prefix, 'message' => 'Widget must be an object.'];
                continue;
            }

            foreach (array_keys($widget) as $k) {
                if (!in_array($k, ['id', 'type', 'props'], true)) {
                    $details[] = ['path' => $prefix . '.' . $k, 'message' => 'Unknown widget property: ' . self::esc((string) $k) . '.'];
                }
            }

            $id = $widget['id'] ?? null;
            if (!is_string($id) || $id === '' || preg_match('/^[A-Za-z0-9_\-:]+$/', $id) !== 1 || mb_strlen($id, '8bit') > 128) {
                $details[] = ['path' => $prefix . '.id', 'message' => 'Widget id must be non-empty (letters, digits, _, -, :), max 128 chars.'];
            } elseif (isset($seenIds[$id])) {
                $details[] = ['path' => $prefix . '.id', 'message' => 'Duplicate widget id: ' . self::esc($id) . '.'];
            } else {
                $seenIds[$id] = true;
            }

            $type = $widget['type'] ?? null;
            if (!is_string($type) || !in_array($type, self::WIDGET_TYPES, true)) {
                $details[] = ['path' => $prefix . '.type', 'message' => 'Unknown or disallowed widget type: ' . self::esc((string) $type) . '. Allowed: ' . implode(', ', self::WIDGET_TYPES) . '.'];
                continue;
            }

            $props = $widget['props'] ?? null;
            if (!is_array($props)) {
                $details[] = ['path' => $prefix . '.props', 'message' => 'Widget props must be an object.'];
                continue;
            }

            $spec = self::WIDGET_PROPS[$type];
            $allowedPropKeys = array_keys($spec['props']);
            foreach (array_keys($props) as $propKey) {
                if (!in_array($propKey, $allowedPropKeys, true)) {
                    $details[] = ['path' => $prefix . '.props.' . $propKey, 'message' => 'Disallowed prop for widget type "' . $type . '": ' . self::esc((string) $propKey) . '.'];
                }
            }
            foreach ($spec['required'] as $requiredKey) {
                if (!array_key_exists($requiredKey, $props)) {
                    $details[] = ['path' => $prefix . '.props.' . $requiredKey, 'message' => 'Required prop missing for widget type "' . $type . '": ' . $requiredKey . '.'];
                }
            }
            foreach ($props as $propKey => $value) {
                if (!in_array($propKey, $allowedPropKeys, true)) {
                    continue;
                }
                $details = array_merge($details, self::validateProp($prefix . '.props.' . $propKey, $value, $spec['props'][$propKey], $type));
            }
        }

        return ['valid' => $details === [], 'details' => array_values($details)];
    }

    /**
     * Validate a single prop value against its descriptor rule.
     *
     * @param array<string, mixed> $rule
     * @return array<int, array{path: string, message: string}>
     */
    private static function validateProp(string $path, mixed $value, array $rule, string $type): array
    {
        $details = [];
        $expected = $rule['type'] ?? 'string';

        if ($expected === 'string') {
            if (!is_string($value)) {
                $details[] = ['path' => $path, 'message' => 'Expected string, got ' . self::typeName($value) . '.'];
                return $details;
            }
            if (isset($rule['maxLength']) && is_int($rule['maxLength']) && mb_strlen($value, '8bit') > $rule['maxLength']) {
                $details[] = ['path' => $path, 'message' => 'String exceeds the maximum length of ' . $rule['maxLength'] . ' characters.'];
            }
            if (isset($rule['enum']) && is_array($rule['enum']) && !in_array($value, $rule['enum'], true)) {
                $details[] = ['path' => $path, 'message' => 'Value must be one of: ' . implode(', ', $rule['enum']) . '.'];
            }
            if (!empty($rule['url']) && $value !== '' && !self::safeUrl($value)) {
                $details[] = ['path' => $path, 'message' => 'URL must be http(s) or a root-relative path starting with "/"; javascript:/data:/vbscript: are not allowed.'];
            }
            if (!empty($rule['html']) && is_string($value)) {
                $details = array_merge($details, self::validateHtmlSafety($path, $value));
            }
        } elseif ($expected === 'integer') {
            $coerced = $value;
            if (!is_int($value) || is_bool($value)) {
                if (is_string($value) && preg_match('/^-?\d{1,18}$/', trim($value)) === 1) {
                    $coerced = (int) trim($value);
                } else {
                    $details[] = ['path' => $path, 'message' => 'Expected integer, got ' . self::typeName($value) . '.'];
                    return $details;
                }
            }
            if (isset($rule['min']) && is_int($rule['min']) && $coerced < $rule['min']) {
                $details[] = ['path' => $path, 'message' => 'Value must be at least ' . $rule['min'] . '.'];
            }
            if (isset($rule['max']) && is_int($rule['max']) && $coerced > $rule['max']) {
                $details[] = ['path' => $path, 'message' => 'Value must be at most ' . $rule['max'] . '.'];
            }
        } elseif ($expected === 'boolean') {
            if (!is_bool($value)) {
                $details[] = ['path' => $path, 'message' => 'Expected boolean, got ' . self::typeName($value) . '.'];
            }
        }
        return $details;
    }

    /**
     * Safety check for HTML-bearing props: rejects script elements, inline event
     * handlers, and javascript:/vbscript: URLs. The save-time sanitizer strips
     * these defensively as well.
     *
     * @return array<int, array{path: string, message: string}>
     */
    private static function validateHtmlSafety(string $path, string $html): array
    {
        $details = [];
        if (preg_match('/<\s*script\b/i', $html) === 1 || preg_match('/<\s*\/\s*script\s*>/i', $html) === 1) {
            $details[] = ['path' => $path, 'message' => 'HTML must not contain <script> elements.'];
        }
        if (preg_match('/\bon[A-Za-z]+\s*=/i', $html) === 1) {
            $details[] = ['path' => $path, 'message' => 'HTML must not contain inline event handlers (on*).'];
        }
        if (preg_match('/\b(vbscript|javascript):/i', $html) === 1) {
            $details[] = ['path' => $path, 'message' => 'HTML must not contain javascript: or vbscript: URLs.'];
        }
        return $details;
    }

    /**
     * Sanitize a validated layout before persistence: clean HTML props and make
     * URL props safe defensively. Input is not mutated; a new array is returned.
     *
     * @param array<string, mixed> $layout
     * @return array<string, mixed>
     */
    public static function sanitize(array $layout): array
    {
        $out = $layout;
        $widgets = $out['widgets'] ?? [];
        if (!is_array($widgets)) {
            return $out;
        }
        $clean = [];
        foreach ($widgets as $widget) {
            if (!is_array($widget)) {
                $clean[] = $widget;
                continue;
            }
            $w = $widget;
            $type = is_string($widget['type'] ?? null) ? $widget['type'] : '';
            $spec = self::WIDGET_PROPS[$type] ?? ['props' => []];
            $props = is_array($widget['props'] ?? null) ? $widget['props'] : [];
            foreach ($props as $key => $value) {
                if (!array_key_exists($key, $spec['props'])) {
                    unset($props[$key]);
                    continue;
                }
                $rule = $spec['props'][$key];
                if (!empty($rule['html']) && is_string($value)) {
                    $props[$key] = self::sanitizeHtml($value);
                } elseif (!empty($rule['url']) && is_string($value) && $value !== '' && $value !== '#') {
                    $props[$key] = self::safeUrl($value) !== '' ? $value : '';
                }
            }
            $w['props'] = $props;
            $clean[] = $w;
        }
        $out['widgets'] = $clean;
        return $out;
    }

    /**
     * Upgrade a layout from an older supported schema version to CURRENT_VERSION:
     * rename deprecated props, add defaults, drop disallowed props.
     *
     * @param array<string, mixed> $layout
     * @return array{layout: array<string, mixed>, migrated: bool, migrationNotes: array<int, string>}
     */
    public static function migrate(array $layout): array
    {
        $notes = [];
        $version = (string) ($layout['version'] ?? '');

        if ($version !== '0.9.0') {
            return [
                'layout' => $layout,
                'migrated' => false,
                'migrationNotes' => ['Version ' . ($version === '' ? 'missing' : self::esc($version)) . ' is not a migratable schema version.'],
            ];
        }

        $out = [
            'version' => self::CURRENT_VERSION,
            'page' => 'home',
            'widgets' => [],
        ];
        $out['page'] = is_string($layout['page'] ?? null) && $layout['page'] !== '' ? $layout['page'] : 'home';

        $propDefaults = [
            'text' => 'New Heading', 'level' => 2, 'align' => 'center',
            'body' => '', 'url' => '#', 'alt' => 'Image', 'width' => 'auto',
            'variant' => 'primary', 'title' => 'Card title',
            'items' => 'Item one,Item two,Item three', 'kind' => 'info',
            'message' => 'This is a notice banner.', 'subject' => 'Physics',
            'class' => 'class12', 'question' => 'Frequently asked question?',
            'answer' => 'The answer goes here.', 'btnText' => 'Enroll now', 'btnUrl' => '#',
        ];

        foreach ($layout['widgets'] ?? [] as $w) {
            if (!is_array($w)) {
                continue;
            }
            $type = (string) ($w['type'] ?? '');
            if (!in_array($type, self::WIDGET_TYPES, true)) {
                $notes[] = 'Dropped widget with unknown type: ' . self::esc((string) ($w['type'] ?? 'missing')) . '.';
                continue;
            }
            $spec = self::WIDGET_PROPS[$type];
            $props = is_array($w['props'] ?? null) ? $w['props'] : [];

            // 0.9.0 -> 1.0.0 prop renames and normalizations.
            if ($type === 'heading') {
                if (isset($props['title']) && !isset($props['text'])) {
                    $props['text'] = $props['title'];
                    $notes[] = 'heading: renamed deprecated prop "title" to "text".';
                }
                unset($props['title']);
                if (isset($props['size'])) {
                    $size = $props['size'];
                    unset($props['size']);
                    if (is_int($size) && $size >= 1 && $size <= 6) {
                        $props['level'] = $size;
                        $notes[] = 'heading: renamed deprecated prop "size" to "level".';
                    } else {
                        $notes[] = 'heading: dropped invalid prop "size"; using default level=2.';
                    }
                }
                if (!isset($props['level'])) {
                    $props['level'] = 2;
                    $notes[] = 'heading: added missing required prop "level" (default 2).';
                }
                if (!isset($props['align'])) {
                    $props['align'] = 'center';
                    $notes[] = 'heading: added missing prop "align" (default center).';
                }
                if (!isset($props['text']) || $props['text'] === '') {
                    $props['text'] = 'New Heading';
                    $notes[] = 'heading: added missing required prop "text" (default).';
                }
            } elseif ($type === 'notice') {
                if (isset($props['kind'])) {
                    $kind = strtolower((string) $props['kind']);
                    if ($kind === 'warning') {
                        $props['kind'] = 'warn';
                        $notes[] = 'notice: normalized kind "warning" to "warn".';
                    } elseif ($kind === 'error') {
                        $props['kind'] = 'danger';
                        $notes[] = 'notice: normalized kind "error" to "danger".';
                    } elseif (!in_array($kind, ['info', 'warn', 'danger'], true)) {
                        $props['kind'] = 'info';
                        $notes[] = 'notice: normalized unknown kind to "info".';
                    }
                } else {
                    $props['kind'] = 'info';
                    $notes[] = 'notice: added missing required prop "kind" (default info).';
                }
                if (!isset($props['message']) || $props['message'] === '') {
                    $props['message'] = 'This is a notice banner.';
                    $notes[] = 'notice: added missing required prop "message" (default).';
                }
            } elseif ($type === 'button') {
                if (!isset($props['text']) || $props['text'] === '') {
                    $props['text'] = 'Click me';
                    $notes[] = 'button: added missing required prop "text" (default).';
                }
                if (!isset($props['url']) || $props['url'] === '') {
                    $props['url'] = '#';
                    $notes[] = 'button: added missing prop "url" (default "#").';
                }
                if (!isset($props['variant']) || !in_array($props['variant'], ['primary', 'outline', 'ghost'], true)) {
                    $props['variant'] = 'primary';
                    $notes[] = 'button: added/normalized prop "variant" (default primary).';
                }
            } elseif ($type === 'cta') {
                if (!isset($props['title']) || $props['title'] === '') {
                    $props['title'] = 'Get started';
                    $notes[] = 'cta: added missing required prop "title" (default).';
                }
                if (!isset($props['body']) || $props['body'] === '') {
                    $props['body'] = 'Join thousands of students preparing for BSEB, NEET & JEE.';
                    $notes[] = 'cta: added missing required prop "body" (default).';
                }
                if (!isset($props['btnText']) || $props['btnText'] === '') {
                    $props['btnText'] = 'Enroll now';
                    $notes[] = 'cta: added missing required prop "btnText" (default).';
                }
                if (!isset($props['btnUrl']) || $props['btnUrl'] === '') {
                    $props['btnUrl'] = '#';
                    $notes[] = 'cta: added missing prop "btnUrl" (default "#").';
                }
            } elseif ($type === 'card') {
                if (!isset($props['title']) || $props['title'] === '') {
                    $props['title'] = 'Card title';
                    $notes[] = 'card: added missing required prop "title" (default).';
                }
                if (!isset($props['body']) || $props['body'] === '') {
                    $props['body'] = 'Card body text goes here.';
                    $notes[] = 'card: added missing required prop "body" (default).';
                }
            } elseif ($type === 'iconlist') {
                if (!isset($props['items']) || $props['items'] === '') {
                    $props['items'] = 'Item one,Item two,Item three';
                    $notes[] = 'iconlist: added missing required prop "items" (default).';
                }
            } elseif ($type === 'image') {
                if (!isset($props['url'])) {
                    $props['url'] = '';
                    $notes[] = 'image: added missing prop "url" (default empty).';
                }
                if (!isset($props['alt'])) {
                    $props['alt'] = 'Image';
                    $notes[] = 'image: added missing prop "alt" (default "Image").';
                }
                if (!isset($props['width'])) {
                    $props['width'] = 'auto';
                    $notes[] = 'image: added missing prop "width" (default auto).';
                }
            } elseif ($type === 'faq') {
                if (!isset($props['question']) || $props['question'] === '') {
                    $props['question'] = 'Frequently asked question?';
                    $notes[] = 'faq: added missing required prop "question" (default).';
                }
                if (!isset($props['answer']) || $props['answer'] === '') {
                    $props['answer'] = 'The answer goes here.';
                    $notes[] = 'faq: added missing required prop "answer" (default).';
                }
            }

            // Drop props disallowed by the current schema, then re-ensure required props.
            $allowed = array_keys($spec['props']);
            foreach (array_keys($props) as $k) {
                if (!in_array($k, $allowed, true)) {
                    unset($props[$k]);
                    $notes[] = "{$type}: dropped disallowed prop '{$k}'.";
                }
            }
            foreach ($spec['required'] as $req) {
                if (!array_key_exists($req, $props)) {
                    $props[$req] = $propDefaults[$req] ?? '';
                    $notes[] = "{$type}: re-added missing required prop '{$req}' after cleanup.";
                }
            }

            $id = $w['id'] ?? null;
            if (!is_string($id) || $id === '' || preg_match('/^[A-Za-z0-9_\-:]+$/', $id) !== 1 || mb_strlen($id, '8bit') > 128) {
                $id = 'bw_mig_' . bin2hex(random_bytes(4));
            }

            $out['widgets'][] = [
                'id' => $id,
                'type' => $type,
                'props' => $props,
            ];
        }

        return ['layout' => $out, 'migrated' => true, 'migrationNotes' => $notes];
    }

    /**
     * Validate a URL prop: http(s) absolute URLs or root-relative paths starting
     * with "/"; the same-page anchor "#" and empty values pass through.
     * Rejects javascript:, data:, vbscript:, protocol-relative (//...), and any
     * other scheme.
     *
     * @return string the input URL when safe, '' when disallowed
     */
    public static function safeUrl(string $url): string
    {
        $value = trim($url);
        if ($value === '' || $value === '#') {
            return $value;
        }
        $lower = strtolower($value);
        if (str_starts_with($lower, 'javascript:') || str_starts_with($lower, 'vbscript:')
            || str_starts_with($lower, 'data:') || str_starts_with($value, '//')) {
            return '';
        }
        $scheme = strtolower((string) (parse_url($value, PHP_URL_SCHEME) ?? ''));
        if ($scheme === '' || $scheme === 'http' || $scheme === 'https') {
            if ($scheme === '' && !str_starts_with($value, '/')) {
                return '';
            }
            return $value;
        }
        return '';
    }

    /**
     * Sanitize HTML for richtext.body and similar props: pure-PHP, no DOMDocument.
     * Keeps only the allowlisted elements/attributes; drops script/style blocks and
     * entire subtrees of dangerous elements; neutralizes lone "<"; escapes
     * disallowed attribute values out of existence.
     */
    public static function sanitizeHtml(string $html): string
    {
        if ($html === '') {
            return '';
        }

        // Remove <script>…</script> and <style>…</style> blocks entirely.
        $html = preg_replace('#<script\b[^>]*>.*?</script>#is', '', $html);
        $html = preg_replace('#<style\b[^>]*>.*?</style>#is', '', $html);

        $result = '';
        $i = 0;
        $len = strlen($html);
        while ($i < $len) {
            $next = strpos($html, '<', $i);
            if ($next === false) {
                $result .= substr($html, $i);
                break;
            }
            $result .= substr($html, $i, $next - $i);
            $i = $next;

            $close = strpos($html, '>', $i + 1);
            if ($close === false) {
                // Lone "<" with no closing ">": neutralize as literal text.
                $result .= '&lt;';
                $i++;
                continue;
            }

            $tagRaw = substr($html, $i, $close - $i + 1);
            $i = $close + 1;

            $parsed = self::parseTag($tagRaw);
            if ($parsed === null) {
                $result .= htmlspecialchars($tagRaw, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
                continue;
            }

            [$tagName, $isClosing, $attrs] = $parsed;
            $lowerName = strtolower($tagName);

            if (in_array($lowerName, self::DROP_SUBTREE_ELEMENTS, true)) {
                if (!$isClosing) {
                    // Drop dangerous element and its subtree content.
                    $skip = '</' . $lowerName . '>';
                    $end = stripos($html, $skip, $i);
                    if ($end !== false) {
                        $i = $end + strlen($skip);
                    } else {
                        $i = $len;
                    }
                }
                continue;
            }

            if (!isset(self::ALLOWED_ELEMENTS[$lowerName])) {
                // Disallowed element: drop the tag, keep its inner content.
                continue;
            }

            if ($isClosing) {
                // Preserve valid closing slash for non-void allowed elements.
                if (!in_array($lowerName, ['br', 'img'], true)) {
                    $result .= '</' . $lowerName . '>';
                }
                continue;
            }

            // Allowed element: rebuild with whitelisted attributes only.
            $allowedAttrs = self::ALLOWED_ELEMENTS[$lowerName];
            $htmlTag = '<' . $lowerName;
            foreach ($attrs as $attrName => $attrValue) {
                $attrLower = strtolower($attrName);
                if (in_array($attrLower, self::GLOBAL_STRIP_ATTRIBUTES, true)) {
                    continue;
                }
                if (!in_array($attrLower, $allowedAttrs, true)) {
                    continue;
                }
                if ($attrLower === 'href' || $attrLower === 'src') {
                    $safe = self::safeUrlForHtmlAttr((string) $attrValue, $attrLower === 'src');
                    if ($safe === '') {
                        continue;
                    }
                    $attrValue = $safe;
                }
                $htmlTag .= ' ' . $attrLower . '="' . htmlspecialchars((string) $attrValue, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8') . '"';
            }
            $htmlTag .= '>';
            $result .= $htmlTag;
        }

        return $result;
    }

    /**
     * Parse one HTML tag token into [tagName, isClosing, attributes].
     * Returns null for malformed tokens.
     */
    private static function parseTag(string $raw): ?array
    {
        $raw = trim($raw);
        if (!preg_match('/^<(\/?)([A-Za-z][A-Za-z0-9]*)(\s[^>]*?)?\/?>$/s', $raw, $m)) {
            return null;
        }
        $isClosing = $m[1] === '/';
        $tagName = $m[2];
        $attrString = $m[3] ?? '';
        $attrs = [];
        if (trim($attrString) !== '') {
            $clean = rtrim(trim($attrString), '/');
            preg_match_all('/([A-Za-z][A-Za-z0-9:\-]*)(?:\s*=\s*(?:"([^"]*)"|\'([^\']*)\'|([^\s>]+)))?/', $clean, $attrMatches, PREG_SET_ORDER);
            foreach ($attrMatches as $am) {
                $value = ($am[2] ?? '') !== '' ? $am[2] : (($am[3] ?? '') !== '' ? $am[3] : ($am[4] ?? ''));
                $attrs[strtolower($am[1])] = $value;
            }
        }
        return [$tagName, $isClosing, $attrs];
    }

    /**
     * Safe URL for an HTML attribute value (href/src inside sanitized rich text).
     * img `src` additionally allows base64 data:image/* (safe inline images).
     *
     * @return string the sanitized attribute value, or '' when disallowed
     */
    private static function safeUrlForHtmlAttr(string $value, bool $isImageSrc): string
    {
        $value = trim($value);
        if ($value === '' || $value === '#') {
            return $value;
        }
        $lower = strtolower($value);
        if (str_starts_with($lower, 'javascript:') || str_starts_with($lower, 'vbscript:')
            || str_starts_with($value, '//')) {
            return '';
        }
        if (str_starts_with($lower, 'data:')) {
            if ($isImageSrc && preg_match('/^data:image\/(?:png|jpeg|jpg|gif|webp|svg\+xml);base64,[A-Za-z0-9+\/=]+$/i', $value) === 1) {
                return $value;
            }
            return '';
        }
        $scheme = strtolower((string) (parse_url($value, PHP_URL_SCHEME) ?? ''));
        if ($scheme === '' || $scheme === 'http' || $scheme === 'https') {
            if ($scheme === '' && !str_starts_with($value, '/')) {
                return '';
            }
            return $value;
        }
        return '';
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

    public static function esc(string $s): string
    {
        return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
}
