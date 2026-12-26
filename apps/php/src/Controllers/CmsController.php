<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Env;
use App\Middleware\RoleMiddleware;
use App\Support\AuditLogger;
use App\Support\Http;
use App\Support\NotesRepository;

/**
 * WordPress-style CMS endpoints:
 * - Chapters & Notes editor (`fullNotesHtml`, `topic_taxonomy`, live preview source)
 * - Bulk MCQ Bank tagger (`topicId` + `tier`: foundation, board, neet, jee)
 * - Media & Ebooks Manager (safe PDF/image upload + `official_ebooks.json`)
 */
final class CmsController
{
    private const ALLOWED_UPLOAD_EXT = ['pdf', 'png', 'jpg', 'jpeg', 'webp'];
    private const ALLOWED_UPLOAD_MIMES = [
        'application/pdf',
        'image/png',
        'image/jpeg',
        'image/webp',
    ];
    private const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

    public function __construct(
        private readonly NotesRepository $notes = new NotesRepository()
    ) {
    }

    /**
     * GET /api/admin/content/chapter-full?class=class12&subject=physics&chapterId=1
     */
    public function getChapterFull(): never
    {
        RoleMiddleware::requireAnyCapability(['edit_chapters', 'publish_chapters', 'manage_mcqs']);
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
        $actor = RoleMiddleware::requireAnyCapability(['edit_chapters', 'publish_chapters']);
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
            $chapter['fullNotesHtml'] = $body['fullNotesHtml'];
        }
        if (isset($body['fullNotesHtmlEn']) && is_string($body['fullNotesHtmlEn'])) {
            $chapter['fullNotesHtmlEn'] = $body['fullNotesHtmlEn'];
        }
        if (isset($body['status']) && in_array($body['status'], ['draft', 'published'], true)) {
            if ($body['status'] === 'published' && !RoleMiddleware::hasCapability($actor, 'publish_chapters')) {
                Http::error('Publishing requires the publish_chapters capability.', 403);
            }
            $chapter['publishStatus'] = $body['status'];
        }

        if (!$this->notes->writeSafeJson($rel, $chapter)) {
            Http::error('Unable to save chapter JSON.', 500);
        }

        AuditLogger::record($actor, 'cms.chapter_save', 'chapter', $rel, [
            'status' => $chapter['publishStatus'] ?? 'published',
        ]);

