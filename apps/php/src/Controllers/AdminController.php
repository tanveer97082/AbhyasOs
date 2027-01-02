<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Config\Env;
use App\Middleware\RoleMiddleware;
use App\Support\Http;
use App\Support\NotesRepository;
use App\Support\RequestLogger;
use App\Support\SessionService;

/**
 * Core Admin Controller (WordPress-style dashboard metrics, user & helpdesk ops, feeds, reports, audit logs).
 * CMS & Custom Role Builder endpoints live in CmsController and RolesAndSettingsController.
 */
final class AdminController
{
    use AdminUsersTrait;
    use AdminOperationsTrait;
    use AdminContentChecksTrait;
    use AdminContentSearchTrait;
    use AdminContentQaTrait;
    use AdminContentImportTrait;

    private const ALLOWED_FEED_FILES = [
        'notices' => 'bseb_2027_notices.json',
        'jee' => 'jee_official_feed.json',
        'neet' => 'neet_official_feed.json',
        'ebooks' => 'official_ebooks.json',
    ];

    // Sub-phase 4.4: dashboard KPI endpoint runs COUNT queries on every load;
    // cache it briefly (90 s, within the 60-120 s target) so repeated loads
    // skip the DB scans. (< 300 ms p95 target for dashboard.)
    private const OVERVIEW_CACHE_TTL_SECONDS = 90;

    public function __construct(
        private readonly NotesRepository $notes = new NotesRepository()
    ) {
    }

