<?php
declare(strict_types=1);

namespace App\Controllers\V1;

use App\Config\Database;
use App\Config\Env;
use App\Middleware\AuthMiddleware;
use App\Middleware\RoleMiddleware;
use App\Support\AuditLogger;
use App\Support\BuilderSchema;
use App\Support\Catalog;
use App\Support\Http;
use App\Support\NotesRepository;
use App\Support\ThemeCss;
use App\Support\ThemePresets;
use App\Support\ThemeTokens;
use InvalidArgumentException;
use PDO;

/**
 * Versioned API v1 — stable read contracts.
 *
 * Defines `/api/v1/*` contracts for notes, MCQs, notices, media, users/roles,
 * reports, builder, and theme — with auth scopes, pagination, filtering, and
 * consistent errors. Legacy `/api/*` routes remain untouched.
 */
final class AdminApiController
{
    public const VERSION = 'v1';
    private const DEFAULT_LIMIT = 20;
    private const MAX_LIMIT = 100;

    private const ALLOWED_TIERS = ['foundation', 'board', 'neet', 'jee'];
    private const LAYER_TO_TIER = [1 => 'foundation', 2 => 'board', 3 => 'neet', 4 => 'jee'];
    private const EXT_TO_MIME = [
        'pdf' => 'application/pdf',
        'png' => 'image/png',
        'jpg' => 'image/jpeg',
        'jpeg' => 'image/jpeg',
        'webp' => 'image/webp',
    ];

    /**
     * Route a `/api/v1/*` request to the matching contract handler.
     */
    public function dispatch(string $path, string $method): never
    {
        $resource = trim(str_replace('/api/v1', '', $path), '/');
        $writeResources = [
            'builder',
            'theme/tokens',
            'theme/tokens/publish',
            'theme/tokens/reset-draft',
            'theme/tokens/restore-revision',
            'theme/presets',
            'theme/presets/publish',
            'theme/presets/import',
            'theme/presets/export',
            'theme/css',
            'theme/css/publish',
        ];
        $isAllowedWrite = in_array($resource, $writeResources, true) && in_array($method, ['POST', 'PUT'], true);
        if ($method !== 'GET' && !$isAllowedWrite) {
            Http::error('Method not allowed.', 405);
        }

        match (true) {
            $resource === '' => $this->index(),
            $resource === 'health' => $this->health(),
            $resource === 'notes' => $this->notes(),
            $resource === 'mcqs' => $this->mcqs(),
            $resource === 'notices' => $this->notices(),
            $resource === 'media' => $this->media(),
            $resource === 'users' => $this->users(),
            $resource === 'reports' => $this->reports(),
            $resource === 'theme' => $this->theme(),
            $resource === 'theme/tokens' => $method === 'GET' ? $this->themeTokens() : $this->themeTokensSave(),
            $resource === 'theme/tokens/schema' => $this->themeTokensSchema(),
            $resource === 'theme/tokens/draft' => $this->themeTokensDraft(),
            $resource === 'theme/tokens/publish' => $this->themeTokensPublish(),
            $resource === 'theme/tokens/reset-draft' => $this->themeTokensResetDraft(),
            $resource === 'theme/tokens/revisions' => $this->themeTokenRevisions(),
            $resource === 'theme/tokens/restore-revision' => $this->themeTokenRestoreRevision(),
            $resource === 'theme/css' => $method === 'GET' ? $this->themeCss() : $this->themeCssSave(),
            $resource === 'theme/css/publish' => $this->themeCssPublish(),
            $resource === 'theme/css/schema' => $this->themeCssSchema(),
            $resource === 'builder' => $method === 'GET' ? $this->builder() : $this->builder_save(),
            $resource === 'builder/schema' => $method === 'GET' ? $this->builderSchema() : Http::error('Method not allowed. Use GET.', 405),
            $resource === 'theme/presets' => match (true) {
                $method === 'GET' => $this->themePresets(),
                in_array($method, ['POST', 'PUT'], true) => $this->themePresetsSave(),
                default => Http::error('Method not allowed. Use GET, POST or PUT.', 405),
            },
            $resource === 'theme/presets/schema' => match (true) {
                $method === 'GET' => $this->themePresetsSchema(),
                default => Http::error('Method not allowed. Use GET.', 405),
            },
            $resource === 'theme/presets/publish' => match (true) {
                in_array($method, ['POST', 'PUT'], true) => $this->themePresetsPublish(),
                default => Http::error('Method not allowed. Use POST or PUT.', 405),
            },
            $resource === 'theme/presets/import' => match (true) {
                in_array($method, ['POST', 'PUT'], true) => $this->themePresetsImport(),
                default => Http::error('Method not allowed. Use POST or PUT.', 405),
            },
            $resource === 'theme/presets/export' => match (true) {
                $method === 'GET' || $method === 'POST' || $method === 'PUT' => $this->themePresetsExport(),
                default => Http::error('Method not allowed. Use GET, POST or PUT.', 405),
            },
            default => Http::error('API endpoint not found.', 404),
        };
    }

    /**
     * GET /api/v1 — discovery root: lists available v1 resources and their contracts.
     */
    public function index(): never
    {
        Http::json([
            'ok' => true,
            'version' => self::VERSION,
            'basePath' => '/api/v1',
            'auth' => 'Session cookie or Bearer JWT (Authorization: Bearer <token>).',
            'errors' => '{ ok: false, error: string, details?: array }. Validation 422, auth 401/403, not found 404.',
            'pagination' => '{ page, limit, total, totalPages }',
            'resources' => [
                ['path' => '/api/v1/notes', 'method' => 'GET', 'auth' => 'requireUser', 'filters' => ['subject', 'class', 'status', 'q'], 'description' => 'List notes/chapters with pagination, filtering, and search.'],
                ['path' => '/api/v1/health', 'method' => 'GET', 'auth' => 'public read-only', 'filters' => [], 'description' => 'System health/readiness status. Returns { ok, checkedAt, requestId, checks[] }. Degrades gracefully, never 500 for a single dependency.'],
                ['path' => '/api/v1/mcqs', 'method' => 'GET', 'auth' => 'requireUser', 'filters' => ['tier', 'topic', 'difficulty', 'q'], 'description' => 'List MCQs with pagination, filtering, and search.'],
                ['path' => '/api/v1/notices', 'method' => 'GET', 'auth' => 'requireUser', 'filters' => [], 'description' => 'List official notices with pagination.'],
                ['path' => '/api/v1/media', 'method' => 'GET', 'auth' => 'requireUser', 'filters' => ['folder', 'mime'], 'description' => 'List uploaded media files with pagination, filtering.'],
                ['path' => '/api/v1/users', 'method' => 'GET', 'auth' => 'requireCan(users.list) — manage_users', 'filters' => ['role', 'status', 'q'], 'description' => 'List users (admin only) with pagination, filtering.'],
                ['path' => '/api/v1/reports', 'method' => 'GET', 'auth' => 'requireCan(reports.list) — moderate_reports', 'filters' => ['status', 'q'], 'description' => 'List moderation reports (admin only) with pagination.'],
                ['path' => '/api/v1/theme', 'method' => 'GET', 'auth' => 'requireCan(settings.read) — manage_options', 'filters' => [], 'description' => 'Get theme settings.'],
                ['path' => '/api/v1/builder', 'method' => 'GET', 'auth' => 'requireCan(settings.read) — manage_options', 'filters' => [], 'description' => 'Get page builder layout/schema.'],
                ['path' => '/api/v1/builder', 'method' => 'POST|PUT', 'auth' => 'requireCan(settings.read) — manage_options', 'body' => '{ layout, version?, page? }', 'description' => 'Save page builder layout JSON to site_settings (builder_layout key).'],
                // Preset endpoints (Phase 6.4)
                ['path' => '/api/v1/theme/presets', 'method' => 'GET', 'auth' => 'requireCan(settings.read) — manage_options', 'filters' => [], 'description' => 'List all presets (light/draft+published)'],
                ['path' => '/api/v1/theme/presets/schema', 'method' => 'GET', 'auth' => 'requireCan(settings.read) — manage_options', 'filters' => [], 'description' => 'Get the presets schema (version, types, allowed token groups)'],
                ['path' => '/api/v1/theme/presets', 'method' => 'POST|PUT', 'auth' => 'requireCan(settings.save) — manage_options', 'body' => '{ preset: {id, name, group, version, isLight, tokensSnapshot} }', 'description' => 'Save or update a preset'],
                ['path' => '/api/v1/theme/presets/publish', 'method' => 'POST|PUT', 'auth' => 'requireCan(settings.save) — manage_options', 'body' => '{ presetId }', 'description' => 'Promote the preset\'s tokens to the published theme (theme_tokens) and clear its draft.'],
                ['path' => '/api/v1/theme/presets/import', 'method' => 'POST|PUT', 'auth' => 'requireCan(settings.save) — manage_options', 'body' => '{ json }', 'description' => 'Import a preset from a JSON blob (validated/sanitized/migrated)'],
                ['path' => '/api/v1/theme/presets/export', 'method' => 'GET|POST|PUT', 'auth' => 'requireCan(settings.read) — manage_options', 'description' => 'Export a preset JSON for download.'],
                // Theme tokens (GET supports ?published=1 — Phase 6.7)
                ['path' => '/api/v1/theme/tokens', 'method' => 'GET', 'auth' => 'requireCan(settings.read) — manage_options', 'filters' => ['published=1 — published only, skip draft (Phase 6.7)'], 'description' => 'Get design tokens (draft when one exists, else published, else bundled defaults; ?published=1 forces published). Returns {ok, source, version, groups, tokens}'],
                // Theme token revisions (Phase 6.5)
                ['path' => '/api/v1/theme/tokens/revisions', 'method' => 'GET', 'auth' => 'requireCan(settings.read) — manage_options', 'filters' => [], 'description' => 'List all saved theme token revisions'],
                ['path' => '/api/v1/theme/tokens/restore-revision', 'method' => 'POST|PUT', 'auth' => 'requireCan(settings.save) — manage_options', 'body' => '{ index }', 'description' => 'Restore a theme token revision by index; sets as new draft'],
                ['path' => '/api/v1/theme/tokens/publish', 'method' => 'POST|PUT', 'auth' => 'requireCan(settings.save) — manage_options', 'body' => '{ }', 'description' => 'Publish theme tokens; creates a revision before overwriting; also promotes a pending custom CSS draft'],
                // Custom CSS (Phase 6.6)
                ['path' => '/api/v1/theme/css', 'method' => 'GET', 'auth' => 'requireCan(settings.read) — manage_options', 'filters' => ['published=1 — published only, skip draft (Phase 6.7)'], 'description' => 'Get custom CSS (draft when one exists, else published; ?published=1 forces published). Returns {ok, css, source, sizeBytes, maxBytes}'],
                ['path' => '/api/v1/theme/css', 'method' => 'POST|PUT', 'auth' => 'requireCan(settings.save) — manage_options', 'body' => '{ css }', 'description' => 'Validate, sanitize and persist custom CSS as a draft (max 10 KB; @import/javascript:/expression()/-moz-binding rejected; !important stripped). Returns {ok, css, sizeBytes, source}'],
                ['path' => '/api/v1/theme/css/publish', 'method' => 'POST|PUT', 'auth' => 'requireCan(settings.save) — manage_options', 'body' => '{ }', 'description' => 'Promote the custom CSS draft to the published theme_custom_css (revision created). Returns {ok, published, css, sizeBytes}'],
                ['path' => '/api/v1/theme/css/schema', 'method' => 'GET', 'auth' => 'requireCan(settings.read) — manage_options', 'filters' => [], 'description' => 'Get the custom CSS constraints descriptor (max bytes, blocked patterns, allowed at-rules)'],
            ],
        ]);
    }

