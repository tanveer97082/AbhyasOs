<?php
declare(strict_types=1);

namespace App\Support;

/**
 * Hardened PHP session cookie manager for persistent login on single-instance Oracle Cloud VM.
 * Cookies are HttpOnly + SameSite=Lax (+ Secure over HTTPS) with CSRF token verification.
 */
final class SessionService
{
    private const COOKIE_NAME = 'abhyasos_sid';
    private static bool $started = false;

    public static function isHttps(): bool
    {
        if (!empty($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off') {
            return true;
        }
        $proto = strtolower(Http::header('X-Forwarded-Proto'));
        if ($proto === 'https') {
            return true;
        }
        $scheme = strtolower(Http::header('X-Forwarded-Scheme'));
        if ($scheme === 'https') {
            return true;
        }
        $cfVisitor = Http::header('CF-Visitor');
        return $cfVisitor !== '' && stripos($cfVisitor, '"https"') !== false;
    }

    public static function sessionRecordId(?string $rawId = null): string
    {
        $sid = $rawId !== null ? trim($rawId) : session_id();
        if ($sid === '') {
            return bin2hex(random_bytes(16));
        }
        return strlen($sid) > 36 ? substr(hash('sha256', $sid), 0, 36) : $sid;
    }

    public static function start(): void
    {
        if (self::$started || session_status() === PHP_SESSION_ACTIVE) {
            self::$started = true;
            return;
        }
        if (headers_sent()) {
            return;
        }

        ini_set('session.use_strict_mode', '1');
        ini_set('session.use_only_cookies', '1');
        ini_set('session.cookie_httponly', '1');

        session_name(self::COOKIE_NAME);
        session_set_cookie_params([
            'lifetime' => 60 * 60 * 24 * 14, // 14 days
            'path' => '/',
            'domain' => '',
            'secure' => self::isHttps(),
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        @session_start();
        self::$started = true;
    }

    /**
     * Only starts a session if the client already sent a session cookie (avoids unnecessary Set-Cookie on public JSON).
     */
    public static function startIfPresent(): bool
    {
        if (empty($_COOKIE[self::COOKIE_NAME])) {
            return false;
        }
        self::start();
        return session_status() === PHP_SESSION_ACTIVE;
    }

    /**
     * @param array<string, mixed> $user
     */
    public static function setUser(array $user): string
    {
        self::start();
        if (session_status() === PHP_SESSION_ACTIVE) {
            session_regenerate_id(true);
            $now = time();
            $_SESSION['uid'] = (int) ($user['id'] ?? 0);
            $_SESSION['role'] = (string) ($user['role'] ?? 'student');
            $_SESSION['issued_at'] = $now;
            $_SESSION['last_activity'] = $now;
            unset(
                $_SESSION['reauth_at'],
                $_SESSION['reauth_action'],
                $_SESSION['mfa_pending_user_id'],
                $_SESSION['mfa_pending_challenge'],
                $_SESSION['mfa_pending_at']
            );
            return self::rotateCsrfToken();
        }
        return '';
    }

    public static function userId(): int
    {
        if (!self::startIfPresent()) {
            return 0;
        }
        // Phase 9.1 — enforce admin idle timeout: force re-login after inactivity.
        if (self::isIdleTimeoutExceeded()) {
            self::clear();
            return 0;
        }
        self::touchLastActivity();
        return max(0, (int) ($_SESSION['uid'] ?? 0));
    }

    /**
     * Records the current request time as the last activity for idle-timeout
     * tracking. Only meaningful once a session is active.
     */
    public static function touchLastActivity(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            $_SESSION['last_activity'] = time();
        }
    }

    /**
     * Returns true when the admin idle timeout (site_settings
     * admin_idle_timeout_minutes) has been exceeded since last activity.
     */
    public static function isIdleTimeoutExceeded(): bool
    {
        if (!self::startIfPresent() && session_status() !== PHP_SESSION_ACTIVE) {
            return false;
        }
        $uid = (int) ($_SESSION['uid'] ?? 0);
        if ($uid <= 0) {
            return false;
        }
        // Admin idle timeout applies only to staff roles; student sessions stay persistent for SESSION_TTL_SECONDS.
        $role = \App\Middleware\RoleMiddleware::normalizeRole((string) ($_SESSION['role'] ?? 'student'));
        if (\App\Middleware\RoleMiddleware::capabilitiesFor($role) === []) {
            return false;
        }
        $lastActivity = (int) ($_SESSION['last_activity'] ?? 0);
        if ($lastActivity <= 0) {
            return false;
        }
        $minutes = self::adminIdleTimeoutMinutes();
        if ($minutes <= 0) {
            return false; // disabled
        }
        return (time() - $lastActivity) > ($minutes * 60);
    }

    /**
     * Reads admin_idle_timeout_minutes from site_settings (default 30).
     */
    public static function adminIdleTimeoutMinutes(): int
    {
        try {
            $pdo = \App\Config\Database::pdo();
            $stmt = $pdo->prepare("SELECT setting_value FROM site_settings WHERE setting_key = 'admin_idle_timeout_minutes' LIMIT 1");
            $stmt->execute();
            $row = $stmt->fetch();
            if (is_array($row)) {
                $v = (int) ($row['setting_value'] ?? 30);
                return $v > 0 ? $v : 30;
            }
        } catch (\Throwable $e) {
            // table may not exist yet
            \App\Support\RequestLogger::log([], true, $e->getMessage());
        }
        return 30;
    }

    public static function csrfToken(): string
    {
        if (!self::startIfPresent() && session_status() !== PHP_SESSION_ACTIVE) {
            return '';
        }
        if (empty($_SESSION['csrf']) || !is_string($_SESSION['csrf'])) {
            return self::rotateCsrfToken();
        }
        return $_SESSION['csrf'];
    }

    /**
     * Rotates the per-session CSRF token (CSPRNG, 256 bits). Called on login,
     * session regeneration, and any privilege/session-boundary change.
     */
    public static function rotateCsrfToken(): string
    {
        if (!self::startIfPresent() && session_status() !== PHP_SESSION_ACTIVE) {
            return '';
        }
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
        return $_SESSION['csrf'];
    }

    /**
     * Same-origin check for state-changing requests, using Origin when sent and
     * Referer otherwise. Compares scheme, host, and effective port against Host
     * + HTTPS detection so CORS-allowlisted sibling origins cannot bypass CSRF.
     */
    public static function verifyOriginForMutation(): bool
    {
        $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
        if (in_array($method, ['GET', 'HEAD', 'OPTIONS'], true)) {
            return true;
        }

        $host = strtolower(trim((string) ($_SERVER['HTTP_HOST'] ?? '')));
        if ($host === '' || preg_match('/^[a-zA-Z0-9.\-:]+$/', $host) !== 1) {
            return false;
        }
        $expectedScheme = self::isHttps() ? 'https' : 'http';
        $expectedHost = explode(':', $host)[0];
        $expectedPort = str_contains($host, ':') ? (int) explode(':', $host, 2)[1] : ($expectedScheme === 'https' ? 443 : 80);
        if ($expectedPort <= 0) {
            $expectedPort = $expectedScheme === 'https' ? 443 : 80;
        }

        $origin = Http::header('Origin');
        $referer = Http::header('Referer');
        $candidate = $origin !== '' ? $origin : $referer;
        if ($candidate === '') {
            // Non-browser clients may omit both; the CSRF token remains mandatory.
            return true;
        }

        $parts = parse_url($candidate);
        if (!is_array($parts)) {
            return false;
        }
        $scheme = strtolower((string) ($parts['scheme'] ?? ''));
        $candidateHost = strtolower((string) ($parts['host'] ?? ''));
        $port = isset($parts['port']) ? (int) $parts['port'] : ($scheme === 'https' ? 443 : 80);

        return $scheme === $expectedScheme
            && $candidateHost === $expectedHost
            && $port === $expectedPort;
    }

    /**
     * Validates CSRF on cookie-authenticated state-changing requests.
     * A per-session token in X-CSRF-Token is always required (constant-time
     * comparison); the X-Requested-With fallback is intentionally removed.
     */
    public static function verifyCsrfForMutation(): bool
    {
        $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
        if (in_array($method, ['GET', 'HEAD', 'OPTIONS'], true)) {
            return true;
        }
        if (!self::verifyOriginForMutation()) {
            return false;
        }

        $sessionToken = self::csrfToken();
        $provided = Http::header('X-CSRF-Token');
        return $sessionToken !== ''
            && $provided !== ''
            && hash_equals($sessionToken, $provided);
    }

    public static function clear(): void
    {
        if (self::startIfPresent() || session_status() === PHP_SESSION_ACTIVE) {
            $_SESSION = [];
            $params = session_get_cookie_params();
            setcookie(self::COOKIE_NAME, '', [
                'expires' => time() - 3600,
                'path' => $params['path'] ?? '/',
                'domain' => $params['domain'] ?? '',
                'secure' => (bool) ($params['secure'] ?? false),
                'httponly' => true,
                'samesite' => $params['samesite'] ?? 'Lax',
            ]);
            @session_destroy();
        }
    }
}
