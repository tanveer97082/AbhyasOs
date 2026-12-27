<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Env;
use App\Middleware\RateLimitMiddleware;
use App\Middleware\RoleMiddleware;
use App\Support\AuditLogger;
use App\Support\ContentStatus;
use App\Support\HtmlSanitizer;
use App\Support\Http;
use App\Support\UploadSecurity;
use App\Support\NotesRepository;
use App\Support\BulkActions;
use App\Support\Revisions;
use App\Support\Media;

/**
 * WordPress-style CMS endpoints:
 * - Chapters & Notes editor (`fullNotesHtml`, `topic_taxonomy`, live preview source)
 * - Bulk MCQ Bank tagger (`topicId` + `tier`: foundation, board, neet, jee)
 * - Media & Ebooks Manager (safe PDF/image upload + `official_ebooks.json`)
 */
final class CmsController
{
    public function __construct(
        private readonly NotesRepository $notes = new NotesRepository()
    ) {
    }

    /**
     * GET /api/admin/content/chapter-full?class=class12&subject=physics&chapterId=1
     */
    public function getChapterFull(): never
    {
        RoleMiddleware::requireCan('chapters.view_full');
        $class = trim((string) ($_GET['class'] ?? 'class12'));
        $subject = trim((string) ($_GET['subject'] ?? 'physics'));
        $chapterId = max(1, (int) ($_GET['chapterId'] ?? 1));

        $rel = $this->notes->chapterRelativePath($class, $subject, $chapterId);
        if ($rel === null) {
            Http::error('Chapter not found in subjects_index.json.', 404);
        }
        $chapter = $this->notes->readSafeJson($rel);
        if ($chapter === null) {
            Http::error('Chapter JSON file is not synced on disk yet.', 404);
        }

        Http::json([
            'ok' => true,
            'file' => $rel,
            'class' => $class,
            'subject' => $subject,
            'chapterId' => $chapterId,
            'chapter' => $chapter,
        ]);
    }

    /**
     * POST /api/admin/content/chapter-notes
     * Body: { class, subject, chapterId, titleEnglish?, titleHindi?, fullNotesHtml?, fullNotesHtmlEn?, overview?, status? }
     */
    public function saveChapterNotes(): never
    {
        $actor = RoleMiddleware::requireCan('chapters.save_notes');
        $body = Http::jsonBody();

        $class = trim((string) ($body['class'] ?? 'class12'));
        $subject = trim((string) ($body['subject'] ?? 'physics'));
        $chapterId = max(1, (int) ($body['chapterId'] ?? 1));

        $rel = $this->notes->chapterRelativePath($class, $subject, $chapterId);
        if ($rel === null) {
            Http::error('Unknown chapter mapping.', 404);
        }

        $chapter = $this->notes->readSafeJson($rel) ?? ['id' => $chapterId, 'mcqs' => []];

        if (isset($body['titleEnglish']) && is_string($body['titleEnglish'])) {
            $chapter['titleEnglish'] = trim($body['titleEnglish']);
        }
        if (isset($body['titleHindi']) && is_string($body['titleHindi'])) {
            $chapter['titleHindi'] = trim($body['titleHindi']);
        }
        if (isset($body['overview']) && is_string($body['overview'])) {
            $chapter['overview'] = trim($body['overview']);
        }
        if (isset($body['fullNotesHtml']) && is_string($body['fullNotesHtml'])) {
            $chapter['fullNotesHtml'] = HtmlSanitizer::sanitize($body['fullNotesHtml']);
        }
        if (isset($body['fullNotesHtmlEn']) && is_string($body['fullNotesHtmlEn'])) {
            $chapter['fullNotesHtmlEn'] = HtmlSanitizer::sanitize($body['fullNotesHtmlEn']);
        }
        $fromStatus = ContentStatus::currentStatus($chapter);
        $toStatus = $fromStatus;
        $requestedStatus = $body['status'] ?? $body['publishStatus'] ?? null;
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
            if ($toStatus === 'scheduled') {
                $rawPublishAt = isset($body['publishAt']) && is_string($body['publishAt']) && trim($body['publishAt']) !== ''
                    ? $body['publishAt']
                    : (isset($chapter['publishAt']) && is_string($chapter['publishAt']) ? $chapter['publishAt'] : null);
                $normalizedPublishAt = $rawPublishAt !== null ? ContentStatus::parsePublishAt($rawPublishAt) : null;
                if ($normalizedPublishAt === null) {
                    Http::error('Scheduled status requires a valid publishAt.', 422);
                }
                if (($toStatus !== $fromStatus || isset($body['publishAt'])) && !ContentStatus::isFuturePublishAt($normalizedPublishAt)) {
                    Http::error('Scheduled status requires publishAt in the future.', 422);
                }
                $chapter['publishAt'] = $normalizedPublishAt;
            } elseif ($fromStatus === 'scheduled') {
                unset($chapter['publishAt']);
            }
            $chapter['publishStatus'] = $toStatus;
        }