    /**
     * GET /api/v1/notes — list notes/chapters.
     * Query: ?subject, ?class, ?status, ?q, ?page, ?limit
     */

    /**
     * GET /api/v1/health — system health/readiness status.
     * Public read-only (no PII). Degrades gracefully: never returns 500 for a
     * single failing dependency.
     * Response: { ok, checkedAt, requestId, checks: [{ name, status, latencyMs, detail? }] }
     */
    public function health(): never
    {
        $checkedAt = (new DateTime('now', new DateTimeZone('UTC')))->format(DateTimeInterface::ATOM);
        $requestId = Http::uuidV4();
        $checks = [];
        $allCriticalOk = true;

        $checks[] = $this->checkDatabase();
        $checks[] = $this->checkSiteSettings();
        $checks[] = $this->checkStorage();
        $checks[] = $this->checkContentOrigin();
        $checks[] = $this->checkFirebase();
        $checks[] = $this->checkJobs();

        foreach ($checks as $c) {
            if ($c['status'] === 'down') {
                $allCriticalOk = false;
            }
        }

        Http::json([
            'ok' => $allCriticalOk,
            'checkedAt' => $checkedAt,
            'requestId' => $requestId,
            'checks' => $checks,
        ]);
    }

    /**
     * Run a single dependency check, measuring latency in ms.
     * @param string $name
     * @param callable(): array{status: string, detail?: string} $fn
     * @return array{name: string, status: string, latencyMs: int, detail?: string}
     */
    private function check(string $name, callable $fn): array
    {
        $start = microtime(true);
        try {
            $res = $fn();
            $latencyMs = (int) round((microtime(true) - $start) * 1000);
            $status = $res['status'] ?? 'down';
            if (!in_array($status, ['ok', 'degraded', 'down'], true)) {
                $status = 'down';
            }
            $out = ['name' => $name, 'status' => $status, 'latencyMs' => $latencyMs];
            if (isset($res['detail']) && is_string($res['detail'])) {
                $out['detail'] = $res['detail'];
            }
            return $out;
        } catch (\Throwable $e) {
            $latencyMs = (int) round((microtime(true) - $start) * 1000);
            return ['name' => $name, 'status' => 'down', 'latencyMs' => $latencyMs, 'detail' => $e->getMessage()];
        }
    }

    private function checkDatabase(): array
    {
        return $this->check('database', function (): array {
            $pdo = Database::pdo();
            $stmt = $pdo->prepare('SELECT 1');
            $stmt->execute();
            $row = $stmt->fetchColumn();
            if ($row === false || (int) $row !== 1) {
                return ['status' => 'down', 'detail' => 'SELECT 1 returned unexpected value'];
            }
            return ['status' => 'ok', 'detail' => 'database reachable'];
        });
    }

    private function checkSiteSettings(): array
    {
        return $this->check('site_settings', function (): array {
            $pdo = Database::pdo();
            try {
                $stmt = $pdo->prepare('SELECT setting_value FROM site_settings WHERE setting_key = :k LIMIT 1');
                $stmt->execute([':k' => 'site_title']);
                $val = $stmt->fetchColumn();
                if ($val === false) {
                    return ['status' => 'down', 'detail' => 'site_settings table empty or key missing'];
                }
                return ['status' => 'ok', 'detail' => 'site_settings readable'];
            } catch (\Throwable $e) {
                // Table may not exist on fresh install -> degrade, not 500
                return ['status' => 'down', 'detail' => 'site_settings table unavailable: ' . $e->getMessage()];
            }
        });
    }

    private function checkStorage(): array
    {
        return $this->check('storage', function (): array {
            $uploadDir = Env::resolvePath('public/uploads');
            if (!is_dir($uploadDir) && !@mkdir($uploadDir, 0750, true) && !is_dir($uploadDir)) {
                return ['status' => 'down', 'detail' => 'uploads dir missing and not creatable'];
            }
            $testFile = $uploadDir . DIRECTORY_SEPARATOR . '.health_' . Http::uuidV4() . '.tmp';
            $ok = @file_put_contents($testFile, 'health') !== false;
            if ($ok) {
                @unlink($testFile);
            }
            if (!$ok) {
                return ['status' => 'down', 'detail' => 'uploads dir not writable'];
            }
            return ['status' => 'ok', 'detail' => 'uploads dir writable'];
        });
    }

    private function checkContentOrigin(): array
    {
        return $this->check('content_origin', function (): array {
            $url = rtrim(Env::get('APP_URL', ''), '/') . '/r2/';
            if ($url === '/r2/') {
                $url = 'https://abhyasos.dpdns.org/r2/';
            }
            $parsed = parse_url($url);
            if ($parsed === false || !isset($parsed['scheme']) || !isset($parsed['host'])) {
                return ['status' => 'down', 'detail' => 'invalid content origin URL'];
            }
            $ctx = stream_context_create(['http' => [
                'method' => 'HEAD',
                'timeout' => 5,
                'ignore_errors' => true,
            ]]);
            $res = @file_get_contents($url, false, $ctx);
            if ($res === false) {
                return ['status' => 'degraded', 'detail' => 'content origin HEAD request failed'];
            }
            return ['status' => 'ok', 'detail' => 'content origin reachable'];
        });
    }

    private function checkFirebase(): array
    {
        return $this->check('firebase', function (): array {
            $configFile = Env::resolvePath('firebase-applet-config.json');
            if (!is_file($configFile)) {
                return ['status' => 'degraded', 'detail' => 'firebase config file not present'];
            }
            $json = json_decode(file_get_contents($configFile), true);
            if (!is_array($json) || empty($json)) {
                return ['status' => 'degraded', 'detail' => 'firebase config unreadable'];
            }
            return ['status' => 'ok', 'detail' => 'firebase config present'];
        });
    }

