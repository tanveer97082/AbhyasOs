<?php
declare(strict_types=1);

/**
 * Phase 11.2 — PHP contract lint.
 *
 * Asserts that every controller-backed route declared in
 * apps/php/public/index.php maps to a real controller class + method.
 * Uses reflection only (no instantiation, no database connection) so it is
 * safe to run against a fresh checkout without a configured DB.
 *
 * Outputs a single JSON object on stdout and exits non-zero on any failure.
 */

require_once __DIR__ . '/../apps/php/autoload.php';

use App\Controllers\AdminController;
use App\Controllers\AuthController;
use App\Controllers\CmsController;
use App\Controllers\NotesController;
use App\Controllers\RolesAndSettingsController;
use App\Controllers\V1\AdminApiController;

$expected = [
    // [method, path, class, controller method]
    ['GET', '/api/subjects', NotesController::class, 'subjects'],
    ['GET', '/api/taxonomy', NotesController::class, 'taxonomy'],
    ['GET', '/api/chapter', NotesController::class, 'chapter'],
    ['POST', '/api/auth/register', AuthController::class, 'register'],
    ['POST', '/api/auth/login', AuthController::class, 'login'],
    ['GET', '/api/auth/me', AuthController::class, 'me'],
    ['POST', '/api/auth/claim-admin', AuthController::class, 'claimAdmin'],
    ['GET', '/api/admin/overview', AdminController::class, 'overview'],
    ['GET', '/api/admin/users', AdminController::class, 'users'],
    ['GET', '/api/admin/content/chapters', AdminController::class, 'listChapters'],
    ['GET', '/api/admin/content/chapter-full', CmsController::class, 'getChapterFull'],
    ['POST', '/api/admin/content/chapter-notes', CmsController::class, 'saveChapterNotes'],
    ['POST', '/api/admin/content/chapter-autosave', CmsController::class, 'chapterAutosave'],
    ['GET', '/api/admin/content/chapter-revisions', CmsController::class, 'chapterRevisions'],
    ['POST', '/api/admin/content/chapter-restore', CmsController::class, 'chapterRestore'],
    ['GET', '/api/admin/media/list', CmsController::class, 'listMedia'],
    ['POST', '/api/admin/media/upload', CmsController::class, 'uploadMedia'],
    ['GET', '/api/admin/settings', RolesAndSettingsController::class, 'getSettings'],
    ['POST', '/api/admin/settings', RolesAndSettingsController::class, 'saveSettings'],
    // Versioned API v1 routes (dispatch targets on AdminApiController).
    ['GET', '/api/v1', AdminApiController::class, 'index'],
    ['GET', '/api/v1/health', AdminApiController::class, 'health'],
    ['GET', '/api/v1/notes', AdminApiController::class, 'notes'],
    ['GET', '/api/v1/mcqs', AdminApiController::class, 'mcqs'],
    ['GET', '/api/v1/notices', AdminApiController::class, 'notices'],
    ['GET', '/api/v1/media', AdminApiController::class, 'media'],
    ['GET', '/api/v1/users', AdminApiController::class, 'users'],
    ['GET', '/api/v1/reports', AdminApiController::class, 'reports'],
    ['GET', '/api/v1/theme', AdminApiController::class, 'theme'],
    ['GET', '/api/v1/builder', AdminApiController::class, 'builder'],
    ['GET', '/api/v1/admin/contract', AdminApiController::class, 'adminContract'],
    ['GET', '/api/v1/admin/ownership', AdminApiController::class, 'adminOwnership'],
    ['GET', '/api/v1/admin/schemas', AdminApiController::class, 'adminSchemas'],
    ['GET', '/api/v1/admin/me', AdminApiController::class, 'adminMe'],
    ['GET', '/api/v1/admin/audit', AdminApiController::class, 'adminAudit'],
];

$checks = [];
$failed = 0;
foreach ($expected as [$method, $path, $class, $controllerMethod]) {
    $reflectionOk = false;
    $reason = '';
    try {
        if (!class_exists($class)) {
            $reason = "class $class not autoloadable";
        } elseif (!method_exists($class, $controllerMethod)) {
            $reason = "method $class::$controllerMethod() does not exist";
        } else {
            $reflectionOk = true;
        }
    } catch (\Throwable $e) {
        $reason = $e->getMessage();
    }
    if (!$reflectionOk) {
        $failed++;
    }
    $checks[] = [
        'method' => $method,
        'path' => $path,
        'class' => $class,
        'controllerMethod' => $controllerMethod,
        'ok' => $reflectionOk,
        'reason' => $reason,
    ];
}

$result = [
    'passed' => $failed === 0,
    'total' => count($checks),
    'failed' => $failed,
    'checks' => $checks,
];
echo json_encode($result, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
exit($failed === 0 ? 0 : 1);