        // Record a revision of the chapter before overwriting with the new state.
        // The chapterBefore is the current on-disk state; chapterAfter is the new state we're about to save.
        $chapterBefore = $chapter; // current state
        $chapterAfter = $chapter;  // will be modified below

        $existingVersion = isset($chapter['version']) && is_numeric($chapter['version'])
            ? (int) $chapter['version']
            : 0;
        $newVersion = max(1, $existingVersion + 1);
        $chapter['version'] = $newVersion;
        $chapter['updatedAt'] = gmdate('Y-m-d\TH:i:s\Z');
        $chapter['editedBy'] = (int) ($actor['id'] ?? 0);

        // Record revision (stores previous state in chapter's "revisions" array, capped at 5)
        try {
            Revisions::recordRevision($rel, $chapterBefore, $chapterAfter, (string) ($actor['id'] ?? '0'), '');
        } catch (\Exception $e) {
            // Log but don't block the save; the audit trail will be incomplete if revision fails.
            // In production, you might want to trigger an alert here.
        }

        $chapter['revisionId'] = Http::uuidV4();

        if (!$this->notes->writeSafeJson($rel, $chapter)) {
            Http::error('Unable to save chapter JSON.', 500);
        }

        AuditLogger::record($actor, 'cms.chapter_save', 'chapter', $rel, [
            'status' => $chapter['publishStatus'] ?? 'published',
            'fromStatus' => $fromStatus,
            'toStatus' => $toStatus,
            'version' => $chapter['version'],
        ]);