    private function checkJobs(): array
    {
        return $this->check('jobs', function (): array {
            $cronFile = Env::resolvePath('data/cron_seen_notices.json');
            $ts = null;
            if (is_file($cronFile)) {
                $data = json_decode(file_get_contents($cronFile), true);
                if (is_array($data) && isset($data['last_run_at'])) {
                    $ts = (string) $data['last_run_at'];
                }
            }
            if ($ts === null) {
                // Fall back to a site_setting timestamp if present
                try {
                    $pdo = Database::pdo();
                    $stmt = $pdo->prepare('SELECT setting_value FROM site_settings WHERE setting_key = :k LIMIT 1');
                    $stmt->execute([':k' => 'last_cron_sync_exams_at']);
                    $ts = $stmt->fetchColumn();
                } catch (\Throwable) {
                    $ts = null;
                }
            }
            if ($ts === null) {
                return ['status' => 'degraded', 'detail' => 'no last cron-sync-exams timestamp found'];
            }
            return ['status' => 'ok', 'detail' => 'last cron-sync-exams at ' . $ts];
        });
    }

    public function notes(): never
    {
        AuthMiddleware::requireUser();
        $notes = new NotesRepository();
        $subject = strtolower(trim((string) ($_GET['subject'] ?? '')));
        $class = strtolower(trim((string) ($_GET['class'] ?? '')));
        $status = strtolower(trim((string) ($_GET['status'] ?? '')));
        $q = strtolower(trim((string) ($_GET['q'] ?? '')));

        if ($status !== '' && !in_array($status, ['draft', 'published', 'scheduled', 'archived'], true)) {
            Http::error('Invalid status filter. Use draft, published, scheduled, or archived.', 422);
        }

        $items = [];
        foreach ($notes->subjectsIndex() as $row) {
            if (!is_array($row)) {
                continue;
            }
            $subjectId = (string) ($row['i'] ?? '');
            if ($subjectId === '') {
                continue;
            }
            $resolvedClass = Catalog::classForSubject($subjectId);
            if ($class !== '' && $resolvedClass !== $class) {
                continue;
            }
            if ($subject !== '' && !str_contains($subjectId, $subject)) {
                continue;
            }

            foreach ($row['c'] ?? [] as $ch) {
                if (!is_array($ch)) {
                    continue;
                }
                $titleEn = (string) ($ch['e'] ?? '');
                $titleHi = (string) ($ch['h'] ?? '');
                if ($q !== '' && !str_contains(strtolower($titleEn . ' ' . $titleHi), $q)) {
                    continue;
                }
                $file = (string) ($ch['f'] ?? '');
                $publishStatus = null;
                $mcqCount = null;
                if ($status !== '' && $file !== '') {
                    $chapter = $notes->readSafeJson($file);
                    if (is_array($chapter)) {
                        $publishStatus = (string) ($chapter['publishStatus'] ?? 'published');
                        $mcqCount = is_array($chapter['mcqs'] ?? null) ? count($chapter['mcqs']) : 0;
                    }
                }
                if ($status !== '' && $publishStatus !== $status) {
                    continue;
                }
                $items[] = [
                    'noteId' => (string) ($ch['i'] ?? ''),
                    'subjectId' => $subjectId,
                    'class' => $resolvedClass,
                    'titleEn' => $titleEn,
                    'titleHi' => $titleHi,
                    'file' => $file,
                    'publishStatus' => $publishStatus,
                    'mcqCount' => $mcqCount,
                ];
            }
        }

        usort($items, static fn (array $a, array $b): int => strcmp((string) $a['titleEn'], (string) $b['titleEn']));
        [$page, $limit] = $this->pageLimit();
        $paginated = $this->paginate($items, $page, $limit);
        Http::json(['ok' => true] + $paginated);
    }

    /**
     * GET /api/v1/mcqs — list MCQs.
     * Query: ?tier, ?topic, ?difficulty, ?q, ?page, ?limit
     */
    public function mcqs(): never
    {
        AuthMiddleware::requireUser();
        $notes = new NotesRepository();
        $tier = strtolower(trim((string) ($_GET['tier'] ?? '')));
        $topic = strtolower(trim((string) ($_GET['topic'] ?? '')));
        $difficulty = strtolower(trim((string) ($_GET['difficulty'] ?? '')));
        $q = strtolower(trim((string) ($_GET['q'] ?? '')));

        if ($tier !== '' && !in_array($tier, self::ALLOWED_TIERS, true)) {
            Http::error('Invalid tier filter. Use foundation, board, neet, or jee.', 422);
        }

        $items = [];
        foreach ($notes->subjectsIndex() as $row) {
            if (!is_array($row)) {
                continue;
            }
            $subjectId = (string) ($row['i'] ?? '');
            foreach ($row['c'] ?? [] as $ch) {
                if (!is_array($ch)) {
                    continue;
                }
                $file = (string) ($ch['f'] ?? '');
                if ($file === '') {
                    continue;
                }
                $chapter = $notes->readSafeJson($file);
                if (!is_array($chapter) || !is_array($chapter['mcqs'] ?? null)) {
                    continue;
                }
                $chapterId = (int) ($ch['i'] ?? $chapter['id'] ?? 0);
                foreach ($chapter['mcqs'] as $m) {
                    if (!is_array($m)) {
                        continue;
                    }
                    $mLayer = (int) ($m['layer'] ?? 0);
                    $mTier = self::LAYER_TO_TIER[$mLayer] ?? '';
                    if ($tier !== '' && $mTier !== $tier) {
                        continue;
                    }
                    $mTopic = strtolower((string) ($m['topicId'] ?? ''));
                    if ($topic !== '' && !str_contains($mTopic, $topic)) {
                        continue;
                    }
                    $mDifficulty = strtolower((string) ($m['difficulty'] ?? ''));
                    if ($difficulty !== '' && $mDifficulty !== $difficulty) {
                        continue;
                    }
                    $haystack = strtolower((string) ($m['questionEn'] ?? $m['question'] ?? ''));
                    if ($q !== '' && !str_contains($haystack, $q)) {
                        continue;
                    }
                    $options = is_array($m['optionsEn'] ?? null)
                        ? $m['optionsEn']
                        : (is_array($m['options'] ?? null) ? $m['options'] : []);
                    $items[] = [
                        'mcqId' => (string) ($m['id'] ?? ''),
                        'chapterId' => $chapterId,
                        'subjectId' => $subjectId,
                        'class' => Catalog::classForSubject($subjectId),
                        'tier' => $mTier,
                        'difficulty' => $mDifficulty,
                        'topicId' => (string) ($m['topicId'] ?? ''),
                        'question' => (string) ($m['questionEn'] ?? $m['question'] ?? ''),
                        'options' => array_values($options),
                    ];
                }
            }
        }

        [$page, $limit] = $this->pageLimit();
        $paginated = $this->paginate($items, $page, $limit);
        Http::json(['ok' => true] + $paginated);
    }

    /**
     * GET /api/v1/notices — list official notices.
     * Query: ?page, ?limit
     */
    public function notices(): never
    {
        AuthMiddleware::requireUser();
        $notes = new NotesRepository();
        [$page, $limit] = $this->pageLimit();

        // Sub-phase 4.4: file-backed ETag/If-None-Match (304) cache — notices
        // change rarely, so a 304 avoids re-reading and re-paginating the file.
        // max-age 1 h + stale-while-revalidate is set by cachedFileJson.
        $filePath = $notes->resolveSafeFilePath('bseb_2027_notices.json') ?? '';
        $queryKey = "notices:{$page}:{$limit}";
        Http::cachedFileJson($filePath, function () use ($notes, $page, $limit): array {
            $data = $notes->readSafeJson('bseb_2027_notices.json');
            $items = is_array($data) ? $data : [];

            $normalized = [];
            foreach ($items as $n) {
                if (!is_array($n)) {
                    continue;
                }
                $normalized[] = [
                    'id' => (string) ($n['id'] ?? ''),
                    'issuedDate' => (string) ($n['issuedDate'] ?? ''),
                    'category' => (string) ($n['category'] ?? ''),
                    'circularNo' => (string) ($n['circularNo'] ?? ''),
                    'titleEn' => (string) ($n['titleEn'] ?? ''),
                    'titleHi' => (string) ($n['titleHi'] ?? ''),
                    'summaryEn' => (string) ($n['summaryEn'] ?? ''),
                    'url' => (string) ($n['url'] ?? ''),
                    'pdfUrl' => (string) ($n['pdfUrl'] ?? ''),
                ];
            }

            $total = count($normalized);
            $totalPages = (int) ceil($total / max(1, $limit));
            if ($totalPages === 0) {
                $totalPages = 1;
            }
            if ($page > $totalPages) {
                $page = $totalPages;
            }
            $offset = ($page - 1) * $limit;
            $paginated = array_values(array_slice($normalized, $offset, $limit, true));

            return ['ok' => true, 'items' => $paginated, 'meta' => $this->meta($page, $limit, $total)];
        }, 3600, $queryKey);
    }

