<?php
declare(strict_types=1);

/**
 * AbhyasOS Zero-Framework Front Controller Router (PHP 8.2+)
 * Handles both `/api/*` JSON endpoints and modular PHP page views.
 */

require_once dirname(__DIR__) . '/autoload.php';

use App\Config\Env;
use App\Controllers\AdminController;
use App\Controllers\AnalyticsController;
use App\Controllers\AuthController;
use App\Controllers\FeedsController;
use App\Controllers\NotesController;
use App\Controllers\PageController;
use App\Controllers\ProgressController;
use App\Controllers\QuizController;
use App\Controllers\RevisionController;
use App\Controllers\TeamController;
use App\Middleware\CorsMiddleware;
use App\Middleware\RateLimitMiddleware;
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

    match (true) {
        $method === 'GET' && $path === '/api/health' => Http::json(['ok' => true, 'service' => 'abhyasos-php', 'php' => PHP_VERSION]),

        // Notes & Taxonomy
        $method === 'GET' && $path === '/api/subjects' => (new NotesController())->subjects(),
        $method === 'GET' && $path === '/api/taxonomy' => (new NotesController())->taxonomy(),
        $method === 'GET' && $path === '/api/chapter' => (new NotesController())->chapter(),

        // Auth
        $method === 'POST' && $path === '/api/auth/register' => (new AuthController())->register(),
        $method === 'POST' && $path === '/api/auth/login' => (new AuthController())->login(),
        $method === 'GET' && $path === '/api/auth/me' => (new AuthController())->me(),
        $method === 'GET' && $path === '/api/auth/admin-status' => (new AuthController())->adminSetupStatus(),
        $method === 'POST' && $path === '/api/auth/claim-admin' => (new AuthController())->claimAdmin(),

        // Progress & Bookmarks
        $method === 'GET' && $path === '/api/progress' => (new ProgressController())->index(),
        $method === 'POST' && $path === '/api/progress/sync' => (new ProgressController())->sync(),

        // CBT Quiz
        $method === 'POST' && $path === '/api/quiz/generate' => (new QuizController())->generate(),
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

        // Official Feeds, Ebooks & Model Papers
        $method === 'GET' && $path === '/api/feeds/official' => (new FeedsController())->official(),
        $method === 'GET' && $path === '/api/papers/list' => (new FeedsController())->listPapers(),
        $method === 'GET' && $path === '/api/papers/get' => (new FeedsController())->getPaper(),

        // Admin
        $method === 'GET' && $path === '/api/admin/overview' => (new AdminController())->overview(),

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
    '/admin' => $pages->render('admin'),
    default => $pages->render('dashboard'),
};