    public function overview(): never
    {
        $actor = RoleMiddleware::requireCan('dashboard.view');
        $role = preg_replace('/[^a-z0-9_-]/i', '', (string) ($actor['role'] ?? 'staff'));

        // Sub-phase 4.4: short-TTL file cache so repeated dashboard loads skip
        // the COUNT queries (dashboard KPI target < 300 ms p95).
        $cached = $this->readOverviewCache($role);
        if ($cached !== null) {
            Http::cachedJson($cached, self::OVERVIEW_CACHE_TTL_SECONDS);
        }

        $pdo = Database::pdo();

        $totalUsers = (int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
        $activeTeachers = (int) $pdo->query("SELECT COUNT(*) FROM users WHERE role = 'mentor' AND is_banned = 0")->fetchColumn();
        $bannedUsers = (int) $pdo->query('SELECT COUNT(*) FROM users WHERE is_banned = 1')->fetchColumn();
        $totalAttempts = (int) $pdo->query("SELECT COUNT(*) FROM quiz_attempts WHERE status = 'submitted'")->fetchColumn();
        $todaySql = Database::driver() === 'mysql'
            ? "SELECT COUNT(*) FROM quiz_attempts WHERE status = 'submitted' AND DATE(submitted_at) = CURDATE()"
            : "SELECT COUNT(*) FROM quiz_attempts WHERE status = 'submitted' AND date(submitted_at) = date('now')";
        $todayAttempts = (int) ($pdo->query($todaySql)->fetchColumn() ?: 0);

        $totalTeams = (int) $pdo->query('SELECT COUNT(*) FROM teams')->fetchColumn();
        $pendingReportsCount = (int) $pdo->query("SELECT COUNT(*) FROM content_reports WHERE status = 'pending'")->fetchColumn();
        $avgAccuracy = (float) ($pdo->query(
            "SELECT COALESCE(AVG(accuracy_pct), 0) FROM quiz_attempts WHERE status = 'submitted'"
        )->fetchColumn() ?: 0);

        $roleRows = $pdo->query('SELECT role, COUNT(*) AS cnt FROM users GROUP BY role')->fetchAll();
        $usersByRole = [];
        foreach ($roleRows as $rr) {
            $rKey = RoleMiddleware::normalizeRole((string) $rr['role']);
            $usersByRole[$rKey] = ($usersByRole[$rKey] ?? 0) + (int) $rr['cnt'];
        }

        $subjects = $this->notes->subjectsIndex();
        $chapterCount = 0;
        foreach ($subjects as $s) {
            if (is_array($s['c'] ?? null)) {
                $chapterCount += count($s['c']);
            }
        }

        $noticesCount = 0;
        try {
            $notices = $this->notes->readSafeJson('bseb_2027_notices.json');
            $noticesCount = is_array($notices) ? count($notices) : 0;
        } catch (\Throwable $e) {
            \App\Support\RequestLogger::log([], true, 'admin.overview.notices: ' . $e->getMessage());
            $noticesCount = 0;
        }

        $teams = $pdo->query(
            'SELECT t.id, t.code, t.name, t.class_id, t.subject_id, t.tier, t.max_members, t.created_at,
                    (SELECT COUNT(*) FROM team_members tm WHERE tm.team_id = t.id) AS member_count
             FROM teams t ORDER BY t.created_at DESC LIMIT 50'
        )->fetchAll();

        $recentActivity = $pdo->query(
            'SELECT action, target_type, target_id, actor_role, created_at
             FROM admin_audit_logs ORDER BY created_at DESC LIMIT 8'
        )->fetchAll();

        $pendingReports = $pdo->query(
            "SELECT id, target_type, subject_id, item_ref, message, created_at
             FROM content_reports WHERE status = 'pending' ORDER BY created_at DESC LIMIT 6"
        )->fetchAll();

        $reportedCommunityCount = 0;
        try {
            $reportedCommunityCount = (int) ($pdo->query(
                'SELECT COUNT(*) FROM community_messages WHERE is_deleted = 0 AND report_count > 0'
            )->fetchColumn() ?: 0);
        } catch (\Throwable $e) {
            \App\Support\RequestLogger::log([], true, 'admin.overview.reportedCommunity: ' . $e->getMessage());
            $reportedCommunityCount = 0;
        }

        // Last 7 days quiz attempts trend (driver-aware SQL)
        $dailyCountsMap = [];
        for ($d = 6; $d >= 0; $d--) {
            $dayKey = date('Y-m-d', strtotime("-{$d} days"));
            $dailyCountsMap[$dayKey] = ['date' => $dayKey, 'label' => date('D', strtotime($dayKey)), 'count' => 0, 'avgAcc' => 0.0];
        }
        try {
            $sinceSql = Database::driver() === 'mysql'
                ? "SELECT DATE(submitted_at) AS d, COUNT(*) AS cnt, COALESCE(AVG(accuracy_pct), 0) AS acc
                   FROM quiz_attempts WHERE status = 'submitted' AND submitted_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
                   GROUP BY DATE(submitted_at)"
                : "SELECT date(submitted_at) AS d, COUNT(*) AS cnt, COALESCE(AVG(accuracy_pct), 0) AS acc
                   FROM quiz_attempts WHERE status = 'submitted' AND date(submitted_at) >= date('now', '-6 days')
                   GROUP BY date(submitted_at)";
            foreach ($pdo->query($sinceSql)->fetchAll() as $row) {
                $dk = (string) ($row['d'] ?? '');
                if (isset($dailyCountsMap[$dk])) {
                    $dailyCountsMap[$dk]['count'] = (int) ($row['cnt'] ?? 0);
                    $dailyCountsMap[$dk]['avgAcc'] = round((float) ($row['acc'] ?? 0), 1);
                }
            }
        } catch (\Throwable $e) {
            // Leave zero-filled trend on error
            \App\Support\RequestLogger::log([], true, $e->getMessage());
        }

        // Live student activity stream (recent quiz attempts + community posts)
        $studentActivity = [];
        try {
            $qRows = $pdo->query(
                "SELECT qa.subject_id, qa.tier, qa.score, qa.max_score, qa.accuracy_pct, qa.submitted_at AS ts, u.name AS user_name
                 FROM quiz_attempts qa LEFT JOIN users u ON u.id = qa.user_id
                 WHERE qa.status = 'submitted'
                 ORDER BY qa.submitted_at DESC LIMIT 6"
            )->fetchAll();
            foreach ($qRows as $qr) {
                $studentActivity[] = [
                    'kind' => 'quiz',
                    'user' => (string) ($qr['user_name'] ?? 'Student'),
                    'summary' => sprintf('%s (%s) · %s/%s (%s%%)', $qr['subject_id'], strtoupper((string) $qr['tier']), $qr['score'], $qr['max_score'], $qr['accuracy_pct']),
                    'ts' => (string) ($qr['ts'] ?? ''),
                ];
            }
        } catch (\Throwable $e) {
            \App\Support\RequestLogger::log([], true, $e->getMessage());
        }
        try {
            $cRows = $pdo->query(
                "SELECT cm.content, cm.created_at AS ts, u.name AS user_name, g.code AS group_code
                 FROM community_messages cm
                 LEFT JOIN users u ON u.id = cm.user_id
                 LEFT JOIN community_groups g ON g.id = cm.group_id
                 WHERE cm.is_deleted = 0
                 ORDER BY cm.created_at DESC LIMIT 6"
            )->fetchAll();
            foreach ($cRows as $cr) {
                $snippet = mb_substr(trim((string) ($cr['content'] ?? '')), 0, 80);
                $studentActivity[] = [
                    'kind' => 'community',
                    'user' => (string) ($cr['user_name'] ?? 'Student'),
                    'summary' => sprintf('[%s] %s', $cr['group_code'] ?? 'ROOM', $snippet),
                    'ts' => (string) ($cr['ts'] ?? ''),
                ];
            }
        } catch (\Throwable $e) {
            \App\Support\RequestLogger::log([], true, $e->getMessage());
        }
        usort($studentActivity, static fn(array $a, array $b): int => strcmp((string) ($b['ts'] ?? ''), (string) ($a['ts'] ?? '')));
        $studentActivity = array_slice($studentActivity, 0, 10);

        $payload = [
            'ok' => true,
            'role' => $actor['role'],
            'capabilities' => RoleMiddleware::capabilitiesFor((string) $actor['role']),
            'permissions' => RoleMiddleware::permissionsFor((string) $actor['role']),
            'can' => RoleMiddleware::canMapFor((string) $actor['role']),
            'metrics' => [
                'users' => $totalUsers,
                'activeTeachers' => $activeTeachers,
                'bannedUsers' => $bannedUsers,
                'usersByRole' => $usersByRole,
                'submittedQuizzes' => $totalAttempts,
                'todayQuizzes' => $todayAttempts,
                'teams' => $totalTeams,
                'pendingReports' => $pendingReportsCount + $reportedCommunityCount,
                'pendingContentReports' => $pendingReportsCount,
                'reportedCommunity' => $reportedCommunityCount,
                'avgAccuracyPct' => round($avgAccuracy, 1),
                'indexedSubjects' => count($subjects),
                'indexedChapters' => $chapterCount,
                'notices' => $noticesCount,
                'dbDriver' => Database::driver(),
            ],
            'charts' => [
                'dailyQuizzes' => array_values($dailyCountsMap),
                'usersByRole' => $usersByRole,
            ],
            'studentActivity' => RoleMiddleware::can($actor, 'dashboard.view') ? $studentActivity : [],
            'teams' => RoleMiddleware::can($actor, 'teams.list') ? $teams : [],
            'recentActivity' => RoleMiddleware::can($actor, 'audit.logs') ? $recentActivity : [],
            'pendingReports' => RoleMiddleware::can($actor, 'reports.list') ? $pendingReports : [],
        ];
        $this->writeOverviewCache($role, $payload);
        Http::cachedJson($payload, self::OVERVIEW_CACHE_TTL_SECONDS);
    }

    /**
     * Reads the short-TTL dashboard overview cache for a role.
     * Returns the cached payload array, or null when missing / stale / unwritable.
     */
    private function readOverviewCache(string $role): ?array
    {
        $path = $this->overviewCachePath($role);
        if ($path === '' || !is_file($path)) {
            return null;
        }
        $raw = @file_get_contents($path);
        if ($raw === false) {
            return null;
        }
        $decoded = json_decode($raw, true);
        if (!is_array($decoded) || !isset($decoded['fetchedAt']) || !is_numeric($decoded['fetchedAt'])) {
            return null;
        }
        $ageMs = (int) time() * 1000 - (int) $decoded['fetchedAt'];
        if ($ageMs > self::OVERVIEW_CACHE_TTL_SECONDS * 1000) {
            return null;
        }
        $data = $decoded['data'] ?? null;
        return is_array($data) ? $data : null;
    }

    private function writeOverviewCache(string $role, array $payload): void
    {
        $path = $this->overviewCachePath($role);
        if ($path === '') {
            return;
        }
        $dir = dirname($path);
        if (!is_dir($dir) && !@mkdir($dir, 0750, true)) {
            return;
        }
        $record = ['data' => $payload, 'fetchedAt' => (int) time() * 1000];
        $json = json_encode($record, JSON_UNESCAPED_UNICODE);
        if ($json !== false) {
            @file_put_contents($path, $json, LOCK_EX);
        }
    }

    private function overviewCachePath(string $role): string
    {
        $dir = Env::baseDir() . '/data/cache';
        if (!is_dir($dir) && !@mkdir($dir, 0750, true) && !is_dir($dir)) {
            return '';
        }
        return $dir . '/admin_overview_' . $role . '.json';
    }

    private function checksPageLimit(): array
    {
        $page = (int) ($_GET['page'] ?? 1);
        $limit = (int) ($_GET['limit'] ?? 50);
        if ($page < 1) {
            $page = 1;
        }
        if ($limit < 1) {
            $limit = 50;
        }
        if ($limit > 200) {
            $limit = 200;
        }
        return [$page, $limit];
    }

    /**
     * @param array<int, array> $items
     * @return array{0: array<int, array>, 1: array{page: int, limit: int, total: int, totalPages: int}}
     */
    private function paginateItems(array $items, int $page, int $limit): array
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
            array_values(array_slice($items, $offset, $limit, true)),
            ['page' => $page, 'limit' => $limit, 'total' => $total, 'totalPages' => $totalPages],
        ];
    }

    // Exam Calendar Management
    public function adminExams(): never
    {
        $actor = RoleMiddleware::requireCan('dashboard.view');
        $pdo = Database::pdo();

        $stmt = $pdo->query("SELECT id, title, title_hi, date, subject, type, classes, created_at, updated_at FROM exams ORDER BY date ASC");
        $exams = [];
        foreach ($stmt as $row) {
            $exams[] = [
                'id' => $row['id'],
                'title' => $row['title'],
                'titleHi' => $row['title_hi'] ?? '',
                'date' => $row['date'],
                'subject' => $row['subject'] ?? '',
                'type' => $row['type'],
                'classes' => json_decode($row['classes'], true) ?? [],
                'createdAt' => $row['created_at'],
                'updatedAt' => $row['updated_at'],
            ];
        }

        Http::json($exams);
    }

    public function adminExamCreate(): never
    {
        $actor = RoleMiddleware::requireCan('exams.manage');
        SessionService::verifyCsrfForMutation();
        $data = Http::jsonDecode();

        $id = trim((string) ($data['id'] ?? ''));
        if ($id === '' || !preg_match('/^[A-Za-z0-9_\-]{3,64}$/', $id)) {
            Http::error('Invalid exam ID. Use 3-64 alphanumeric characters, underscores, or hyphens.', 400);
        }
        $title = trim((string) ($data['title'] ?? ''));
        if ($title === '') {
            Http::error('Exam title is required.', 400);
        }
        $date = trim((string) ($data['date'] ?? ''));
        if ($date !== '' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
            Http::error('Invalid date format. Use YYYY-MM-DD.', 400);
        }

        $allowedTypes = ['board', 'competitive', 'school'];
        $type = trim((string) ($data['type'] ?? ''));
        if (!in_array($type, $allowedTypes)) {
            Http::error('Invalid exam type.', 400);
        }

        // Uniqueness check
        $pdo = Database::pdo();
        $existing = $pdo->prepare('SELECT id FROM exams WHERE id = ? LIMIT 1');
        $existing->execute([$id]);
        if ($existing->fetchColumn() !== false) {
            Http::error('Exam ID already exists.', 409);
        }

        $nowExpr = Database::driver() === 'mysql' ? 'NOW()' : "datetime('now')";
        $stmt = $pdo->prepare(
            "INSERT INTO exams (id, title, title_hi, date, subject, type, classes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, {$nowExpr}, {$nowExpr})"
        );
        $classesJson = json_encode($data['classes'] ?? []);
        $stmt->execute([
            $id,
            $title,
            trim((string) ($data['titleHi'] ?? '')),
            $date,
            trim((string) ($data['subject'] ?? '')),
            $type,
            $classesJson,
        ]);

        Http::json(['success' => true, 'id' => $id]);
    }

    public function adminExamUpdate(): never
    {
        $actor = RoleMiddleware::requireCan('exams.manage');
        SessionService::verifyCsrfForMutation();
        $data = Http::jsonDecode();
        $id = trim((string) ($data['id'] ?? ''));

        if (!$id || !preg_match('/^[A-Za-z0-9_\-]{3,64}$/', $id)) {
            Http::error('Invalid exam ID.', 400);
        }

        $allowedTypes = ['board', 'competitive', 'school'];
        $type = trim((string) ($data['type'] ?? ''));
        if (!in_array($type, $allowedTypes)) {
            Http::error('Invalid exam type.', 400);
        }
        $date = trim((string) ($data['date'] ?? ''));
        if ($date !== '' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
            Http::error('Invalid date format. Use YYYY-MM-DD.', 400);
        }

        $pdo = Database::pdo();
        $nowExpr = Database::driver() === 'mysql' ? 'NOW()' : "datetime('now')";
        $stmt = $pdo->prepare(
            "UPDATE exams SET title = ?, title_hi = ?, date = ?, subject = ?, type = ?, classes = ?, updated_at = {$nowExpr} WHERE id = ?"
        );

        $classesJson = json_encode($data['classes'] ?? []);
        $stmt->execute([
            trim((string) ($data['title'] ?? '')),
            trim((string) ($data['titleHi'] ?? '')),
            $date,
            trim((string) ($data['subject'] ?? '')),
            $type,
            $classesJson,
            $id,
        ]);

        Http::json(['success' => true]);
    }

    public function adminExamDelete(): never
    {
        $actor = RoleMiddleware::requireCan('exams.manage');
        SessionService::verifyCsrfForMutation();
        $data = Http::jsonDecode();
        $id = trim((string) ($data['id'] ?? ''));

        if (!$id || !preg_match('/^[A-Za-z0-9_\-]{3,64}$/', $id)) {
            Http::error('Invalid exam ID.', 400);
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare('DELETE FROM exams WHERE id = ?');
        $stmt->execute([$id]);

        if ($stmt->rowCount() === 0) {
            Http::error('Exam not found.', 404);
        }

        Http::json(['success' => true]);
    }
}