    /**
     * GET /api/v1/media — list uploaded media files.
     * Query: ?folder, ?mime, ?page, ?limit
     */
    public function media(): never
    {
        AuthMiddleware::requireUser();
        $folder = strtolower(trim((string) ($_GET['folder'] ?? '')));
        $mime = strtolower(trim((string) ($_GET['mime'] ?? '')));

        $uploadDir = Env::baseDir() . '/public/uploads';
        $items = [];
        if (is_dir($uploadDir)) {
            foreach (scandir($uploadDir) ?: [] as $name) {
                if ($name === '.' || $name === '..' || str_starts_with($name, '.')) {
                    continue;
                }
                $full = $uploadDir . DIRECTORY_SEPARATOR . $name;
                if (!is_file($full)) {
                    continue;
                }
                if ($folder !== '' && !str_starts_with(strtolower($name), $folder)) {
                    continue;
                }
                if ($mime !== '') {
                    $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
                    $resolvedMime = self::EXT_TO_MIME[$ext] ?? '';
                    if ($resolvedMime !== $mime && $ext !== $mime) {
                        continue;
                    }
                }
                $items[] = [
                    'name' => $name,
                    'url' => '/uploads/' . rawurlencode($name),
                    'sizeBytes' => filesize($full) ?: 0,
                    'mime' => mime_content_type($full) ?: (self::EXT_TO_MIME[strtolower(pathinfo($name, PATHINFO_EXTENSION))] ?? 'application/octet-stream'),
                    'modifiedAt' => date('Y-m-d H:i', filemtime($full) ?: time()),
                ];
            }
        }

        usort($items, static fn (array $a, array $b): int => strcmp((string) $b['modifiedAt'], (string) $a['modifiedAt']));
        [$page, $limit] = $this->pageLimit();
        $paginated = $this->paginate($items, $page, $limit);
        Http::json(['ok' => true] + $paginated);
    }

    /**
     * GET /api/v1/users — list users (admin only).
     * Query: ?role, ?status (active|banned), ?q, ?page, ?limit
     */
    public function users(): never
    {
        RoleMiddleware::requireCan('users.list');
        $pdo = Database::pdo();
        $q = strtolower(trim((string) ($_GET['q'] ?? '')));
        $role = strtolower(trim((string) ($_GET['role'] ?? '')));
        $status = strtolower(trim((string) ($_GET['status'] ?? '')));

        $where = [];
        $params = [];
        if ($q !== '') {
            $where[] = '(LOWER(name) LIKE :q OR LOWER(email) LIKE :q)';
            $params[':q'] = '%' . $q . '%';
        }
        if ($role !== '' && preg_match('/^[a-z0-9_]{2,48}$/', $role) === 1) {
            $where[] = 'role = :role';
            $params[':role'] = $role;
        }
        if ($status === 'banned') {
            $where[] = 'is_banned = 1';
        } elseif ($status === 'active') {
            $where[] = 'is_banned = 0';
        } elseif ($status !== '') {
            Http::error('Invalid status filter. Use active or banned.', 422);
        }

        $fragment = $where !== [] ? ' WHERE ' . implode(' AND ', $where) : '';
        $countStmt = $pdo->prepare('SELECT COUNT(*) FROM users' . $fragment);
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        [$page, $limit] = $this->pageLimit();
        $params[':limit'] = $limit;
        $params[':offset'] = ($page - 1) * $limit;
        $sql = 'SELECT id, name, email, role, is_banned, ban_reason, student_class, board, medium, created_at
                FROM users' . $fragment . ' ORDER BY created_at DESC LIMIT :limit OFFSET :offset';
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();
        foreach ($rows as &$u) {
            $u['role'] = RoleMiddleware::normalizeRole((string) ($u['role'] ?? 'student'));
            $u['is_banned'] = (int) ($u['is_banned'] ?? 0) === 1;
        }
        unset($u);

        Http::json([
            'ok' => true,
            'items' => $rows,
            'meta' => $this->meta($page, $limit, $total),
        ]);
    }

    /**
     * GET /api/v1/reports — list moderation reports (admin only).
     * Query: ?status, ?q, ?page, ?limit
     */
    public function reports(): never
    {
        RoleMiddleware::requireCan('reports.list');
        $pdo = Database::pdo();
        $status = strtolower(trim((string) ($_GET['status'] ?? '')));
        $q = strtolower(trim((string) ($_GET['q'] ?? '')));

        $where = [];
        $params = [];
        if ($status !== '' && in_array($status, ['pending', 'approved', 'rejected', 'resolved'], true)) {
            $where[] = 'r.status = :st';
            $params[':st'] = $status;
        } elseif ($status !== '') {
            Http::error('Invalid status filter. Use pending, approved, rejected, or resolved.', 422);
        }
        if ($q !== '') {
            $where[] = '(LOWER(r.message) LIKE :q OR LOWER(r.item_ref) LIKE :q)';
            $params[':q'] = '%' . $q . '%';
        }

        $fragment = $where !== [] ? ' WHERE ' . implode(' AND ', $where) : '';
        $countStmt = $pdo->prepare('SELECT COUNT(*) FROM content_reports r' . $fragment);
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        [$page, $limit] = $this->pageLimit();
        $params[':limit'] = $limit;
        $params[':offset'] = ($page - 1) * $limit;
        $sql = 'SELECT r.id, r.target_type, r.subject_id, r.chapter_id, r.item_ref, r.reason, r.message, r.status, r.resolution_note, r.created_at, u.name AS reporter_name
                FROM content_reports r LEFT JOIN users u ON u.id = r.reporter_id' . $fragment . ' ORDER BY r.created_at DESC LIMIT :limit OFFSET :offset';
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        Http::json([
            'ok' => true,
            'items' => $rows,
            'meta' => $this->meta($page, $limit, $total),
        ]);
    }

    /**
     * GET /api/v1/theme — get theme settings (staff only).
     */
    public function theme(): never
    {
        RoleMiddleware::requireCan('settings.read');
        $pdo = Database::pdo();
        $rows = $pdo->query('SELECT setting_key, setting_value FROM site_settings')->fetchAll();
        $map = [];
        foreach ($rows as $r) {
            $map[(string) $r['setting_key']] = (string) $r['setting_value'];
        }
        $themeKeys = ['default_theme', 'site_logo', 'site_favicon', 'site_title', 'default_language'];
        $theme = [];
        foreach ($themeKeys as $k) {
            if (isset($map[$k])) {
                $theme[$k] = $map[$k];
            }
        }
        if ($theme === []) {
            $theme = ['default_theme' => 'light', 'site_title' => 'AbhyasOS', 'default_language' => 'hi'];
        }

        // Sub-phase 4.4: ETag + Cache-Control for relatively static theme settings (< 300 ms p95).
        Http::cachedJson([
            'ok' => true,
            'theme' => $theme,
            'settings' => $map,
        ], 300);
    }

    /**
     * GET /api/v1/builder — get page builder layout/schema (staff only).
     */
    public function builder(): never
    {
        RoleMiddleware::requireCan('settings.read');
        $pdo = Database::pdo();
        $rows = $pdo->query('SELECT setting_key, setting_value FROM site_settings')->fetchAll();
        $map = [];
        foreach ($rows as $r) {
            $map[(string) $r['setting_key']] = (string) $r['setting_value'];
        }

        $layout = null;
        if (isset($map['builder_layout'])) {
            $decoded = json_decode($map['builder_layout'], true);
            $layout = is_array($decoded) ? $decoded : null;
        }
        if ($layout === null) {
            $layout = [
                'version' => '1.0.0',
                'page' => 'home',
                'widgets' => [
                    ['type' => 'heading', 'props' => ['text' => 'AbhyasOS', 'level' => 1]],
                    ['type' => 'notice', 'props' => ['message' => 'Welcome to AbhyasOS Admin']],
                ],
            ];
        }

        // Sub-phase 4.4: ETag + Cache-Control for relatively static builder layout (< 300 ms p95).
        Http::cachedJson([
            'ok' => true,
            'builder' => [
                'version' => '1.0.0',
                'source' => isset($map['builder_layout']) ? 'settings' : 'default',
                'layout' => $layout,
            ],
        ], 300);
    }

    /**
     * GET /api/v1/builder/schema — return the versioned builder layout schema
     * descriptor so clients can validate locally (server remains authoritative).
     */
    public function builderSchema(): never
    {
        RoleMiddleware::requireCan('settings.read');
        Http::cachedJson(['ok' => true, 'schema' => BuilderSchema::descriptor()], 300);
    }

