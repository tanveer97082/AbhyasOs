<?php
declare(strict_types=1);

/**
 * AbhyasOS Zero-Framework Front Controller Router (PHP 8.2+)
 * Handles both `/api/*` JSON endpoints and modular PHP page views.
 */

if (PHP_SAPI === 'cli-server') {
    $reqPath = (string) (parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/');
    if ($reqPath !== '/' && !str_ends_with(strtolower($reqPath), '.php')) {
        $realPublic = realpath(__DIR__);
        $realFile = realpath(__DIR__ . $reqPath);
        if (
            $realPublic !== false
            && $realFile !== false
            && str_starts_with($realFile, $realPublic . DIRECTORY_SEPARATOR)
            && is_file($realFile)
        ) {
            return false;
        }
    }
}

require_once dirname(__DIR__) . '/autoload.php';

use App\Config\Database;
use App\Config\Env;
use App\Controllers\AdminController;
use App\Controllers\AnalyticsController;
use App\Controllers\AuthController;
use App\Controllers\CmsController;
use App\Controllers\FeedsController;
use App\Controllers\NotesController;
use App\Controllers\PageController;
use App\Controllers\ProgressController;
use App\Controllers\ProfileController;
use App\Controllers\QuizController;
use App\Controllers\RevisionController;
use App\Controllers\RolesAndSettingsController;
use App\Controllers\TeamController;
use App\Middleware\AuthMiddleware;
use App\Middleware\CorsMiddleware;
use App\Middleware\RateLimitMiddleware;
use App\Middleware\RoleMiddleware;
use App\Support\Http;

Env::load(dirname(__DIR__) . '/.env');

// Handle global exceptions cleanly without leaking stack traces in production
set_exception_handler(static function (Throwable $e): void {
    $isDev = strtolower(Env::get('APP_ENV', 'production')) !== 'production';
    $payload = ['ok' => false, 'error' => $isDev ? $e->getMessage() : 'Internal server error.'];
    if (str_starts_with($_SERVER['REQUEST_URI'] ?? '/', '/api')) {
        Http::json($payload, 500);
    }
    http_response_code(500);
    header('Content-Type: text/plain; charset=utf-8');
    echo $isDev ? $e->getMessage() : 'Internal server error.';
    exit;
});

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$rawPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$path = '/' . trim((string) ($rawPath ?: '/'), '/');
if ($path === '//') {
    $path = '/';
}

// API Routing
if ($path === '/api' || str_starts_with($path, '/api/')) {
    CorsMiddleware::handle();
    RateLimitMiddleware::check('api_global');

    $isMaintenanceBypass = $path === '/api/health'
        || str_starts_with($path, '/api/auth/')
        || str_starts_with($path, '/api/admin/');
    if (!$isMaintenanceBypass) {
        try {
            $mStmt = Database::pdo()->prepare('SELECT setting_value FROM site_settings WHERE setting_key = :k LIMIT 1');
            $mStmt->execute([':k' => 'maintenance_mode']);
            if ((string) $mStmt->fetchColumn() === '1') {
                Http::error('Site is under maintenance. Please check back shortly.', 503);
            }
        } catch (\Throwable) {
            // site_settings table may not exist yet on fresh install
        }
    }

    match (true) {
        $method === 'GET' && $path === '/api/health' => Http::json(['ok' => true, 'service' => 'abhyasos-php', 'php' => PHP_VERSION]),

        // Notes & Taxonomy
        $method === 'GET' && $path === '/api/subjects' => (new NotesController())->subjects(),
        $method === 'GET' && $path === '/api/taxonomy' => (new NotesController())->taxonomy(),
        $method === 'GET' && $path === '/api/chapter' => (new NotesController())->chapter(),

        // Auth
        $method === 'POST' && $path === '/api/auth/register' => (new AuthController())->register(),
        $method === 'POST' && $path === '/api/auth/login' => (new AuthController())->login(),
        $method === 'POST' && $path === '/api/auth/logout' => (new AuthController())->logout(),
        $method === 'GET' && $path === '/api/auth/me' => (new AuthController())->me(),
        $method === 'GET' && $path === '/api/auth/admin-status' => (new AuthController())->adminSetupStatus(),
        $method === 'POST' && $path === '/api/auth/firebase-login' => (new AuthController())->firebaseLogin(),
        $method === 'POST' && $path === '/api/auth/claim-admin' => (new AuthController())->claimAdmin(),
        $method === 'GET' && $path === '/api/profile' => (new ProfileController())->getProfile(),
        $method === 'GET' && $path === '/api/profile/options' => (new ProfileController())->options(),
        $method === 'PUT' && $path === '/api/profile' => (new ProfileController())->updateProfile(),
        $method === 'POST' && $path === '/api/auth/password-reset-request' => (new ProfileController())->passwordResetRequest(),
        $method === 'POST' && $path === '/api/auth/password-reset' => (new ProfileController())->passwordReset(),

        // Progress & Bookmarks
        $method === 'GET' && $path === '/api/progress' => (new ProgressController())->index(),
        $method === 'POST' && $path === '/api/progress/sync' => (new ProgressController())->sync(),

        // CBT Quiz
        $method === 'POST' && $path === '/api/quiz/generate' => (new QuizController())->generate(),
        $method === 'POST' && $path === '/api/quiz/generate-from-paper' => (new QuizController())->generateFromPaper(),
        $method === 'POST' && $path === '/api/quiz/localize' => (new QuizController())->localize(),
        $method === 'POST' && $path === '/api/quiz/submit' => (new QuizController())->submit(),

        // Team Hub
        $method === 'POST' && $path === '/api/team/create' => (new TeamController())->create(),
        $method === 'POST' && $path === '/api/team/join' => (new TeamController())->join(),
        $method === 'GET' && preg_match('#^/api/team/([A-Za-z0-9]{4,12})$#', $path, $m) === 1 => (new TeamController())->show($m[1]),

        // Study, Revision & Analytics
        $method === 'GET' && $path === '/api/revision/flashcards' => (new RevisionController())->flashcards(),
        $method === 'POST' && $path === '/api/revision/flashcards/master' => (new RevisionController())->toggleMastered(),
        $method === 'GET' && $path === '/api/revision/mistakes' => (new RevisionController())->mistakes(),
        $method === 'POST' && $path === '/api/revision/bookmark' => (new RevisionController())->bookmark(),
        $method === 'GET' && $path === '/api/analytics/history' => (new AnalyticsController())->history(),
        $method === 'GET' && $path === '/api/leaderboard' => (new AnalyticsController())->leaderboard(),

        // Official Feeds, Ebooks & Model Papers
        $method === 'GET' && $path === '/api/feeds/official' => (new FeedsController())->official(),
        $method === 'GET' && $path === '/api/feeds/exam-calendar' => (new FeedsController())->examCalendar(),
        $method === 'GET' && $path === '/api/feeds/syllabus-scope' => (new FeedsController())->syllabusScope(),
        $method === 'GET' && $path === '/api/feeds/bseb-blueprint' => (new FeedsController())->bsebBlueprint(),
        $method === 'GET' && $path === '/api/feeds/app-release' => (new FeedsController())->appRelease(),
        $method === 'GET' && $path === '/api/papers/list' => (new FeedsController())->listPapers(),
        $method === 'GET' && $path === '/api/papers/get' => (new FeedsController())->getPaper(),
        $method === 'GET' && $path === '/api/papers/competitive' => (new FeedsController())->competitivePyq(),
        $method === 'GET' && $path === '/api/papers/jnvst' => (new FeedsController())->jnvstPyq(),
        $method === 'GET' && $path === '/api/papers/under10' => (new FeedsController())->under10Pyq(),
        $method === 'GET' && $path === '/api/papers/exam-track' => (new FeedsController())->examTrackPacks(),

        // Moderation Reports (user submission)
        $method === 'POST' && $path === '/api/reports/submit' => (new AdminController())->submitReport(),

        // Admin Core, Helpdesk & Reports (capability-enforced)
        $method === 'GET' && $path === '/api/admin/overview' => (new AdminController())->overview(),
        $method === 'GET' && $path === '/api/admin/users' => (new AdminController())->users(),
        $method === 'POST' && $path === '/api/admin/users' => (new AdminController())->createUser(),
        $method === 'POST' && $path === '/api/admin/users/role' => (new AdminController())->updateUserRole(),
        $method === 'POST' && $path === '/api/admin/users/ban' => (new AdminController())->toggleUserBan(),
        $method === 'POST' && $path === '/api/admin/users/reset-progress' => (new AdminController())->resetUserProgress(),
        $method === 'POST' && $path === '/api/admin/users/reset-password' => (new AdminController())->resetUserPassword(),
        $method === 'GET' && $path === '/api/admin/content/chapters' => (new AdminController())->listChapters(),
        $method === 'POST' && $path === '/api/admin/content/chapter' => (new AdminController())->updateChapter(),
        $method === 'POST' && $path === '/api/admin/feeds/update' => (new AdminController())->updateFeed(),
        $method === 'POST' && $path === '/api/admin/feeds/item/update' => (new AdminController())->updateFeedItem(),
        $method === 'POST' && $path === '/api/admin/feeds/item/delete' => (new AdminController())->deleteFeedItem(),
        $method === 'POST' && $path === '/api/admin/teams/save' => (new AdminController())->saveTeam(),
        $method === 'POST' && $path === '/api/admin/teams/delete' => (new AdminController())->deleteTeam(),
        $method === 'GET' && $path === '/api/admin/reports' => (new AdminController())->reports(),
        $method === 'POST' && $path === '/api/admin/reports/resolve' => (new AdminController())->resolveReport(),
        $method === 'GET' && $path === '/api/admin/audit-logs' => (new AdminController())->auditLogs(),

        // wp-admin CMS, Bulk MCQ Tagger, Taxonomy & Media/Ebooks
        $method === 'GET' && $path === '/api/admin/content/chapter-full' => (new CmsController())->getChapterFull(),
        $method === 'POST' && $path === '/api/admin/content/chapter-notes' => (new CmsController())->saveChapterNotes(),
        $method === 'POST' && $path === '/api/admin/content/mcqs/bulk-tag' => (new CmsController())->bulkTagMcqs(),
        $method === 'GET' && $path === '/api/admin/content/taxonomy' => (new CmsController())->getTaxonomy(),
        $method === 'POST' && $path === '/api/admin/content/taxonomy' => (new CmsController())->saveTaxonomy(),
        $method === 'GET' && $path === '/api/admin/media/list' => (new CmsController())->listMedia(),
        $method === 'POST' && $path === '/api/admin/media/upload' => (new CmsController())->uploadMedia(),
        $method === 'POST' && $path === '/api/admin/media/ebook' => (new CmsController())->saveEbook(),

        // Custom Role Builder, Feature Flags/Settings & Tools/Backup
        $method === 'GET' && $path === '/api/admin/roles' => (new RolesAndSettingsController())->listRoles(),
        $method === 'POST' && $path === '/api/admin/roles/save' => (new RolesAndSettingsController())->saveRole(),
        $method === 'POST' && $path === '/api/admin/roles/delete' => (new RolesAndSettingsController())->deleteRole(),
        $method === 'GET' && $path === '/api/admin/settings' => (new RolesAndSettingsController())->getSettings(),
        $method === 'POST' && $path === '/api/admin/settings' => (new RolesAndSettingsController())->saveSettings(),
        $method === 'GET' && $path === '/api/admin/tools/health' => (new RolesAndSettingsController())->healthCheck(),
        $method === 'GET' && $path === '/api/admin/tools/export' => (new RolesAndSettingsController())->exportBackup(),
        $method === 'POST' && $path === '/api/admin/tools/import' => (new RolesAndSettingsController())->importBackup(),

        default => Http::error('API endpoint not found.', 404),
    };
}

// Modular PHP Page Routing
$pages = new PageController();
if (isset($_GET['team']) && $_GET['team'] !== '' && $path === '/') {
    $pages->render('team');
}

match ($path) {
    '/', '/dashboard' => $pages->render('dashboard'),
    '/notes' => $pages->render('notes'),
    '/flashcards' => $pages->render('flashcards'),
    '/revision' => $pages->render('revision'),
    '/cbt' => $pages->render('cbt'),
    '/analytics' => $pages->render('analytics'),
    '/feeds' => $pages->render('feeds'),
    '/team' => $pages->render('team'),
    '/settings' => $pages->render('settings'),
    '/leaderboard' => $pages->render('leaderboard'),
    '/syllabus' => $pages->render('syllabus'),
    '/print' => $pages->render('print'),
    '/privacy' => (static function () use ($pages): void {
        $privacyFile = dirname(__DIR__) . '/public/privacy-policy.html';
        if (is_file($privacyFile)) {
            Http::securityHeaders(true);
            header('Content-Type: text/html; charset=utf-8');
            readfile($privacyFile);
            exit;
        }
        $pages->render('dashboard');
    })(),
    '/admin' => (static function () use ($pages): void {
        // Server-side auth & RBAC guard: redirect guests and reject non-staff with HTTP 403
        $user = AuthMiddleware::optionalUser();
        if ($user === null) {
            Http::securityHeaders(true);
            header('Location: /dashboard');
            exit;
        }
        if (RoleMiddleware::capabilitiesFor((string) ($user['role'] ?? 'student')) === []) {
            http_response_code(403);
            Http::securityHeaders(true);
            header('Content-Type: text/html; charset=utf-8');
            echo '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>403 Forbidden — AbhyasOS</title></head>'
                . '<body><h1>403 Forbidden</h1><p>Admin dashboard access requires a staff role.</p>'
                . '<p><a href="/dashboard">Return to Dashboard</a></p></body></html>';
            exit;
        }
        $pages->render('admin');
    })(),
    default => $pages->render('dashboard'),
};
