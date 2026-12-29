<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Config\Env;
use App\Middleware\AuthMiddleware;
use App\Middleware\RateLimitMiddleware;
use App\Middleware\RoleMiddleware;
use App\Support\AuditLogger;
use App\Support\Catalog;
use App\Support\ContentStatus;
use App\Support\Http;
use App\Support\NotesRepository;
use App\Support\UrlValidator;

/**
 * Core Admin Controller (WordPress-style dashboard metrics, user & helpdesk ops, feeds, reports, audit logs).
 * CMS & Custom Role Builder endpoints live in CmsController and RolesAndSettingsController.
 */
final class AdminController
{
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
        } catch (\Throwable) {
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
                'pendingReports' => $pendingReportsCount,
                'avgAccuracyPct' => round($avgAccuracy, 1),
                'indexedSubjects' => count($subjects),
                'indexedChapters' => $chapterCount,
                'notices' => $noticesCount,
                'dbDriver' => Database::driver(),
            ],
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
        if (!is_dir($dir) && !@mkdir($dir, 0777, true)) {
            return;
        }
        $record = ['data' => $payload, 'fetchedAt' => (int) time() * 1000];
        $json = json_encode($record, JSON_UNESCAPED_UNICODE);
        if ($json !== false) {
            @file_put_contents($path, $json);
        }
    }

    private function overviewCachePath(string $role): string
    {
        $dir = Env::baseDir() . '/data/cache';
        if (!is_dir($dir) && !@mkdir($dir, 0777, true) && !is_dir($dir)) {
            return '';
        }
        return $dir . '/admin_overview_' . $role . '.json';
    }

    public function users(): never
    {
        RoleMiddleware::requireCan('users.list');
        $q = trim((string) ($_GET['q'] ?? ''));
        $role = strtolower(trim((string) ($_GET['role'] ?? '')));
        $banned = trim((string) ($_GET['banned'] ?? ''));

        $where = [];
        $params = [];
        if ($q !== '') {
            $where[] = '(name LIKE :q OR email LIKE :q)';
            $params[':q'] = '%' . $q . '%';
        }
        if ($role !== '' && preg_match('/^[a-z0-9_]{2,48}$/', $role) === 1) {
            $where[] = 'role = :role';
            $params[':role'] = $role;
        }
        if ($banned === '0' || $banned === '1') {
            $where[] = 'is_banned = :banned';
            $params[':banned'] = (int) $banned;
        }

        $sql = 'SELECT id, name, email, role, is_banned, ban_reason, student_class, board, medium, created_at FROM users';
        if ($where !== []) {
            $sql .= ' WHERE ' . implode(' AND ', $where);
        }
        $sql .= ' ORDER BY created_at DESC LIMIT 100';

        $stmt = Database::pdo()->prepare($sql);
        $stmt->execute($params);
        $users = $stmt->fetchAll();

        foreach ($users as &$u) {
            $u['role'] = RoleMiddleware::normalizeRole((string) ($u['role'] ?? 'student'));
            $u['is_banned'] = (int) ($u['is_banned'] ?? 0) === 1;
        }
        unset($u);

        Http::json(['ok' => true, 'count' => count($users), 'users' => $users]);
    }

    public function updateUserRole(): never
    {
        $actor = RoleMiddleware::requireCan('users.role_change');
        // Phase 9.1: re-authentication required before changing a user's role.
        RoleMiddleware::requireReauth();
        $body = Http::jsonBody();

        $userId = Http::bodyInt($body, 'userId');
        $newRole = RoleMiddleware::normalizeRole(Http::bodyString($body, 'role'));
        $allRoles = RoleMiddleware::loadRoles();

        if ($userId <= 0 || !isset($allRoles[$newRole])) {
            Http::error('Valid userId and defined role are required.', 422);
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT id, email, role FROM users WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $userId]);
        $target = $stmt->fetch();
        if (!is_array($target)) {
            Http::error('User not found.', 404);
        }

        $oldRole = RoleMiddleware::normalizeRole((string) $target['role']);
        if ($userId === (int) $actor['id'] && $newRole !== 'super_admin') {
            Http::error('You cannot demote your own Super Admin account.', 409);
        }
        if ($oldRole === 'super_admin' && $newRole !== 'super_admin') {
            $cnt = (int) $pdo->query("SELECT COUNT(*) FROM users WHERE role = 'super_admin'")->fetchColumn();
            if ($cnt <= 1) {
                Http::error('Cannot demote the last remaining Super Admin.', 409);
            }
        }

        $upd = $pdo->prepare('UPDATE users SET role = :role WHERE id = :id');
        $upd->execute([':role' => $newRole, ':id' => $userId]);

        // Record a role grant so temporary expiry (Phase 9.2) can be enforced on this role.
        $pdo->prepare(
            'INSERT INTO role_grants (user_id, role_key, granted_by, granted_at, reason)
             VALUES (:uid, :rk, :by, :ga, :reason)'
        )->execute([
            ':uid' => $userId,
            ':rk' => $newRole,
            ':by' => (int) $actor['id'],
            ':ga' => date('Y-m-d H:i:s'),
            ':reason' => "Role changed {$oldRole} -> {$newRole} by user {$actor['id']}",
        ]);

        AuditLogger::record($actor, 'user.role_change', 'user', (string) $userId, ['from' => $oldRole, 'to' => $newRole], $oldRole, $newRole);

        Http::json(['ok' => true, 'userId' => $userId, 'role' => $newRole]);
    }

    public function toggleUserBan(): never
    {
        $actor = RoleMiddleware::requireCan('users.ban');
        // Phase 9.1: re-authentication required before suspending/unbanning an account.
        RoleMiddleware::requireReauth();
        $body = Http::jsonBody();
        $userId = Http::bodyInt($body, 'userId');
        $banned = !empty($body['banned']);
        $reason = substr(trim(Http::bodyString($body, 'reason')), 0, 255);

        if ($userId <= 0 || $userId === (int) $actor['id']) {
            Http::error('Valid target userId required (cannot suspend yourself).', 422);
        }

        $pdo = Database::pdo();
        if ($banned) {
            $sql = Database::driver() === 'mysql'
                ? 'UPDATE users SET is_banned = 1, ban_reason = :reason, banned_at = NOW() WHERE id = :id'
                : "UPDATE users SET is_banned = 1, ban_reason = :reason, banned_at = datetime('now') WHERE id = :id";
            $stmt = $pdo->prepare($sql);
            $stmt->execute([':reason' => $reason !== '' ? $reason : 'Suspended by administrator.', ':id' => $userId]);
        } else {
            $stmt = $pdo->prepare('UPDATE users SET is_banned = 0, ban_reason = NULL, banned_at = NULL WHERE id = :id');
            $stmt->execute([':id' => $userId]);
        }

        AuditLogger::record($actor, $banned ? 'user.ban' : 'user.unban', 'user', (string) $userId, ['reason' => $reason], $banned ? 'unbanned' : 'banned', $banned ? 'banned' : 'unbanned');
        Http::json(['ok' => true, 'userId' => $userId, 'banned' => $banned]);
    }

    /**
     * POST /api/admin/users/reset-progress (Helpdesk `support` + `super_admin` + `admin`)
     */
    public function resetUserProgress(): never
    {
        $actor = RoleMiddleware::requireCan('users.reset_progress');
        $body = Http::jsonBody();
        $userId = Http::bodyInt($body, 'userId');
        if ($userId <= 0) {
            Http::error('Valid userId required.', 422);
        }
        $pdo = Database::pdo();
        $pdo->prepare('DELETE FROM user_progress WHERE user_id = :uid')->execute([':uid' => $userId]);
        $pdo->prepare('DELETE FROM flashcard_mastery WHERE user_id = :uid')->execute([':uid' => $userId]);
        AuditLogger::record($actor, 'user.reset_progress', 'user', (string) $userId, []);
        Http::json(['ok' => true, 'userId' => $userId]);
    }

    /**
     * POST /api/admin/users/reset-password (Helpdesk `manage_users` — never logs plaintext password)
     */
    public function resetUserPassword(): never
    {
        $actor = RoleMiddleware::requireCan('users.reset_password');
        $body = Http::jsonBody();
        $userId = Http::bodyInt($body, 'userId');
        $newPassword = Http::bodyString($body, 'newPassword');
        if ($userId <= 0 || strlen($newPassword) < 8 || strlen($newPassword) > 128) {
            Http::error('Provide userId and a new password (8-128 chars).', 422);
        }
        $hash = password_hash($newPassword, PASSWORD_DEFAULT);
        Database::pdo()->prepare('UPDATE users SET password_hash = :hash WHERE id = :id')->execute([':hash' => $hash, ':id' => $userId]);
        AuditLogger::record($actor, 'user.reset_password', 'user', (string) $userId, []);
        Http::json(['ok' => true, 'userId' => $userId]);
    }

    /**
     * POST /api/admin/users
     * Creates a new user account (staff roles require super_admin).
     */
    public function createUser(): never
    {
        $actor = RoleMiddleware::requireCan('users.create');
        $body = Http::jsonBody();

        $name = trim(Http::bodyString($body, 'name'));
        $email = strtolower(trim(Http::bodyString($body, 'email')));
        $password = Http::bodyString($body, 'password');
        $role = RoleMiddleware::normalizeRole(Http::bodyString($body, 'role', 'student'));
        $studentClass = strtolower(trim(Http::bodyString($body, 'studentClass', Http::bodyString($body, 'class', 'class12'))));
        $board = strtolower(trim(Http::bodyString($body, 'board', 'bseb')));
        $medium = strtolower(trim((string) ($body['medium'] ?? 'hi'))) === 'en' ? 'en' : 'hi';

        if (mb_strlen($name) < 2 || mb_strlen($name) > 120) {
            Http::error('Name must be 2-120 characters.', 422);
        }
        if (filter_var($email, FILTER_VALIDATE_EMAIL) === false || strlen($email) > 190) {
            Http::error('Valid email address required.', 422);
        }
        if (strlen($password) < 8 || strlen($password) > 128) {
            Http::error('Password must be 8-128 characters.', 422);
        }

        $allRoles = RoleMiddleware::loadRoles();
        if (!isset($allRoles[$role])) {
            Http::error('Unknown role selected.', 422);
        }
        if ($role !== 'student' && !RoleMiddleware::can($actor, 'users.create_staff')) {
            Http::error('Only Super Admin can create staff accounts.', 403);
        }
        if (!Catalog::isValid($studentClass)) {
            $studentClass = 'class12';
        }
        if (!in_array($board, ['bseb', 'cbse', 'neet', 'jee'], true)) {
            $board = 'bseb';
        }

        $pdo = Database::pdo();
        $exists = $pdo->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
        $exists->execute([':email' => $email]);
        if ($exists->fetchColumn() !== false) {
            Http::error('An account with this email already exists.', 409);
        }

        $hash = password_hash($password, PASSWORD_DEFAULT);
        $stmt = $pdo->prepare(
            'INSERT INTO users (name, email, password_hash, role, student_class, board, medium)
             VALUES (:name, :email, :hash, :role, :class, :board, :medium)'
        );
        $stmt->execute([
            ':name' => $name,
            ':email' => $email,
            ':hash' => $hash,
            ':role' => $role,
            ':class' => $studentClass,
            ':board' => $board,
            ':medium' => $medium,
        ]);
        $userId = (int) $pdo->lastInsertId();
        if (RoleMiddleware::capabilitiesFor($role) !== []) {
            try {
                $pdo->prepare(
                    'INSERT INTO role_grants (user_id, role_key, granted_by, reason) VALUES (:uid, :rk, :gb, :rsn)'
                )->execute([
                    ':uid' => $userId,
                    ':rk' => $role,
                    ':gb' => (int) $actor['id'],
                    ':rsn' => 'Created by admin user management',
                ]);
            } catch (\Throwable) {
                // Non-fatal if role_grants is absent in minimal setups.
            }
        }

        AuditLogger::record($actor, 'user.create', 'user', (string) $userId, ['email' => $email, 'role' => $role]);
        Http::json([
            'ok' => true,
            'user' => [
                'id' => $userId,
                'name' => $name,
                'email' => $email,
                'role' => $role,
                'is_banned' => false,
                'student_class' => $studentClass,
                'board' => $board,
                'medium' => $medium,
            ],
        ], 201);
    }

    public function listChapters(): never
    {
        RoleMiddleware::requireCan('chapters.list');
        $class = trim((string) ($_GET['class'] ?? ''));
        $subject = trim((string) ($_GET['subject'] ?? ''));
        $statusFilter = null;
        if (isset($_GET['status']) && trim((string) $_GET['status']) !== '') {
            $statusFilter = ContentStatus::normalizeStatus($_GET['status']);
            if ($statusFilter === null) {
                Http::error('Invalid status filter. Allowed: ' . implode(', ', ContentStatus::STATUSES) . '.', 422);
            }
        }

        $rows = [];
        if ($subject !== '') {
            $resolved = $this->notes->resolveSubjectId($class !== '' ? $class : 'class12', $subject);
            $entry = $this->notes->findSubjectEntry($resolved);
            if ($entry !== null && is_array($entry['c'] ?? null)) {
                foreach ($entry['c'] as $ch) {
                    if (!is_array($ch)) {
                        continue;
                    }
                    $rel = (string) ($ch['f'] ?? '');
                    $loaded = $this->notes->readSafeJson($rel);
                    $publishStatus = ContentStatus::currentStatus(is_array($loaded) ? $loaded : []);
                    if ($statusFilter !== null && $publishStatus !== $statusFilter) {
                        continue;
                    }
                    $rows[] = [
                        'subjectId' => $resolved,
                        'chapterId' => (int) ($ch['i'] ?? 0),
                        'titleEn' => (string) ($ch['e'] ?? ''),
                        'titleHi' => (string) ($ch['h'] ?? ''),
                        'file' => $rel,
                        'presentOnDisk' => $loaded !== null,
                        'mcqCount' => is_array($loaded['mcqs'] ?? null) ? count($loaded['mcqs']) : 0,
                        'publishStatus' => $publishStatus,
                        'publishAt' => is_array($loaded) && isset($loaded['publishAt']) && is_string($loaded['publishAt']) ? $loaded['publishAt'] : null,
                    ];
                }
            }
        } else {
            foreach (array_slice($this->notes->subjectsIndex(), 0, 30) as $s) {
                $rows[] = [
                    'subjectId' => (string) ($s['i'] ?? ''),
                    'titleEn' => (string) ($s['e'] ?? ''),
                    'chaptersCount' => is_array($s['c'] ?? null) ? count($s['c']) : 0,
                ];
            }
        }
        Http::json(['ok' => true, 'count' => count($rows), 'items' => $rows]);
    }

    /**
     * GET /api/admin/content/checks?subject=&class=&severity=&page=&limit=
     *
     * Runs automated content-quality checks over every chapter JSON in
     * `notes_data` and returns a structured report.
     *
     * Checks: JSON validity/schema, required fields (titleEnglish, titleHindi,
     * fullNotesHtml or overview), broken/missing media URLs (src/href scanned
     * against /uploads/ and known media), duplicate chapter IDs, duplicate MCQ
     * IDs within a chapter, empty/missing EN↔HI translations, and unsupported
     * markup (<script>, on* handlers, javascript:/data: URLs).
     *
     * Gated by `content.checks` (held by edit_chapters / publish_chapters /
     * manage_mcqs holders). Read-only; records an audit entry.
     */
    public function contentChecks(): never
    {
        $actor = RoleMiddleware::requireCan('content.checks');

        $subjectFilter = strtolower(trim((string) ($_GET['subject'] ?? '')));
        $classFilter = strtolower(trim((string) ($_GET['class'] ?? '')));
        $severityFilter = strtolower(trim((string) ($_GET['severity'] ?? '')));
        if ($severityFilter !== '' && !in_array($severityFilter, ['error', 'warning', 'all'], true)) {
            Http::error('Invalid severity filter. Use error, warning, or all.', 422);
        }
        [$page, $limit] = $this->checksPageLimit();

        $uploadDir = realpath(dirname(__DIR__, 2) . '/public/uploads');
        $mediaFiles = [];
        if ($uploadDir !== false && is_dir($uploadDir)) {
            foreach (scandir($uploadDir) ?: [] as $name) {
                if ($name === '.' || $name === '..' || str_starts_with($name, '.')) {
                    continue;
                }
                $full = $uploadDir . DIRECTORY_SEPARATOR . $name;
                if (is_file($full)) {
                    $mediaFiles[] = $name;
                }
            }
        }

        $subjects = $this->notes->subjectsIndex();

        // First pass: collect chapter metadata only (never hold chapter JSON in
        // memory — there are 1000+ chapter files, so each file is loaded and
        // released one at a time in the check pass below).
        $entries = [];
        foreach ($subjects as $subjectEntry) {
            if (!is_array($subjectEntry) || !isset($subjectEntry['c']) || !is_array($subjectEntry['c'])) {
                continue;
            }
            $subjectId = (string) ($subjectEntry['i'] ?? '');
            if ($subjectId === '') {
                continue;
            }
            $resolvedClass = Catalog::classForSubject($subjectId);
            if ($classFilter !== '' && $resolvedClass !== $classFilter) {
                continue;
            }
            if ($subjectFilter !== '' && !str_contains(strtolower($subjectId), $subjectFilter)
                && !str_contains(strtolower((string) ($subjectEntry['e'] ?? '')), $subjectFilter)
                && !str_contains(strtolower((string) ($subjectEntry['h'] ?? '')), $subjectFilter)) {
                continue;
            }
            foreach ($subjectEntry['c'] as $ch) {
                if (!is_array($ch)) {
                    continue;
                }
                $rel = ltrim(str_replace('\\', '/', (string) ($ch['f'] ?? '')), '/');
                if ($rel === '' || !str_ends_with(strtolower($rel), '.json')) {
                    continue;
                }
                $chapterId = (int) ($ch['i'] ?? 0);
                $entries[] = [
                    'file' => $rel,
                    'class' => $resolvedClass,
                    'subject' => $subjectId,
                    'subjectEn' => (string) ($subjectEntry['e'] ?? ''),
                    'subjectHi' => (string) ($subjectEntry['h'] ?? ''),
                    'chapterId' => $chapterId,
                    'titleEn' => (string) ($ch['e'] ?? ''),
                    'titleHi' => (string) ($ch['h'] ?? ''),
                ];
            }
        }
        unset($subjects);

        // Duplicate chapter ID detection across all index entries.
        $idCounts = [];
        foreach ($entries as $e) {
            $cid = $e['chapterId'];
            if ($cid > 0) {
                $idCounts[$cid] = ($idCounts[$cid] ?? 0) + 1;
            }
        }

        // Full scans (no subject/class filter) serve 1000+ chapter files, so the
        // unfiltered report is cached with a file-mtime signature (Phase 4.4
        // "cache repeated dataset scans"); filtered scans hit only the subset.
        $useFullScanCache = $subjectFilter === '' && $classFilter === '';
        $cached = $useFullScanCache ? $this->checksReadCache($entries) : null;

        if ($cached !== null) {
            $summary = $cached['summary'];
            $items = $cached['items'];
        } else {
            $items = [];
            $totalErrors = 0;
            $totalWarnings = 0;
            $passed = 0;
            $failed = 0;
            $checked = 0;

            foreach ($entries as $e) {
                $checked++;
                // Load this chapter JSON alone; release it before the next file.
                $chapter = $this->notes->readSafeJson($e['file']);
                $jsonValid = is_array($chapter);
                $issues = $this->checksCheckChapter($e, $jsonValid, $chapter, $idCounts, $mediaFiles, $uploadDir);
                unset($chapter);

                $chapterErrors = 0;
                foreach ($issues as $issue) {
                    if ($issue['severity'] === 'error') {
                        $chapterErrors++;
                        $totalErrors++;
                    } else {
                        $totalWarnings++;
                    }
                }
                if ($chapterErrors > 0) {
                    $failed++;
                } else {
                    $passed++;
                }

                $items[] = [
                    'file' => $e['file'],
                    'class' => $e['class'],
                    'subject' => $e['subject'],
                    'subjectEn' => $e['subjectEn'],
                    'subjectHi' => $e['subjectHi'],
                    'chapterId' => $e['chapterId'],
                    'titleEn' => $e['titleEn'],
                    'titleHi' => $e['titleHi'],
                    'jsonValid' => $jsonValid,
                    'checks' => $this->checksSummarize($issues),
                    'issues' => array_values($issues),
                ];
            }
            unset($entries, $idCounts);

            $summary = [
                'totalChapters' => count($items),
                'checked' => $checked,
                'passed' => $passed,
                'failed' => $failed,
                'errors' => $totalErrors,
                'warnings' => $totalWarnings,
            ];
            if ($useFullScanCache) {
                $this->checksWriteCache($items, $summary);
            }
        }

        // Severity filter: keep items that have at least one issue matching the
        // filter (applied after the scan/cache so the summary stays complete).
        if ($severityFilter !== '' && $severityFilter !== 'all') {
            $items = array_values(array_filter($items, static function (array $it) use ($severityFilter): bool {
                foreach ($it['issues'] ?? [] as $issue) {
                    if (is_array($issue) && ($issue['severity'] ?? '') === $severityFilter) {
                        return true;
                    }
                }
                return false;
            }));
        }

        usort($items, static fn (array $a, array $b): int => strcmp((string) $a['file'], (string) $b['file']));

        [$paginated, $meta] = $this->paginateItems($items, $page, $limit);

        AuditLogger::record($actor, 'content.checks_run', 'content', 'checks', [
            'subject' => $subjectFilter,
            'class' => $classFilter,
            'severity' => $severityFilter,
            'totalChapters' => (int) ($summary['totalChapters'] ?? count($items)),
            'checked' => (int) ($summary['checked'] ?? count($items)),
            'passed' => (int) ($summary['passed'] ?? 0),
            'failed' => (int) ($summary['failed'] ?? 0),
            'errors' => (int) ($summary['errors'] ?? 0),
            'warnings' => (int) ($summary['warnings'] ?? 0),
        ]);

        Http::json([
            'ok' => true,
            'summary' => $summary,
            'items' => $paginated,
            'meta' => $meta,
            'filters' => [
                'subject' => $subjectFilter,
                'class' => $classFilter,
                'severity' => $severityFilter,
            ],
        ]);
    }

    /**
     * Run every content check against one chapter entry. The chapter JSON is
     * passed in already loaded (null when invalid/missing) so callers can
     * process files one at a time.
     *
     * @return array<int, array{code: string, severity: string, field: string, message: string}>
     */
    private function checksCheckChapter(array $e, bool $jsonValid, ?array $chapter, array $idCounts, array $mediaFiles, ?string $uploadDir): array
    {
        $issues = [];

        // 1. JSON validity.
        if (!$jsonValid || $chapter === null) {
            $issues[] = ['code' => 'json_invalid', 'severity' => 'error', 'field' => 'file', 'message' => 'Chapter JSON is invalid or could not be parsed.'];
            return $issues;
        }

        // 2. Required fields: titleEnglish, titleHindi, fullNotesHtml or overview.
        $titleEn = (string) ($chapter['titleEnglish'] ?? '');
        $titleHi = (string) ($chapter['titleHindi'] ?? '');
        $fullNotesHtml = (string) ($chapter['fullNotesHtml'] ?? '');
        $fullNotesHtmlEn = (string) ($chapter['fullNotesHtmlEn'] ?? '');
        $overview = (string) ($chapter['overview'] ?? '');

        if ($titleEn === '') {
            $issues[] = ['code' => 'missing_required_field', 'severity' => 'warning', 'field' => 'titleEnglish', 'message' => 'Required field "titleEnglish" is missing or empty.'];
        }
        if ($titleHi === '') {
            $issues[] = ['code' => 'missing_required_field', 'severity' => 'warning', 'field' => 'titleHindi', 'message' => 'Required field "titleHindi" is missing or empty.'];
        }
        if ($fullNotesHtml === '' && $overview === '' && $fullNotesHtmlEn === '') {
            $issues[] = ['code' => 'missing_required_field', 'severity' => 'warning', 'field' => 'fullNotesHtml/overview', 'message' => 'At least one of fullNotesHtml, fullNotesHtmlEn, or overview is required.'];
        }

        // 3. Broken / missing media URLs from src/href attributes.
        $htmlFields = [
            'fullNotesHtml' => $fullNotesHtml,
            'fullNotesHtmlEn' => $fullNotesHtmlEn,
            'overview' => $overview,
        ];
        foreach ($htmlFields as $fieldName => $html) {
            if ($html === '') {
                continue;
            }
            $this->checksScanHtml($html, $fieldName, $mediaFiles, $uploadDir, $issues);
        }

        // 4. Duplicate chapter ID across all chapters.
        $cid = $e['chapterId'];
        if ($cid > 0 && isset($idCounts[$cid]) && $idCounts[$cid] > 1) {
            $issues[] = ['code' => 'duplicate_chapter_id', 'severity' => 'error', 'field' => 'id', 'message' => "Chapter id {$cid} is used by " . $idCounts[$cid] . " chapter(s)."];
        }

        // 5. Duplicate MCQ IDs within this chapter.
        $mcqIdCounts = [];
        $mcqs = is_array($chapter['mcqs'] ?? null) ? $chapter['mcqs'] : [];
        foreach ($mcqs as $mcq) {
            if (!is_array($mcq)) {
                continue;
            }
            $mid = (string) ($mcq['id'] ?? '');
            if ($mid === '') {
                continue;
            }
            $mcqIdCounts[$mid] = ($mcqIdCounts[$mid] ?? 0) + 1;
        }
        foreach ($mcqs as $mcq) {
            if (!is_array($mcq)) {
                continue;
            }
            $mid = (string) ($mcq['id'] ?? '');
            if ($mid !== '' && isset($mcqIdCounts[$mid]) && $mcqIdCounts[$mid] > 1) {
                $issues[] = ['code' => 'duplicate_mcq_id', 'severity' => 'warning', 'field' => 'mcqs[].id', 'message' => "MCQ id {$mid} appears more than once in this chapter."];
                break; // one issue per chapter is enough
            }
        }

        // 6. Empty / missing EN<->HI translations.
        if ($titleEn !== '' && $titleHi === '') {
            $issues[] = ['code' => 'empty_translation_hi', 'severity' => 'warning', 'field' => 'titleHindi', 'message' => 'Hindi translation is missing while English title is present.'];
        }
        if ($titleHi !== '' && $titleEn === '') {
            $issues[] = ['code' => 'empty_translation_en', 'severity' => 'warning', 'field' => 'titleEnglish', 'message' => 'English translation is missing while Hindi title is present.'];
        }
        if ($fullNotesHtml !== '' && $fullNotesHtmlEn === '' && $overview === '') {
            $issues[] = ['code' => 'empty_translation_en', 'severity' => 'warning', 'field' => 'fullNotesHtmlEn', 'message' => 'English notes HTML is missing while Hindi notes are present.'];
        }
        if ($fullNotesHtmlEn !== '' && $fullNotesHtml === '' && $overview === '') {
            $issues[] = ['code' => 'empty_translation_hi', 'severity' => 'warning', 'field' => 'fullNotesHtml', 'message' => 'Hindi notes HTML is missing while English notes are present.'];
        }

        return $issues;
    }

    /**
     * Scan one HTML field for src/href URLs and unsafe markup, appending issues.
     */
    private function checksScanHtml(string $html, string $fieldName, array $mediaFiles, ?string $uploadDir, array &$issues): void
    {
        // Unsupported markup: <script> and inline on* event handlers.
        if (preg_match('/<\s*script\b/i', $html) === 1 || preg_match('/<\s*\/\s*script\s*>/i', $html) === 1) {
            $issues[] = ['code' => 'unsupported_markup', 'severity' => 'error', 'field' => $fieldName, 'message' => 'HTML contains a <script> element, which is stripped by the sanitizer.'];
        }
        if (preg_match('/\bon[A-Za-z]+\s*=/i', $html) === 1) {
            $issues[] = ['code' => 'unsupported_markup', 'severity' => 'error', 'field' => $fieldName, 'message' => 'HTML contains inline event handlers (on*), which are stripped by the sanitizer.'];
        }
        if (preg_match('/\b(vbscript|javascript|data):/i', $html) === 1) {
            $issues[] = ['code' => 'unsupported_markup', 'severity' => 'error', 'field' => $fieldName, 'message' => 'HTML contains javascript:, data: or vbscript: URLs, which are unsafe and stripped.'];
        }

        // Broken / missing media URLs: scan src and href attributes.
        $attrCount = preg_match_all('/(?:src|href)\s*=\s*(?:"([^"]*)"|\'([^\']*)\'|([^\s>]+))/i', $html, $matches, PREG_SET_ORDER);
        if (is_int($attrCount) && $attrCount > 0) {
            foreach ($matches as $m) {
                $url = $m[1] !== null ? $m[1] : ($m[2] !== null ? $m[2] : ($m[3] ?? ''));
                $url = trim($url);
                if ($url === '' || $url === '#') {
                    continue;
                }
                $lower = strtolower($url);
                if (str_starts_with($lower, 'javascript:') || str_starts_with($lower, 'data:')
                    || str_starts_with($lower, 'vbscript:') || str_starts_with($url, '//')) {
                    // Already flagged as unsupported markup above when present; avoid double noise here.
                    continue;
                }
                if (str_starts_with($lower, '/uploads/')) {
                    $basename = basename($url);
                    $known = in_array($basename, $mediaFiles, true);
                    $exists = $uploadDir !== false && is_file($uploadDir . DIRECTORY_SEPARATOR . $basename);
                    if (!$known && !$exists) {
                        $issues[] = ['code' => 'broken_media_url', 'severity' => 'warning', 'field' => $fieldName, 'message' => "Media URL {$url} references a file that is not present in public/uploads."];
                    }
                }
            }
        }
    }

    /**
     * Collapse per-check issues into a checks summary map.
     */
    private function checksSummarize(array $issues): array
    {
        $summary = [
            'jsonValid' => true,
            'requiredFields' => true,
            'linksMedia' => true,
            'duplicateIds' => true,
            'translations' => true,
            'markup' => true,
        ];
        foreach ($issues as $issue) {
            switch ($issue['code']) {
                case 'json_invalid':
                    $summary['jsonValid'] = false;
                    break;
                case 'missing_required_field':
                    $summary['requiredFields'] = false;
                    break;
                case 'broken_media_url':
                    $summary['linksMedia'] = false;
                    break;
                case 'duplicate_chapter_id':
                    $summary['duplicateIds'] = false;
                    break;
                case 'duplicate_mcq_id':
                    $summary['duplicateIds'] = false;
                    break;
                case 'empty_translation_en':
                case 'empty_translation_hi':
                    $summary['translations'] = false;
                    break;
                case 'unsupported_markup':
                    $summary['markup'] = false;
                    break;
            }
        }
        return $summary;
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

    /**
     * @param array<int, array<string, mixed>> $entries
     * @return array{summary: array<string, int>, items: array<int, array<string, mixed>>}|null
     */
    private function checksReadCache(array $entries): ?array
    {
        $cacheFile = dirname(__DIR__, 2) . '/data/cache/content_checks.json';
        if (!is_file($cacheFile)) {
            return null;
        }
        $raw = @file_get_contents($cacheFile);
        if (!is_string($raw) || $raw === '') {
            return null;
        }
        $decoded = json_decode($raw, true);
        if (!is_array($decoded) || !is_array($decoded['summary'] ?? null) || !is_array($decoded['items'] ?? null)) {
            return null;
        }
        $sig = $this->checksSignature($entries);
        if (!hash_equals((string) ($decoded['signature'] ?? ''), $sig)) {
            return null;
        }
        return ['summary' => $decoded['summary'], 'items' => $decoded['items']];
    }

    /**
     * @param array<int, array<string, mixed>> $items
     * @param array<string, int> $summary
     */
    private function checksWriteCache(array $items, array $summary): void
    {
        $cacheFile = dirname(__DIR__, 2) . '/data/cache/content_checks.json';
        $dir = dirname($cacheFile);
        if (!is_dir($dir) && !@mkdir($dir, 0755, true) && !is_dir($dir)) {
            return;
        }
        $entries = array_map(static fn (array $it): array => ['file' => (string) ($it['file'] ?? '')], $items);
        $payload = json_encode([
            'signature' => $this->checksSignature($entries),
            'generated_at' => gmdate('c'),
            'summary' => $summary,
            'items' => $items,
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        if (is_string($payload)) {
            @file_put_contents($cacheFile, $payload);
        }
    }

    /**
     * @param array<int, array<string, mixed>> $entries
     */
    private function checksSignature(array $entries): string
    {
        $parts = [(string) count($entries)];
        foreach ($entries as $e) {
            $rel = (string) ($e['file'] ?? '');
            $full = $this->notes->resolveSafeFilePath($rel);
            $mtime = $full !== null ? @filemtime($full) : false;
            $parts[] = $rel . ':' . ($mtime !== false ? (string) $mtime : '0');
        }
        return hash('sha256', implode('|', $parts));
    }

    public function updateChapter(): never
    {
        $body = Http::jsonBody(4 * 1024 * 1024);
        $actor = RoleMiddleware::requireCan(!empty($body['mcqId']) ? 'chapters.tag_mcq' : 'chapters.update');
        // Phase 9.1: re-authentication required before publishing/changing chapter status.
        if (!empty($body['chapter']) && isset($body['chapter']['publishStatus'])) {
            RoleMiddleware::requireReauth();
        }
        $relPath = $this->notes->chapterRelativePath(
            trim(Http::bodyString($body, 'class', 'class12')),
            trim(Http::bodyString($body, 'subject', 'physics')),
            Http::bodyInt($body, 'chapterId')
        );
        if ($relPath === null) {
            Http::error('Unknown chapter mapping.', 404);
        }

        if (!empty($body['mcqId']) && is_string($body['mcqId'])) {
            $chapter = $this->notes->readSafeJson($relPath);
            if ($chapter === null || !is_array($chapter['mcqs'] ?? null)) {
                Http::error('Chapter JSON not present on disk.', 404);
            }
            $mcqId = substr(trim($body['mcqId']), 0, 120);
            if ($mcqId === '') {
                Http::error('Invalid mcqId.', 422);
            }
            $topicId = substr(trim(Http::bodyString($body, 'topicId')), 0, 120);
            $tier = strtolower(trim(Http::bodyString($body, 'tier')));
            $layerMap = ['foundation' => 1, 'board' => 2, 'neet' => 3, 'jee' => 4];
            $levelMap = ['foundation' => 'L1', 'board' => 'L2', 'neet' => 'L3', 'jee' => 'L4'];

            $found = false;
            foreach ($chapter['mcqs'] as &$mcq) {
                if (is_array($mcq) && ($mcq['id'] ?? '') === $mcqId) {
                    if ($topicId !== '') {
                        $mcq['topicId'] = $topicId;
                    }
                    if (isset($layerMap[$tier])) {
                        $mcq['layer'] = $layerMap[$tier];
                        $mcq['level'] = $levelMap[$tier];
                        $mcq['tier'] = $tier;
                    }
                    $found = true;
                    break;
                }
            }
            unset($mcq);
            if (!$found) {
                Http::error('MCQ not found in chapter.', 404);
            }
            $this->notes->writeSafeJson($relPath, $chapter);
            AuditLogger::record($actor, 'content.mcq_tag', 'mcq', $mcqId, ['topicId' => $topicId, 'tier' => $tier]);
            Http::json(['ok' => true, 'file' => $relPath, 'mcqId' => $mcqId]);
        }

        if (is_array($body['chapter'] ?? null)) {
            $payload = $body['chapter'];
            if (strlen((string) json_encode($payload)) > 4 * 1024 * 1024) {
                Http::error('Chapter payload exceeds the allowed size limit.', 413);
            }
            $existingChapter = $this->notes->readSafeJson($relPath) ?? [];
            $fromStatus = ContentStatus::currentStatus($existingChapter);
            $toStatus = $fromStatus;
            $requestedStatus = $payload['publishStatus'] ?? $payload['status'] ?? $body['status'] ?? null;
            if ($requestedStatus !== null) {
                $toStatus = ContentStatus::normalizeStatus($requestedStatus);
                if ($toStatus === null) {
                    Http::error('Invalid status. Allowed: ' . implode(', ', ContentStatus::STATUSES) . '.', 422);
                }
                if ($toStatus !== $fromStatus) {
                    if (!ContentStatus::isValidTransition($fromStatus, $toStatus)) {
                        Http::error("Invalid status transition: {$fromStatus} -> {$toStatus}.", 422);
                    }
                    $requiredAction = ContentStatus::requiredAction($fromStatus, $toStatus);
                    if ($requiredAction !== null && !RoleMiddleware::can($actor, $requiredAction)) {
                        Http::error("Transition {$fromStatus} -> {$toStatus} requires the {$requiredAction} capability.", 403);
                    }
                }
                $rawPublishAtInput = $payload['publishAt'] ?? $body['publishAt'] ?? null;
                if ($toStatus === 'scheduled') {
                    $rawPublishAt = is_string($rawPublishAtInput) && trim($rawPublishAtInput) !== ''
                        ? $rawPublishAtInput
                        : (isset($existingChapter['publishAt']) && is_string($existingChapter['publishAt']) ? $existingChapter['publishAt'] : null);
                    $normalizedPublishAt = $rawPublishAt !== null ? ContentStatus::parsePublishAt($rawPublishAt) : null;
                    if ($normalizedPublishAt === null) {
                        Http::error('Scheduled status requires a valid publishAt.', 422);
                    }
                    if (($toStatus !== $fromStatus || $rawPublishAtInput !== null) && !ContentStatus::isFuturePublishAt($normalizedPublishAt)) {
                        Http::error('Scheduled status requires publishAt in the future.', 422);
                    }
                    $payload['publishAt'] = $normalizedPublishAt;
                } elseif ($fromStatus === 'scheduled') {
                    unset($payload['publishAt']);
                }
                $payload['publishStatus'] = $toStatus;
                unset($payload['status']);
            } elseif (isset($existingChapter['publishStatus'])) {
                $payload['publishStatus'] = $existingChapter['publishStatus'];
                if (isset($existingChapter['publishAt']) && !isset($payload['publishAt'])) {
                    $payload['publishAt'] = $existingChapter['publishAt'];
                }
            }
            $payload['id'] = Http::bodyInt($body, 'chapterId', 1);
            $this->notes->writeSafeJson($relPath, $payload);
            AuditLogger::record($actor, 'content.chapter_write', 'chapter', $relPath, [
                'status' => $payload['publishStatus'] ?? $fromStatus,
                'fromStatus' => $fromStatus,
                'toStatus' => $toStatus,
            ]);
            Http::json(['ok' => true, 'file' => $relPath, 'status' => $payload['publishStatus'] ?? $fromStatus, 'publishAt' => $payload['publishAt'] ?? null]);
        }
        Http::error('Provide mcqId or chapter JSON.', 422);
    }

    public function updateFeed(): never
    {
        $actor = RoleMiddleware::requireCan('feeds.update');
        // Phase 9.1: re-authentication required before publishing/replacing feeds.
        RoleMiddleware::requireReauth();
        $body = Http::jsonBody();
        $type = strtolower(trim((string) ($body['type'] ?? 'notices')));
        if (!isset(self::ALLOWED_FEED_FILES[$type])) {
            Http::error('Invalid feed type.', 422);
        }
        $file = self::ALLOWED_FEED_FILES[$type];

        if ($type === 'notices' && is_array($body['item'] ?? null)) {
            $existing = $this->notes->readSafeJson($file) ?? [];
            $item = $body['item'];
            $title = trim((string) ($item['titleEn'] ?? $item['titleHi'] ?? ''));
            if ($title === '') {
                Http::error('Notice title is required.', 422);
            }
            $urlRaw = trim((string) ($item['url'] ?? ''));
            $safeUrl = UrlValidator::http($urlRaw);
            $noticeStatus = ContentStatus::normalizeStatus($item['status'] ?? $body['status'] ?? 'published');
            if ($noticeStatus === null) {
                Http::error('Invalid status. Allowed: ' . implode(', ', ContentStatus::STATUSES) . '.', 422);
            }
            $noticePublishAt = null;
            $rawNoticePublishAt = $item['publishAt'] ?? $body['publishAt'] ?? null;
            if (is_string($rawNoticePublishAt) && trim($rawNoticePublishAt) !== '') {
                $noticePublishAt = ContentStatus::parsePublishAt($rawNoticePublishAt);
                if ($noticePublishAt === null) {
                    Http::error('Invalid publishAt.', 422);
                }
            }
            if ($noticeStatus === 'scheduled' && !ContentStatus::isFuturePublishAt($noticePublishAt)) {
                Http::error('Scheduled status requires publishAt in the future.', 422);
            }
            $notice = [
                'id' => 'notice-' . time(),
                'issuedDate' => date('Y-m-d'),
                'category' => substr(trim((string) ($item['category'] ?? 'Official Update')), 0, 80),
                'circularNo' => substr(trim((string) ($item['circularNo'] ?? '')), 0, 40),
                'titleEn' => substr($title, 0, 300),
                'titleHi' => substr(trim((string) ($item['titleHi'] ?? $title)), 0, 300),
                'summaryEn' => substr(trim((string) ($item['summaryEn'] ?? '')), 0, 800),
                'url' => $safeUrl,
                'pdfUrl' => $safeUrl,
                'status' => $noticeStatus,
            ];
            if ($noticePublishAt !== null) {
                $notice['publishAt'] = $noticePublishAt;
            }
            array_unshift($existing, $notice);
            $this->notes->writeSafeJson($file, $existing);
            AuditLogger::record($actor, 'feed.notice_add', 'feed', $file, ['id' => $notice['id']]);
            Http::json(['ok' => true, 'notice' => $notice], 201);
        }

        if (is_array($body['data'] ?? null)) {
            if (strlen((string) json_encode($body['data'])) > 4 * 1024 * 1024) {
                Http::error('Feed payload exceeds the allowed size limit.', 413);
            }
            $this->notes->writeSafeJson($file, $body['data']);
            AuditLogger::record($actor, 'feed.replace', 'feed', $file, []);
            Http::json(['ok' => true, 'file' => $file]);
        }
        Http::error('Provide notice item or feed data.', 422);
    }

    /**
     * POST /api/admin/feeds/item/update
     */
    public function updateFeedItem(): never
    {
        $actor = RoleMiddleware::requireCan('feeds.item_update');
        $body = Http::jsonBody();
        $type = strtolower(trim((string) ($body['type'] ?? 'notices')));
        if ($type !== 'notices') {
            Http::error('Only notices items can be updated individually.', 422);
        }
        $file = self::ALLOWED_FEED_FILES[$type];
        $item = is_array($body['item'] ?? null) ? $body['item'] : $body;
        $id = trim((string) ($item['id'] ?? ''));
        $title = trim((string) ($item['titleEn'] ?? $item['titleHi'] ?? ''));
        if ($id === '' || $title === '') {
            Http::error('Notice id and title are required.', 422);
        }

        $existing = $this->notes->readSafeJson($file) ?? [];
        $urlRaw = trim((string) ($item['url'] ?? ''));
        $safeUrl = UrlValidator::http($urlRaw);

        $noticeFromStatus = null;
        $noticeToStatus = null;
        $noticePublishAt = null;
        $found = false;
        foreach ($existing as &$row) {
            if (!is_array($row) || (string) ($row['id'] ?? '') !== $id) {
                continue;
            }
            $noticeFromStatus = ContentStatus::currentStatus($row);
            $noticeToStatus = $noticeFromStatus;
            $requestedNoticeStatus = $item['status'] ?? $item['publishStatus'] ?? null;
            $rawItemPublishAt = $item['publishAt'] ?? null;
            if ($requestedNoticeStatus !== null) {
                $noticeToStatus = ContentStatus::normalizeStatus($requestedNoticeStatus);
                if ($noticeToStatus === null) {
                    Http::error('Invalid status. Allowed: ' . implode(', ', ContentStatus::STATUSES) . '.', 422);
                }
                if ($noticeToStatus !== $noticeFromStatus) {
                    if (!ContentStatus::isValidTransition($noticeFromStatus, $noticeToStatus)) {
                        Http::error("Invalid status transition: {$noticeFromStatus} -> {$noticeToStatus}.", 422);
                    }
                    $requiredAction = ContentStatus::requiredAction($noticeFromStatus, $noticeToStatus);
                    if ($requiredAction !== null && !RoleMiddleware::can($actor, $requiredAction)) {
                        Http::error("Transition {$noticeFromStatus} -> {$noticeToStatus} requires the {$requiredAction} capability.", 403);
                    }
                }
                if ($noticeToStatus === 'scheduled') {
                    $rawPublishAt = is_string($rawItemPublishAt) && trim($rawItemPublishAt) !== ''
                        ? $rawItemPublishAt
                        : (isset($row['publishAt']) && is_string($row['publishAt']) ? $row['publishAt'] : null);
                    $normalizedPublishAt = $rawPublishAt !== null ? ContentStatus::parsePublishAt($rawPublishAt) : null;
                    if ($normalizedPublishAt === null) {
                        Http::error('Scheduled status requires a valid publishAt.', 422);
                    }
                    if (($noticeToStatus !== $noticeFromStatus || $rawItemPublishAt !== null) && !ContentStatus::isFuturePublishAt($normalizedPublishAt)) {
                        Http::error('Scheduled status requires publishAt in the future.', 422);
                    }
                    $row['publishAt'] = $normalizedPublishAt;
                } elseif ($noticeFromStatus === 'scheduled') {
                    unset($row['publishAt']);
                } elseif (is_string($rawItemPublishAt) && trim($rawItemPublishAt) !== '') {
                    $parsedPublishAt = ContentStatus::parsePublishAt($rawItemPublishAt);
                    if ($parsedPublishAt === null) {
                        Http::error('Invalid publishAt.', 422);
                    }
                    $row['publishAt'] = $parsedPublishAt;
                }
                $row['status'] = $noticeToStatus;
            } elseif (is_string($rawItemPublishAt) && trim($rawItemPublishAt) !== '') {
                $parsedPublishAt = ContentStatus::parsePublishAt($rawItemPublishAt);
                if ($parsedPublishAt === null) {
                    Http::error('Invalid publishAt.', 422);
                }
                $row['publishAt'] = $parsedPublishAt;
            }
            $row['category'] = substr(trim((string) ($item['category'] ?? ($row['category'] ?? 'Official Update'))), 0, 80);
            $row['circularNo'] = substr(trim((string) ($item['circularNo'] ?? '')), 0, 40);
            $row['titleEn'] = substr($title, 0, 300);
            $rawHi = trim((string) ($item['titleHi'] ?? ''));
            $row['titleHi'] = substr($rawHi !== '' ? $rawHi : $title, 0, 300);
            $row['summaryEn'] = substr(trim((string) ($item['summaryEn'] ?? '')), 0, 800);
            if (!empty($item['issuedDate']) && preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $item['issuedDate']) === 1) {
                $row['issuedDate'] = (string) $item['issuedDate'];
            }
            $row['url'] = $safeUrl;
            $row['pdfUrl'] = $safeUrl;
            $noticePublishAt = isset($row['publishAt']) && is_string($row['publishAt']) ? $row['publishAt'] : null;
            $found = true;
            break;
        }
        unset($row);

        if (!$found) {
            Http::error('Notice item not found.', 404);
        }
        if (!$this->notes->writeSafeJson($file, $existing)) {
            Http::error('Failed to update notice.', 500);
        }
        AuditLogger::record($actor, 'feed.notice_update', 'feed', $id, [
            'fromStatus' => $noticeFromStatus,
            'toStatus' => $noticeToStatus,
        ]);
        Http::json(['ok' => true, 'id' => $id, 'status' => $noticeToStatus, 'publishAt' => $noticePublishAt]);
    }

    /**
     * POST /api/admin/feeds/item/delete
     */
    public function deleteFeedItem(): never
    {
        $actor = RoleMiddleware::requireCan('feeds.item_delete');
        $body = Http::jsonBody();
        $type = strtolower(trim((string) ($body['type'] ?? 'notices')));
        if ($type !== 'notices') {
            Http::error('Only notices items can be deleted individually.', 422);
        }
        $id = substr(trim(Http::bodyString($body, 'id')), 0, 160);
        if ($id === '') {
            Http::error('Notice id is required.', 422);
        }
        $file = self::ALLOWED_FEED_FILES[$type];
        $existing = $this->notes->readSafeJson($file) ?? [];
        $softDeleted = false;
        foreach ($existing as &$row) {
            if (is_array($row) && (string) ($row['id'] ?? '') === $id && !in_array((string) ($row['status'] ?? ''), ['trash'], true)) {
                $row['status'] = 'trash';
                $row['deletedAt'] = gmdate('Y-m-d\TH:i:s\Z');
                $row['deletedBy'] = (int) ($actor['id'] ?? 0);
                $softDeleted = true;
                break;
            }
        }
        unset($row);
        if (!$softDeleted) {
            Http::error('Notice item not found or already trashed.', 404);
        }
        if (!$this->notes->writeSafeJson($file, $existing)) {
            Http::error('Failed to delete notice.', 500);
        }
        AuditLogger::record($actor, 'feed.notice_delete', 'feed', $id, ['soft_delete' => true]);
        Http::json(['ok' => true, 'id' => $id, 'status' => 'trash']);
    }

    /**
     * POST /api/admin/teams/save
     */
    public function saveTeam(): never
    {
        $actor = RoleMiddleware::requireCan('teams.save');
        $body = Http::jsonBody();

        $id = max(0, Http::bodyInt($body, 'id'));
        $name = trim(Http::bodyString($body, 'name'));
        $classId = strtolower(substr(trim(Http::bodyString($body, 'classId', 'class12')), 0, 24));
        $subjectId = strtolower(substr(trim(Http::bodyString($body, 'subjectId', 'physics')), 0, 64));
        $tier = strtolower(trim(Http::bodyString($body, 'tier', 'board')));
        $maxMembers = max(2, min(500, Http::bodyInt($body, 'maxMembers', 50)));

        if (mb_strlen($name) < 2 || mb_strlen($name) > 120) {
            Http::error('Team name must be 2-120 characters.', 422);
        }
        if (!in_array($tier, ['foundation', 'board', 'neet', 'jee'], true)) {
            $tier = 'board';
        }

        $pdo = Database::pdo();
        if ($id > 0) {
            $upd = $pdo->prepare('UPDATE teams SET name = :name, class_id = :cid, subject_id = :sid, tier = :tier, max_members = :maxm WHERE id = :id');
            $upd->execute([
                ':name' => $name,
                ':cid' => $classId,
                ':sid' => $subjectId,
                ':tier' => $tier,
                ':maxm' => $maxMembers,
                ':id' => $id,
            ]);
            if ($upd->rowCount() === 0) {
                $chk = $pdo->prepare('SELECT id FROM teams WHERE id = :id LIMIT 1');
                $chk->execute([':id' => $id]);
                if ($chk->fetchColumn() === false) {
                    Http::error('Team not found.', 404);
                }
            }
            AuditLogger::record($actor, 'team.update', 'team', (string) $id, ['name' => $name]);
            Http::json(['ok' => true, 'id' => $id]);
        }

        $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        $code = '';
        for ($attempt = 0; $attempt < 12; $attempt++) {
            $cand = '';
            for ($i = 0; $i < 6; $i++) {
                $cand .= $alphabet[random_int(0, strlen($alphabet) - 1)];
            }
            $chk = $pdo->prepare('SELECT 1 FROM teams WHERE code = :code LIMIT 1');
            $chk->execute([':code' => $cand]);
            if ($chk->fetchColumn() === false) {
                $code = $cand;
                break;
            }
        }
        if ($code === '') {
            $code = strtoupper(bin2hex(random_bytes(4)));
        }

        $pdo->beginTransaction();
        try {
            $ins = $pdo->prepare(
                'INSERT INTO teams (code, name, class_id, subject_id, tier, owner_user_id, max_members)
                 VALUES (:code, :name, :cid, :sid, :tier, :owner, :maxm)'
            );
            $ins->execute([
                ':code' => $code,
                ':name' => $name,
                ':cid' => $classId,
                ':sid' => $subjectId,
                ':tier' => $tier,
                ':owner' => (int) $actor['id'],
                ':maxm' => $maxMembers,
            ]);
            $newId = (int) $pdo->lastInsertId();
            $pdo->prepare('INSERT INTO team_members (team_id, user_id, role) VALUES (:tid, :uid, :role)')
                ->execute([':tid' => $newId, ':uid' => (int) $actor['id'], ':role' => 'owner']);
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        AuditLogger::record($actor, 'team.create', 'team', (string) $newId, ['code' => $code, 'name' => $name]);
        Http::json(['ok' => true, 'id' => $newId, 'code' => $code], 201);
    }

    /**
     * POST /api/admin/teams/delete
     */
    public function deleteTeam(): never
    {
        $actor = RoleMiddleware::requireCan('teams.delete');
        $body = Http::jsonBody();
        $id = max(0, Http::bodyInt($body, 'id', Http::bodyInt($body, 'teamId')));
        if ($id <= 0) {
            Http::error('Valid team id required.', 422);
        }
        $pdo = Database::pdo();
        $del = $pdo->prepare('DELETE FROM teams WHERE id = :id');
        $del->execute([':id' => $id]);
        if ($del->rowCount() === 0) {
            Http::error('Team not found.', 404);
        }
        AuditLogger::record($actor, 'team.delete', 'team', (string) $id, []);
        Http::json(['ok' => true, 'id' => $id]);
    }

    public function submitReport(): never
    {
        RateLimitMiddleware::check('report_submit', 20);
        $user = AuthMiddleware::requireUser();
        $body = Http::jsonBody();
        $rawTargetType = Http::bodyString($body, 'targetType');
        $targetType = in_array($rawTargetType, ['mcq', 'chapter', 'team', 'other'], true) ? $rawTargetType : 'mcq';
        $message = substr(trim(Http::bodyString($body, 'message')), 0, 1000);
        if (mb_strlen($message) < 5) {
            Http::error('Please describe the issue (at least 5 characters).', 422);
        }
        $subjectId = substr(trim(Http::bodyString($body, 'subjectId')), 0, 64);
        $chapterId = max(0, Http::bodyInt($body, 'chapterId'));
        $itemRef = substr(trim(Http::bodyString($body, 'itemRef')), 0, 160);
        $reason = substr(trim(Http::bodyString($body, 'reason', 'mistake')), 0, 80);

        // Deduplication: same user + same target + same item within 24h → return existing report
        $pdo = Database::pdo();
        $sinceExpr = Database::driver() === 'mysql' ? 'DATE_SUB(NOW(), INTERVAL 1 DAY)' : "datetime('now', '-1 day')";
        $dupSql = "SELECT id, status FROM content_reports
                   WHERE reporter_id = :rid AND target_type = :tt AND subject_id = :sid
                     AND chapter_id = :chid AND item_ref = :iref
                     AND created_at >= {$sinceExpr}
                   ORDER BY created_at DESC LIMIT 1";
        $dupStmt = $pdo->prepare($dupSql);
        $dupStmt->execute([
            ':rid' => (int) $user['id'],
            ':tt' => $targetType,
            ':sid' => $subjectId,
            ':chid' => $chapterId,
            ':iref' => $itemRef,
        ]);
        $dup = $dupStmt->fetch();
        $deepLink = self::reportDeepLink($targetType, $subjectId, $chapterId, $itemRef);
        if ($dup) {
            Http::json([
                'ok' => true,
                'duplicate' => true,
                'reportId' => (int) $dup['id'],
                'status' => $dup['status'],
                'message' => 'You already reported this item. It is being reviewed.',
                'deepLink' => $deepLink,
            ], 200);
        } else {
            $pdo->prepare(
                'INSERT INTO content_reports (reporter_id, target_type, subject_id, chapter_id, item_ref, reason, message)
                 VALUES (:rid, :tt, :sid, :chid, :iref, :reason, :msg)'
            )->execute([
                ':rid' => (int) $user['id'],
                ':tt' => $targetType,
                ':sid' => $subjectId,
                ':chid' => $chapterId,
                ':iref' => $itemRef,
                ':reason' => $reason,
                ':msg' => $message,
            ]);
            $reportId = (int) $pdo->lastInsertId();
            AuditLogger::record($user, 'report.submit', 'report', (string) $reportId, [
                'target_type' => $targetType, 'subject_id' => $subjectId, 'chapter_id' => $chapterId,
            ]);
            Http::json([
                'ok' => true,
                'duplicate' => false,
                'reportId' => $reportId,
                'status' => 'pending',
                'message' => 'Report submitted. Thank you for helping us improve.',
                'deepLink' => $deepLink,
            ], 201);
        }
    }

    /**
     * Build a deep link to the reported content so moderators can jump straight to it.
     */
    private static function reportDeepLink(string $targetType, string $subjectId, int $chapterId, string $itemRef): string
    {
        $base = (string) (Env::get('APP_URL', '') ?? '');
        $base = rtrim($base, '/');
        switch ($targetType) {
            case 'mcq':
                return $base . '/mcq/' . rawurlencode($itemRef) . '?class=' . rawurlencode($subjectId) . '&chapter=' . $chapterId;
            case 'chapter':
                return $base . '/notes?class=' . rawurlencode($subjectId) . '&chapter=' . $chapterId;
            case 'team':
                return $base . '/team/' . rawurlencode($itemRef);
            default:
                return $base . '/notes?class=' . rawurlencode($subjectId) . '&chapter=' . $chapterId;
        }
    }

    public function myReports(): never
    {
        $user = AuthMiddleware::requireUser();
        $status = strtolower(trim((string) ($_GET['status'] ?? '')));
        $sql = 'SELECT r.id, r.target_type, r.subject_id, r.chapter_id, r.item_ref, r.reason, r.message, r.status, r.resolution_note, r.created_at
                FROM content_reports r WHERE r.reporter_id = :rid';
        $params = [':rid' => (int) $user['id']];
        if ($status !== '' && in_array($status, ['pending', 'approved', 'rejected', 'resolved'], true)) {
            $sql .= ' AND r.status = :st';
            $params[':st'] = $status;
        }
        $sql .= ' ORDER BY r.created_at DESC';
        $stmt = Database::pdo()->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();
        Http::json(['ok' => true, 'count' => count($rows), 'reports' => $rows]);
    }

    public function reports(): never
    {
        RoleMiddleware::requireCan('reports.list');
        $status = strtolower(trim((string) ($_GET['status'] ?? '')));
        $sql = 'SELECT r.id, r.target_type, r.subject_id, r.chapter_id, r.item_ref, r.reason, r.message, r.status, r.resolution_note, r.created_at,
                       u.name AS reporter_name
                FROM content_reports r LEFT JOIN users u ON u.id = r.reporter_id';
        $params = [];
        if (in_array($status, ['pending', 'approved', 'rejected', 'resolved'], true)) {
            $sql .= ' WHERE r.status = :st';
            $params[':st'] = $status;
        }
        $sql .= ' ORDER BY r.created_at DESC LIMIT 100';
        $stmt = Database::pdo()->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();
        Http::json(['ok' => true, 'count' => count($rows), 'reports' => $rows]);
    }

    public function resolveReport(): never
    {
        $actor = RoleMiddleware::requireCan('reports.resolve');
        $body = Http::jsonBody();
        $id = (int) ($body['reportId'] ?? 0);
        $st = strtolower(trim((string) ($body['status'] ?? 'resolved')));
        $note = substr(trim((string) ($body['note'] ?? '')), 0, 500);
        if ($id <= 0 || !in_array($st, ['approved', 'rejected', 'resolved'], true)) {
            Http::error('Valid reportId and status required.', 422);
        }
        $sql = Database::driver() === 'mysql'
            ? 'UPDATE content_reports SET status = :st, reviewed_by = :uid, resolution_note = :note, resolved_at = NOW() WHERE id = :id'
            : "UPDATE content_reports SET status = :st, reviewed_by = :uid, resolution_note = :note, resolved_at = datetime('now') WHERE id = :id";
        Database::pdo()->prepare($sql)->execute([':st' => $st, ':uid' => (int) $actor['id'], ':note' => $note, ':id' => $id]);
        AuditLogger::record($actor, 'report.resolve', 'report', (string) $id, ['status' => $st], null, $st);
        Http::json(['ok' => true, 'reportId' => $id, 'status' => $st]);
    }

    public function auditLogs(): never
    {
        RoleMiddleware::requireCan('audit.logs');
        $logs = Database::pdo()->query(
            'SELECT l.id, l.actor_user_id, l.actor_role, l.action, l.target_type, l.target_id, l.details_json, l.created_at,
                    u.name AS actor_name
             FROM admin_audit_logs l LEFT JOIN users u ON u.id = l.actor_user_id
             ORDER BY l.created_at DESC LIMIT 100'
        )->fetchAll();
        Http::json(['ok' => true, 'count' => count($logs), 'logs' => $logs]);
    }

    /**
     * Compare two search items by relevance score desc, then titleEn alphabetically.
     * Used by usort in the search() method since static fn is not supported.
     */
    private static function compareSearchRelevance(array $a, array $b): int
    {
        $sc = ($b['relevanceScore'] ?? 0) <=> ($a['relevanceScore'] ?? 0);
        if ($sc === 0) {
            $sc = strcmp((string) ($a['titleEn'] ?? ''), (string) ($b['titleEn'] ?? ''));
        }
        return $sc;
    }

    /**
     * GET /api/search — JSON-dataset search across subjects, chapters, topics/headings,
     * official notices, and ebooks with typo tolerance, filters, snippet extraction, and pagination.
     *
     * Query: ?q, ?class, ?subject, ?type (all|subject|chapter|topic|notice|ebook|admin|learner), ?page, ?limit
     * Gated by `search.perform` capability.
     */
    public function contentSearch(): never
    {
        RoleMiddleware::requireCan('search.perform');

        $rawQuery = trim((string) ($_GET['q'] ?? ''));
        $classFilter = strtolower(trim((string) ($_GET['class'] ?? '')));
        $subjectFilter = strtolower(trim((string) ($_GET['subject'] ?? '')));
        $typeFilter = strtolower(trim((string) ($_GET['type'] ?? 'all')));
        [$page, $limit] = $this->checksPageLimit();

        $allowedTypes = ['', 'all', 'admin', 'learner', 'subject', 'chapter', 'topic', 'notice', 'ebook'];
        if (!in_array($typeFilter, $allowedTypes, true)) {
            $typeFilter = 'all';
        }
        $wantType = in_array($typeFilter, ['', 'all', 'admin', 'learner'], true) ? '' : $typeFilter;

        $normalizedQuery = self::normalizeSearchText($rawQuery);
        $tokens = $normalizedQuery !== ''
            ? array_values(array_filter(explode(' ', $normalizedQuery), static fn (string $tok): bool => $tok !== ''))
            : [];

        $scoreText = static function (string $haystack) use ($normalizedQuery, $tokens): int {
            if ($normalizedQuery === '') {
                return 1;
            }
            $normHay = self::normalizeSearchText($haystack);
            if ($normHay === '') {
                return 0;
            }
            if ($normHay === $normalizedQuery) {
                return 100;
            }
            if (str_starts_with($normHay, $normalizedQuery)) {
                return 80;
            }
            if (str_contains($normHay, $normalizedQuery)) {
                return 60;
            }
            $words = array_values(array_filter(explode(' ', $normHay), static fn (string $w): bool => $w !== ''));
            $matchedScore = 0;
            $matchedTokens = 0;
            foreach ($tokens as $tok) {
                $best = 0;
                $tokLen = strlen($tok);
                foreach ($words as $w) {
                    if ($w === $tok) {
                        $best = max($best, 20);
                        break;
                    }
                    if (str_starts_with($w, $tok)) {
                        $best = max($best, 14);
                    } elseif ($tokLen >= 3 && str_contains($w, $tok)) {
                        $best = max($best, 10);
                    } elseif ($tokLen >= 4 && strlen($w) >= 4) {
                        $maxDist = $tokLen >= 7 ? 2 : 1;
                        if (abs(strlen($w) - $tokLen) <= $maxDist && levenshtein($tok, $w) <= $maxDist) {
                            $best = max($best, 7);
                        }
                    }
                }
                if ($best > 0) {
                    $matchedTokens++;
                    $matchedScore += $best;
                }
            }
            return $matchedTokens === count($tokens) ? $matchedScore : ($matchedTokens > 0 ? (int) floor($matchedScore * 0.5) : 0);
        };

        $makeSnippet = static function (string $text, string $query): string {
            $clean = trim(preg_replace('/\s+/', ' ', strip_tags($text)) ?? '');
            if ($clean === '') {
                return '';
            }
            if ($query === '' || mb_strlen($clean, 'UTF-8') <= 160) {
                return mb_substr($clean, 0, 160, 'UTF-8');
            }
            $pos = mb_stripos($clean, $query, 0, 'UTF-8');
            if ($pos === false) {
                return mb_substr($clean, 0, 160, 'UTF-8') . '…';
            }
            $start = max(0, $pos - 50);
            $prefix = $start > 0 ? '…' : '';
            $excerpt = mb_substr($clean, $start, 160, 'UTF-8');
            $suffix = ($start + 160) < mb_strlen($clean, 'UTF-8') ? '…' : '';
            return $prefix . $excerpt . $suffix;
        };

        $items = [];
        $subjects = $this->notes->subjectsIndex();
        $subjectClassMap = [];

        // 1. Subjects & Chapters from subjects_index.json
        foreach ($subjects as $subj) {
            if (!is_array($subj)) {
                continue;
            }
            $subjectId = (string) ($subj['i'] ?? '');
            if ($subjectId === '') {
                continue;
            }
            $resolvedClass = Catalog::classForSubject($subjectId);
            $subjectClassMap[strtolower($subjectId)] = $resolvedClass;
            if ($classFilter !== '' && strtolower($resolvedClass) !== $classFilter) {
                continue;
            }
            if ($subjectFilter !== '' && !str_contains(strtolower($subjectId), $subjectFilter)) {
                continue;
            }

            $subjEn = (string) ($subj['e'] ?? '');
            $subjHi = (string) ($subj['h'] ?? '');
            $subjSub = (string) ($subj['t'] ?? '');

            if ($wantType === '' || $wantType === 'subject') {
                $sc = max($scoreText($subjEn), $scoreText($subjHi), $scoreText($subjectId));
                if ($sc > 0) {
                    $items[] = [
                        'id' => $subjectId,
                        'type' => 'subject',
                        'class' => $resolvedClass,
                        'subjectId' => $subjectId,
                        'titleEn' => $subjEn !== '' ? $subjEn : $subjectId,
                        'titleHi' => $subjHi,
                        'snippet' => $makeSnippet($subjSub, $rawQuery),
                        'relevanceScore' => $sc,
                    ];
                }
            }

            if ($wantType === '' || $wantType === 'chapter') {
                foreach ($subj['c'] ?? [] as $ch) {
                    if (!is_array($ch)) {
                        continue;
                    }
                    $chId = (int) ($ch['i'] ?? 0);
                    $chEn = (string) ($ch['e'] ?? '');
                    $chHi = (string) ($ch['h'] ?? '');
                    $chLabel = (string) ($ch['l'] ?? '');
                    $sc = max($scoreText($chEn), $scoreText($chHi), $scoreText($chLabel));
                    if ($sc > 0) {
                        $items[] = [
                            'id' => "{$subjectId}:ch{$chId}",
                            'chapterId' => $chId,
                            'type' => 'chapter',
                            'class' => $resolvedClass,
                            'subjectId' => $subjectId,
                            'titleEn' => $chEn,
                            'titleHi' => $chHi,
                            'snippet' => $makeSnippet($chLabel . ($chEn !== '' ? ' · ' . $chEn : ''), $rawQuery),
                            'file' => (string) ($ch['f'] ?? ''),
                            'relevanceScore' => $sc,
                        ];
                    }
                }
            }
        }

        // 2. Topics & sub-topic headings from topic_taxonomy.json
        if ($wantType === '' || $wantType === 'topic') {
            $taxonomy = $this->notes->topicTaxonomy();
            foreach ($taxonomy as $taxSubjId => $chaptersMap) {
                if (!is_array($chaptersMap)) {
                    continue;
                }
                $sid = (string) $taxSubjId;
                $resolvedClass = $subjectClassMap[strtolower($sid)] ?? Catalog::classForSubject($sid);
                if ($classFilter !== '' && strtolower($resolvedClass) !== $classFilter) {
                    continue;
                }
                if ($subjectFilter !== '' && !str_contains(strtolower($sid), $subjectFilter)) {
                    continue;
                }
                foreach ($chaptersMap as $chId => $topics) {
                    if (!is_array($topics)) {
                        continue;
                    }
                    foreach ($topics as $topic) {
                        if (!is_array($topic)) {
                            continue;
                        }
                        $tEn = (string) ($topic['titleEn'] ?? '');
                        $tHi = (string) ($topic['titleHi'] ?? '');
                        $tId = (string) ($topic['id'] ?? '');
                        $subTitles = [];
                        foreach ($topic['subTopics'] ?? [] as $sub) {
                            if (is_array($sub)) {
                                $subTitles[] = trim((string) ($sub['titleEn'] ?? '') . ' ' . (string) ($sub['titleHi'] ?? ''));
                            }
                        }
                        $subBlob = implode(' · ', array_filter($subTitles));
                        $sc = max($scoreText($tEn), $scoreText($tHi), $subBlob !== '' ? (int) floor($scoreText($subBlob) * 0.85) : 0);
                        if ($sc > 0) {
                            $items[] = [
                                'id' => $tId !== '' ? $tId : "{$sid}:{$chId}",
                                'type' => 'topic',
                                'class' => $resolvedClass,
                                'subjectId' => $sid,
                                'chapterId' => (int) $chId,
                                'titleEn' => $tEn,
                                'titleHi' => $tHi,
                                'snippet' => $makeSnippet($subBlob !== '' ? $subBlob : $tEn, $rawQuery),
                                'relevanceScore' => $sc,
                            ];
                        }
                    }
                }
            }
        }

        // 3. Official notices from bseb_2027_notices.json
        if ($wantType === '' || $wantType === 'notice') {
            $notices = $this->notes->readSafeJson('bseb_2027_notices.json');
            if (is_array($notices)) {
                foreach ($notices as $notice) {
                    if (!is_array($notice)) {
                        continue;
                    }
                    $nClasses = is_array($notice['classes'] ?? null) ? array_map('strtolower', array_map('strval', $notice['classes'])) : [];
                    if ($classFilter !== '' && $nClasses !== [] && !in_array($classFilter, $nClasses, true) && !in_array('all', $nClasses, true)) {
                        continue;
                    }
                    $nTitleEn = (string) ($notice['titleEn'] ?? '');
                    $nTitleHi = (string) ($notice['titleHi'] ?? '');
                    $nSumEn = (string) ($notice['summaryEn'] ?? '');
                    $nSumHi = (string) ($notice['summaryHi'] ?? '');
                    $sc = max($scoreText($nTitleEn), $scoreText($nTitleHi), (int) floor($scoreText($nSumEn . ' ' . $nSumHi) * 0.85));
                    if ($sc > 0) {
                        $items[] = [
                            'id' => (string) ($notice['id'] ?? ''),
                            'type' => 'notice',
                            'titleEn' => $nTitleEn,
                            'titleHi' => $nTitleHi,
                            'snippet' => $makeSnippet($nSumEn !== '' ? $nSumEn : $nSumHi, $rawQuery),
                            'url' => (string) ($notice['url'] ?? $notice['pdfUrl'] ?? ''),
                            'issuedDate' => (string) ($notice['issuedDate'] ?? ''),
                            'relevanceScore' => $sc,
                        ];
                    }
                }
            }
        }

        // 4. Official ebooks from official_ebooks.json
        if ($wantType === '' || $wantType === 'ebook') {
            $ebooks = $this->notes->readSafeJson('official_ebooks.json');
            $ebookSubjects = is_array($ebooks['subjects'] ?? null) ? $ebooks['subjects'] : [];
            foreach ($ebookSubjects as $ebSubjId => $ebMeta) {
                if (!is_array($ebMeta)) {
                    continue;
                }
                $sid = (string) $ebSubjId;
                $resolvedClass = $subjectClassMap[strtolower($sid)] ?? Catalog::classForSubject($sid);
                if ($classFilter !== '' && strtolower($resolvedClass) !== $classFilter) {
                    continue;
                }
                if ($subjectFilter !== '' && !str_contains(strtolower($sid), $subjectFilter)) {
                    continue;
                }
                $bookEn = (string) ($ebMeta['bookTitleEn'] ?? '');
                $bookHi = (string) ($ebMeta['bookTitleHi'] ?? '');
                foreach ($ebMeta['chapters'] ?? [] as $ec) {
                    if (!is_array($ec)) {
                        continue;
                    }
                    $cEn = (string) ($ec['titleEn'] ?? '');
                    $cHi = (string) ($ec['titleHi'] ?? '');
                    $sc = max($scoreText($cEn), $scoreText($cHi), (int) floor($scoreText($bookEn . ' ' . $bookHi) * 0.6));
                    if ($sc > 0) {
                        $items[] = [
                            'id' => "{$sid}:ebook:" . (int) ($ec['ch'] ?? 0),
                            'type' => 'ebook',
                            'class' => $resolvedClass,
                            'subjectId' => $sid,
                            'chapterId' => (int) ($ec['ch'] ?? 0),
                            'titleEn' => $cEn !== '' ? $cEn : $bookEn,
                            'titleHi' => $cHi !== '' ? $cHi : $bookHi,
                            'snippet' => $makeSnippet($bookEn !== '' ? $bookEn : $bookHi, $rawQuery),
                            'url' => (string) ($ec['urlEn'] ?? $ec['urlHi'] ?? ''),
                            'relevanceScore' => $sc,
                        ];
                    }
                }
            }
        }

        usort($items, [self::class, 'compareSearchRelevance']);
        [$paginated, $meta] = $this->paginateItems($items, $page, $limit);
        Http::json([
            'ok' => true,
            'query' => $rawQuery,
            'items' => $paginated,
            'meta' => $meta,
        ]);
    }

    public function search(): never
    {
        $this->contentSearch();
    }

    private static function normalizeSearchText(string $text): string
    {
        $lower = function_exists('mb_strtolower') ? mb_strtolower($text, 'UTF-8') : strtolower($text);
        $clean = preg_replace('/[^\p{L}\p{N}\s]+/u', ' ', $lower) ?? $lower;
        return trim((string) (preg_replace('/\s+/u', ' ', $clean) ?? $clean));
    }

    // ==================== Phase 7.3 — Bilingual completeness ====================

    /**
     * GET /api/admin/content/bilingual-report
     * Returns EN/HI/UR completion status per chapter, missing-field report,
     * and per-language preview data.
     */
    public function contentBilingualReport(): never
    {
        $actor = RoleMiddleware::requireCan('content.bilingual');
        $subjectFilter = strtolower(trim((string) ($_GET['subject'] ?? '')));
        $classFilter = strtolower(trim((string) ($_GET['class'] ?? '')));
        $missingOnly = $_GET['missingOnly'] ?? '0';
        [$page, $limit] = $this->checksPageLimit();

        $subjects = $this->notes->subjectsIndex();
        $entries = [];
        foreach ($subjects as $subjectEntry) {
            if (!is_array($subjectEntry) || !isset($subjectEntry['c']) || !is_array($subjectEntry['c'])) {
                continue;
            }
            $subjectId = (string) ($subjectEntry['i'] ?? '');
            if ($subjectId === '') continue;
            $resolvedClass = Catalog::classForSubject($subjectId);
            if ($classFilter !== '' && $resolvedClass !== $classFilter) continue;
            if ($subjectFilter !== '' && !str_contains(strtolower($subjectId), $subjectFilter)
                && !str_contains(strtolower((string) ($subjectEntry['e'] ?? '')), $subjectFilter)
                && !str_contains(strtolower((string) ($subjectEntry['h'] ?? '')), $subjectFilter)) continue;
            foreach ($subjectEntry['c'] as $ch) {
                if (!is_array($ch)) continue;
                $rel = ltrim(str_replace('\\', '/', (string) ($ch['f'] ?? '')), '/');
                if ($rel === '' || !str_ends_with(strtolower($rel), '.json')) continue;
                $chapterId = (int) ($ch['i'] ?? 0);
                $chapter = $this->notes->readSafeJson($rel);
                if (!is_array($chapter)) continue;

                $titleEn = (string) ($chapter['titleEnglish'] ?? $ch['e'] ?? '');
                $titleHi = (string) ($chapter['titleHindi'] ?? $ch['h'] ?? '');
                $fullNotesHtml = (string) ($chapter['fullNotesHtml'] ?? '');
                $fullNotesHtmlEn = (string) ($chapter['fullNotesHtmlEn'] ?? '');
                $overview = (string) ($chapter['overview'] ?? '');

                $missingEn = $titleEn === '' || ($fullNotesHtmlEn === '' && $overview === '');
                $missingHi = $titleHi === '' || $fullNotesHtml === '';
                $hasUrdu = str_contains(strtolower($fullNotesHtml . ' ' . $fullNotesHtmlEn . ' ' . $titleEn . ' ' . $titleHi), 'ا')
                    || str_contains(strtolower($fullNotesHtml . ' ' . $fullNotesHtmlEn . ' ' . $titleEn . ' ' . $titleHi), ' اردو');

                $completionPct = 0;
                $totalFields = 4;
                $filledFields = 0;
                if ($titleEn !== '') $filledFields++;
                if ($titleHi !== '') $filledFields++;
                if ($fullNotesHtml !== '' || $fullNotesHtmlEn !== '' || $overview !== '') $filledFields++;
                if ($fullNotesHtml !== '' && $fullNotesHtmlEn !== '') $filledFields++;
                if ($totalFields > 0) $completionPct = (int) round(($filledFields / $totalFields) * 100);

                $entries[] = [
                    'file' => $rel,
                    'class' => $resolvedClass,
                    'subject' => $subjectId,
                    'subjectEn' => (string) ($subjectEntry['e'] ?? ''),
                    'subjectHi' => (string) ($subjectEntry['h'] ?? ''),
                    'chapterId' => $chapterId,
                    'titleEn' => $titleEn,
                    'titleHi' => $titleHi,
                    'fullNotesHtml' => $fullNotesHtml,
                    'fullNotesHtmlEn' => $fullNotesHtmlEn,
                    'overview' => $overview,
                    'missingEn' => $missingEn,
                    'missingHi' => $missingHi,
                    'hasUrdu' => $hasUrdu,
                    'completionPct' => $completionPct,
                    'issues' => [],
                ];
                if ($missingEn || $missingHi) {
                    $entries[count($entries) - 1]['issues'][] = $missingEn ? 'Missing English title/content' : '';
                    $entries[count($entries) - 1]['issues'][] = $missingHi ? 'Missing Hindi title/content' : '';
                    $entries[count($entries) - 1]['issues'] = array_filter($entries[count($entries) - 1]['issues']);
                }
            }
        }

        if ($missingOnly === '1') {
            $entries = array_values(array_filter($entries, static function (array $e): bool {
                return $e['missingEn'] || $e['missingHi'];
            }));
        }

        usort($entries, static fn (array $a, array $b): int => strcmp((string) $a['file'], (string) $b['file']));

        [$paginated, $meta] = $this->paginateItems($entries, $page, $limit);

        $summary = [
            'totalChapters' => count($entries),
            'totalMissingHi' => count(array_filter($entries, static fn (array $e): bool => $e['missingHi'])),
            'totalMissingEn' => count(array_filter($entries, static fn (array $e): bool => $e['missingEn'])),
            'totalWithUrdu' => count(array_filter($entries, static fn (array $e): bool => $e['hasUrdu'])),
            'avgCompletionPct' => count($entries) > 0
                ? (int) round(array_sum(array_column($entries, 'completionPct')) / count($entries))
                : 0,
        ];

        AuditLogger::record($actor, 'content.bilingual_report', 'content', 'bilingual_report', [
            'subject' => $subjectFilter,
            'class' => $classFilter,
            'missingOnly' => $missingOnly,
            'totalChapters' => count($entries),
        ]);

        Http::json([
            'ok' => true,
            'summary' => $summary,
            'items' => $paginated,
            'meta' => $meta,
            'filters' => [
                'subject' => $subjectFilter,
                'class' => $classFilter,
                'missingOnly' => $missingOnly,
            ],
        ]);
    }

    // ==================== Phase 7.4 — Question bank QA ====================

    /**
     * GET /api/admin/content/mcqs/qa-report
     * Returns QA report: missing answer key, missing explanation, missing
     * difficulty, missing topic mapping, duplicate questions.
     */
    public function contentMcqQaReport(): never
    {
        $actor = RoleMiddleware::requireCan('mcqs.qa_report');
        $subjectFilter = strtolower(trim((string) ($_GET['subject'] ?? '')));
        $classFilter = strtolower(trim((string) ($_GET['class'] ?? '')));
        $severityFilter = strtolower(trim((string) ($_GET['severity'] ?? '')));
        if ($severityFilter !== '' && !in_array($severityFilter, ['error', 'warning', 'all'], true)) {
            Http::error('Invalid severity filter. Use error, warning, or all.', 422);
        }
        [$page, $limit] = $this->checksPageLimit();

        $subjects = $this->notes->subjectsIndex();
        $entries = [];
        $idCounts = [];
        foreach ($subjects as $subjectEntry) {
            if (!is_array($subjectEntry) || !isset($subjectEntry['c']) || !is_array($subjectEntry['c'])) continue;
            $subjectId = (string) ($subjectEntry['i'] ?? '');
            if ($subjectId === '') continue;
            $resolvedClass = Catalog::classForSubject($subjectId);
            if ($classFilter !== '' && $resolvedClass !== $classFilter) continue;
            if ($subjectFilter !== '' && !str_contains(strtolower($subjectId), $subjectFilter)
                && !str_contains(strtolower((string) ($subjectEntry['e'] ?? '')), $subjectFilter)
                && !str_contains(strtolower((string) ($subjectEntry['h'] ?? '')), $subjectFilter)) continue;
            foreach ($subjectEntry['c'] as $ch) {
                if (!is_array($ch)) continue;
                $rel = ltrim(str_replace('\\', '/', (string) ($ch['f'] ?? '')), '/');
                if ($rel === '' || !str_ends_with(strtolower($rel), '.json')) continue;
                $chapterId = (int) ($ch['i'] ?? 0);
                $chapter = $this->notes->readSafeJson($rel);
                if (!is_array($chapter)) continue;
                $mcqs = is_array($chapter['mcqs'] ?? null) ? $chapter['mcqs'] : [];
                foreach ($mcqs as $mcq) {
                    if (!is_array($mcq)) continue;
                    $mid = (string) ($mcq['id'] ?? '');
                    if ($mid !== '') $idCounts[$mid] = ($idCounts[$mid] ?? 0) + 1;
                }
                foreach ($mcqs as $mcq) {
                    if (!is_array($mcq)) continue;
                    $mid = (string) ($mcq['id'] ?? '');
                    $question = (string) ($mcq['questionEn'] ?? $mcq['question'] ?? '');
                    $explanation = (string) ($mcq['explanationEn'] ?? $mcq['explanation'] ?? '');
                    $difficulty = (string) ($mcq['difficulty'] ?? '');
                    $topicId = (string) ($mcq['topicId'] ?? '');
                    $options = is_array($mcq['optionsEn'] ?? null)
                        ? $mcq['optionsEn']
                        : (is_array($mcq['options'] ?? null) ? $mcq['options'] : []);
                    $correctIndex = (int) ($mcq['correctIndex'] ?? -1);

                    $issues = [];
                    if ($mid === '') $issues[] = ['code' => 'missing_mcq_id', 'severity' => 'error', 'field' => 'id', 'message' => 'MCQ is missing an ID.'];
                    if ($question === '') $issues[] = ['code' => 'missing_question', 'severity' => 'error', 'field' => 'question', 'message' => 'MCQ question is missing.'];
                    if ($correctIndex < 0 || !isset($options[$correctIndex])) $issues[] = ['code' => 'missing_answer_key', 'severity' => 'error', 'field' => 'correctIndex', 'message' => 'MCQ is missing a valid answer key.'];
                    if ($explanation === '') $issues[] = ['code' => 'missing_explanation', 'severity' => 'warning', 'field' => 'explanation', 'message' => 'MCQ is missing an explanation.'];
                    if ($difficulty === '') $issues[] = ['code' => 'missing_difficulty', 'severity' => 'warning', 'field' => 'difficulty', 'message' => 'MCQ is missing difficulty.'];
                    if ($topicId === '') $issues[] = ['code' => 'missing_topic', 'severity' => 'warning', 'field' => 'topicId', 'message' => 'MCQ is missing topic mapping.'];
                    if ($mid !== '' && isset($idCounts[$mid]) && $idCounts[$mid] > 1) $issues[] = ['code' => 'duplicate_mcq_id', 'severity' => 'error', 'field' => 'id', 'message' => "MCQ id {$mid} appears {$idCounts[$mid]} time(s)."];

                    if ($issues !== []) {
                        $entries[] = [
                            'file' => $rel,
                            'class' => $resolvedClass,
                            'subject' => $subjectId,
                            'chapterId' => $chapterId,
                            'mcqId' => $mid,
                            'question' => mb_substr($question, 0, 100),
                            'difficulty' => $difficulty,
                            'topicId' => $topicId,
                            'issues' => array_values($issues),
                        ];
                    }
                }
            }
        }

        if ($severityFilter !== '' && $severityFilter !== 'all') {
            $entries = array_values(array_filter($entries, static function (array $e) use ($severityFilter): bool {
                foreach ($e['issues'] ?? [] as $issue) {
                    if (is_array($issue) && ($issue['severity'] ?? '') === $severityFilter) return true;
                }
                return false;
            }));
        }

        usort($entries, static fn (array $a, array $b): int => strcmp((string) $a['mcqId'], (string) $b['mcqId']));

        [$paginated, $meta] = $this->paginateItems($entries, $page, $limit);

        $summary = [
            'totalMcqs' => count($entries),
            'totalErrors' => array_reduce($entries, static fn ($c, $e): int => $c + count(array_filter($e['issues'] ?? [], static fn ($i): bool => $i['severity'] === 'error')), 0),
            'totalWarnings' => array_reduce($entries, static fn ($c, $e): int => $c + count(array_filter($e['issues'] ?? [], static fn ($i): bool => $i['severity'] === 'warning')), 0),
        ];

        AuditLogger::record($actor, 'content.mcq_qa_report', 'content', 'mcq_qa_report', [
            'subject' => $subjectFilter,
            'class' => $classFilter,
            'severity' => $severityFilter,
            'totalMcqs' => count($entries),
        ]);

        Http::json([
            'ok' => true,
            'summary' => $summary,
            'items' => $paginated,
            'meta' => $meta,
            'filters' => [
                'subject' => $subjectFilter,
                'class' => $classFilter,
                'severity' => $severityFilter,
            ],
        ]);
    }

    /**
     * POST /api/admin/content/mcqs/qa-action
     * Approve/reject/flag MCQs from QA report.
     * Body: { mcqId, action: approve|reject|flag, comment?, class?, subject? }
     */
    public function contentMcqQaAction(): never
    {
        $actor = RoleMiddleware::requireCan('mcqs.qa_review');
        $body = Http::jsonBody();
        $mcqId = trim((string) ($body['mcqId'] ?? ''));
        $action = strtolower(trim((string) ($body['action'] ?? '')));
        $comment = trim((string) ($body['comment'] ?? ''));
        $class = strtolower(trim((string) ($body['class'] ?? '')));
        $subject = strtolower(trim((string) ($body['subject'] ?? '')));

        if ($mcqId === '') Http::error('mcqId is required.', 422);
        if (!in_array($action, ['approve', 'reject', 'flag'], true)) Http::error('Invalid action. Use approve, reject, or flag.', 422);

        $subjects = $this->notes->subjectsIndex();
        $found = false;
        foreach ($subjects as $subjectEntry) {
            if (!is_array($subjectEntry) || !isset($subjectEntry['c']) || !is_array($subjectEntry['c'])) continue;
            $subjectId = (string) ($subjectEntry['i'] ?? '');
            if ($subjectId === '') continue;
            $resolvedClass = Catalog::classForSubject($subjectId);
            if ($class !== '' && $resolvedClass !== $class) continue;
            if ($subject !== '' && !str_contains(strtolower($subjectId), $subject)) continue;
            foreach ($subjectEntry['c'] as $ch) {
                if (!is_array($ch)) continue;
                $rel = ltrim(str_replace('\\', '/', (string) ($ch['f'] ?? '')), '/');
                if ($rel === '' || !str_ends_with(strtolower($rel), '.json')) continue;
                $chapterId = (int) ($ch['i'] ?? 0);
                $chapter = $this->notes->readSafeJson($rel);
                if (!is_array($chapter)) continue;
                $mcqs = is_array($chapter['mcqs'] ?? null) ? $chapter['mcqs'] : [];
                foreach ($mcqs as &$mcq) {
                    if (!is_array($mcq)) continue;
                    if ((string) ($mcq['id'] ?? '') !== $mcqId) continue;
                    $found = true;
                    $mcq['qaAction'] = $action;
                    $mcq['qaComment'] = $comment;
                    $mcq['qaActionBy'] = (int) ($actor['id'] ?? 0);
                    $mcq['qaActionAt'] = gmdate('Y-m-d\TH:i:s\Z');
                    $mcq['updatedAt'] = gmdate('Y-m-d\TH:i:s\Z');
                    $mcq['editedBy'] = (int) ($actor['id'] ?? 0);
                    break 2;
                }
            }
        }
        if (!$found) Http::error('MCQ not found.', 404);

        if (!$this->notes->writeSafeJson($rel, $chapter)) Http::error('Failed to save MCQ QA action.', 500);

        AuditLogger::record($actor, 'content.mcq_qa_action', 'content', 'mcq_qa_action', [
            'mcqId' => $mcqId,
            'action' => $action,
            'comment' => $comment,
        ]);

        Http::json(['ok' => true, 'mcqId' => $mcqId, 'action' => $action, 'comment' => $comment]);
    }

    // ==================== Phase 7.5 — Safe imports & provenance ====================

    /**
     * POST /api/admin/content/import-dry-run
     * Dry-run validation of CSV/JSON import: row errors, duplicate handling.
     * Does not persist anything.
     */
    public function contentImportDryRun(): never
    {
        $actor = RoleMiddleware::requireCan('content.import');
        $body = Http::jsonBody();
        $json = $body['json'] ?? null;
        $mode = strtolower(trim((string) ($body['mode'] ?? 'append')));
        $class = trim((string) ($body['class'] ?? 'class12'));
        $subject = strtolower(trim((string) ($body['subject'] ?? '')));

        if (!is_string($json) || $json === '') Http::error('Invalid or missing "json" body.', 422);
        if (!in_array($mode, ['append', 'replace'], true)) Http::error('Invalid mode. Use append or replace.', 422);

        $rows = json_decode($json, true);
        if (!is_array($rows)) Http::error('JSON must be an array of objects.', 422);

        $errors = [];
        $warnings = [];
        $seenIds = [];
        $validRows = 0;
        $totalRows = count($rows);

        foreach ($rows as $index => $row) {
            $rowNum = $index + 1;
            $rowErrors = [];
            $question = trim((string) ($row['question'] ?? $row['questionEn'] ?? ''));
            $correctIndex = (int) ($row['correctIndex'] ?? -1);
            $options = is_array($row['options'] ?? null) ? $row['options'] : (is_array($row['optionsEn'] ?? null) ? $row['optionsEn'] : []);

            if ($question === '') $rowErrors[] = "Row {$rowNum}: Question is missing.";
            if ($correctIndex < 0 || !isset($options[$correctIndex])) $rowErrors[] = "Row {$rowNum}: Missing or invalid answer key.";
            if (count($options) < 2) $rowErrors[] = "Row {$rowNum}: At least 2 options are required.";

            $mid = (string) ($row['id'] ?? '');
            if ($mid !== '') {
                if (isset($seenIds[$mid])) {
                    $rowErrors[] = "Row {$rowNum}: Duplicate MCQ id '{$mid}'. (duplicate within import)";
                } else {
                    $seenIds[$mid] = true;
                }
            }

            if ($rowErrors === []) {
                $validRows++;
            } else {
                $errors = array_merge($errors, $rowErrors);
            }
        }

        $summary = [
            'totalRows' => $totalRows,
            'validRows' => $validRows,
            'errorRows' => $totalRows - $validRows,
            'mode' => $mode,
            'class' => $class,
            'subject' => $subject,
        ];

        AuditLogger::record($actor, 'content.import_dry_run', 'content', 'import_dry_run', [
            'totalRows' => $totalRows,
            'validRows' => $validRows,
            'errorRows' => count($errors),
            'mode' => $mode,
        ]);

        Http::json([
            'ok' => true,
            'summary' => $summary,
            'errors' => array_values($errors),
            'warnings' => array_values($warnings),
        ]);
    }

    /**
     * POST /api/admin/content/import
     * Import CSV/JSON import with real rollback snapshot stored outside public/.
     */
    public function contentImport(): never
    {
        $actor = RoleMiddleware::requireCan('content.import');
        $body = Http::jsonBody();
        $json = $body['json'] ?? $body['data'] ?? null;
        $mode = strtolower(trim((string) ($body['mode'] ?? 'append')));
        $class = trim((string) ($body['class'] ?? 'class12'));
        $subject = strtolower(trim((string) ($body['subject'] ?? '')));
        $citation = substr(trim((string) ($body['citation'] ?? '')), 0, 255);
        $syllabusVersion = substr(trim((string) ($body['syllabusVersion'] ?? '')), 0, 80);
        $lastVerified = substr(trim((string) ($body['lastVerified'] ?? '')), 0, 40);
        $target = strtolower(trim((string) ($body['target'] ?? 'mcqs')));

        if (!is_string($json) || $json === '') Http::error('Invalid or missing "json" body.', 422);
        if (!in_array($mode, ['append', 'replace'], true)) Http::error('Invalid mode. Use append or replace.', 422);

        $rows = json_decode($json, true);
        if (!is_array($rows)) Http::error('JSON must be an array of objects.', 422);

        $snapshotId = 'import_' . gmdate('Ymd_His') . '_' . bin2hex(random_bytes(3));
        $subjects = $this->notes->subjectsIndex();
        $snapshotChapters = [];
        $importedCount = 0;
        $errors = [];

        // Capture full original chapter JSON snapshots before writing anything.
        $targets = [];
        foreach ($subjects as $subjectEntry) {
            if (!is_array($subjectEntry) || !isset($subjectEntry['c']) || !is_array($subjectEntry['c'])) continue;
            $subjectId = (string) ($subjectEntry['i'] ?? '');
            if ($subjectId === '') continue;
            $resolvedClass = Catalog::classForSubject($subjectId);
            if ($class !== '' && $resolvedClass !== $class) continue;
            if ($subject !== '' && !str_contains(strtolower($subjectId), $subject)) continue;
            foreach ($subjectEntry['c'] as $ch) {
                if (!is_array($ch)) continue;
                $rel = ltrim(str_replace('\\', '/', (string) ($ch['f'] ?? '')), '/');
                if ($rel === '' || !str_ends_with(strtolower($rel), '.json')) continue;
                $chapterId = (int) ($ch['i'] ?? 0);
                $chapter = $this->notes->readSafeJson($rel);
                if (!is_array($chapter)) continue;
                $snapshotChapters[] = [
                    'path' => $rel,
                    'chapterId' => $chapterId,
                    'data' => $chapter,
                ];
                $targets[] = ['path' => $rel, 'chapterId' => $chapterId, 'chapter' => $chapter];
            }
        }

        // Persist rollback snapshot outside public/ before mutating any chapter file.
        $snapshotDir = $this->importSnapshotDir();
        $snapshotPayload = [
            'snapshotId' => $snapshotId,
            'target' => $target,
            'class' => $class,
            'subject' => $subject,
            'mode' => $mode,
            'importedAt' => gmdate('Y-m-d\TH:i:s\Z'),
            'importedBy' => (int) ($actor['id'] ?? 0),
            'rowCount' => count($rows),
            'chapters' => $snapshotChapters,
        ];
        $snapshotJson = json_encode($snapshotPayload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($snapshotJson === false || @file_put_contents($snapshotDir . DIRECTORY_SEPARATOR . $snapshotId . '.json', $snapshotJson, LOCK_EX) === false) {
            Http::error('Failed to persist rollback snapshot before import.', 500);
        }

        foreach ($targets as $t) {
            $rel = $t['path'];
            $chapterId = $t['chapterId'];
            $chapter = $t['chapter'];

            $mcqs = ($mode === 'replace') ? [] : (is_array($chapter['mcqs'] ?? null) ? $chapter['mcqs'] : []);
            foreach ($rows as $row) {
                if (!is_array($row)) continue;
                $question = trim((string) ($row['question'] ?? $row['questionEn'] ?? ''));
                if ($question === '') continue;
                $mcqs[] = [
                    'id' => $row['id'] ?? 'import_' . uniqid(),
                    'questionEn' => $question,
                    'question' => $row['questionHi'] ?? $question,
                    'optionsEn' => $row['optionsEn'] ?? $row['options'] ?? [],
                    'options' => $row['optionsHi'] ?? $row['optionsEn'] ?? $row['options'] ?? [],
                    'correctIndex' => (int) ($row['correctIndex'] ?? 0),
                    'explanation' => $row['explanationEn'] ?? $row['explanation'] ?? '',
                    'explanationEn' => $row['explanationEn'] ?? $row['explanation'] ?? '',
                    'topicId' => $row['topicId'] ?? '',
                    'difficulty' => $row['difficulty'] ?? 'board',
                    'importedAt' => gmdate('Y-m-d\TH:i:s\Z'),
                    'importedBy' => (int) ($actor['id'] ?? 0),
                ];
                $importedCount++;
            }
            $chapter['mcqs'] = $mcqs;
            $chapter['updatedAt'] = gmdate('Y-m-d\TH:i:s\Z');
            $chapter['editedBy'] = (int) ($actor['id'] ?? 0);
            if (!$this->notes->writeSafeJson($rel, $chapter)) {
                $errors[] = "Failed to write chapter {$chapterId}. Import may be partial.";
                break;
            }
        }

        $provenanceRecord = [
            'snapshotId' => $snapshotId,
            'target' => $target,
            'source' => strtolower(trim((string) ($body['source'] ?? 'json'))),
            'citation' => $citation,
            'syllabusVersion' => $syllabusVersion,
            'lastVerified' => $lastVerified,
            'importedAt' => gmdate('Y-m-d\TH:i:s\Z'),
            'importedBy' => (int) ($actor['id'] ?? 0),
            'importedByName' => (string) ($actor['name'] ?? ''),
            'rowCount' => $importedCount,
            'errorCount' => count($errors),
            'mode' => $mode,
            'class' => $class,
            'subject' => $subject,
        ];
        try {
            $pdo = Database::pdo();
            $provKey = 'import_provenance_' . $snapshotId;
            $provJson = json_encode($provenanceRecord, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}';
            $nowExpr = Database::driver() === 'mysql' ? 'NOW()' : "datetime('now')";
            $uStmt = $pdo->prepare("UPDATE site_settings SET setting_value = :v, updated_at = {$nowExpr} WHERE setting_key = :k");
            $uStmt->execute([':k' => $provKey, ':v' => $provJson]);
            if ($uStmt->rowCount() === 0) {
                $iSql = Database::driver() === 'mysql'
                    ? 'INSERT INTO site_settings (setting_key, setting_value) VALUES (:k, :v)'
                    : 'INSERT OR IGNORE INTO site_settings (setting_key, setting_value) VALUES (:k, :v)';
                $pdo->prepare($iSql)->execute([':k' => $provKey, ':v' => $provJson]);
            }
        } catch (\Throwable) {
            // Non-fatal: audit log and snapshot file still record the batch.
        }

        $summary = [
            'importedRows' => $importedCount,
            'totalRows' => count($rows),
            'mode' => $mode,
            'class' => $class,
            'subject' => $subject,
            'snapshotId' => $snapshotId,
            'snapshotChapters' => count($snapshotChapters),
        ];

        AuditLogger::record($actor, 'content.import', 'content', $snapshotId, [
            'importedRows' => $importedCount,
            'totalRows' => count($rows),
            'mode' => $mode,
            'class' => $class,
            'subject' => $subject,
            'snapshotId' => $snapshotId,
            'snapshotChapters' => count($snapshotChapters),
        ]);

        Http::json([
            'ok' => true,
            'snapshotId' => $snapshotId,
            'importedCount' => $importedCount,
            'errorCount' => count($errors),
            'summary' => $summary,
            'errors' => array_values($errors),
        ]);
    }

    /**
     * POST /api/admin/content/import-rollback
     * Restores previous chapter JSON files from the stored rollback snapshot.
     */
    public function contentImportRollback(): never
    {
        $actor = RoleMiddleware::requireCan('content.import_rollback');
        $body = Http::jsonBody();
        $snapshotId = trim((string) ($body['snapshotId'] ?? ''));

        if ($snapshotId === '' || preg_match('/^import_[A-Za-z0-9_\-]+$/', $snapshotId) !== 1) {
            Http::error('A valid snapshotId is required.', 422);
        }

        $snapshotPath = $this->importSnapshotDir() . DIRECTORY_SEPARATOR . $snapshotId . '.json';
        if (!is_file($snapshotPath) || !is_readable($snapshotPath)) {
            Http::error('Rollback snapshot not found.', 404);
        }

        $snapshot = json_decode((string) file_get_contents($snapshotPath), true);
        if (!is_array($snapshot) || !is_array($snapshot['chapters'] ?? null)) {
            Http::error('Rollback snapshot is corrupt or incomplete.', 500);
        }

        $restoredCount = 0;
        $errors = [];
        foreach ($snapshot['chapters'] as $entry) {
            if (!is_array($entry) || empty($entry['path']) || !is_array($entry['data'] ?? null)) {
                $errors[] = 'Skipped malformed snapshot entry.';
                continue;
            }
            $rel = (string) $entry['path'];
            if (!$this->notes->writeSafeJson($rel, $entry['data'])) {
                $errors[] = "Failed to restore chapter {$rel}.";
                continue;
            }
            $restoredCount++;
        }

        AuditLogger::record($actor, 'content.import_rollback', 'content', $snapshotId, [
            'snapshotId' => $snapshotId,
            'restoredChapters' => $restoredCount,
            'errorCount' => count($errors),
        ]);

        if ($errors === []) {
            @unlink($snapshotPath);
        }

        Http::json([
            'ok' => $errors === [],
            'snapshotId' => $snapshotId,
            'restoredChapters' => $restoredCount,
            'errors' => $errors,
            'message' => $errors === []
                ? "Rollback complete. Restored {$restoredCount} chapter file(s)."
                : "Rollback completed with errors. Restored {$restoredCount} chapter file(s).",
        ], $errors === [] ? 200 : 500);
    }

    /**
     * GET /api/admin/content/provenance
     * Returns import provenance: source, citation, syllabus version,
     * last-verified date, and import actor per batch.
     */
    public function contentProvenance(): never
    {
        RoleMiddleware::requireCan('content.provenance');
        $targetFilter = strtolower(trim((string) ($_GET['target'] ?? '')));
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT setting_key, setting_value FROM site_settings WHERE setting_key LIKE :prefix');
        $stmt->execute([':prefix' => 'import_provenance_%']);
        $rows = $stmt->fetchAll();
        $provenance = [];
        foreach ($rows as $r) {
            $decoded = json_decode((string) $r['setting_value'], true);
            if (!is_array($decoded)) {
                continue;
            }
            if ($targetFilter !== '' && $targetFilter !== 'all' && strtolower((string) ($decoded['target'] ?? '')) !== $targetFilter) {
                continue;
            }
            $provenance[] = $decoded;
        }
        usort($provenance, static fn (array $a, array $b): int => strcmp((string) ($b['importedAt'] ?? ''), (string) ($a['importedAt'] ?? '')));
        $list = array_values($provenance);

        Http::json([
            'ok' => true,
            'provenance' => $list,
            'items' => $list,
        ]);
    }

    private function importSnapshotDir(): string
    {
        $dir = Env::resolvePath('database/import_snapshots');
        if (!is_dir($dir)) {
            @mkdir($dir, 0750, true);
        }
        if (is_dir($dir) && is_writable($dir)) {
            return $dir;
        }
        $fallback = $this->notes->cacheDir() . DIRECTORY_SEPARATOR . 'import_snapshots';
        if (!is_dir($fallback)) {
            @mkdir($fallback, 0750, true);
        }
        return $fallback;
    }
}