    /**
     * POST|PUT /api/v1/builder — persist page builder layout JSON to site_settings.
     * Body: { layout: array, version?: string, page?: string }
     * Sub-phase 5.3: validates the layout against BuilderSchema before persisting.
     * On invalid → 422 with {ok:false, error, details:[{path, message}]}.
     * On valid → sanitize, save, record builder.layout_save audit entry.
     */
    public function builder_save(): never
    {
        $actor = RoleMiddleware::requireCan('settings.read');
        $pdo = Database::pdo();
        $body = Http::jsonBody();
        $layout = $body['layout'] ?? null;
        if (!is_array($layout)) {
            Http::error('Invalid or missing "layout" array in request body.', 422);
        }
        $version = is_string($body['version'] ?? null) && $body['version'] !== '' ? $body['version'] : BuilderSchema::CURRENT_VERSION;
        $page = is_string($body['page'] ?? null) && $body['page'] !== '' ? $body['page'] : 'home';

        // Normalize version/page into the layout before validation/migration.
        $layout['version'] = $version;
        $layout['page'] = $page;

        // Migration: upgrade older supported versions to the current schema.
        $migration = BuilderSchema::migrate($layout);
        if ($migration['migrated'] === false && $version !== BuilderSchema::CURRENT_VERSION) {
            // Unsupported / non-migratable version → 422.
            Http::error('Unsupported builder layout version: ' . self::esc((string) $version) . '. Supported: ' . implode(', ', BuilderSchema::SUPPORTED_VERSIONS) . '.', 422, [
                ['path' => 'version', 'message' => 'Unsupported builder layout version: ' . self::esc((string) $version) . '. Supported: ' . implode(', ', BuilderSchema::SUPPORTED_VERSIONS) . '.'],
            ]);
        }
        $layout = $migration['layout'];

        // Server-side validation against the schema.
        $validation = BuilderSchema::validate($layout);
        if (!$validation['valid']) {
            Http::error('Invalid builder layout.', 422, array_values($validation['details']));
        }

        // Safe sanitization: clean HTML/URL props defensively before persistence.
        $layout = BuilderSchema::sanitize($layout);

        $payload = ['version' => $layout['version'], 'page' => $layout['page'], 'widgets' => array_values($layout['widgets'] ?? [])];
        $json = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        if ($json === false) {
            Http::error('Failed to serialize layout.', 500);
        }
        $this->upsertSiteSetting($pdo, 'builder_layout', $json);

        $auditDetails = [
            'version' => $payload['version'],
            'page' => $payload['page'],
            'widgets' => count($payload['widgets']),
        ];
        if ($migration['migrated'] === true && $migration['migrationNotes'] !== []) {
            $auditDetails['migrated'] = true;
            $auditDetails['migrationNotes'] = $migration['migrationNotes'];
        }

        AuditLogger::record($actor, 'builder.layout_save', 'settings', 'builder_layout', $auditDetails, null, 'page builder layout saved');

        Http::json([
            'ok' => true,
            'builder' => [
                'version' => $payload['version'],
                'source' => 'settings',
                'layout' => $payload,
                'migrated' => $migration['migrated'],
                'migrationNotes' => $migration['migrationNotes'],
            ],
        ]);
    }

    private static function esc(string $s): string
    {
        return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }

    /**
     * @return array{0: int, 1: int}
     */
    private function pageLimit(): array
    {
        $page = (int) ($_GET['page'] ?? 1);
        $limit = (int) ($_GET['limit'] ?? self::DEFAULT_LIMIT);
        if ($page < 1) {
            $page = 1;
        }
        if ($limit < 1) {
            $limit = self::DEFAULT_LIMIT;
        }
        if ($limit > self::MAX_LIMIT) {
            $limit = self::MAX_LIMIT;
        }
        return [$page, $limit];
    }

    /**
     * @param array<int, mixed> $items
     * @return array{items: array<int, mixed>, meta: array{page: int, limit: int, total: int, totalPages: int}}
     */
    private function paginate(array $items, int $page, int $limit): array
    {
        $total = count($items);
        $totalPages = (int) ceil($total / max(1, $limit));
        if ($totalPages === 0) {
            $totalPages = 1;
        }
        if ($page > $totalPages) {
            $page = $totalPages;
        }
        $offset = ($page - 1) * $limit;
        return [
            'items' => array_values(array_slice($items, $offset, $limit, true)),
            'meta' => $this->meta($page, $limit, $total),
        ];
    }

    /**
     * @return array{page: int, limit: int, total: int, totalPages: int}
     */
    private function meta(int $page, int $limit, int $total): array
    {
        $totalPages = (int) ceil($total / max(1, $limit));
        if ($totalPages === 0) {
            $totalPages = 1;
        }
        return ['page' => $page, 'limit' => $limit, 'total' => $total, 'totalPages' => $totalPages];
    }

    /**
     * GET /api/v1/theme/presets — get all presets (both light/draft+published).
     * settings.read; returns {ok, presets: array}.
     */
    public function themePresets(): never
    {
        RoleMiddleware::requireCan('settings.read');
        $pdo = Database::pdo();
        $rows = $pdo->query('SELECT setting_key, setting_value FROM site_settings')->fetchAll();
        $map = [];
        foreach ($rows as $r) {
            $map[(string) $r['setting_key']] = (string) $r['setting_value'];
        }

        $presets = [];

        // Load presets from site_settings JSON blob
        if (isset($map['theme_presets'])) {
            $stored = json_decode($map['theme_presets'], true);
            if (is_array($stored)) {
                foreach ($stored as $p) {
                    $presets[] = [
                        'id' => $p['id'] ?? '',
                        'name' => $p['name'] ?? '',
                        'group' => $p['group'] ?? 'light',
                        'version' => $p['version'] ?? ThemePresets::CURRENT_VERSION,
                        'isLight' => $p['isLight'] ?? true,
                        'tokensSnapshot' => $p['tokensSnapshot'] ?? [],
                        'createdAt' => $p['createdAt'] ?? '',
                        'modifiedAt' => $p['modifiedAt'] ?? '',
                    ];
                }
            }
        }

        // Also include bundled default presets
        foreach (ThemePresets::defaultPresets() as $default) {
            $already = false;
            foreach ($presets as $p) {
                if ($p['id'] === $default['id'] && $p['group'] === $default['group']) {
                    $already = true;
                    break;
                }
            }
            if (!$already) {
                $presets[] = [
                    'id' => $default['id'],
                    'name' => $default['name'],
                    'group' => $default['group'],
                    'version' => $default['version'],
                    'isLight' => $default['isLight'],
                    'tokensSnapshot' => $default['tokensSnapshot'],
                    'createdAt' => $default['createdAt'],
                    'modifiedAt' => $default['modifiedAt'],
                ];
            }
        }

        Http::json(['ok' => true, 'presets' => $presets]);
    }

    /**
     * GET /api/v1/theme/presets/schema — return presets descriptor.
     * Returns version, supported preset groups, preset types + their allowed token groups.
     */
    public function themePresetsSchema(): never
    {
        RoleMiddleware::requireCan('settings.read');
        Http::json(['ok' => true, 'schema' => ThemePresets::descriptor()]);
    }

    /**
     * POST|PUT /api/v1/theme/presets — save a preset.
     * Body: { preset: {...} }; validate/sanitize/migrate; persist; audit theme.presets_save.
     * Returns {ok, preset}.
     */
    public function themePresetsSave(): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        $pdo = Database::pdo();
        $body = Http::jsonBody();
        $preset = $body['preset'] ?? null;
        if (!is_array($preset)) {
            Http::error('Invalid or missing "preset" object in request body.', 422);
        }

        // Validate
        $validation = ThemePresets::validate($preset);
        if (!$validation['valid']) {
            Http::error('Invalid preset.', 422, array_values($validation['details']));
        }

        // Sanitize
        $sanitized = ThemePresets::sanitize($preset);

        // Migrate
        $migration = ThemePresets::migrate($sanitized);
        if ($migration['migrated'] === false && $sanitized['version'] !== ThemePresets::CURRENT_VERSION) {
            Http::error('Unsupported preset version: ' . self::esc((string) $sanitized['version']) . '. Supported: ' . implode(', ', ThemePresets::SUPPORTED_VERSIONS) . '.', 422, [
                ['path' => 'version', 'message' => 'Unsupported preset version: ' . self::esc((string) $sanitized['version']) . '. Supported: ' . implode(', ', ThemePresets::SUPPORTED_VERSIONS) . '.'],
            ]);
        }
        $preset = $migration['preset'] ?? $sanitized;

        $json = json_encode($preset, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        if ($json === false) {
            Http::error('Failed to serialize preset.', 500);
        }

        // Persist to site_settings as a JSON blob (theme_presets key)
        $this->upsertSiteSetting($pdo, 'theme_presets', $json);

        $auditDetails = [
            'id' => $preset['id'] ?? '',
            'name' => $preset['name'] ?? '',
            'version' => $preset['version'],
            'groups' => count($preset['tokensSnapshot'] ?? []),
        ];
        if ($migration['migrated'] === true && $migration['migrationNotes'] !== []) {
            $auditDetails['migrated'] = true;
            $auditDetails['migrationNotes'] = $migration['migrationNotes'];
        }
        AuditLogger::record($actor, 'theme.presets_save', 'settings', 'theme_presets', $auditDetails, null, 'preset saved: ' . self::esc($preset['id'] ?? 'unknown'));

        Http::json([
            'ok' => true,
            'preset' => $preset,
            'migrated' => $migration['migrated'],
            'migrationNotes' => $migration['migrationNotes'],
        ]);
    }

