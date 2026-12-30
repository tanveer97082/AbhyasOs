<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Middleware\RoleMiddleware;
use App\Support\AuditLogger;
use App\Support\Catalog;
use App\Support\ContentStatus;
use App\Support\Http;

/**
 * Chapter listing, chapter/MCQ updates, and automated content-quality checks for AdminController.
 */
trait AdminContentChecksTrait
{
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
}