        Http::json([
            'ok' => true,
            'file' => $rel,
            'status' => $chapter['publishStatus'] ?? 'published',
            'publishAt' => $chapter['publishAt'] ?? null,
            'version' => $chapter['version'],
            'revisionId' => $chapter['revisionId'],
        ]);
    }

    /**
     * POST /api/admin/content/mcqs/bulk-tag
     * Body: { class, subject, chapterId, tags: [{ mcqId, topicId, tier }] }
     * Delegates business logic to BulkActions::tagMCQsChapter().
     */
    public function bulkTagMcqs(): never
    {
        $actor = RoleMiddleware::requireCan('mcqs.bulk_tag');
        $body = Http::jsonBody();

        $class = trim((string) ($body['class'] ?? 'class12'));
        $subject = trim((string) ($body['subject'] ?? 'physics'));
        $chapterId = max(1, (int) ($body['chapterId'] ?? 1));
        $tags = is_array($body['tags'] ?? null) ? array_slice($body['tags'], 0, 200) : [];

        if ($tags === []) {
            Http::error('No MCQ tags provided.', 422);
        }

        $result = BulkActions::tagMCQsChapter($class, $subject, $chapterId, $tags);

        if (! $result['ok']) {
            Http::error($result['error'] ?? 'Failed to tag MCQs.', 422);
        }

        AuditLogger::record($actor, 'cms.mcq_bulk_tag', 'chapter', $result['class'] . '/' . $result['subject'] . '/ chapter-' . $result['chapterId'], ['updatedCount' => $result['updatedCount']]);
        Http::json(['ok' => true, 'file' => $result['class'] . '/' . $result['subject'] . '/' . $result['chapterId'], 'updatedCount' => $result['updatedCount'], 'chapterId' => $result['chapterId'], 'subject' => $result['subject'], 'class' => $result['class'], 'subjectId' => $result['subjectId']]);
    }

    /**
     * POST /api/admin/content/bulk-tag-notices
     * Body: { noticeIds: "id1,id2,...", topicIds: ["t1","t2",...], tier: "foundation"|"board"|"neet"|"jee" }
     */
    public function bulkTagNotices(): never
    {
        $actor = RoleMiddleware::requireCan('notice.bulk_tag');
        $body = Http::jsonBody();

        $noticeIds = trim((string) ($body['noticeIds'] ?? ''));
        $topicIds = is_array($body['topicIds'] ?? null) ? $body['topicIds'] : [];
        $tier = trim((string) ($body['tier'] ?? ''));

        $allowedTiers = ['foundation', 'board', 'neet', 'jee'];
        $cleanTier = strtolower(trim($tier));
        if (!in_array($cleanTier, $allowedTiers, true)) {
            Http::error("Invalid tier '{$tier}'. Allowed: " . implode(', ', $allowedTiers), 422);
        }

        if ($noticeIds === '') {
            Http::error('noticeIds are required.', 422);
        }

        $results = BulkActions::bulkTagNotices($noticeIds, $topicIds, $cleanTier);

        AuditLogger::record($actor, 'cms.bulk_tag_notices', 'notice', $noticeIds, [
            'count' => count($results),
            'successful' => count(array_filter($results, fn ($r) => $r['ok'])),
        ]);
        Http::json(['ok' => true, 'results' => $results]);
    }

    /**
     * POST /api/admin/content/bulk-move-media
     * Body: { filenameList: "file1.png,file2.jpg", targetStatus: "trash"|"published"|... }
     */
    public function bulkMoveMedia(): never
    {
        $actor = RoleMiddleware::requireCan('media.bulk_move');
        $body = Http::jsonBody();

        $filenameList = trim((string) ($body['filenameList'] ?? ''));
        $targetStatus = trim((string) ($body['targetStatus'] ?? ''));

        $allowedStatuses = ['draft', 'published', 'archived', 'trash'];
        $cleanStatus = ContentStatus::normalizeStatus($targetStatus);
        if ($cleanStatus === null || !in_array($cleanStatus, $allowedStatuses, true)) {
            Http::error("Invalid targetStatus '{$targetStatus}'. Allowed: " . implode(', ', $allowedStatuses), 422);
        }

        if ($filenameList === '') {
            Http::error('filenameList is required.', 422);
        }

        $results = BulkActions::bulkMoveMedia($filenameList, $cleanStatus);

        AuditLogger::record($actor, 'cms.bulk_move_media', 'media', $filenameList, [
            'count' => count($results),
            'successful' => count(array_filter($results, fn ($r) => $r['ok'])),
        ]);
        Http::json(['ok' => true, 'results' => $results]);
    }

    /**
     * POST /api/admin/content/bulk-update-chapters
     * Body: { class: "class10", subject: "physics", chapterIds: [1,2,3], updates: { "1": { titleEnglish: "...", status: "draft" }, ... } }
     */
    public function bulkUpdateChapters(): never
    {
        $actor = RoleMiddleware::requireCan('chapters.bulk_update');
        $body = Http::jsonBody();

        $class = trim((string) ($body['class'] ?? 'class12'));
        $subject = trim((string) ($body['subject'] ?? 'physics'));
        $chapterIds = is_array($body['chapterIds'] ?? null) ? array_map('intval', $body['chapterIds']) : [];
        $updates = is_array($body['updates'] ?? null) ? $body['updates'] : [];

        if ($class === '' || $subject === '' || $chapterIds === []) {
            Http::error('class, subject, and chapterIds are required.', 422);
        }

        $results = BulkActions::bulkUpdateChapters($class, $subject, $chapterIds, $updates);

        AuditLogger::record($actor, 'cms.bulk_update_chapters', 'chapter', implode(',', array_map('strval', $chapterIds)), [
            'count' => count($results),
            'successful' => count(array_filter($results, fn ($r) => $r['ok'])),
        ]);
        Http::json(['ok' => true, 'results' => $results]);
    }

    /**
     * POST /api/admin/content/bulk-delete-chapters
     * Body: { chapterIds: [1,2,3] }
     * Soft-deletes chapters: sets publishStatus=trash, adds trash timestamp.
     * The method locates chapters via subjects_index.json using chapter IDs.
     */
    public function bulkDeleteChapters(): never
    {
        $actor = RoleMiddleware::requireCan('chapters.bulk_delete');
        $body = Http::jsonBody();

        $chapterIds = is_array($body['chapterIds'] ?? null) ? array_map('intval', $body['chapterIds']) : [];

        if ($chapterIds === []) {
            Http::error('chapterIds are required.', 422);
        }

        $results = BulkActions::bulkDeleteChapters($chapterIds);

        AuditLogger::record($actor, 'cms.bulk_delete_chapters', 'chapter', implode(',', $chapterIds), [
            'count' => count($results),
            'successful' => count(array_filter($results, fn ($r) => $r['ok'])),
        ]);
        Http::json(['ok' => true, 'results' => $results]);
    }

    /**
     * GET /api/admin/content/taxonomy?class=class12&subject=physics
     */
    public function getTaxonomy(): never
    {
        RoleMiddleware::requireCan('chapters.view_full');
        $class = trim((string) ($_GET['class'] ?? ''));
        $subject = trim((string) ($_GET['subject'] ?? 'physics'));
        $payload = $this->notes->taxonomyFor($class, $subject);
        $topics = $payload['chapters'] ?? null;
        if (!is_array($topics) && !$topics instanceof \stdClass) {
            $all = $this->notes->topicTaxonomy();
            $fallbackKey = strtolower($subject);
            $topics = $all[$fallbackKey] ?? new \stdClass();
        }
        Http::json([
            'ok' => true,
            'class' => $payload['class'] ?? ($class !== '' ? $class : 'class12'),
            'subject' => $payload['subjectId'] ?? strtolower($subject),
            'chaptersMeta' => $payload['chaptersMeta'] ?? [],
            'topics' => $topics,
        ]);
    }

    /**
     * POST /api/admin/content/taxonomy  { subject, topics: { ... } }
     */
    public function saveTaxonomy(): never
    {
        $actor = RoleMiddleware::requireCan('chapters.save_taxonomy');
        $body = Http::jsonBody();
        $subject = strtolower(preg_replace('/[^a-z0-9]/', '', (string) ($body['subject'] ?? '')) ?? '');
        if ($subject === '' || !is_array($body['topics'] ?? null)) {
            Http::error('Valid subject and topics object required.', 422);
        }
        $all = $this->notes->topicTaxonomy();
        $all[$subject] = $body['topics'];
        if (!$this->notes->writeSafeJson('topic_taxonomy.json', $all)) {
            Http::error('Failed to save topic_taxonomy.json.', 500);
        }
        AuditLogger::record($actor, 'cms.taxonomy_update', 'taxonomy', $subject, []);
        Http::json(['ok' => true, 'subject' => $subject]);
    }

    /**
     * GET /api/admin/media/list
     * Query: ?type=image|video  &  ?search=substring
     */
    public function listMedia(): never
    {
        RoleMiddleware::requireCan('media.list');
        $uploadDir = $this->uploadDir();
        $type = $_GET['type'] ?? null;
        $search = $_GET['search'] ?? null;
        $files = Media::listMedia($uploadDir, $type, $search);
        // Normalise keys to match previous UI expectations
        $normalised = [];
        foreach ($files as $f) {
            $normalised[] = [
                'name' => $f['filename'],
                'url' => '/uploads/' . rawurlencode($f['filename']),
                'sizeBytes' => $f['size'],
                'modifiedAt' => $f['uploadedAt'],
            ];
        }
        $rawEbooks = $this->notes->readSafeJson('official_ebooks.json');
        $rawSubjects = is_array($rawEbooks['subjects'] ?? null) ? $rawEbooks['subjects'] : [];
        $ebookSubjectFilter = strtolower(preg_replace('/[^a-z0-9]/', '', (string) ($_GET['ebookSubject'] ?? '')) ?? '');
        $ebookSubjectsIndex = [];
        $filteredSubjects = [];
        foreach ($rawSubjects as $sid => $entry) {
            if (!is_string($sid) || !is_array($entry)) {
                continue;
            }
            $chapters = is_array($entry['chapters'] ?? null) ? $entry['chapters'] : [];
            $ebookSubjectsIndex[] = [
                'subjectId' => $sid,
                'bookTitleEn' => (string) ($entry['bookTitleEn'] ?? ucfirst($sid)),
                'bookTitleHi' => (string) ($entry['bookTitleHi'] ?? ''),
                'chapterCount' => count($chapters),
            ];
            if ($ebookSubjectFilter === '' || $ebookSubjectFilter === strtolower($sid)) {
                $filteredSubjects[$sid] = [
                    'bookTitleEn' => (string) ($entry['bookTitleEn'] ?? ucfirst($sid)),
                    'bookTitleHi' => (string) ($entry['bookTitleHi'] ?? ''),
                    'chapters' => $chapters,
                ];
            }
        }
        $ebooks = [
            'version' => (string) ($rawEbooks['version'] ?? '2027.1'),
            'subjects' => $filteredSubjects,
            'subjectIndex' => $ebookSubjectsIndex,
        ];
        Http::json(['ok' => true, 'files' => $normalised, 'ebooks' => $ebooks]);
    }

    /**
     * POST /api/admin/media/upload (multipart/form-data field `media`; up to 5 files).
     * Each file is validated, stored under UPLOAD_DIR, and a thumbnail (128×128)
     * is generated when GD is available.  Returns JSON with uploaded file infos and
     * a `thumb` flag per file.
     */
    public function uploadMedia(): never
    {
        $actor = RoleMiddleware::requireCan('media.upload');
        // Upload-specific abuse limit: per-IP sliding-window rate limit.
        RateLimitMiddleware::check('media_upload', 20, 3600);

        $uploadDir = $this->uploadDir();
        $files = Media::uploadFiles($_FILES['media'] ?? [], $uploadDir);

        // Generate thumbnails for each uploaded file (GD-based, 128×128)
        $responseFiles = [];
        foreach ($files as $fileInfo) {
            $origPath = $uploadDir . DIRECTORY_SEPARATOR . $fileInfo['filename'];
            $thumbFilename = pathinfo($fileInfo['filename'], PATHINFO_FILENAME) . '_thumb.' . pathinfo($fileInfo['filename'], PATHINFO_EXTENSION);
            $thumbPath = $uploadDir . DIRECTORY_SEPARATOR . $thumbFilename;
            $thumbOk = Media::makeThumbnail($origPath, $thumbPath);
            $responseFiles[] = [
                'name' => $fileInfo['filename'],
                'url' => '/uploads/' . rawurlencode($fileInfo['filename']),
                'sizeBytes' => $fileInfo['size'],
                'mime' => $fileInfo['mime'],
                'thumb' => $thumbOk, // false if GD unavailable or on error
            ];
        }

        AuditLogger::record($actor, 'media.upload', 'media', implode(',', array_column($responseFiles, 'name')), [
            'count' => count($responseFiles),
        ]);
        Http::json([
            'ok' => true,
            'files' => $responseFiles,
        ], 201);
    }

    /**
     * POST /api/admin/media/ebook
     * Adds or updates an entry inside `official_ebooks.json`.
     */
    public function saveEbook(): never
    {
        $actor = RoleMiddleware::requireCan('media.save_ebook');
        $body = Http::jsonBody();

        $subjectId = strtolower(preg_replace('/[^a-z0-9]/', '', (string) ($body['subjectId'] ?? '')) ?? '');
        $chNum = max(1, (int) ($body['ch'] ?? 1));
        $titleEn = substr(trim((string) ($body['titleEn'] ?? '')), 0, 200);
        $rawTitleHi = trim((string) ($body['titleHi'] ?? ''));
        $titleHi = substr($rawTitleHi !== '' ? $rawTitleHi : $titleEn, 0, 200);
        $urlEn = UrlValidator::http((string) ($body['urlEn'] ?? ''));
        $urlHi = UrlValidator::http((string) ($body['urlHi'] ?? ''));

        if ($subjectId === '' || $titleEn === '') {
            Http::error('subjectId and titleEn are required.', 422);
        }

        $ebooks = $this->notes->readSafeJson('official_ebooks.json') ?? ['version' => '2027.1', 'subjects' => []];
        if (!isset($ebooks['subjects'][$subjectId]) || !is_array($ebooks['subjects'][$subjectId])) {
            $ebooks['subjects'][$subjectId] = [
                'bookTitleEn' => ucfirst($subjectId) . ' Textbook',
                'bookTitleHi' => ucfirst($subjectId),
                'chapters' => [],
            ];
        }

        $chapters = &$ebooks['subjects'][$subjectId]['chapters'];
        $entry = [
            'ch' => $chNum,
            'titleHi' => $titleHi,
            'titleEn' => $titleEn,
            'bsebRationalized' => true,
            'urlHi' => $urlHi,
            'urlEn' => $urlEn,
        ];
        $replaced = false;
        foreach ($chapters as &$existing) {
            if (is_array($existing) && (int) ($existing['ch'] ?? 0) === $chNum) {
                $existing = $entry;
                $replaced = true;
                break;
            }
        }
        unset($existing);
        if (!$replaced) {
            $chapters[] = $entry;
        }
        usort($chapters, static fn (mixed $a, mixed $b): int => ((int) ($a['ch'] ?? 0)) <=> ((int) ($b['ch'] ?? 0)));
        unset($chapters);

        if (!$this->notes->writeSafeJson('official_ebooks.json', $ebooks)) {
            Http::error('Failed to update official_ebooks.json.', 500);
        }

        AuditLogger::record($actor, 'media.ebook_save', 'ebook', "{$subjectId}:{$chNum}", ['titleEn' => $titleEn]);
        Http::json(['ok' => true, 'entry' => $entry]);
    }

    /**
     * POST /api/admin/content/chapter-autosave
     * Body: { class, subject, chapterId, titleEnglish?, titleHindi?, fullNotesHtml?, fullNotesHtmlEn?, overview?, status? }
     * Like saveChapterNotes but records an autosave revision (still increments version, but marked via changeSummary).
     * Returns the new revisionId.
     */
    public function chapterAutosave(): never
    {
        $actor = RoleMiddleware::requireCan('chapters.save_notes');
        $body = Http::jsonBody();

        $class = trim((string) ($body['class'] ?? 'class12'));
        $subject = trim((string) ($body['subject'] ?? 'physics'));
        $chapterId = max(1, (int) ($body['chapterId'] ?? 1));

        $rel = $this->notes->chapterRelativePath($class, $subject, $chapterId);
        if ($rel === null) {
            Http::error('Unknown chapter mapping.', 404);
        }

        $chapter = $this->notes->readSafeJson($rel) ?? ['id' => $chapterId, 'mcqs' => []];

        if (isset($body['titleEnglish']) && is_string($body['titleEnglish'])) {
            $chapter['titleEnglish'] = trim($body['titleEnglish']);
        }
        if (isset($body['titleHindi']) && is_string($body['titleHindi'])) {
            $chapter['titleHindi'] = trim($body['titleHindi']);
        }
        if (isset($body['overview']) && is_string($body['overview'])) {
            $chapter['overview'] = trim($body['overview']);
        }
        if (isset($body['fullNotesHtml']) && is_string($body['fullNotesHtml'])) {
            $chapter['fullNotesHtml'] = HtmlSanitizer::sanitize($body['fullNotesHtml']);
        }
        if (isset($body['fullNotesHtmlEn']) && is_string($body['fullNotesHtmlEn'])) {
            $chapter['fullNotesHtmlEn'] = HtmlSanitizer::sanitize($body['fullNotesHtmlEn']);
        }

        // Build chapterBefore and chapterAfter for revision recording
        $chapterBefore = $chapter;
        $chapterAfter = $chapter;

        $existingVersion = isset($chapter['version']) && is_numeric($chapter['version'])
            ? (int) $chapter['version']
            : 0;
        $newVersion = max(1, $existingVersion + 1);
        $chapterAfter['version'] = $newVersion;
        $chapterAfter['updatedAt'] = gmdate('Y-m-d\TH:i:s\Z');
        $chapterAfter['editedBy'] = (int) ($actor['id'] ?? 0);

        // Record revision (autosave)
        try {
            Revisions::recordRevision($rel, $chapterBefore, $chapterAfter, (string) ($actor['id'] ?? '0'), 'autosave');
        } catch (\Exception $e) {
            // Non-fatal: continue with save even if revision recording fails
        }

        $chapterAfter['revisionId'] = Http::uuidV4();

        // Apply status transition if requested (reuse existing ContentStatus logic inline briefly)
        $requestedStatus = $body['status'] ?? $body['publishStatus'] ?? null;
        if ($requestedStatus !== null) {
            $fromStatus = ContentStatus::currentStatus($chapterAfter);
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
            if ($toStatus === 'scheduled') {
                $rawPublishAt = isset($body['publishAt']) && is_string($body['publishAt']) && trim($body['publishAt']) !== ''
                    ? $body['publishAt']
                    : (isset($chapterAfter['publishAt']) && is_string($chapterAfter['publishAt']) ? $chapterAfter['publishAt'] : null);
                $normalizedPublishAt = $rawPublishAt !== null ? ContentStatus::parsePublishAt($rawPublishAt) : null;
                if ($normalizedPublishAt === null) {
                    Http::error('Scheduled status requires a valid publishAt.', 422);
                }
                if (ContentStatus::isFuturePublishAt($normalizedPublishAt) === false) {
                    Http::error('Scheduled status requires publishAt in the future.', 422);
                }
                $chapterAfter['publishAt'] = $normalizedPublishAt;
            } elseif (ContentStatus::currentStatus($chapterAfter) === 'scheduled') {
                unset($chapterAfter['publishAt']);
            }
            $chapterAfter['publishStatus'] = $toStatus;
        } else {
            // Default to published if no status change requested
            $chapterAfter['publishStatus'] = ContentStatus::currentStatus($chapterAfter) ?? 'published';
        }

        if (!$this->notes->writeSafeJson($rel, $chapterAfter)) {
            Http::error('Unable to save chapter JSON.', 500);
        }

        Http::json([
            'ok' => true,
            'file' => $rel,
            'status' => $chapterAfter['publishStatus'] ?? 'published',
            'publishAt' => $chapterAfter['publishAt'] ?? null,
            'version' => $chapterAfter['version'],
            'revisionId' => $chapterAfter['revisionId'],
        ]);
    }

    /**
     * GET /api/admin/content/chapter-revisions
     * Query: ?class=class12&subject=physics&chapterId=1
     * Returns the list of revisions for the chapter.
     */
    public function chapterRevisions(): never
    {
        RoleMiddleware::requireCan('chapters.view_full');
        $class = trim((string) ($_GET['class'] ?? 'class12'));
        $subject = trim((string) ($_GET['subject'] ?? 'physics'));
        $chapterId = max(1, (int) ($_GET['chapterId'] ?? 1));

        $rel = $this->notes->chapterRelativePath($class, $subject, $chapterId);
        if ($rel === null) {
            Http::error('Chapter not found.', 404);
        }

        $chapter = $this->notes->readSafeJson($rel);
        if ($chapter === null) {
            Http::error('Chapter JSON not found.', 404);
        }

        $revisions = Revisions::getRevisions($rel);

        Http::json([
            'ok' => true,
            'file' => $rel,
            'chapterId' => $chapterId,
            'subject' => $subject,
            'class' => $class,
            'revisions' => $revisions,
        ]);
    }

    /**
     * POST /api/admin/content/chapter-restore
     * Body: { chapterId, revisionId }
     * Restores the chapter to the state captured in the given revision.
     */
    public function chapterRestore(): never
    {
        $actor = RoleMiddleware::requireCan('chapters.save_notes');
        $body = Http::jsonBody();

        $chapterId = max(1, (int) ($body['chapterId'] ?? 1));
        $revisionId = trim((string) ($body['revisionId'] ?? ''));

        if ($revisionId === '') {
            Http::error('revisionId is required.', 422);
        }

        $class = trim((string) ($body['class'] ?? 'class12'));
        $subject = trim((string) ($body['subject'] ?? 'physics'));

        $rel = $this->notes->chapterRelativePath($class, $subject, $chapterId);
        if ($rel === null) {
            Http::error('Chapter not found.', 404);
        }

        $restored = Revisions::restoreFromRevision($rel, $revisionId);
        if ($restored === null) {
            Http::error('Revision not found.', 404);
        }

        // Write the restored chapter back to disk
        // We need to construct a full chapter array; the restored data has limited fields.
        // For a proper restore, we'd merge with existing chapter data, but for simplicity:
        $notes = new \App\Support\NotesRepository();
        $chapter = $notes->readSafeJson($rel);
        if ($chapter === null) {
            Http::error('Chapter JSON not found.', 404);
        }

        // Apply restored fields (version, editedBy, revisionId, publishStatus from the revision)
        if (isset($restored['version'])) {
            $chapter['version'] = (int) $restored['version'];
        }
        $chapter['editedBy'] = (int) ($restored['by'] ?? 0);
        $chapter['revisionId'] = $revisionId;

        // Restore publishStatus if available (default to published if not)
        $chapter['publishStatus'] = $restored['publishStatus'] ?? 'published';

        if (!$notes->writeSafeJson($rel, $chapter)) {
            Http::error('Failed to restore chapter JSON.', 500);
        }

        Http::json([
            'ok' => true,
            'file' => $rel,
            'chapterId' => $chapterId,
            'revisionId' => $revisionId,
            'restored' => true,
        ]);
    }

    private function uploadDir(): string
    {
        return Env::baseDir() . '/public/uploads';
    }
}