    /**
     * POST|PUT /api/v1/theme/presets/publish — publish a preset's tokens.
     * Body: { presetId }; that preset's tokens → published theme_tokens (for light/dark as appropriate),
     * clear presets draft, audit theme.presets_publish; 409 if preset not found or has no tokens.
     */
    public function themePresetsPublish(): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        $pdo = Database::pdo();
        $body = Http::jsonBody();
        $presetId = $body['presetId'] ?? null;
        if (!is_string($presetId) || $presetId === '') {
            Http::error('Preset id is required.', 422, [
                ['path' => 'presetId', 'message' => 'Preset id is required.'],
            ]);
        }

        // Load all settings to find the preset
        $rows = $pdo->query('SELECT setting_key, setting_value FROM site_settings')->fetchAll();
        $map = [];
        foreach ($rows as $r) {
            $map[(string) $r['setting_key']] = (string) $r['setting_value'];
        }

        // Check if preset exists in stored presets
        $preset = null;
        if (isset($map['theme_presets'])) {
            $stored = json_decode($map['theme_presets'], true);
            if (is_array($stored)) {
                foreach ($stored as $p) {
                    if ($p['id'] === $presetId) {
                        $preset = $p;
                        break;
                    }
                }
            }
        }

        // If not found in stored, check bundled defaults
        if ($preset === null) {
            foreach (ThemePresets::defaultPresets() as $default) {
                if ($default['id'] === $presetId) {
                    $preset = $default;
                    break;
                }
            }
        }

        if ($preset === null) {
            Http::error('Preset not found.', 409, [
                ['path' => 'presetId', 'message' => 'Preset not found.'],
            ]);
        }

        // Check that tokensSnapshot is present and non-empty
        $tokensSnapshot = $preset['tokensSnapshot'] ?? [];
        if (!is_array($tokensSnapshot) || $tokensSnapshot === []) {
            Http::error('Preset has no tokens.', 409, [
                ['path' => 'presetId', 'message' => 'Preset has no tokens to publish.'],
            ]);
        }

        // Determine light/dark based on the preset's group
        $isLight = $preset['isLight'] ?? true;

        // Merge preset tokens with appropriate defaults
        $baseTokens = ThemeTokens::defaults($isLight ? 'light' : 'dark');
        $merged = $baseTokens;
        $mergedGroups = is_array($merged['groups'] ?? null) ? $merged['groups'] : [];
        $presetTokens = is_array($tokensSnapshot['groups'] ?? null) ? $tokensSnapshot['groups'] : [];
        foreach ($presetTokens as $groupKey => $groupValues) {
            if (!is_array($groupValues)) continue;
            foreach ($groupValues as $tokenKey => $value) {
                $mergedGroups[$groupKey][$tokenKey] = $value;
            }
        }
        $merged['groups'] = $mergedGroups;

        // Validate merged tokens
        $validation = ThemeTokens::validate($merged);
        if (!$validation['valid']) {
            Http::error('Invalid design tokens from preset.', 422, array_values($validation['details']));
        }

        // Sanitize merged tokens
        $merged = ThemeTokens::sanitize($merged);

        $json = json_encode($merged, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        if ($json === false) {
            Http::error('Failed to serialize tokens.', 500);
        }

        // Write to theme_tokens (published)
        $this->upsertSiteSetting($pdo, 'theme_tokens', $json);

        // Clear any existing draft
        $pdo->prepare('DELETE FROM site_settings WHERE setting_key = :k')->execute([':k' => 'theme_tokens_draft']);

        $auditDetails = [
            'presetId' => $presetId,
            'isLight' => $isLight,
            'version' => $merged['version'],
            'groups' => count($merged['groups'] ?? []),
        ];
        AuditLogger::record($actor, 'theme.presets_publish', 'settings', 'theme_tokens', $auditDetails, null, 'preset published: ' . self::esc($presetId));

        Http::json([
            'ok' => true,
            'presetId' => $presetId,
            'published' => true,
        ]);
    }

    /**
     * POST|PUT /api/v1/theme/presets/import — import a preset from JSON.
     * Body: { json } (preset JSON, possibly from another install); validate/sanitize/migrate; persist; audit theme.presets_import; return {ok, preset}.
     */
    public function themePresetsImport(): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        $pdo = Database::pdo();
        $body = Http::jsonBody();
        $json = $body['json'] ?? null;
        if (!is_string($json)) {
            Http::error('Invalid or missing "json" body.', 422);
        }

        // Decode the JSON
        $preset = json_decode($json, true);
        if (!is_array($preset)) {
            Http::error('Invalid preset JSON.', 422, [
                ['path' => 'json', 'message' => 'Preset JSON is not a valid object.'],
            ]);
        }

        // Validate against schema
        $validation = ThemePresets::validate($preset);
        if (!$validation['valid']) {
            Http::error('Invalid preset.', 422, array_values($validation['details']));
        }

        // Sanitize
        $sanitized = ThemePresets::sanitize($preset);

        // Migrate
        $migration = ThemePresets::migrate($sanitized);
        if ($migration['migrated'] === false && $sanitized['version'] !== ThemePresets::CURRENT_VERSION) {
            Http::error('Unsupported preset version: ' . self::esc((string) $sanitized['version']) . '. Supported: ' . implode(', ', ThemePresets::SUPPORTED_VERSIONS) . '.', 422, [
                ['path' => 'version', 'message' => 'Unsupported preset version: ' . self::esc((string) $sanitized['version']) . '. Supported: ' . implode(', ', ThemePresets::SUPPORTED_VERSIONS) . '.'],
            ]);
        }
        $preset = $migration['preset'] ?? $sanitized;

