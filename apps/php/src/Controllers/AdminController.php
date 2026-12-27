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
        AuditLogger::record($actor, 'user.role_change', 'user', (string) $userId, ['from' => $oldRole, 'to' => $newRole], $oldRole, $newRole);

        Http::json(['ok' => true, 'userId' => $userId, 'role' => $newRole]);
    }

    public function toggleUserBan(): never
    {
        $actor = RoleMiddleware::requireCan('users.ban');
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

    public function updateChapter(): never
    {
        $body = Http::jsonBody(4 * 1024 * 1024);
        $actor = RoleMiddleware::requireCan(!empty($body['mcqId']) ? 'chapters.tag_mcq' : 'chapters.update');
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
        $pdo = Database::pdo();
        $pdo->prepare(
            'INSERT INTO content_reports (reporter_id, target_type, subject_id, chapter_id, item_ref, reason, message)
             VALUES (:rid, :tt, :sid, :chid, :iref, :reason, :msg)'
        )->execute([
            ':rid' => (int) $user['id'],
            ':tt' => $targetType,
            ':sid' => substr(trim(Http::bodyString($body, 'subjectId')), 0, 64),
            ':chid' => max(0, Http::bodyInt($body, 'chapterId')),
            ':iref' => substr(trim(Http::bodyString($body, 'itemRef')), 0, 160),
            ':reason' => substr(trim(Http::bodyString($body, 'reason', 'mistake')), 0, 80),
            ':msg' => $message,
        ]);
        Http::json(['ok' => true, 'reportId' => (int) $pdo->lastInsertId()], 201);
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
}
