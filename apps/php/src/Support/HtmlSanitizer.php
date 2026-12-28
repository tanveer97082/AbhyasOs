<?php
declare(strict_types=1);

namespace App\Support;

/**
 * Server-side HTML sanitizer for chapter notes (`fullNotesHtml` / `fullNotesHtmlEn`).
 *
 * Zero-dependency DOMDocument implementation that mirrors the client-side
 * allowlist in `public/assets/js/admin/03-chapters-cms.js`
 * (`sanitizeHtmlToFragment()`): same allowed tags/attributes, same URL rule
 * (only `http(s)://` or `/uploads/` for href/src — no `javascript:`, `data:`,
 * relative or protocol-relative URLs), same forced `rel`/`target` on links.
 * Dangerous elements are dropped with their subtree; other disallowed tags
 * are unwrapped so their cleaned children (usually text) survive, as in JS.
 */
final class HtmlSanitizer
{
    /** Tags removed together with their entire subtree. */
    private const DROP_TAGS = [
        'script' => true,
        'style' => true,
        'iframe' => true,
        'object' => true,
        'embed' => true,
        'form' => true,
        'input' => true,
        'template' => true,
    ];

    /** Mirrors ALLOWED_TAGS in sanitizeHtmlToFragment() (lowercased). */
    private const ALLOWED_TAGS = [
        'h1' => true, 'h2' => true, 'h3' => true, 'h4' => true,
        'p' => true, 'br' => true, 'hr' => true,
        'strong' => true, 'b' => true, 'em' => true, 'i' => true, 'u' => true,
        'sub' => true, 'sup' => true,
        'ul' => true, 'ol' => true, 'li' => true,
        'table' => true, 'thead' => true, 'tbody' => true, 'tr' => true, 'th' => true, 'td' => true,
        'div' => true, 'span' => true, 'code' => true, 'pre' => true, 'blockquote' => true,
        'figure' => true, 'figcaption' => true, 'img' => true, 'a' => true,
        'section' => true, 'details' => true, 'summary' => true,
        // SVG subset (CMS_SVG_TAGS equivalent)
        'svg' => true, 'g' => true, 'defs' => true, 'marker' => true, 'path' => true,
        'circle' => true, 'rect' => true, 'line' => true, 'polygon' => true, 'polyline' => true,
        'text' => true, 'tspan' => true,
    ];

    /** Mirrors ALLOWED_ATTRS in sanitizeHtmlToFragment() (lowercased names). */
    private const ALLOWED_ATTRS = [
        'class' => true, 'id' => true, 'href' => true, 'src' => true, 'alt' => true,
        'title' => true, 'loading' => true, 'colspan' => true, 'rowspan' => true,
        'target' => true, 'rel' => true, 'open' => true,
        'viewbox' => true, 'width' => true, 'height' => true, 'd' => true,
        'cx' => true, 'cy' => true, 'r' => true, 'rx' => true, 'ry' => true,
        'x' => true, 'y' => true, 'x1' => true, 'y1' => true, 'x2' => true, 'y2' => true,
        'points' => true, 'fill' => true, 'stroke' => true, 'stroke-width' => true,
        'stroke-dasharray' => true, 'stroke-linecap' => true, 'stroke-linejoin' => true,
        'opacity' => true, 'transform' => true, 'text-anchor' => true, 'font-size' => true,
        'marker-end' => true, 'marker-start' => true,
        'markerwidth' => true, 'markerheight' => true, 'refx' => true, 'refy' => true,
        'orient' => true, 'xmlns' => true,
    ];

    /** Mirrors CMS_SVG_ATTR_CASE in 03-chapters-cms.js. */
    private const SVG_ATTR_CASE = [
        'viewbox' => 'viewBox',
        'markerwidth' => 'markerWidth',
        'markerheight' => 'markerHeight',
        'refx' => 'refX',
        'refy' => 'refY',
    ];

    /** Mirrors the JS href/src test: /^(https?:\/\/|\/uploads\/)/i */
    private const SAFE_URL_PATTERN = '#^(?:https?://|/uploads/)#i';

    public static function sanitize(string $html): string
    {
        if (trim($html) === '') {
            return '';
        }
        if (!mb_check_encoding($html, 'UTF-8')) {
            $html = mb_convert_encoding($html, 'UTF-8', 'UTF-8');
        }

        $previous = libxml_use_internal_errors(true);
        try {
            $doc = new \DOMDocument('1.0', 'UTF-8');
            // The XML encoding declaration makes libxml parse the fragment as
            // UTF-8, so Devanagari/Hindi text survives saveHTML() unmangled.
            $loaded = $doc->loadHTML(
                '<?xml encoding="UTF-8" ?><html><head><meta charset="UTF-8"></head><body>'
                . $html
                . '</body></html>',
                LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING
            );
            if ($loaded === false) {
                return '';
            }

            $body = $doc->getElementsByTagName('body')->item(0);
            if (!$body instanceof \DOMNode) {
                return '';
            }

            self::cleanChildren($body);

            $out = '';
            $children = [];
            foreach ($body->childNodes as $child) {
                $children[] = $child;
            }
            foreach ($children as $child) {
                $chunk = $doc->saveHTML($child);
                if ($chunk !== false) {
                    $out .= $chunk;
                }
            }
            return $out;
        } finally {
            libxml_clear_errors();
            libxml_use_internal_errors($previous);
        }
    }

    private static function cleanChildren(\DOMNode $parent): void
    {
        $children = [];
        foreach ($parent->childNodes as $child) {
            $children[] = $child;
        }

        foreach ($children as $child) {
            if ($child instanceof \DOMText) {
                continue;
            }
            if (!$child instanceof \DOMElement) {
                // Comments, processing instructions, doctypes: drop.
                $parent->removeChild($child);
                continue;
            }

            $tag = strtolower($child->tagName);
            if (isset(self::DROP_TAGS[$tag])) {
                $parent->removeChild($child);
                continue;
            }

            self::cleanChildren($child);

            if (!isset(self::ALLOWED_TAGS[$tag])) {
                // Unwrap (mirrors the JS DocumentFragment behaviour): keep the
                // already-cleaned children, drop only the tag itself.
                while ($child->firstChild !== null) {
                    $parent->insertBefore($child->firstChild, $child);
                }
                $parent->removeChild($child);
                continue;
            }

            self::cleanAttributes($child, $tag);
        }
    }

    private static function cleanAttributes(\DOMElement $element, string $tag): void
    {
        $attrs = [];
        foreach ($element->attributes as $attr) {
            $attrs[] = $attr;
        }

        foreach ($attrs as $attr) {
            $name = strtolower($attr->name);
            if (str_starts_with($name, 'on') || !isset(self::ALLOWED_ATTRS[$name])) {
                $element->removeAttribute($attr->name);
                continue;
            }

            $value = trim($attr->value);
            if (($name === 'href' || $name === 'src') && preg_match(self::SAFE_URL_PATTERN, $value) !== 1) {
                $element->removeAttribute($attr->name);
                continue;
            }

            $outName = self::SVG_ATTR_CASE[$name] ?? $name;
            if ($outName !== $attr->name) {
                $element->removeAttribute($attr->name);
                $element->setAttribute($outName, $value);
            } elseif ($value !== $attr->value) {
                $element->setAttribute($name, $value);
            }
        }

        if ($tag === 'a') {
            $element->setAttribute('rel', 'noopener noreferrer');
            $element->setAttribute('target', '_blank');
        }
    }
}