        $jsonOut = json_encode($preset, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        if ($jsonOut === false) {
            Http::error('Failed to serialize preset.', 500);
        }

        // Persist: add or update in the theme_presets blob
        $rows = $pdo->query('SELECT setting_key, setting_value FROM site_settings')->fetchAll();
        $map = [];
        foreach ($rows as $r) {
            $map[(string) $r['setting_key']] = (string) $r['setting_value'];
        }

        $existing = [];
        if (isset($map['theme_presets'])) {
            $existing = json_decode($map['theme_presets'], true);
            if (!is_array($existing)) {
                $existing = [];
            }
        }

        // Replace or add the preset (by id)
        $found = false;
        foreach ($existing as $idx => $p) {
            if ($p['id'] === $preset['id']) {
                $existing[$idx] = $preset;
                $found = true;
                break;
            }
        }
        if (!$found) {
            $existing[] = $preset;
        }

        $newBlob = json_encode($existing, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        if ($newBlob === false) {
            Http::error('Failed to serialize presets blob.', 500);
        }

        $this->upsertSiteSetting($pdo, 'theme_presets', $newBlob);

        $auditDetails = [
            'importedId' => $preset['id'] ?? '',
            'source' => 'import',
            'version' => $preset['version'],
        ];
        AuditLogger::record($actor, 'theme.presets_import', 'settings', 'theme_presets', $auditDetails, null, 'preset imported: ' . self::esc($preset['id'] ?? 'unknown'));

        Http::json([
            'ok' => true,
            'preset' => $preset,
        ]);
    }

    /**
     * POST|PUT /api/v1/theme/presets/export — export a preset JSON for download.
     * Body: { presetId }; returns the preset JSON; audit theme.presets_export.
     */
    public function themePresetsExport(): never
    {
        $actor = RoleMiddleware::requireCan('settings.read');
        $pdo = Database::pdo();
        $body = Http::jsonBody();
        $presetId = $body['presetId'] ?? null;
        if (!is_string($presetId) || $presetId === '') {
            Http::error('Preset id is required.', 422, [
                ['path' => 'presetId', 'message' => 'Preset id is required.'],
            ]);
        }

        // Load all settings to find the preset
        $rows = $pdo->query('SELECT setting_key, setting_value FROM site_settings')->fetchAll();
        $map = [];
        foreach ($rows as $r) {
            $map[(string) $r['setting_key']] = (string) $r['setting_value'];
        }

        // Check if preset exists in stored presets
        $preset = null;
        if (isset($map['theme_presets'])) {
            $stored = json_decode($map['theme_presets'], true);
            if (is_array($stored)) {
                foreach ($stored as $p) {
                    if ($p['id'] === $presetId) {
                        $preset = $p;
                        break;
                    }
                }
            }
        }

        // If not found in stored, check bundled defaults
        if ($preset === null) {
            foreach (ThemePresets::defaultPresets() as $default) {
                if ($default['id'] === $presetId) {
                    $preset = $default;
                    break;
                }
            }
        }

        if ($preset === null) {
            Http::error('Preset not found.', 404, [
                ['path' => 'presetId', 'message' => 'Preset not found.'],
            ]);
        }

        $json = json_encode($preset, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        if ($json === false) {
            Http::error('Failed to serialize preset.', 500);
        }

        // Set headers for file download
        header('Content-Type: application/json');
        header('Content-Disposition: attachment; filename="preset-' . $presetId . '.json"');
        header('Cache-Control: max-age=0, must-revalidate');
        header('Content-Length: ' . strlen($json));

        echo $json;
        exit;
    }

    /**
     * GET /api/v1/theme/tokens/schema
     */
    public function themeTokensSchema(): never
    {
        RoleMiddleware::requireCan('settings.read');
        Http::json(['ok' => true, 'schema' => ThemeTokens::descriptor()]);
    }

    /**
     * GET /api/v1/theme/tokens — returns draft if present else published else defaults.
     *
     * Phase 6.7: ?published=1 skips the draft and returns the published
     * theme_tokens only (falling back to the bundled defaults when nothing is
     * published) — the same source the portal emits in views/layout.php and
     * the builder preview applies to its canvas.
     */
    public function themeTokens(): never
    {
        RoleMiddleware::requireCan('settings.read');
        $publishedOnly = isset($_GET['published']) && (string) $_GET['published'] !== '0';
        $pdo = Database::pdo();
        $map = $this->readSiteSettingsMap($pdo, ['theme_tokens_draft', 'theme_tokens']);
        $hasDraft = !$publishedOnly && isset($map['theme_tokens_draft']);
        $source = $hasDraft ? 'draft' : (isset($map['theme_tokens']) ? 'published' : 'defaults');
        $raw = $hasDraft ? $map['theme_tokens_draft'] : ($map['theme_tokens'] ?? '');
        $decoded = $raw !== '' ? json_decode($raw, true) : null;
        $tokens = is_array($decoded) ? ThemeTokens::sanitize($decoded) : ThemeTokens::defaults('light');

        Http::json([
            'ok' => true,
            'source' => $source,
            'version' => $tokens['version'] ?? ThemeTokens::CURRENT_VERSION,
            'groups' => $tokens['groups'] ?? [],
            'tokens' => $this->flattenTokens($tokens),
        ]);
    }

    /**
     * GET /api/v1/theme/tokens/draft
     */
    public function themeTokensDraft(): never
    {
        RoleMiddleware::requireCan('settings.read');
        $pdo = Database::pdo();
        $map = $this->readSiteSettingsMap($pdo, ['theme_tokens_draft']);
        Http::json([
            'ok' => true,
            'source' => isset($map['theme_tokens_draft']) ? 'draft' : 'published',
        ]);
    }

    /**
     * POST|PUT /api/v1/theme/tokens — validates and saves draft tokens.
     */
    public function themeTokensSave(): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        $pdo = Database::pdo();
        $body = Http::jsonBody();
        $validation = ThemeTokens::validate($body);
        if (!$validation['valid']) {
            Http::error('Invalid design tokens.', 422, array_values($validation['details']));
        }
        $clean = ThemeTokens::sanitize($body);
        $json = json_encode($clean, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        if ($json === false) {
            Http::error('Failed to serialize tokens.', 500);
        }
        $this->upsertSiteSetting($pdo, 'theme_tokens_draft', $json);
        AuditLogger::record($actor, 'theme.tokens_save', 'settings', 'theme_tokens_draft', [
            'version' => $clean['version'] ?? ThemeTokens::CURRENT_VERSION,
        ], null, 'draft saved');

        Http::json([
            'ok' => true,
            'source' => 'draft',
            'version' => $clean['version'] ?? ThemeTokens::CURRENT_VERSION,
            'groups' => $clean['groups'] ?? [],
        ]);
    }

    /**
     * POST|PUT /api/v1/theme/tokens/publish — publish theme tokens.
     * Creates a revision before overwriting theme_tokens, then publishes.
     * Phase 6.6: also promotes a pending custom CSS draft (theme_custom_css_draft)
     * to the published theme_custom_css, revisioning the previous CSS first.
     * Body empty; audit theme.presets_publish (+ theme.css_publish when a CSS
     * draft was promoted).
     */
    public function themeTokensPublish(): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        $pdo = Database::pdo();

        // Step 1: Create a revision before overwriting theme_tokens
        $map = $this->readSiteSettingsMap($pdo, ['theme_tokens']);
        $currentTokens = [];
        if (isset($map['theme_tokens'])) {
            $stored = json_decode($map['theme_tokens'], true);
            if (is_array($stored)) {
                $currentTokens = $stored;
            }
        }
        // Create revision from current tokens
        if (!empty($currentTokens)) {
            ThemeTokens::createRevision($currentTokens);
        }

        // Step 2: Continue with normal publish flow
        $map = $this->readSiteSettingsMap($pdo, ['theme_tokens_draft', 'theme_tokens']);
        $raw = $map['theme_tokens_draft'] ?? $map['theme_tokens'] ?? '';
        if ($raw !== '') {
            $decoded = json_decode($raw, true);
            if (is_array($decoded)) {
                $clean = ThemeTokens::sanitize($decoded);
                $json = json_encode($clean, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
                if ($json !== false) {
                    $this->upsertSiteSetting($pdo, 'theme_tokens', $json);
                }
            }
        }
        $pdo->prepare('DELETE FROM site_settings WHERE setting_key = :k')->execute([':k' => 'theme_tokens_draft']);

        // Phase 6.6: promote a pending custom CSS draft alongside the tokens.
        // The CSS draft (theme_custom_css_draft) becomes the published
        // theme_custom_css; the previously published CSS is revisioned first.
        $cssPromoted = $this->promoteCustomCssDraft($pdo, $actor);

        // Audit the publish action (now includes revision creation)
        $auditDetails = [];
        if (!empty($currentTokens)) {
            $auditDetails['revisionCreated'] = true;
        }
        if ($cssPromoted) {
            $auditDetails['customCssPublished'] = true;
        }
        AuditLogger::record($actor, 'theme.presets_publish', 'settings', 'theme_tokens', $auditDetails, null, 'published with revision');
        Http::json(['ok' => true, 'published' => true, 'customCssPublished' => $cssPromoted]);
    }

    /**
     * Promote the custom CSS draft (theme_custom_css_draft) to the published
     * theme_custom_css, revisioning the previous published CSS first.
     *
     * Shared by POST /api/v1/theme/css/publish and the theme tokens publish
     * flow. Returns true when a draft was promoted, false when there was
     * nothing to promote.
     */
    private function promoteCustomCssDraft(PDO $pdo, array $actor): bool
    {
        $map = $this->readSiteSettingsMap($pdo, [ThemeCss::getCssDraftStorageKey(), ThemeCss::getCssStorageKey()]);
        $draft = $map[ThemeCss::getCssDraftStorageKey()] ?? null;
        if ($draft === null) {
            return false;
        }

        // Revision the current published CSS before overwriting it.
        $currentCss = $map[ThemeCss::getCssStorageKey()] ?? '';
        if ($currentCss !== '') {
            ThemeCss::createRevision($currentCss);
        }

        // Re-validate + sanitize the draft defensively before promoting.
        $validation = ThemeCss::validateCss($draft);
        if (!$validation['valid']) {
            // Drop an unsafe draft rather than promoting it.
            $pdo->prepare('DELETE FROM site_settings WHERE setting_key = :k')->execute([':k' => ThemeCss::getCssDraftStorageKey()]);
            return false;
        }
        try {
            $clean = ThemeCss::sanitizeCss($draft);
        } catch (InvalidArgumentException $e) {
            $pdo->prepare('DELETE FROM site_settings WHERE setting_key = :k')->execute([':k' => ThemeCss::getCssDraftStorageKey()]);
            return false;
        }

        $this->upsertSiteSetting($pdo, ThemeCss::getCssStorageKey(), $clean);
        $pdo->prepare('DELETE FROM site_settings WHERE setting_key = :k')->execute([':k' => ThemeCss::getCssDraftStorageKey()]);

        AuditLogger::record($actor, 'theme.css_publish', 'settings', ThemeCss::getCssStorageKey(), [
            'sizeBytes' => strlen($clean),
        ], null, 'custom CSS published');

        return true;
    }

    /**
     * POST|PUT /api/v1/theme/tokens/reset-draft
     */
    public function themeTokensResetDraft(): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        $pdo = Database::pdo();
        $pdo->prepare('DELETE FROM site_settings WHERE setting_key = :k')->execute([':k' => 'theme_tokens_draft']);
        AuditLogger::record($actor, 'theme.tokens_reset_draft', 'settings', 'theme_tokens_draft', [], null, 'draft reset');
        Http::json(['ok' => true, 'reset' => true]);
    }

    /**
     * GET /api/v1/theme/tokens/revisions — listing saved theme token revisions.
     * settings.read; returns {ok, revisions: [...]}}.
     */
    public function themeTokenRevisions(): never
    {
        RoleMiddleware::requireCan('settings.read');
        $pdo = Database::pdo();
        $revisions = ThemeTokens::getRevisions();
        Http::json(['ok' => true, 'revisions' => $revisions]);
    }

    /**
     * POST|PUT /api/v1/theme/tokens/restore-revision — restore a theme token revision.
     * settings.save; body { index }; restores tokens from revision index → set as new draft;
     * audit theme.tokens_restore_revision; returns {ok, tokens}.
     */
    public function themeTokenRestoreRevision(): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        $pdo = Database::pdo();
        $body = Http::jsonBody();
        $index = $body['index'] ?? null;
        if (!is_numeric($index)) {
            Http::error('Revision index is required and must be a number.', 422, [
                ['path' => 'index', 'message' => 'Revision index is required and must be a number.'],
            ]);
        }

        // Get the revision tokens
        $tokens = ThemeTokens::restoreRevision((int) $index);

        // Set as draft (write to theme_tokens_draft)
        $json = json_encode($tokens, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        if ($json === false) {
            Http::error('Failed to serialize tokens.', 500);
        }
        $this->upsertSiteSetting($pdo, 'theme_tokens_draft', $json);

        // Audit the restore action
        $auditDetails = [
            'index' => (int) $index,
            'version' => $tokens['version'] ?? '1.0.0',
            'groups' => count($tokens['groups'] ?? []),
        ];
        AuditLogger::record($actor, 'theme.tokens_restore_revision', 'settings', 'theme_tokens_draft', $auditDetails, null, 'theme token revision restored: index ' . (int) $index);

        Http::json(['ok' => true, 'tokens' => $tokens]);
    }

    /**
     * GET /api/v1/theme/css — custom CSS (Phase 6.6, safe customization).
     * settings.read; returns the draft when one exists, else the published
     * theme_custom_css (empty string when neither exists).
     * Returns {ok, css, source, sizeBytes, maxBytes}.
     *
     * Phase 6.7: ?published=1 skips the draft and returns the published
     * theme_custom_css only (empty string when nothing is published) — the
     * same source the portal emits in views/layout.php and the builder
     * preview applies to its canvas.
     */
    public function themeCss(): never
    {
        RoleMiddleware::requireCan('settings.read');
        $publishedOnly = isset($_GET['published']) && (string) $_GET['published'] !== '0';
        $pdo = Database::pdo();
        $map = $this->readSiteSettingsMap($pdo, [ThemeCss::getCssDraftStorageKey(), ThemeCss::getCssStorageKey()]);
        // A draft row exists once the editor has saved (even an empty string —
        // the Reset flow saves an empty draft), so existence drives the source.
        $hasDraft = !$publishedOnly && isset($map[ThemeCss::getCssDraftStorageKey()]);
        $hasPublished = isset($map[ThemeCss::getCssStorageKey()]) && $map[ThemeCss::getCssStorageKey()] !== '';
        $source = $hasDraft ? 'draft' : ($hasPublished ? 'published' : 'none');
        $css = $hasDraft ? $map[ThemeCss::getCssDraftStorageKey()] : ($map[ThemeCss::getCssStorageKey()] ?? '');

        Http::json([
            'ok' => true,
            'css' => $css,
            'source' => $source,
            'sizeBytes' => strlen($css),
            'maxBytes' => ThemeCss::MAX_CSS_BYTES,
        ]);
    }

    /**
     * GET /api/v1/theme/css/schema — custom CSS constraints descriptor.
     * settings.read; returns {ok, schema} with maxBytes, blocked patterns and
     * allowed at-rules so the web editor can mirror validation locally.
     */
    public function themeCssSchema(): never
    {
        RoleMiddleware::requireCan('settings.read');
        Http::json(['ok' => true, 'schema' => ThemeCss::descriptor()]);
    }

    /**
     * POST|PUT /api/v1/theme/css — save custom CSS as a draft.
     * settings.save; body { css }; validates (422 with {path, code, message}
     * details on invalid/unsafe input), sanitizes, persists to
     * theme_custom_css_draft, audits theme.css_save.
     * Returns {ok, css, sizeBytes, source, maxBytes}.
     */
    public function themeCssSave(): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        $pdo = Database::pdo();
        $body = Http::jsonBody();
        $css = $body['css'] ?? null;
        if (!is_string($css)) {
            Http::error('Invalid or missing "css" string in request body.', 422, [
                ['path' => 'css', 'code' => 'missing', 'message' => 'css must be a string.'],
            ]);
        }

        $validation = ThemeCss::validateCss($css);
        if (!$validation['valid']) {
            Http::error('Invalid custom CSS.', 422, array_values($validation['details']));
        }

        try {
            $clean = ThemeCss::sanitizeCss($css);
        } catch (InvalidArgumentException $e) {
            Http::error('Invalid custom CSS.', 422, [
                ['path' => 'css', 'code' => 'unsafe', 'message' => $e->getMessage()],
            ]);
        }

        $this->upsertSiteSetting($pdo, ThemeCss::getCssDraftStorageKey(), $clean);
        AuditLogger::record($actor, 'theme.css_save', 'settings', ThemeCss::getCssDraftStorageKey(), [
            'sizeBytes' => strlen($clean),
        ], null, 'custom CSS draft saved');

        Http::json([
            'ok' => true,
            'css' => $clean,
            'sizeBytes' => strlen($clean),
            'source' => 'draft',
            'maxBytes' => ThemeCss::MAX_CSS_BYTES,
        ]);
    }

