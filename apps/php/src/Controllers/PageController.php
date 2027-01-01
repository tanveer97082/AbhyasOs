<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Middleware\RoleMiddleware;
use App\Support\Catalog;
use App\Support\Http;
use App\Support\NotesRepository;
use App\Support\SessionService;

/**
 * Renders modular PHP templates (`views/*.php`) with zero frontend build step.
 * Loads `site_settings` once per request and exposes feature flags
 * (maintenance_mode, guest_access_enabled, site_title, countdown banner) to
 * the public layout and views.
 */
final class PageController
{
    public function render(string $page): never
    {
        Http::securityHeaders(true);
        $allowed = ['dashboard', 'community', 'notes', 'flashcards', 'revision', 'cbt', 'analytics', 'feeds', 'team', 'settings', 'leaderboard', 'syllabus', 'exams', 'print', 'ai-class', 'admin', 'download', 'logout', 'session-expired', 'login', 'signup'];
        $activePage = in_array($page, $allowed, true) ? $page : 'dashboard';

        $siteSettings = $this->loadSiteSettings();

        // Resolve the logged-in user's live role from the DB (falling back to
        // session role only if DB is temporarily unavailable) so stale session
        // roles never leak Admin UI to students or hide it from promoted staff.
        SessionService::startIfPresent();
        $uid = SessionService::userId();
        $userRole = 'student';
        $ssrUser = null;
        if ($uid > 0) {
            try {
                $stmt = Database::pdo()->prepare(
                    'SELECT id, name, role, student_class, board, medium, is_banned FROM users WHERE id = :id LIMIT 1'
                );
                $stmt->execute([':id' => $uid]);
                $row = $stmt->fetch();
                if (!is_array($row) || !empty($row['is_banned'])) {
                    SessionService::clear();
                    $uid = 0;
                } else {
                    $userRole = RoleMiddleware::effectiveRole($row);
                    if (session_status() === PHP_SESSION_ACTIVE) {
                        $_SESSION['role'] = $userRole;
                    }
                    $ssrUser = [
                        'id' => (int) ($row['id'] ?? $uid),
                        'name' => (string) ($row['name'] ?? 'Student'),
                        'role' => $userRole,
                        'student_class' => (string) ($row['student_class'] ?? 'class12'),
                        'board' => (string) ($row['board'] ?? 'bseb'),
                        'medium' => (string) ($row['medium'] ?? 'hi'),
                    ];
                }
            } catch (\Throwable $e) {
                \App\Support\RequestLogger::log([], true, 'page.userFetch: ' . $e->getMessage());
                $userRole = RoleMiddleware::normalizeRole((string) ($_SESSION['role'] ?? 'student'));
            }
        }
        $canAccessAdmin = ($uid > 0) && (RoleMiddleware::capabilitiesFor($userRole) !== []);
        $ssrClass = ($ssrUser !== null && Catalog::isValid((string) ($ssrUser['student_class'] ?? '')))
            ? (string) $ssrUser['student_class']
            : 'class12';
        if ($uid > 0 || $activePage === 'admin' || !empty($_COOKIE['abhyasos_sid'])) {
            header('Cache-Control: private, no-store, no-cache, must-revalidate, max-age=0');
            header('Pragma: no-cache');
        }

        $siteTitle = $siteSettings['site_title'] ?? 'AbhyasOS';
        $guestAccessEnabled = ((string) ($siteSettings['guest_access_enabled'] ?? '1') !== '0');

        // Maintenance mode blocks public routes; admin is always reachable.
        $maintenanceMode = ((string) ($siteSettings['maintenance_mode'] ?? '0') === '1') && $activePage !== 'admin';
        $maintenanceBannerText = trim((string) ($siteSettings['countdown_banner_text'] ?? ''));
        if ($maintenanceBannerText === '') {
            $maintenanceBannerText = 'Site is under maintenance. Please check back shortly.';
        }
        if ($maintenanceMode && trim((string) ($siteSettings['countdown_banner_text'] ?? '')) === '') {
            $siteSettings['countdown_banner_text'] = $maintenanceBannerText;
        }

        $notes = new NotesRepository();
        $subjects = $notes->subjectsIndex();
        $teamCode = strtoupper(preg_replace('/[^A-Z0-9]/', '', strtoupper((string) ($_GET['team'] ?? ''))) ?? '');

        $pageTitle = match ($activePage) {
            'community' => 'Community Chat — ' . $siteTitle,
            'notes' => 'Notes Reader — ' . $siteTitle,
            'flashcards' => 'Flashcards & Formula Pocket — ' . $siteTitle,
            'revision' => 'Quick Revision & Mistake Book — ' . $siteTitle,
            'cbt' => 'CBT Exam Studio — ' . $siteTitle,
            'analytics' => 'Test History & Analytics — ' . $siteTitle,
            'feeds' => 'Official Notices & Ebooks — ' . $siteTitle,
            'team' => 'Team Hub — ' . $siteTitle,
            'settings' => 'Settings & Profile — ' . $siteTitle,
            'ai-class' => 'AI Online Class (OpenCode) — ' . $siteTitle,
            'leaderboard' => 'Topper Leaderboard — ' . $siteTitle,
            'syllabus' => 'Syllabus & Exam Calendar — ' . $siteTitle,
            'exams' => 'Competitive & Entrance Exams — ' . $siteTitle,
            'print' => 'Print Studio — ' . $siteTitle,
            'admin' => 'Admin Console — ' . $siteTitle,
            'download' => 'Download AbhyasOS APK — ' . $siteTitle,
            'logout' => 'Sign out — ' . $siteTitle,
            'session-expired' => 'Session expired — ' . $siteTitle,
            'login' => 'Sign in — ' . $siteTitle,
            'signup' => 'Create account — ' . $siteTitle,
            default => $siteTitle . ' — Dashboard',
        };

        $classes = Catalog::all();

        $viewsDir = dirname(__DIR__, 2) . '/views';
        if ($activePage === 'admin') {
            require $viewsDir . '/admin.php';
            exit;
        }
        $contentView = $viewsDir . '/' . $activePage . '.php';
        if (!is_file($contentView)) {
            $activePage = 'dashboard';
            $contentView = $viewsDir . '/dashboard.php';
        }

        require $viewsDir . '/layout.php';
        exit;
    }

    /**
     * Reads `site_settings` from the database with safe default fallbacks.
     * Never throws: if the table is missing (fresh install) defaults are used.
     *
     * @return array<string, string>
     */
    private function loadSiteSettings(): array
    {
        $defaults = [
            'site_title' => 'AbhyasOS',
            'maintenance_mode' => '0',
            'guest_access_enabled' => '1',
            'countdown_banner_enabled' => '0',
            'countdown_banner_text' => '',
            'countdown_banner_text_hi' => '',
            'countdown_target_date' => '',
            'default_theme' => 'light',
            'default_language' => 'en',
            'site_logo' => '',
            'site_favicon' => '/favicon.svg',
            'invite_base_url' => '',
        ];
        try {
            $pdo = Database::pdo();
            $rows = $pdo->query('SELECT setting_key, setting_value FROM site_settings')->fetchAll();
            foreach ($rows as $r) {
                $k = (string) ($r['setting_key'] ?? '');
                if ($k !== '') {
                    $defaults[$k] = (string) ($r['setting_value'] ?? '');
                }
            }
        } catch (\Throwable $e) {
            // site_settings table may not exist yet; fall back to defaults.
        }
        return $defaults;
    }
}
