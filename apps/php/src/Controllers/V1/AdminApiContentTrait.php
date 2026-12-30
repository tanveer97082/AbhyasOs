<?php
declare(strict_types=1);

namespace App\Controllers\V1;

use App\Config\Database;
use App\Config\Env;
use App\Middleware\AuthMiddleware;
use App\Middleware\RoleMiddleware;
use App\Support\Catalog;
use App\Support\ContentStatus;
use App\Support\Http;
use App\Support\NotesRepository;

/**
 * Stable read contracts for notes, MCQs, notices, media, users, and reports.
 */
trait AdminApiContentTrait
{
    /**
     * GET /api/v1/notes — list notes/chapters.
     * Query: ?subject, ?class, ?status, ?q, ?page, ?limit
     */
    public function notes(): never
    {
        AuthMiddleware::requireUser();
        $notes = new NotesRepository();
        $subject = strtolower(trim((string) ($_GET['subject'] ?? '')));
        $class = strtolower(trim((string) ($_GET['class'] ?? '')));
        $status = strtolower(trim((string) ($_GET['status'] ?? '')));
        $q = strtolower(trim((string) ($_GET['q'] ?? '')));

        if ($status !== '' && !in_array($status, ContentStatus::STATUSES, true)) {
            Http::error('Invalid status filter. Use ' . implode(', ', ContentStatus::STATUSES) . '.', 422);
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
}