    /**
     * POST|PUT /api/v1/theme/css/publish — promote the custom CSS draft to the
     * published theme_custom_css (previous published CSS is revisioned).
     * settings.save; body { }; audits theme.css_publish (via
     * promoteCustomCssDraft); returns {ok, published, css, sizeBytes}.
     */
    public function themeCssPublish(): never
    {
        $actor = RoleMiddleware::requireCan('settings.save');
        $pdo = Database::pdo();

        $promoted = $this->promoteCustomCssDraft($pdo, $actor);
        if (!$promoted) {
            Http::error('No custom CSS draft to publish.', 409, [
                ['path' => 'css', 'code' => 'no_draft', 'message' => 'No custom CSS draft to publish.'],
            ]);
        }

        $map = $this->readSiteSettingsMap($pdo, [ThemeCss::getCssStorageKey()]);
        $css = $map[ThemeCss::getCssStorageKey()] ?? '';
        Http::json([
            'ok' => true,
            'published' => true,
            'css' => $css,
            'sizeBytes' => strlen($css),
        ]);
    }

    /**
     * Upserts a site_settings row across MySQL (NOW()) and SQLite (datetime('now')).
     */
    private function upsertSiteSetting(PDO $pdo, string $key, string $value): void
    {
        $driver = Database::driver();
        $nowExpr = $driver === 'mysql' ? 'NOW()' : "datetime('now')";
        $stmt = $pdo->prepare("UPDATE site_settings SET setting_value = :v, updated_at = {$nowExpr} WHERE setting_key = :k");
        $stmt->execute([':k' => $key, ':v' => $value]);
        if ($stmt->rowCount() === 0) {
            $sql = $driver === 'mysql'
                ? 'INSERT INTO site_settings (setting_key, setting_value) VALUES (:k, :v)'
                : 'INSERT OR IGNORE INTO site_settings (setting_key, setting_value) VALUES (:k, :v)';
            $ins = $pdo->prepare($sql);
            $ins->execute([':k' => $key, ':v' => $value]);
        }
    }

    /**
     * @param array<int, string> $keys
     * @return array<string, string>
     */
    private function readSiteSettingsMap(PDO $pdo, array $keys): array
    {
        if ($keys === []) {
            return [];
        }
        $placeholders = implode(', ', array_fill(0, count($keys), '?'));
        $stmt = $pdo->prepare("SELECT setting_key, setting_value FROM site_settings WHERE setting_key IN ({$placeholders})");
        $stmt->execute($keys);
        $out = [];
        foreach ($stmt->fetchAll() as $row) {
            $k = (string) ($row['setting_key'] ?? '');
            if ($k !== '') {
                $out[$k] = (string) ($row['setting_value'] ?? '');
            }
        }
        return $out;
    }

    /**
     * @param array<string, mixed> $tokens
     * @return array<int, array{group: string, key: string, value: string}>
     */
    private function flattenTokens(array $tokens): array
    {
        $flat = [];
        $groups = is_array($tokens['groups'] ?? null) ? $tokens['groups'] : [];
        foreach ($groups as $groupKey => $groupVals) {
            if (!is_array($groupVals)) {
                continue;
            }
            foreach ($groupVals as $k => $v) {
                $flat[] = [
                    'group' => (string) $groupKey,
                    'key' => (string) $k,
                    'value' => (string) $v,
                ];
            }
        }
        return $flat;
    }
}
