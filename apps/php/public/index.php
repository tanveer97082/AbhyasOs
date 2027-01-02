<?php
declare(strict_types=1);

/**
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
use App\Controllers\AiController;
use App\Controllers\AnalyticsController;
use App\Controllers\AuthController;
use App\Controllers\CmsController;
use App\Controllers\CommunityController;
use App\Controllers\ExamsController;
use App\Controllers\FeedsController;
use App\Controllers\HomeworkController;
use App\Controllers\NotesController;
use App\Controllers\OnlineClassController;
use App\Controllers\PageController;
use App\Controllers\ProgressController;
use App\Controllers\ProfileController;
use App\Controllers\QuizController;
use App\Controllers\ReferralController;
use App\Controllers\RevisionController;
use App\Controllers\RolesAndSettingsController;
use App\Controllers\StaffProtectionController;
use App\Controllers\AccessReviewController;
use App\Controllers\EmailController;
use App\Controllers\FirebaseController;
use App\Controllers\TeamController;
use App\Controllers\TimetableController;
use App\Controllers\PrivacyController;
use App\Controllers\SecuritySettingsController;
use App\Controllers\V1\AdminApiController;
use App\Middleware\AuthMiddleware;
use App\Middleware\CorsMiddleware;
use App\Middleware\RateLimitMiddleware;
use App\Middleware\RequestIdMiddleware;
use App\Middleware\RoleMiddleware;
use App\Support\Http;
use App\Support\RequestLogger;
use App\Support\SessionService;

Env::load(dirname(__DIR__) . '/.env');

// Phase 10.2 Observability: echo request ID back to clients for correlation.
RequestIdMiddleware::respond(RequestLogger::requestId() ?? '');

// Log the request when the request lifecycle ends (covers Http::json()/error() exit paths).
register_shutdown_function(static function (): void {
    $status = http_response_code() ?: 200;
    $error = $status >= 400;
    $message = null;
    if ($error && \App\Support\RequestLogger::requestId() !== null) {
        $message = 'HTTP ' . $status;
    }
    \App\Support\RequestLogger::setStatusCode($status);
    \App\Support\RequestLogger::log([], $error, $message);

});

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

// PERFORMANCE TARGETS (sub-phase 4.4 — Caching and list performance):
//   - Dashboard KPI endpoint  (GET /api/admin/overview): < 300 ms p95, short-TTL
//     file cache (90 s) + ETag/304, so repeated COUNT-query scans are cached.
//   - Search endpoints: < 200 ms p95.
//   - List endpoints (GET /api/v1/notes, /mcqs, /media, /users, /reports): < 300 ms p95,
//     with API-side pagination (?page, ?limit) and server-side filtering
//     (?q, ?status, ?role, ?subject). limit/offset is applied at the query level
//     for DB-backed lists (users, reports) and server-side for file-backed lists.
//   - Read-heavy /api/v1/notices, /theme, /builder and legacy /api/subjects,
//     /api/taxonomy: ETag + Cache-Control (max-age + stale-while-revalidate) so
//     repeated dataset scans are cached; 304 responses avoid re-sending the body.

// Versioned API Routing — /api/v1/* (stable contracts alongside legacy /api/*)
if ($path === '/api/v1' || str_starts_with($path, '/api/v1/')) {
    CorsMiddleware::handle();
    RateLimitMiddleware::check('api_global');
    RequestIdMiddleware::resolve();
    RequestLogger::setRoute($path);

    // Reject method-override attempts up front: the router only trusts REQUEST_METHOD.
    if (
        Http::header('X-HTTP-Method-Override') !== ''
        || (isset($_POST['_method']) && is_string($_POST['_method']) && trim($_POST['_method']) !== '')
    ) {
        Http::error('HTTP method override is not permitted.', 405);
    }

    // Same-origin and session-CSRF protection for state-changing /api/v1/* calls.
    if (!in_array($method, ['GET', 'HEAD', 'OPTIONS'], true)) {
        if (!SessionService::verifyOriginForMutation()) {
            Http::error('Invalid CSRF token or cross-origin request blocked.', 403);
        }
        if (SessionService::userId() > 0 && !SessionService::verifyCsrfForMutation()) {
            Http::error('Invalid CSRF token or cross-origin request blocked.', 403);
        }
    }

    $isMaintenanceBypass = $path === '/api/v1'
        || $path === '/api/v1/health'
        || $path === '/api/v1/deploy/version'
        || str_starts_with($path, '/api/v1/auth/');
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

    // Community chat v1 routes (handled before AdminApiController::dispatch, which exits).
    if ($path === '/api/v1/community' || str_starts_with($path, '/api/v1/community/') || $path === '/api/v1/uploads' || str_starts_with($path, '/api/v1/media/tg/')) {
        $m = [];
        match (true) {
            $method === 'GET' && preg_match('#^/api/v1/media/tg/([a-zA-Z0-9_-]{1,32})/([a-zA-Z0-9_-]{10,200})$#', $path, $m) === 1 => (new CommunityController())->telegramMedia($m[1], $m[2]),
            $method === 'POST' && preg_match('#^/api/v1/community/messages/([0-9]+)/reply$#', $path, $m) === 1 => (new CommunityController())->postReply((int) $m[1]),
            $method === 'POST' && preg_match('#^/api/v1/community/messages/([0-9]+)/report$#', $path, $m) === 1 => (new CommunityController())->reportMessage((int) $m[1]),
            $method === 'DELETE' && preg_match('#^/api/v1/community/messages/([0-9]+)$#', $path, $m) === 1 => (new CommunityController())->deleteMessage((int) $m[1]),
            $method === 'PATCH' && preg_match('#^/api/v1/community/groups/([0-9]+)$#', $path, $m) === 1 => (new CommunityController())->updateGroup((int) $m[1]),
            $method === 'GET' && $path === '/api/v1/community/groups' => (new CommunityController())->listGroups(),
            $method === 'POST' && $path === '/api/v1/community/groups' => (new CommunityController())->createGroup(),
            $method === 'GET' && $path === '/api/v1/community/messages' => (new CommunityController())->listMessages(),
            $method === 'POST' && $path === '/api/v1/community/messages' => (new CommunityController())->postMessage(),
            $method === 'POST' && $path === '/api/v1/uploads' => (new CommunityController())->uploadImage(),
            default => Http::error('API endpoint not found.', 404),
        };
    }

    (new AdminApiController())->dispatch($path, $method);
}

// API Routing
if ($path === '/api' || str_starts_with($path, '/api/')) {
    CorsMiddleware::handle();
    RateLimitMiddleware::check('api_global');
    RequestIdMiddleware::resolve();
    RequestLogger::setRoute($path);

    // Reject method-override attempts up front: the router only trusts REQUEST_METHOD.
    if (
        Http::header('X-HTTP-Method-Override') !== ''
        || (isset($_POST['_method']) && is_string($_POST['_method']) && trim($_POST['_method']) !== '')
    ) {
        Http::error('HTTP method override is not permitted.', 405);
    }

    // Global request protection for state-changing API calls:
    //  - Origin/Referer must stay same-origin whenever provided (including bearer calls).
    //  - Any request carrying a PHP session cookie must present the session-bound CSRF token,
    //    even on routes whose controllers do not call AuthMiddleware (e.g. logout, quiz).
    //  - Credential/auth-entry endpoints remain protected by same-origin check above and rotate
    //    the session upon success so a stale/cross-tab cookie never blocks signing in.
    if (!in_array($method, ['GET', 'HEAD', 'OPTIONS'], true)) {
        if (!SessionService::verifyOriginForMutation()) {
            Http::error('Invalid CSRF token or cross-origin request blocked.', 403);
        }
        $csrfExemptAuthPaths = [
            '/api/auth/login',
            '/api/auth/register',
            '/api/auth/firebase-login',
            '/api/auth/mfa-verify',
            '/api/auth/claim-admin',
            '/api/auth/password-reset-request',
            '/api/auth/password-reset',
        ];
        $requiresSessionCsrf = !in_array($path, $csrfExemptAuthPaths, true);
        if ($requiresSessionCsrf && SessionService::userId() > 0 && !SessionService::verifyCsrfForMutation()) {
            Http::error('Invalid CSRF token or cross-origin request blocked.', 403);
        }
    }

    // Phase 10.2 Observability: request ID + structured logging
    $requestId = RequestIdMiddleware::resolve();
    RequestLogger::setRoute($path);

    $isMaintenanceBypass = $path === '/api/health'
        || $path === '/api/content/health'
        || str_starts_with($path, '/api/auth/');
    if (!$isMaintenanceBypass) {
        try {
            $mStmt = Database::pdo()->prepare('SELECT setting_value FROM site_settings WHERE setting_key = :k LIMIT 1');
            $mStmt->execute([':k' => 'maintenance_mode']);
            if ((string) $mStmt->fetchColumn() === '1') {
                // Allow authenticated staff to bypass maintenance mode.
                SessionService::startIfPresent();
                $maintUser = AuthMiddleware::optionalUser();
                if ($maintUser !== null && RoleMiddleware::capabilitiesFor((string) ($maintUser['role'] ?? 'student')) !== []) {
                    // Staff bypass — continue to route handling.
                } else {
                    Http::error('Site is under maintenance. Please check back shortly.', 503);
                }
            }
        } catch (\Throwable) {
            // site_settings table may not exist yet on fresh install
        }
    }

    match (true) {
        $method === 'GET' && $path === '/api/health' => Http::json(['ok' => true, 'service' => 'abhyasos-php']),

        // APK version check endpoint for the /download page and Android app update checks.
        $method === 'GET' && $path === '/api/apk/update' => Http::json([
            'ok' => true,
            'version' => '2.1.0',
            'versionCode' => 21,
            'apkUrl' => 'https://github.com/abhyasos/abhyasos/releases/download/v2.1.0/AbhyasOS.apk',
            'sizeBytes' => 48215040,
            'sha256' => '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
            'minSdkVersion' => 21,
            'releaseNotesUrl' => 'https://github.com/abhyasos/abhyasos/releases/tag/v2.1.0',
            'mandatory' => false,
            'publishedAt' => date('c'),
        ]),

        // Notes, Taxonomy & Per-Class Offline Manifest
        $method === 'GET' && $path === '/api/subjects' => (new NotesController())->subjects(),
        $method === 'GET' && $path === '/api/taxonomy' => (new NotesController())->taxonomy(),
        $method === 'GET' && $path === '/api/chapter' => (new NotesController())->chapter(),
        $method === 'GET' && $path === '/api/notes/topic-recall' => (new NotesController())->topicRecall(),
        $method === 'GET' && $path === '/api/offline/manifest' => (new NotesController())->offlineManifest(),

        // OpenCode / BYO-API-Key AI Online Class stateless relay
        $method === 'POST' && $path === '/api/ai/opencode-chat' => (new OnlineClassController())->opencodeChat(),

        // Direct content files (app/web fetch notes JSON straight from PHP)
        $method === 'GET' && $path === '/api/content/health' => Http::json(['ok' => true, 'service' => 'abhyasos-php-content']),
        $method === 'GET' && preg_match('#^/api/content/(.+)$#', $path, $m) === 1 => (new NotesController())->contentFile(rawurldecode($m[1])),

        // v2 Split Datasets: 26 Exams, Countdowns, Revision, Under-10 PYQs & Tag Metadata (public read-only)
        $method === 'GET' && $path === '/api/exams' => (new ExamsController())->index(),
        $method === 'GET' && preg_match('#^/api/exams/([^/]+)/chapter$#', $path, $m) === 1 => (new ExamsController())->chapter(rawurldecode($m[1])),
        $method === 'GET' && preg_match('#^/api/exams/([^/]+)$#', $path, $m) === 1 => (new ExamsController())->show(rawurldecode($m[1])),
        $method === 'GET' && $path === '/api/countdowns' => (new ExamsController())->countdowns(),
        $method === 'GET' && $path === '/api/revision' => (new ExamsController())->revisionIndex(),
        $method === 'GET' && $path === '/api/revision/chapter' => (new ExamsController())->revisionChapter(),
        $method === 'GET' && $path === '/api/pyq/under10' => (new ExamsController())->under10Index(),
        $method === 'GET' && $path === '/api/pyq/under10/chapter' => (new ExamsController())->under10Chapter(),
        $method === 'GET' && $path === '/api/meta/tags' => (new ExamsController())->metaTags(),

        // Auth
        $method === 'POST' && $path === '/api/auth/register' => (new AuthController())->register(),
        $method === 'POST' && $path === '/api/auth/login' => (new AuthController())->login(),
        $method === 'POST' && $path === '/api/auth/logout' => (new AuthController())->logout(),
        $method === 'POST' && $path === '/api/auth/mfa-verify' => (new AuthController())->mfaVerify(),
        $method === 'GET' && $path === '/api/auth/me' => (new AuthController())->me(),
        $method === 'GET' && $path === '/api/auth/admin-status' => (new AuthController())->adminSetupStatus(),
        $method === 'POST' && $path === '/api/auth/firebase-login' => (new AuthController())->firebaseLogin(),
        $method === 'POST' && $path === '/api/auth/claim-admin' => (new AuthController())->claimAdmin(),
        $method === 'GET' && $path === '/api/profile' => (new ProfileController())->getProfile(),
        $method === 'GET' && $path === '/api/profile/options' => (new ProfileController())->options(),
        $method === 'PUT' && $path === '/api/profile' => (new ProfileController())->updateProfile(),
        $method === 'POST' && $path === '/api/auth/password-reset-request' => (new ProfileController())->passwordResetRequest(),
        $method === 'POST' && $path === '/api/auth/password-reset' => (new ProfileController())->passwordReset(),

        // Email (zero-dependency PHP mail())
        // Referral system
        $method === 'GET' && $path === '/api/referral/code' => (new ReferralController())->code(),
        $method === 'GET' && $path === '/api/referral/status' => (new ReferralController())->status(),
        $method === 'POST' && $path === '/api/referral/validate' => (new ReferralController())->validate(),
        $method === 'GET' && $path === '/api/admin/referrals' => (new ReferralController())->adminList(),

        // Homework System
        $method === 'POST' && $path === '/api/homework/assign' => (new HomeworkController())->assign(),
        $method === 'GET' && $path === '/api/homework/list' => (new HomeworkController())->list(),
        $method === 'POST' && $path === '/api/homework/submit' => (new HomeworkController())->submit(),
        $method === 'GET' && preg_match('#^/api/homework/status/([0-9]+)$#', $path, $m) === 1 => (new HomeworkController())->status($m[1]),
        $method === 'POST' && $path === '/api/homework/grade' => (new HomeworkController())->grade(),
        $method === 'GET' && $path === '/api/homework/my-submissions' => (new HomeworkController())->mySubmissions(),

        // Timetable / Class Schedule
        $method === 'POST' && $path === '/api/timetable/create' => (new TimetableController())->create(),
        $method === 'GET' && $path === '/api/timetable/list' => (new TimetableController())->list(),
        $method === 'GET' && $path === '/api/timetable/my-schedule' => (new TimetableController())->mySchedule(),
        $method === 'DELETE' && preg_match('#^/api/timetable/delete/([0-9]+)$#', $path, $m) === 1 => (new TimetableController())->delete($m[1]),

        $method === 'GET' && $path === '/api/email/status' => (new EmailController())->status(),
        $method === 'POST' && $path === '/api/email/send' => (new EmailController())->send(),
        $method === 'POST' && $path === '/api/email/contact' => (new EmailController())->contact(),
        $method === 'POST' && $path === '/api/email/password-reset' => (new EmailController())->passwordReset(),
        $method === 'POST' && $path === '/api/email/welcome' => (new EmailController())->welcome(),
        $method === 'GET' && $path === '/api/email/settings' => (new EmailController())->settings(),
        $method === 'POST' && $path === '/api/email/settings' => (new EmailController())->saveSettings(),

        // Firebase Cloud Messaging notifications
        $method === 'POST' && $path === '/api/fcm/send' => (new FirebaseController())->send(),
        $method === 'POST' && $path === '/api/fcm/subscribe' => (new FirebaseController())->subscribe(),
        $method === 'POST' && $path === '/api/fcm/unsubscribe' => (new FirebaseController())->unsubscribe(),

        // Progress & Bookmarks
        $method === 'GET' && $path === '/api/progress' => (new ProgressController())->index(),
        $method === 'POST' && $path === '/api/progress/sync' => (new ProgressController())->sync(),

        // CBT Quiz
        $method === 'POST' && $path === '/api/quiz/generate' => (new QuizController())->generate(),
        $method === 'POST' && $path === '/api/quiz/generate-from-paper' => (new QuizController())->generateFromPaper(),
        $method === 'POST' && $path === '/api/quiz/localize' => (new QuizController())->localize(),
        $method === 'POST' && $path === '/api/quiz/submit' => (new QuizController())->submit(),

        // Team Hub
        $method === 'GET' && $path === '/api/team/my' => (new TeamController())->myTeams(),
        $method === 'POST' && $path === '/api/team/create' => (new TeamController())->create(),
        $method === 'POST' && $path === '/api/team/join' => (new TeamController())->join(),
        $method === 'GET' && preg_match('#^/api/team/([A-Za-z0-9]{4,12})$#', $path, $m) === 1 => (new TeamController())->show($m[1]),

        // Study, Revision & Analytics
        $method === 'GET' && $path === '/api/revision/flashcards' => (new RevisionController())->flashcards(),
        $method === 'POST' && $path === '/api/revision/flashcards/master' => (new RevisionController())->toggleMastered(),
        $method === 'GET' && $path === '/api/revision/mistakes' => (new RevisionController())->mistakes(),
        $method === 'POST' && $path === '/api/revision/bookmark' => (new RevisionController())->bookmark(),
        $method === 'GET' && $path === '/api/analytics/history' => (new AnalyticsController())->history(),
        $method === 'GET' && $path === '/api/analytics/attempt' => (new AnalyticsController())->attemptDetail(),
        $method === 'GET' && $path === '/api/leaderboard' => (new AnalyticsController())->leaderboard(),

        // Official Feeds, Ebooks & Model Papers
        $method === 'GET' && $path === '/api/feeds/official' => (new FeedsController())->official(),
        $method === 'GET' && $path === '/api/feeds/exam-calendar' => (new FeedsController())->examCalendar(),
        $method === 'GET' && $path === '/api/feeds/syllabus-scope' => (new FeedsController())->syllabusScope(),
        $method === 'GET' && $path === '/api/feeds/bseb-blueprint' => (new FeedsController())->bsebBlueprint(),
        $method === 'GET' && $path === '/api/feeds/app-release' => (new FeedsController())->appRelease(),
        $method === 'GET' && $path === '/api/feeds/notifications' => (new FeedsController())->notifications(),
        $method === 'GET' && $path === '/api/papers/list' => (new FeedsController())->listPapers(),
        $method === 'GET' && $path === '/api/papers/get' => (new FeedsController())->getPaper(),
        $method === 'GET' && $path === '/api/papers/competitive' => (new FeedsController())->competitivePyq(),
        $method === 'GET' && $path === '/api/papers/jnvst' => (new FeedsController())->jnvstPyq(),
        $method === 'GET' && $path === '/api/papers/under10' => (new FeedsController())->under10Pyq(),
        $method === 'GET' && $path === '/api/papers/exam-track' => (new FeedsController())->examTrackPacks(),

        // Moderation Reports (user submission)
        $method === 'POST' && $path === '/api/reports/submit' => (new AdminController())->submitReport(),
        $method === 'GET' && $path === '/api/reports/mine' => (new AdminController())->myReports(),
        // User's own reports - reporter can check status
        $method === 'GET' && $path === '/api/reports/my' => (new AdminController())->myReports(),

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
        $method === 'GET' && $path === '/api/admin/community/reported' => (new AdminController())->reportedCommunity(),
        $method === 'POST' && $path === '/api/admin/community/action' => (new AdminController())->moderateCommunity(),
        $method === 'GET' && $path === '/api/admin/telegram/status' => (new CommunityController())->telegramStatus(),
        $method === 'GET' && $path === '/api/admin/audit-logs' => (new AdminController())->auditLogs(),

        // Phase 9.3 — Privacy operations
        $method === 'GET' && $path === '/api/admin/privacy/inventory' => (new PrivacyController())->inventory(),
        $method === 'POST' && $path === '/api/admin/privacy/inventory' => (new PrivacyController())->saveInventory(),
        $method === 'GET' && $path === '/api/admin/privacy/requests' => (new PrivacyController())->requests(),
        $method === 'POST' && $path === '/api/admin/privacy/requests' => (new PrivacyController())->createRequest(),
        $method === 'POST' && preg_match('#^/api/admin/privacy/requests/([0-9]+)/resolve$#', $path, $m) === 1
            => (new PrivacyController())->resolveRequest($m[1]),
        $method === 'GET' && $path === '/api/admin/privacy/consent' => (new PrivacyController())->consent(),
        $method === 'POST' && $path === '/api/admin/privacy/consent' => (new PrivacyController())->saveConsent(),
        $method === 'GET' && $path === '/api/admin/privacy/access-audit' => (new PrivacyController())->accessAudit(),

        // Phase 9.4 — Secrets and incident readiness
        $method === 'GET' && $path === '/api/admin/security/secrets' => (new SecuritySettingsController())->secrets(),
        $method === 'POST' && $path === '/api/admin/security/secrets/rotate' => (new SecuritySettingsController())->rotateSecret(),
        $method === 'GET' && $path === '/api/admin/security/headers' => (new SecuritySettingsController())->headers(),
        $method === 'POST' && $path === '/api/admin/security/headers' => (new SecuritySettingsController())->saveHeader(),
        $method === 'GET' && $path === '/api/admin/security/incidents' => (new SecuritySettingsController())->incidents(),
        $method === 'POST' && $path === '/api/admin/security/incidents' => (new SecuritySettingsController())->saveIncident(),
        $method === 'POST' && $path === '/api/admin/security/credential-revoke' => (new SecuritySettingsController())->revokeCredential(),
        $method === 'GET' && $path === '/api/admin/security/audit-retention' => (new SecuritySettingsController())->auditRetention(),
        $method === 'POST' && $path === '/api/admin/security/audit-retention' => (new SecuritySettingsController())->saveAuditRetention(),

        $method === 'GET' && $path === '/api/admin/ai/settings' => (new AiController())->getSettings(),
        $method === 'POST' && $path === '/api/admin/ai/settings' => (new AiController())->saveSettings(),
        $method === 'POST' && $path === '/api/admin/ai/run' => (new AiController())->runTask(),
        $method === 'POST' && $path === '/api/admin/ai/cron-run' => (new AiController())->triggerCron(),
        $method === 'POST' && $path === '/api/admin/ai/publish-notice' => (new AiController())->publishPopupNotice(),

        // wp-admin CMS, Bulk MCQ Tagger, Taxonomy & Media/Ebooks
        $method === 'GET' && $path === '/api/admin/content/chapter-full' => (new CmsController())->getChapterFull(),
        $method === 'POST' && $path === '/api/admin/content/chapter-notes' => (new CmsController())->saveChapterNotes(),
        $method === 'POST' && $path === '/api/admin/content/mcqs/bulk-tag' => (new CmsController())->bulkTagMcqs(),
        $method === 'POST' && $path === '/api/admin/content/bulk-tag-notices' => (new CmsController())->bulkTagNotices(),
        $method === 'POST' && $path === '/api/admin/content/bulk-move-media' => (new CmsController())->bulkMoveMedia(),
        $method === 'POST' && $path === '/api/admin/content/bulk-update-chapters' => (new CmsController())->bulkUpdateChapters(),
        $method === 'POST' && $path === '/api/admin/content/bulk-delete-chapters' => (new CmsController())->bulkDeleteChapters(),
        $method === 'GET' && $path === '/api/admin/content/taxonomy' => (new CmsController())->getTaxonomy(),
        $method === 'POST' && $path === '/api/admin/content/taxonomy' => (new CmsController())->saveTaxonomy(),
        $method === 'GET' && $path === '/api/admin/media/list' => (new CmsController())->listMedia(),
        $method === 'POST' && $path === '/api/admin/media/upload' => (new CmsController())->uploadMedia(),
        $method === 'POST' && $path === '/api/admin/media/ebook' => (new CmsController())->saveEbook(),

        // Phase 9.1 — Staff account protection (sessions, MFA, login alerts, idle timeout, re-auth)
        $method === 'GET' && $path === '/api/admin/staff/sessions' => (new StaffProtectionController())->sessions(),
        $method === 'POST' && $path === '/api/admin/staff/sessions/revoke' => (new StaffProtectionController())->revokeSession(),
        $method === 'GET' && $path === '/api/admin/staff/mfa' => (new StaffProtectionController())->mfa(),
        $method === 'POST' && $path === '/api/admin/staff/mfa/toggle' => (new StaffProtectionController())->mfaToggle(),
        $method === 'GET' && $path === '/api/admin/staff/alerts' => (new StaffProtectionController())->alerts(),
        $method === 'POST' && $path === '/api/admin/staff/alerts/ack' => (new StaffProtectionController())->ackAlert(),
        $method === 'GET' && $path === '/api/admin/staff/idle-timeout' => (new StaffProtectionController())->idleTimeout(),
        $method === 'POST' && $path === '/api/admin/staff/reauth' => (new StaffProtectionController())->reauth(),

        // Phase 9.2 — Access reviews: presets, temporary expiry, access review workflow
        $method === 'GET' && $path === '/api/admin/access/presets' => (new AccessReviewController())->listPresets(),
        $method === 'POST' && $path === '/api/admin/access/presets/apply' => (new AccessReviewController())->applyPreset(),
        $method === 'GET' && $path === '/api/admin/access/grants' => (new AccessReviewController())->listGrants(),
        $method === 'POST' && $path === '/api/admin/access/grants/expiry' => (new AccessReviewController())->setGrantExpiry(),
        $method === 'GET' && $path === '/api/admin/access/reviews' => (new AccessReviewController())->listReviews(),
        $method === 'POST' && $path === '/api/admin/access/reviews' => (new AccessReviewController())->createReview(),
        $method === 'GET' && preg_match('#^/api/admin/access/reviews/([0-9]+)/decisions$#', $path, $m) === 1 => (new AccessReviewController())->reviewDecisions($m[1]),
        $method === 'POST' && preg_match('#^/api/admin/access/reviews/([0-9]+)/decision$#', $path, $m) === 1 => (new AccessReviewController())->recordDecision($m[1]),
        $method === 'POST' && preg_match('#^/api/admin/access/reviews/([0-9]+)/complete$#', $path, $m) === 1 => (new AccessReviewController())->completeReview($m[1]),

        // Custom Role Builder, Feature Flags/Settings & Tools/Backup
        $method === 'GET' && $path === '/api/admin/roles' => (new RolesAndSettingsController())->listRoles(),
        $method === 'POST' && $path === '/api/admin/roles/save' => (new RolesAndSettingsController())->saveRole(),
        $method === 'POST' && $path === '/api/admin/roles/delete' => (new RolesAndSettingsController())->deleteRole(),
        $method === 'GET' && $path === '/api/admin/settings' => (new RolesAndSettingsController())->getSettings(),
        $method === 'POST' && $path === '/api/admin/settings' => (new RolesAndSettingsController())->saveSettings(),
        $method === 'GET' && $path === '/api/admin/tools/health' => (new RolesAndSettingsController())->healthCheck(),
        $method === 'GET' && $path === '/api/admin/tools/export' => (new RolesAndSettingsController())->exportBackup(),
        $method === 'POST' && $path === '/api/admin/tools/import' => (new RolesAndSettingsController())->importBackup(),
        // CMS chapter revisions / autosave / restore (sub-phase 5.4 — draft, preview, publish)
        $method === 'POST' && $path === '/api/admin/content/chapter-autosave' => (new CmsController())->chapterAutosave(),
        $method === 'GET' && $path === '/api/admin/content/chapter-revisions' => (new CmsController())->chapterRevisions(),
        $method === 'POST' && $path === '/api/admin/content/chapter-restore' => (new CmsController())->chapterRestore(),
        $method === 'GET' && $path === '/api/admin/content/checks' => (new AdminController())->contentChecks(),
        // Phase 7.3 — Bilingual completeness / missing-field report (EN/HI/UR)
        $method === 'GET' && $path === '/api/admin/content/bilingual-report' => (new AdminController())->contentBilingualReport(),
        // Phase 7.2 — Review workflow (draft → in-review → approved → published, reviewers, comments, scheduling)
        $method === 'POST' && $path === '/api/admin/content/chapter-review' => (new CmsController())->chapterReview(),
        // Phase 7.4 — Question bank QA (answer key, explanation, difficulty, topic mapping, duplicates, approve/reject)
        $method === 'GET' && $path === '/api/admin/content/mcqs/qa-report' => (new AdminController())->contentMcqQaReport(),
        $method === 'POST' && $path === '/api/admin/content/mcqs/qa-action' => (new AdminController())->contentMcqQaAction(),
        // Phase 7.5 — Safe imports & provenance (dry-run, import, rollback, provenance)
        $method === 'POST' && $path === '/api/admin/content/import-dry-run' => (new AdminController())->contentImportDryRun(),
        $method === 'POST' && $path === '/api/admin/content/import' => (new AdminController())->contentImport(),
        $method === 'POST' && $path === '/api/admin/content/import-rollback' => (new AdminController())->contentImportRollback(),
        $method === 'GET' && $path === '/api/admin/content/provenance' => (new AdminController())->contentProvenance(),
        $method === 'GET' && $path === '/api/admin/exams' => (new AdminController())->adminExams(),
        $method === 'POST' && $path === '/api/admin/exams' => (new AdminController())->adminExamCreate(),
        $method === 'PUT' && $path === '/api/admin/exams' => (new AdminController())->adminExamUpdate(),
        $method === 'DELETE' && $path === '/api/admin/exams' => (new AdminController())->adminExamDelete(),

        $method === 'GET' && $path === '/api/search' => (new AdminController())->contentSearch(),

        default => Http::error('API endpoint not found.', 404),
    };
}

// Safe serving of uploaded media (/uploads/*): realpath-confined to public/uploads,
// served as downloadable attachment with nosniff so browsers never treat uploads
// as executable/html content.
if ($path === '/uploads' || str_starts_with($path, '/uploads/')) {
    $uploadDir = realpath(dirname(__DIR__) . '/public/uploads');
    $requested = ltrim(substr((string) $path, strlen('/uploads')), '/');
    $target = $uploadDir !== false && $requested !== ''
        ? realpath($uploadDir . DIRECTORY_SEPARATOR . $requested)
        : false;
    if (
        $uploadDir === false || $target === false
        || !is_file($target)
        || !str_starts_with($target, $uploadDir . DIRECTORY_SEPARATOR)
    ) {
        if ($requested === 'latest_notifications.json') {
            Http::securityHeaders(false);
            header('Content-Type: application/json; charset=utf-8');
            header('Cache-Control: no-cache, must-revalidate');
            echo '{"items":[]}';
            exit;
        }
        http_response_code(404);
        header('Content-Type: text/plain; charset=utf-8');
        echo 'Not found.';
        exit;
    }
    $finfo = finfo_open(FILEINFO_MIME_TYPE);
    $mime = $finfo !== false ? (string) finfo_file($finfo, $target) : 'application/octet-stream';
    if ($finfo !== false) {
        finfo_close($finfo);
    }
    $safeInlineMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    header('X-Content-Type-Options: nosniff');
    header('Content-Type: ' . $mime);
    if (in_array(strtolower($mime), $safeInlineMimes, true)) {
        header('Content-Disposition: inline; filename="' . rawurlencode(basename($target)) . '"');
    } else {
        header('Content-Disposition: attachment; filename="' . rawurlencode(basename($target)) . '"');
    }
    header('Cache-Control: public, max-age=31536000, immutable');
    header('Content-Length: ' . (string) filesize($target));
    readfile($target);
    exit;
}

// Modular PHP Page Routing
$pages = new PageController();
if (isset($_GET['team']) && $_GET['team'] !== '' && $path === '/') {
    $pages->render('team');
}

// Auth-required page routes — redirect unauthenticated users to login.
$requireAuth = function () use ($pages, $path): void {
    SessionService::startIfPresent();
    $user = AuthMiddleware::optionalUser();
    if ($user === null) {
        Http::securityHeaders(true);
        header('Location: /login?next=' . rawurlencode($path));
        exit;
    }
};

match ($path) {
    '/', '/dashboard' => $pages->render('dashboard'),
    '/community' => $requireAuth(),
    '/notes' => $requireAuth(),
    '/flashcards' => $requireAuth(),
    '/revision' => $requireAuth(),
    '/cbt' => $requireAuth(),
    '/analytics' => $requireAuth(),
    '/feeds' => $requireAuth(),
    '/team' => $requireAuth(),
    '/settings' => $requireAuth(),
    '/ai-class' => $requireAuth(),
    '/exams' => $requireAuth(),
    '/leaderboard' => $requireAuth(),
    '/syllabus' => $requireAuth(),
    '/print' => $requireAuth(),
    '/download' => $requireAuth(),
    '/logout' => (static function () use ($pages): void {
        SessionService::startIfPresent();
        $user = AuthMiddleware::optionalUser();
        if ($user === null) {
            header('Location: /dashboard');
            exit;
        }
        $pages->render('logout');
    })(),
    '/session-expired' => $pages->render('session-expired'),
    '/login' => $pages->render('login'),
    '/signup' => $pages->render('signup'),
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
            header('Location: /dashboard?signin=1&next=%2Fadmin');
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
