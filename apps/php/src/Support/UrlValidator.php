<?php
declare(strict_types=1);

namespace App\Support;

/**
 * Shared URL validation for admin-supplied URLs (ebooks, media, feeds, notices,
 * custom CSS/links, site logo/favicon, invite base URL).
 *
 * Centralizes the rule that only http(s) absolute URLs (and, optionally,
 * same-origin /uploads/ paths or relative paths) are accepted. Rejects
 * `javascript:`, `data:`, `vbscript:`, protocol-relative (`//...`) and any
 * other untrusted scheme unless explicitly allowed.
 *
 * All validation is scheme-first: parse_url() is used only to read the scheme,
 * never to trust the host. A URL with no scheme is treated as relative.
 */
final class UrlValidator
{
    /** Schemes always allowed without further restriction. */
    private const ALLOWED_SCHEMES = ['http', 'https'];

    /** Never allowed, even if the caller passes them in $allowedSchemes. */
    private const BLOCKED_SCHEMES = ['javascript', 'data', 'vbscript', 'file', 'ftp'];

    /**
     * Validate and sanitize a raw URL supplied by an admin.
     *
     * @param string $raw Raw URL from request body / settings
     * @param array<string> $allowedSchemes Schemes beyond http(s) to accept (default none)
     * @param bool $allowUploads Allow same-origin /uploads/ paths
     * @param bool $allowRelative Allow root-relative (/path) and relative (path) URLs
     * @return string Sanitized URL, or '' when the input is empty or disallowed
     */
    public static function sanitize(
        string $raw,
        array $allowedSchemes = [],
        bool $allowUploads = false,
        bool $allowRelative = false
    ): string {
        $value = trim($raw);
        if ($value === '') {
            return '';
        }

        $scheme = strtolower((string) parse_url($value, PHP_URL_SCHEME) ?? '');

        // Absolute http(s) URL.
        if (in_array($scheme, self::ALLOWED_SCHEMES, true)) {
            if (self::hasBlockedScheme($value)) {
                return '';
            }
            return self::limitLength($value);
        }

        // Scheme present but not http(s): reject unless caller explicitly allows it.
        if ($scheme !== '') {
            if (in_array($scheme, self::BLOCKED_SCHEMES, true)) {
                return '';
            }
            if (in_array($scheme, $allowedSchemes, true)) {
                return self::limitLength($value);
            }
            return '';
        }

        // No scheme: protocol-relative (//host) or relative path.
        if (str_starts_with($value, '//')) {
            // Protocol-relative URLs inherit the page scheme and can point at
            // untrusted hosts; reject unless explicitly allowed.
            return in_array('', $allowedSchemes, true) ? self::limitLength($value) : '';
        }

        if ($allowUploads && str_starts_with($value, '/uploads/')) {
            return self::limitLength($value);
        }

        if ($allowRelative && preg_match('#^[^?:#]+$#', $value) === 1 && !str_starts_with($value, '/')) {
            return self::limitLength($value);
        }

        if ($allowRelative && str_starts_with($value, '/') && !str_starts_with($value, '//')) {
            return self::limitLength($value);
        }

        return '';
    }

    /**
     * Strict boolean check: is this URL acceptable under the given rules?
     */
    public static function isAllowed(
        string $raw,
        array $allowedSchemes = [],
        bool $allowUploads = false,
        bool $allowRelative = false
    ): bool {
        return self::sanitize($raw, $allowedSchemes, $allowUploads, $allowRelative) !== '';
    }

    /**
     * Validate an http(s) URL and optionally restrict it to an allowlist of hosts.
     *
     * @param array<string> $allowHosts lowercase host allowlist; empty = any host
     * @return string Sanitized http(s) URL or '' when disallowed
     */
    public static function http(string $raw, array $allowHosts = []): string
    {
        $value = self::sanitize($raw);
        if ($value === '' || $allowHosts === []) {
            return $value;
        }
        $host = strtolower((string) parse_url($value, PHP_URL_HOST) ?? '');
        return in_array($host, $allowHosts, true) ? $value : '';
    }

    private static function hasBlockedScheme(string $value): bool
    {
        $scheme = strtolower((string) parse_url($value, PHP_URL_SCHEME) ?? '');
        return in_array($scheme, self::BLOCKED_SCHEMES, true);
    }

    private static function limitLength(string $value): string
    {
        return mb_strlen($value, '8bit') > 500 ? mb_substr($value, 0, 500, '8bit') : $value;
    }
}