        Http::json(['ok' => true, 'file' => $rel, 'status' => $chapter['publishStatus'] ?? 'published']);
    }

    /**
     * POST /api/admin/content/mcqs/bulk-tag
     * Body: { class, subject, chapterId, tags: [{ mcqId, topicId, tier }] }
     */
    public function bulkTagMcqs(): never
    {
        $actor = RoleMiddleware::requireCapability('manage_mcqs');
        $body = Http::jsonBody();

        $class = trim((string) ($body['class'] ?? 'class12'));
        $subject = trim((string) ($body['subject'] ?? 'physics'));
        $chapterId = max(1, (int) ($body['chapterId'] ?? 1));
        $tags = is_array($body['tags'] ?? null) ? array_slice($body['tags'], 0, 200) : [];

        if ($tags === []) {
            Http::error('No MCQ tags provided.', 422);
        }

        $rel = $this->notes->chapterRelativePath($class, $subject, $chapterId);
        if ($rel === null) {
            Http::error('Unknown chapter mapping.', 404);
        }
        $chapter = $this->notes->readSafeJson($rel);
        if ($chapter === null || !is_array($chapter['mcqs'] ?? null)) {
            Http::error('Chapter MCQs not found on disk.', 404);
        }

        $layerMap = ['foundation' => 1, 'board' => 2, 'neet' => 3, 'jee' => 4];
        $levelMap = ['foundation' => 'L1', 'board' => 'L2', 'neet' => 'L3', 'jee' => 'L4'];
        $tagMap = [];
        foreach ($tags as $t) {
            if (is_array($t) && !empty($t['mcqId'])) {
                $tagMap[(string) $t['mcqId']] = $t;
            }
        }

        $updatedCount = 0;
        foreach ($chapter['mcqs'] as &$mcq) {
            $id = (string) ($mcq['id'] ?? '');
            if (!isset($tagMap[$id])) {
                continue;
            }
            $entry = $tagMap[$id];
            if (!empty($entry['topicId'])) {
                $mcq['topicId'] = substr(trim((string) $entry['topicId']), 0, 120);
            }
            $tier = strtolower(trim((string) ($entry['tier'] ?? '')));
            if ($tier !== '' && isset($layerMap[$tier])) {
                $mcq['tier'] = $tier;
                $mcq['layer'] = $layerMap[$tier];
                $mcq['level'] = $levelMap[$tier];
            }
            $updatedCount++;
        }
        unset($mcq);

        if (!$this->notes->writeSafeJson($rel, $chapter)) {
            Http::error('Failed to write tagged MCQs.', 500);
        }

        AuditLogger::record($actor, 'cms.mcq_bulk_tag', 'chapter', $rel, ['updatedCount' => $updatedCount]);
        Http::json(['ok' => true, 'file' => $rel, 'updatedCount' => $updatedCount]);
    }

    /**
     * GET /api/admin/content/taxonomy?class=class12&subject=physics
     */
    public function getTaxonomy(): never
    {
        RoleMiddleware::requireAnyCapability(['edit_chapters', 'manage_mcqs']);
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
        $actor = RoleMiddleware::requireCapability('edit_chapters');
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
     */
    public function listMedia(): never
    {
        RoleMiddleware::requireAnyCapability(['edit_chapters', 'publish_chapters']);
        $uploadDir = $this->uploadDir();
        $files = [];
        if (is_dir($uploadDir)) {
            foreach (scandir($uploadDir) ?: [] as $name) {
                if ($name === '.' || $name === '..' || str_starts_with($name, '.')) {
                    continue;
                }
                $full = $uploadDir . DIRECTORY_SEPARATOR . $name;
                if (!is_file($full)) {
                    continue;
                }
                $files[] = [
                    'name' => $name,
                    'url' => '/uploads/' . rawurlencode($name),
                    'sizeBytes' => filesize($full) ?: 0,
                    'modifiedAt' => date('Y-m-d H:i', filemtime($full) ?: time()),
                ];
            }
        }
        $filesOnly = ($_GET['filesOnly'] ?? '') === '1' || ($_GET['includeEbooks'] ?? '') === '0';
        if ($filesOnly) {
            Http::json(['ok' => true, 'files' => $files]);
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
        Http::json(['ok' => true, 'files' => $files, 'ebooks' => $ebooks]);
    }

    /**
     * POST /api/admin/media/upload (multipart/form-data field `file`)
     */
    public function uploadMedia(): never
    {
        $actor = RoleMiddleware::requireAnyCapability(['edit_chapters', 'publish_chapters']);
        if (!isset($_FILES['file']) || !is_array($_FILES['file'])) {
            Http::error('No file uploaded.', 422);
        }
        $file = $_FILES['file'];
        if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            Http::error('Upload failed.', 422);
        }
        $size = (int) ($file['size'] ?? 0);
        if ($size <= 0 || $size > self::MAX_UPLOAD_BYTES) {
            Http::error('File size must be between 1 byte and 5 MB.', 422);
        }
        $origName = (string) ($file['name'] ?? '');
        $ext = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
        if (!in_array($ext, self::ALLOWED_UPLOAD_EXT, true)) {
            Http::error('Allowed file types: PDF, PNG, JPG, JPEG, WEBP.', 422);
        }

        $tmpName = (string) ($file['tmp_name'] ?? '');
        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        $mime = $finfo !== false ? (string) finfo_file($finfo, $tmpName) : '';
        if ($finfo !== false) {
            finfo_close($finfo);
        }
        if (!in_array($mime, self::ALLOWED_UPLOAD_MIMES, true)) {
            Http::error('File content does not match an allowed PDF/image type.', 422);
        }

        $uploadDir = $this->uploadDir();
        if (!is_dir($uploadDir) && !mkdir($uploadDir, 0750, true) && !is_dir($uploadDir)) {
            Http::error('Unable to create uploads directory.', 500);
        }

        $safeBase = preg_replace('/[^a-zA-Z0-9_\-]/', '_', pathinfo($origName, PATHINFO_FILENAME)) ?? 'asset';
        $safeBase = substr(trim($safeBase, '_'), 0, 40) ?: 'asset';
        $finalName = $safeBase . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
        $dest = $uploadDir . DIRECTORY_SEPARATOR . $finalName;

        if (!move_uploaded_file($tmpName, $dest)) {
            Http::error('Failed to store uploaded file.', 500);
        }
        @chmod($dest, 0644);

        AuditLogger::record($actor, 'media.upload', 'media', $finalName, ['sizeBytes' => $size, 'mime' => $mime]);
        Http::json([
            'ok' => true,
            'file' => ['name' => $finalName, 'url' => '/uploads/' . rawurlencode($finalName), 'sizeBytes' => $size],
        ], 201);
    }

    /**
     * POST /api/admin/media/ebook
     * Adds or updates an entry inside `official_ebooks.json`.
     */
    public function saveEbook(): never
    {
        $actor = RoleMiddleware::requireAnyCapability(['edit_chapters', 'publish_chapters']);
        $body = Http::jsonBody();

        $subjectId = strtolower(preg_replace('/[^a-z0-9]/', '', (string) ($body['subjectId'] ?? '')) ?? '');
        $chNum = max(1, (int) ($body['ch'] ?? 1));
        $titleEn = substr(trim((string) ($body['titleEn'] ?? '')), 0, 200);
        $rawTitleHi = trim((string) ($body['titleHi'] ?? ''));
        $titleHi = substr($rawTitleHi !== '' ? $rawTitleHi : $titleEn, 0, 200);
        $urlEn = $this->safeUrl((string) ($body['urlEn'] ?? ''));
        $urlHi = $this->safeUrl((string) ($body['urlHi'] ?? ''));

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

    private function uploadDir(): string
    {
        return Env::baseDir() . '/public/uploads';
    }

    private function safeUrl(string $raw): string
    {
        $trimmed = trim($raw);
        if ($trimmed === '') {
            return '';
        }
        if (str_starts_with($trimmed, '/uploads/')) {
            return $trimmed;
        }
        $scheme = strtolower((string) parse_url($trimmed, PHP_URL_SCHEME));
        return in_array($scheme, ['http', 'https'], true) ? substr($trimmed, 0, 500) : '';
    }
}
