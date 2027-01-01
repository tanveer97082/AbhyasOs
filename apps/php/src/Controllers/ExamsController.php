<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Support\Http;
use App\Support\NotesRepository;

/**
 * Public read-only API controller for AbhyasOS v2 split datasets:
 *   - 26 competitive / entrance / additional board exams (`exam_data/exams/`)
 *   - 2027 countdown timers (`exam_data/calendar/countdown_timers.json`)
 *   - Lightweight board revision extracts (`revision_data/`)
 *   - Under-10 / JNVST / Olympiad-NTSE split PYQs (`pyq_data/`)
 *   - Canonical tag vocabulary & counts (`_meta/tags_registry.json`, `_meta/tags_index.json`)
 *
 * All file access is strictly realpath-confined via `NotesRepository::resolveDataFilePath()`.
 */
final class ExamsController
{
    private const EXAM_SECTIONS = ['notes', 'pyqSets', 'testSets', 'revisionSheets'];
    private const VALID_TIERS = ['foundation', 'competitive', 'board'];
    private const VALID_BOARDS = ['bseb', 'cbse'];

    public function __construct(
        private readonly NotesRepository $notes = new NotesRepository()
    ) {
    }

    /**
     * GET /exams — Renders the unified Competitive & Entrance Exams hub page.
     */
    public function page(): never
    {
        (new PageController())->render('exams');
    }

    /**
     * GET /api/exams[?tier=foundation|competitive|board&class=6&q=search]
     */
    public function index(): never
    {
        $this->sendPublicCorsHeaders();

        $indexPath = $this->notes->resolveDataFilePath('exam_data/exams/index.json');
        if ($indexPath === null) {
            Http::error('Exams index not found.', 404);
        }
        $timersPath = $this->notes->resolveDataFilePath('exam_data/calendar/countdown_timers.json');

        $tierFilter = strtolower(trim((string) ($_GET['tier'] ?? '')));
        if ($tierFilter !== '' && !in_array($tierFilter, self::VALID_TIERS, true)) {
            Http::error('Invalid tier filter. Expected foundation, competitive, or board.', 400);
        }

        $rawClass = trim((string) ($_GET['class'] ?? ''));
        $classFilter = null;
        if ($rawClass !== '') {
            $classFilter = $this->parseClassNumber($rawClass);
            if ($classFilter === null) {
                Http::error('Invalid class filter.', 400);
            }
        }

        $query = strtolower(trim((string) ($_GET['q'] ?? '')));
        $todayKey = $this->todayIst()->format('Y-m-d');
        $statFiles = array_values(array_filter([$indexPath, $timersPath]));
        $cacheKey = "exams:index:{$todayKey}:{$tierFilter}:" . ($classFilter ?? '') . ':' . md5($query);

        Http::cachedFileJson($statFiles, function () use ($indexPath, $tierFilter, $classFilter, $query, $todayKey): array {
            $data = $this->readJsonFile($indexPath);
            if ($data === null || !is_array($data['exams'] ?? null)) {
                Http::error('Exams index is invalid.', 500);
            }

            $timersByExam = $this->loadCountdownMap();
            $totalExams = count($data['exams']);
            $filtered = [];

            foreach ($data['exams'] as $exam) {
                if (!is_array($exam)) {
                    continue;
                }
                $examId = (string) ($exam['examId'] ?? '');
                $tier = strtolower((string) ($exam['tier'] ?? ''));
                $targetClasses = is_array($exam['targetClasses'] ?? null)
                    ? array_values(array_map('intval', $exam['targetClasses']))
                    : [];

                if ($tierFilter !== '' && $tier !== $tierFilter) {
                    continue;
                }
                if ($classFilter !== null && !in_array($classFilter, $targetClasses, true)) {
                    continue;
                }
                if ($query !== '') {
                    $haystack = strtolower(
                        $examId . ' '
                        . (string) ($exam['title'] ?? '') . ' '
                        . (string) ($exam['titleHi'] ?? '')
                    );
                    if (!str_contains($haystack, $query)) {
                        continue;
                    }
                }

                $timer = $timersByExam[$examId] ?? null;
                $effectiveDate = is_array($timer) && !empty($timer['examDate'])
                    ? (string) $timer['examDate']
                    : (string) ($exam['examDate'] ?? '');
                $cd = $this->computeCountdownStats($effectiveDate);

                $exam['examDate'] = $effectiveDate !== '' ? $effectiveDate : ($exam['examDate'] ?? null);
                $exam['daysRemaining'] = $cd['daysRemaining'];
                $exam['isUpcoming'] = $cd['isUpcoming'];
                $exam['countdownActive'] = is_array($timer)
                    ? (bool) ($timer['active'] ?? false)
                    : (bool) ($exam['countdownEnabled'] ?? false);

                $filtered[] = $exam;
            }

            return [
                'ok' => true,
                'schemaVersion' => (string) ($data['schemaVersion'] ?? '2.0.0'),
                'updatedAt' => (string) ($data['updatedAt'] ?? ''),
                'asOf' => $todayKey,
                'totalExams' => $totalExams,
                'count' => count($filtered),
                'exams' => $filtered,
            ];
        }, 1800, $cacheKey);
    }

    /**
     * GET /api/exams/{examId}[?section=notes|pyqSets|testSets|revisionSheets&subject=...&full=1]
     */
    public function show(string $examId): never
    {
        $this->sendPublicCorsHeaders();

        $cleanId = $this->validateExamId($examId);
        if ($cleanId === null) {
            Http::error('Invalid exam id.', 400);
        }

        $section = trim((string) ($_GET['section'] ?? ''));
        if ($section !== '' && !in_array($section, self::EXAM_SECTIONS, true)) {
            Http::error('Invalid section. Expected notes, pyqSets, testSets, or revisionSheets.', 400);
        }

        $subjectFilter = strtolower(trim((string) ($_GET['subject'] ?? '')));
        if ($subjectFilter !== '' && preg_match('/^[a-z0-9\-]+$/', $subjectFilter) !== 1) {
            Http::error('Invalid subject filter.', 400);
        }

        $full = ($_GET['full'] ?? '') === '1';

        $filePath = $this->notes->resolveDataFilePath("exam_data/exams/by_exam/{$cleanId}.json");
        if ($filePath === null) {
            Http::error('Exam not found.', 404);
        }

        $todayKey = $this->todayIst()->format('Y-m-d');
        $cacheKey = "exams:show:{$cleanId}:{$todayKey}:{$section}:{$subjectFilter}:" . ($full ? '1' : '0');

        Http::cachedFileJson($filePath, function () use ($filePath, $section, $subjectFilter, $full): array {
            $exam = $this->readJsonFile($filePath);
            if ($exam === null) {
                Http::error('Exam data is invalid.', 500);
            }

            $cd = $this->computeCountdownStats((string) ($exam['examDate'] ?? ''));
            $filterBySubject = static function (array $items) use ($subjectFilter): array {
                if ($subjectFilter === '') {
                    return array_values($items);
                }
                return array_values(array_filter(
                    $items,
                    static fn (mixed $item): bool => is_array($item)
                        && strcasecmp((string) ($item['subjectId'] ?? ''), $subjectFilter) === 0
                ));
            };

            $overview = $this->buildExamOverview($exam, $cd);

            if ($full) {
                $payload = $exam;
                if ($subjectFilter !== '') {
                    foreach (self::EXAM_SECTIONS as $sec) {
                        $payload[$sec] = $filterBySubject(is_array($exam[$sec] ?? null) ? $exam[$sec] : []);
                    }
                }
                $payload['ok'] = true;
                $payload['daysRemaining'] = $cd['daysRemaining'];
                $payload['isUpcoming'] = $cd['isUpcoming'];
                return $payload;
            }

            if ($section !== '') {
                $items = $filterBySubject(is_array($exam[$section] ?? null) ? $exam[$section] : []);
                return [
                    'ok' => true,
                    'exam' => $overview,
                    'section' => $section,
                    'subject' => $subjectFilter !== '' ? $subjectFilter : null,
                    'count' => count($items),
                    'items' => $items,
                ];
            }

            $summaries = $this->buildSubjectSummaries($exam, $subjectFilter);

            return [
                'ok' => true,
                'exam' => $overview,
                'subjectSummaries' => $summaries,
            ];
        }, 1800, $cacheKey);
    }

    /**
     * GET /api/exams/{examId}/chapter?subject=<sid>&chapter=<chId>
     */
    public function chapter(string $examId): never
    {
        $this->sendPublicCorsHeaders();

        $cleanId = $this->validateExamId($examId);
        if ($cleanId === null) {
            Http::error('Invalid exam id.', 400);
        }

        $subject = strtolower(trim((string) ($_GET['subject'] ?? '')));
        if ($subject === '' || preg_match('/^[a-z0-9\-]+$/', $subject) !== 1) {
            Http::error('Valid subject parameter is required.', 400);
        }

        $rawChapter = trim((string) ($_GET['chapter'] ?? ($_GET['chapterId'] ?? '')));
        $chapterId = (preg_match('/^\d{1,3}$/', $rawChapter) === 1) ? (int) $rawChapter : 0;
        if ($chapterId < 1 || $chapterId > 200) {
            Http::error('Valid chapter parameter (1-200) is required.', 400);
        }

        $filePath = $this->notes->resolveDataFilePath("exam_data/exams/by_exam/{$cleanId}.json");
        if ($filePath === null) {
            Http::error('Exam not found.', 404);
        }

        $cacheKey = "exams:ch:{$cleanId}:{$subject}:{$chapterId}";
        Http::cachedFileJson($filePath, function () use ($filePath, $cleanId, $subject, $chapterId): array {
            $exam = $this->readJsonFile($filePath);
            if ($exam === null) {
                Http::error('Exam data is invalid.', 500);
            }

            $foundNote = null;
            $subjectChapterIds = [];
            foreach (is_array($exam['notes'] ?? null) ? $exam['notes'] : [] as $note) {
                if (!is_array($note)) {
                    continue;
                }
                if (strcasecmp((string) ($note['subjectId'] ?? ''), $subject) !== 0) {
                    continue;
                }
                $cid = (int) ($note['chapterId'] ?? 0);
                if ($cid > 0) {
                    $subjectChapterIds[] = $cid;
                }
                if ($cid === $chapterId) {
                    $foundNote = $note;
                }
            }

            if ($foundNote === null) {
                Http::error('Chapter not found for this exam and subject.', 404);
            }

            $pyqSetCount = 0;
            $pyqMcqCount = 0;
            foreach (is_array($exam['pyqSets'] ?? null) ? $exam['pyqSets'] : [] as $set) {
                if (is_array($set) && strcasecmp((string) ($set['subjectId'] ?? ''), $subject) === 0) {
                    $pyqSetCount++;
                    $pyqMcqCount += is_array($set['mcqs'] ?? null) ? count($set['mcqs']) : 0;
                }
            }

            $testSetCount = 0;
            $testMcqCount = 0;
            foreach (is_array($exam['testSets'] ?? null) ? $exam['testSets'] : [] as $set) {
                if (is_array($set) && strcasecmp((string) ($set['subjectId'] ?? ''), $subject) === 0) {
                    $testSetCount++;
                    $testMcqCount += is_array($set['mcqs'] ?? null) ? count($set['mcqs']) : 0;
                }
            }

            $revisionSheetCount = 0;
            foreach (is_array($exam['revisionSheets'] ?? null) ? $exam['revisionSheets'] : [] as $sheet) {
                if (is_array($sheet) && strcasecmp((string) ($sheet['subjectId'] ?? ''), $subject) === 0) {
                    $revisionSheetCount++;
                }
            }

            sort($subjectChapterIds);

            return [
                'ok' => true,
                'examId' => $cleanId,
                'subjectId' => $subject,
                'chapterId' => $chapterId,
                'chapter' => $foundNote,
                'subjectCounts' => [
                    'chapters' => count($subjectChapterIds),
                    'pyqSets' => $pyqSetCount,
                    'pyqMcqs' => $pyqMcqCount,
                    'testSets' => $testSetCount,
                    'testMcqs' => $testMcqCount,
                    'revisionSheets' => $revisionSheetCount,
                ],
                'chapterIds' => $subjectChapterIds,
            ];
        }, 1800, $cacheKey);
    }

    /**
     * GET /api/countdowns[?class=6&examId=jnvst&active=1]
     */
    public function countdowns(): never
    {
        $this->sendPublicCorsHeaders();

        $filePath = $this->notes->resolveDataFilePath('exam_data/calendar/countdown_timers.json');
        if ($filePath === null) {
            Http::error('Countdown timers file not found.', 404);
        }

        $rawClass = trim((string) ($_GET['class'] ?? ''));
        $classFilter = null;
        if ($rawClass !== '') {
            $classFilter = $this->parseClassNumber($rawClass);
            if ($classFilter === null) {
                Http::error('Invalid class filter.', 400);
            }
        }

        $examIdFilter = trim((string) ($_GET['examId'] ?? ''));
        if ($examIdFilter !== '') {
            $validated = $this->validateExamId($examIdFilter);
            if ($validated === null) {
                Http::error('Invalid examId filter.', 400);
            }
            $examIdFilter = $validated;
        }

        $activeParam = strtolower(trim((string) ($_GET['active'] ?? '1')));
        $activeOnly = !in_array($activeParam, ['0', 'false', 'all'], true);

        $todayStr = $this->todayIst()->format('Y-m-d');
        $cacheKey = "countdowns:{$todayStr}:" . ($classFilter ?? '') . ":{$examIdFilter}:" . ($activeOnly ? '1' : '0');

        Http::cachedFileJson($filePath, function () use ($filePath, $classFilter, $examIdFilter, $activeOnly, $todayStr): array {
            $data = $this->readJsonFile($filePath);
            if ($data === null || !is_array($data['timers'] ?? null)) {
                Http::error('Countdown timers data is invalid.', 500);
            }

            $timers = [];
            foreach ($data['timers'] as $row) {
                if (!is_array($row)) {
                    continue;
                }
                $isActive = (bool) ($row['active'] ?? false);
                if ($activeOnly && !$isActive) {
                    continue;
                }
                $id = strtolower((string) ($row['examId'] ?? ''));
                if ($examIdFilter !== '' && $id !== $examIdFilter) {
                    continue;
                }
                $classes = is_array($row['classes'] ?? null)
                    ? array_values(array_map('intval', $row['classes']))
                    : [];
                if ($classFilter !== null && !in_array($classFilter, $classes, true)) {
                    continue;
                }

                $cd = $this->computeCountdownStats((string) ($row['examDate'] ?? ''));
                $row['daysRemaining'] = $cd['daysRemaining'];
                $row['isUpcoming'] = $cd['isUpcoming'];
                $timers[] = $row;
            }

            usort($timers, static function (array $a, array $b): int {
                $da = (string) ($a['examDate'] ?? '9999-12-31');
                $db = (string) ($b['examDate'] ?? '9999-12-31');
                return strcmp($da, $db);
            });

            return [
                'ok' => true,
                'timezone' => 'Asia/Kolkata',
                'asOf' => $todayStr,
                'updatedAt' => (string) ($data['updatedAt'] ?? ''),
                'count' => count($timers),
                'timers' => $timers,
            ];
        }, 900, $cacheKey);
    }

    /**
     * GET /api/revision[?board=bseb|cbse&class=class10&subject=biology]
     */
    public function revisionIndex(): never
    {
        $this->sendPublicCorsHeaders();

        $filePath = $this->notes->resolveDataFilePath('revision_data/index.json');
        if ($filePath === null) {
            Http::error('Revision index not found.', 404);
        }

        $boardFilter = strtolower(trim((string) ($_GET['board'] ?? '')));
        if ($boardFilter !== '' && !in_array($boardFilter, self::VALID_BOARDS, true)) {
            Http::error('Invalid board filter. Expected bseb or cbse.', 400);
        }

        $classFilter = $this->normalizeClassSlug(trim((string) ($_GET['class'] ?? '')));
        if ($classFilter === false) {
            Http::error('Invalid class filter.', 400);
        }

        $subjectFilter = strtolower(trim((string) ($_GET['subject'] ?? '')));
        if ($subjectFilter !== '' && preg_match('/^[a-z0-9_\-]+$/', $subjectFilter) !== 1) {
            Http::error('Invalid subject filter.', 400);
        }

        $cacheKey = "revision:index:{$boardFilter}:{$classFilter}:{$subjectFilter}";
        Http::cachedFileJson($filePath, function () use ($filePath, $boardFilter, $classFilter, $subjectFilter): array {
            $data = $this->readJsonFile($filePath);
            if ($data === null || !is_array($data['boards'] ?? null)) {
                Http::error('Revision index is invalid.', 500);
            }

            $filteredBoards = [];
            $filteredTotal = 0;

            foreach ($data['boards'] as $board => $classes) {
                $bKey = strtolower((string) $board);
                if ($boardFilter !== '' && $bKey !== $boardFilter) {
                    continue;
                }
                if (!is_array($classes)) {
                    continue;
                }

                $classOut = [];
                foreach ($classes as $cls => $subjects) {
                    $cKey = strtolower((string) $cls);
                    if ($classFilter !== '' && $cKey !== $classFilter) {
                        continue;
                    }
                    if (!is_array($subjects)) {
                        continue;
                    }

                    $subjOut = [];
                    foreach ($subjects as $subj => $count) {
                        $sKey = strtolower((string) $subj);
                        if ($subjectFilter !== '' && $sKey !== $subjectFilter) {
                            continue;
                        }
                        $cnt = is_int($count) ? $count : (is_array($count) ? count($count) : (int) $count);
                        $subjOut[$sKey] = $count;
                        $filteredTotal += $cnt;
                    }
                    if ($subjOut !== []) {
                        $classOut[$cKey] = $subjOut;
                    }
                }
                if ($classOut !== []) {
                    $filteredBoards[$bKey] = $classOut;
                }
            }

            return [
                'ok' => true,
                'schemaVersion' => (string) ($data['schemaVersion'] ?? '2.0.0'),
                'generatedAt' => (string) ($data['generatedAt'] ?? ''),
                'totalChapters' => (int) ($data['totalChapters'] ?? 0),
                'filteredChapters' => $filteredTotal,
                'compressionRatio' => $data['compressionRatio'] ?? null,
                'boards' => $filteredBoards,
            ];
        }, 3600, $cacheKey);
    }

    /**
     * GET /api/revision/chapter?board=bseb|cbse&class=class10&subject=biology&id=1
     */
    public function revisionChapter(): never
    {
        $this->sendPublicCorsHeaders();

        $board = strtolower(trim((string) ($_GET['board'] ?? '')));
        if (!in_array($board, self::VALID_BOARDS, true)) {
            Http::error('Invalid board parameter. Expected bseb or cbse.', 400);
        }

        $class = $this->normalizeClassSlug(trim((string) ($_GET['class'] ?? '')));
        if ($class === false || $class === '') {
            Http::error('Valid class parameter is required.', 400);
        }

        $subject = strtolower(trim((string) ($_GET['subject'] ?? '')));
        if ($subject === '' || preg_match('/^[a-z0-9_\-]+$/', $subject) !== 1) {
            Http::error('Valid subject parameter is required.', 400);
        }

        $rawId = trim((string) ($_GET['id'] ?? ($_GET['chapter'] ?? ($_GET['chapterId'] ?? ''))));
        $id = (preg_match('/^\d{1,3}$/', $rawId) === 1) ? (int) $rawId : 0;
        if ($id < 1 || $id > 200) {
            Http::error('Valid chapter id (1-200) is required.', 400);
        }

        $padded = sprintf('ch%02d.json', $id);
        $plain = "ch{$id}.json";
        $baseRel = "revision_data/boards/{$board}/{$class}/{$subject}";
        $filePath = $this->notes->resolveDataFilePath("{$baseRel}/{$padded}")
            ?? $this->notes->resolveDataFilePath("{$baseRel}/{$plain}");
        if ($filePath === null) {
            Http::error('Revision chapter not found.', 404);
        }

        $cacheKey = "revision:ch:{$board}:{$class}:{$subject}:{$id}";
        Http::cachedFileJson($filePath, function () use ($filePath, $board, $class, $subject, $id): array {
            $chapter = $this->readJsonFile($filePath);
            if ($chapter === null) {
                Http::error('Revision chapter JSON is invalid.', 500);
            }

            return [
                'ok' => true,
                'board' => $board,
                'class' => $class,
                'subject' => $subject,
                'chapterId' => $id,
                'chapter' => $chapter,
            ];
        }, 3600, $cacheKey);
    }

    /**
     * GET /api/pyq/under10[?exam=under10|jnvst|olympiad_ntse&class=class8&subject=science]
     */
    public function under10Index(): never
    {
        $this->sendPublicCorsHeaders();

        $exam = strtolower(trim((string) ($_GET['exam'] ?? 'under10')));
        $relIndex = match ($exam) {
            '', 'under10', 'foundation' => 'pyq_data/under10/foundation/index.json',
            'jnvst' => 'pyq_data/under10/jnvst/index.json',
            'olympiad_ntse' => 'pyq_data/competitive/olympiad_ntse/index.json',
            default => null,
        };
        if ($relIndex === null) {
            Http::error('Invalid exam parameter. Expected under10, foundation, jnvst, or olympiad_ntse.', 400);
        }
        if ($exam === '') {
            $exam = 'under10';
        }

        $classFilter = $this->normalizeClassSlug(trim((string) ($_GET['class'] ?? '')));
        if ($classFilter === false) {
            Http::error('Invalid class filter.', 400);
        }

        $subjectFilter = strtolower(trim((string) ($_GET['subject'] ?? '')));
        if ($subjectFilter !== '' && preg_match('/^[a-z0-9\-]+$/', $subjectFilter) !== 1) {
            Http::error('Invalid subject filter.', 400);
        }

        $filePath = $this->notes->resolveDataFilePath($relIndex);
        if ($filePath === null) {
            Http::error('PYQ index not found.', 404);
        }

        $cacheKey = "pyq:under10:{$exam}:{$classFilter}:{$subjectFilter}";
        Http::cachedFileJson($filePath, function () use ($filePath, $exam, $classFilter, $subjectFilter): array {
            $data = $this->readJsonFile($filePath);
            if ($data === null || !is_array($data['chapters'] ?? null)) {
                Http::error('PYQ index is invalid.', 500);
            }

            $chapters = [];
            foreach ($data['chapters'] as $ch) {
                if (!is_array($ch)) {
                    continue;
                }
                if ($classFilter !== '' && strcasecmp((string) ($ch['classId'] ?? ''), $classFilter) !== 0) {
                    continue;
                }
                if ($subjectFilter !== '' && strcasecmp((string) ($ch['subjectId'] ?? ''), $subjectFilter) !== 0) {
                    continue;
                }
                $chapters[] = $ch;
            }

            return [
                'ok' => true,
                'exam' => $exam,
                'schemaVersion' => (string) ($data['schemaVersion'] ?? '2.0.0'),
                'totals' => is_array($data['totals'] ?? null) ? $data['totals'] : new \stdClass(),
                'count' => count($chapters),
                'chapters' => $chapters,
            ];
        }, 3600, $cacheKey);
    }

    /**
     * GET /api/pyq/under10/chapter?class=class8&subject=science&chapter=1[&exam=jnvst|olympiad_ntse]
     */
    public function under10Chapter(): never
    {
        $this->sendPublicCorsHeaders();

        $exam = strtolower(trim((string) ($_GET['exam'] ?? 'under10')));
        $baseDir = match ($exam) {
            '', 'under10', 'foundation' => 'pyq_data/under10/foundation',
            'jnvst' => 'pyq_data/under10/jnvst',
            'olympiad_ntse' => 'pyq_data/competitive/olympiad_ntse',
            default => null,
        };
        if ($baseDir === null) {
            Http::error('Invalid exam parameter. Expected under10, foundation, jnvst, or olympiad_ntse.', 400);
        }
        if ($exam === '') {
            $exam = 'under10';
        }

        $subject = strtolower(trim((string) ($_GET['subject'] ?? '')));
        if ($subject === '' || preg_match('/^[a-z0-9\-]+$/', $subject) !== 1) {
            Http::error('Valid subject parameter is required.', 400);
        }

        $rawChapter = trim((string) ($_GET['chapter'] ?? ($_GET['id'] ?? '')));
        $chapterId = (preg_match('/^\d{1,3}$/', $rawChapter) === 1) ? (int) $rawChapter : 0;
        if ($chapterId < 1 || $chapterId > 200) {
            Http::error('Valid chapter parameter (1-200) is required.', 400);
        }

        $class = $this->normalizeClassSlug(trim((string) ($_GET['class'] ?? '')));
        if ($class === false) {
            Http::error('Invalid class parameter.', 400);
        }
        if ($exam !== 'olympiad_ntse' && $class === '') {
            Http::error('Valid class parameter is required.', 400);
        }

        $padded = sprintf('ch%02d.json', $chapterId);
        $plain = "ch{$chapterId}.json";

        if ($exam === 'olympiad_ntse') {
            $candidates = [
                "{$baseDir}/{$subject}/{$padded}",
                "{$baseDir}/{$subject}/{$plain}",
            ];
            if ($class !== '') {
                array_unshift(
                    $candidates,
                    "{$baseDir}/{$class}/{$subject}/{$padded}",
                    "{$baseDir}/{$class}/{$subject}/{$plain}"
                );
            }
        } else {
            $candidates = [
                "{$baseDir}/{$class}/{$subject}/{$padded}",
                "{$baseDir}/{$class}/{$subject}/{$plain}",
            ];
        }

        $filePath = null;
        foreach ($candidates as $rel) {
            $resolved = $this->notes->resolveDataFilePath($rel);
            if ($resolved !== null) {
                $filePath = $resolved;
                break;
            }
        }
        if ($filePath === null) {
            Http::error('PYQ chapter not found.', 404);
        }

        $cacheKey = "pyq:under10:ch:{$exam}:{$class}:{$subject}:{$chapterId}";
        Http::cachedFileJson($filePath, function () use ($filePath, $exam, $class, $subject, $chapterId): array {
            $data = $this->readJsonFile($filePath);
            if ($data === null) {
                Http::error('PYQ chapter JSON is invalid.', 500);
            }

            return [
                'ok' => true,
                'exam' => $exam,
                'class' => $class !== '' ? $class : (string) ($data['classId'] ?? ''),
                'subject' => $subject,
                'chapterId' => $chapterId,
                'chapter' => $data,
            ];
        }, 3600, $cacheKey);
    }

    /**
     * GET /api/meta/tags — Combined lightweight metadata from `_meta/tags_registry.json`
     * and `_meta/tags_index.json` (intentionally kept out of `/api/content/_meta/*`).
     */
    public function metaTags(): never
    {
        $this->sendPublicCorsHeaders();

        $registryPath = $this->notes->resolveDataFilePath('_meta/tags_registry.json');
        $indexPath = $this->notes->resolveDataFilePath('_meta/tags_index.json');
        if ($registryPath === null || $indexPath === null) {
            Http::error('Tag metadata not found.', 404);
        }

        Http::cachedFileJson([$registryPath, $indexPath], function () use ($registryPath, $indexPath): array {
            $registry = $this->readJsonFile($registryPath);
            $index = $this->readJsonFile($indexPath);
            if ($registry === null || $index === null) {
                Http::error('Tag metadata is invalid.', 500);
            }

            $tags = is_array($registry['tags'] ?? null) ? $registry['tags'] : [];

            return [
                'ok' => true,
                'schemaVersion' => (string) ($registry['schemaVersion'] ?? ($index['schemaVersion'] ?? '2.0.0')),
                'generatedAt' => (string) ($index['generatedAt'] ?? ''),
                'tagCount' => count($tags),
                'totalQuestions' => (int) ($index['totalQuestions'] ?? 0),
                'registry' => $registry,
                'index' => $index,
            ];
        }, 3600, 'meta:tags');
    }

    private function sendPublicCorsHeaders(): void
    {
        // Public read-only JSON endpoint (no credentials).
        header_remove('Access-Control-Allow-Credentials');
        header('Access-Control-Allow-Origin: *');
        header('Access-Control-Allow-Methods: GET, HEAD, OPTIONS');
        header('Access-Control-Allow-Headers: If-None-Match');
    }

    private function validateExamId(string $raw): ?string
    {
        $clean = strtolower(trim($raw));
        if ($clean === '' || strlen($clean) > 64 || preg_match('/^[a-z0-9\-]+$/', $clean) !== 1) {
            return null;
        }
        return $clean;
    }

    private function parseClassNumber(string $raw): ?int
    {
        $clean = strtolower(trim($raw));
        if (str_starts_with($clean, 'class')) {
            $clean = substr($clean, 5);
        }
        if (preg_match('/^\d{1,2}$/', $clean) !== 1) {
            return null;
        }
        $num = (int) $clean;
        return ($num >= 1 && $num <= 20) ? $num : null;
    }

    /**
     * Returns '' for empty, 'classN' / valid slug for valid input, or false on invalid characters.
     */
    private function normalizeClassSlug(string $raw): string|false
    {
        $clean = strtolower(trim($raw));
        if ($clean === '') {
            return '';
        }
        if (preg_match('/^\d{1,2}$/', $clean) === 1) {
            return 'class' . $clean;
        }
        if (preg_match('/^[a-z0-9_\-]+$/', $clean) !== 1) {
            return false;
        }
        return $clean;
    }

    private function todayIst(): \DateTimeImmutable
    {
        return new \DateTimeImmutable('today', new \DateTimeZone('Asia/Kolkata'));
    }

    /**
     * @return array{daysRemaining: int|null, isUpcoming: bool}
     */
    private function computeCountdownStats(string $examDate): array
    {
        $trimmed = trim($examDate);
        if ($trimmed === '' || preg_match('/^\d{4}-\d{2}-\d{2}/', $trimmed) !== 1) {
            return ['daysRemaining' => null, 'isUpcoming' => false];
        }
        try {
            $tz = new \DateTimeZone('Asia/Kolkata');
            $today = new \DateTimeImmutable('today', $tz);
            $target = new \DateTimeImmutable(substr($trimmed, 0, 10), $tz);
            $diffDays = (int) $today->diff($target)->format('%r%a');
            return [
                'daysRemaining' => $diffDays,
                'isUpcoming' => $diffDays >= 0,
            ];
        } catch (\Throwable $e) {
            \App\Support\RequestLogger::log([], true, 'ExamsController.computeCountdownStats: ' . $e->getMessage());
            return ['daysRemaining' => null, 'isUpcoming' => false];
        }
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    private function loadCountdownMap(): array
    {
        $path = $this->notes->resolveDataFilePath('exam_data/calendar/countdown_timers.json');
        if ($path === null) {
            return [];
        }
        $decoded = $this->readJsonFile($path);
        if ($decoded === null || !is_array($decoded['timers'] ?? null)) {
            return [];
        }
        $map = [];
        foreach ($decoded['timers'] as $row) {
            if (is_array($row) && !empty($row['examId'])) {
                $map[strtolower((string) $row['examId'])] = $row;
            }
        }
        return $map;
    }

    /**
     * @param array<string, mixed> $exam
     * @param array{daysRemaining: int|null, isUpcoming: bool} $countdown
     * @return array<string, mixed>
     */
    private function buildExamOverview(array $exam, array $countdown): array
    {
        $notes = is_array($exam['notes'] ?? null) ? $exam['notes'] : [];
        $pyqSets = is_array($exam['pyqSets'] ?? null) ? $exam['pyqSets'] : [];
        $testSets = is_array($exam['testSets'] ?? null) ? $exam['testSets'] : [];
        $revisionSheets = is_array($exam['revisionSheets'] ?? null) ? $exam['revisionSheets'] : [];

        $pyqMcqs = 0;
        foreach ($pyqSets as $s) {
            if (is_array($s) && is_array($s['mcqs'] ?? null)) {
                $pyqMcqs += count($s['mcqs']);
            }
        }
        $testMcqs = 0;
        foreach ($testSets as $s) {
            if (is_array($s) && is_array($s['mcqs'] ?? null)) {
                $testMcqs += count($s['mcqs']);
            }
        }

        return [
            'schemaVersion' => (string) ($exam['schemaVersion'] ?? '2.0.0'),
            'updatedAt' => (string) ($exam['updatedAt'] ?? ''),
            'examId' => (string) ($exam['examId'] ?? ''),
            'title' => (string) ($exam['title'] ?? ''),
            'titleHi' => (string) ($exam['titleHi'] ?? ''),
            'description' => (string) ($exam['description'] ?? ''),
            'descriptionHi' => (string) ($exam['descriptionHi'] ?? ''),
            'tier' => (string) ($exam['tier'] ?? ''),
            'targetClasses' => is_array($exam['targetClasses'] ?? null) ? array_values(array_map('intval', $exam['targetClasses'])) : [],
            'subjects' => is_array($exam['subjects'] ?? null) ? array_values(array_map('strval', $exam['subjects'])) : [],
            'totalMarks' => (int) ($exam['totalMarks'] ?? 0),
            'durationMinutes' => (int) ($exam['durationMinutes'] ?? 0),
            'examDate' => (string) ($exam['examDate'] ?? ''),
            'countdownEnabled' => (bool) ($exam['countdownEnabled'] ?? false),
            'daysRemaining' => $countdown['daysRemaining'],
            'isUpcoming' => $countdown['isUpcoming'],
            'counts' => [
                'subjects' => is_array($exam['subjects'] ?? null) ? count($exam['subjects']) : 0,
                'notes' => count($notes),
                'pyqSets' => count($pyqSets),
                'pyqMcqs' => $pyqMcqs,
                'testSets' => count($testSets),
                'testMcqs' => $testMcqs,
                'revisionSheets' => count($revisionSheets),
            ],
        ];
    }

    /**
     * @param array<string, mixed> $exam
     * @return array<int, array<string, mixed>>
     */
    private function buildSubjectSummaries(array $exam, string $subjectFilter = ''): array
    {
        $orderedSubjects = [];
        foreach (is_array($exam['subjects'] ?? null) ? $exam['subjects'] : [] as $sid) {
            if (is_string($sid) && $sid !== '') {
                $orderedSubjects[$sid] = [
                    'subjectId' => $sid,
                    'chapterCount' => 0,
                    'chapters' => [],
                    'pyqSetCount' => 0,
                    'pyqMcqCount' => 0,
                    'testSetCount' => 0,
                    'testMcqCount' => 0,
                    'revisionSheetCount' => 0,
                ];
            }
        }

        $ensure = static function (string $sid) use (&$orderedSubjects): void {
            if (!isset($orderedSubjects[$sid])) {
                $orderedSubjects[$sid] = [
                    'subjectId' => $sid,
                    'chapterCount' => 0,
                    'chapters' => [],
                    'pyqSetCount' => 0,
                    'pyqMcqCount' => 0,
                    'testSetCount' => 0,
                    'testMcqCount' => 0,
                    'revisionSheetCount' => 0,
                ];
            }
        };

        foreach (is_array($exam['notes'] ?? null) ? $exam['notes'] : [] as $note) {
            if (!is_array($note)) {
                continue;
            }
            $sid = (string) ($note['subjectId'] ?? '');
            if ($sid === '') {
                continue;
            }
            $ensure($sid);
            $orderedSubjects[$sid]['chapterCount']++;
            $orderedSubjects[$sid]['chapters'][] = [
                'chapterId' => (int) ($note['chapterId'] ?? 0),
                'titleHindi' => (string) ($note['titleHindi'] ?? ''),
                'titleEnglish' => (string) ($note['titleEnglish'] ?? ''),
            ];
        }

        foreach (is_array($exam['pyqSets'] ?? null) ? $exam['pyqSets'] : [] as $set) {
            if (!is_array($set)) {
                continue;
            }
            $sid = (string) ($set['subjectId'] ?? '');
            if ($sid === '') {
                continue;
            }
            $ensure($sid);
            $orderedSubjects[$sid]['pyqSetCount']++;
            $orderedSubjects[$sid]['pyqMcqCount'] += is_array($set['mcqs'] ?? null) ? count($set['mcqs']) : 0;
        }

        foreach (is_array($exam['testSets'] ?? null) ? $exam['testSets'] : [] as $set) {
            if (!is_array($set)) {
                continue;
            }
            $sid = (string) ($set['subjectId'] ?? '');
            if ($sid === '') {
                continue;
            }
            $ensure($sid);
            $orderedSubjects[$sid]['testSetCount']++;
            $orderedSubjects[$sid]['testMcqCount'] += is_array($set['mcqs'] ?? null) ? count($set['mcqs']) : 0;
        }

        foreach (is_array($exam['revisionSheets'] ?? null) ? $exam['revisionSheets'] : [] as $sheet) {
            if (!is_array($sheet)) {
                continue;
            }
            $sid = (string) ($sheet['subjectId'] ?? '');
            if ($sid === '') {
                continue;
            }
            $ensure($sid);
            $orderedSubjects[$sid]['revisionSheetCount']++;
        }

        if ($subjectFilter !== '') {
            $filtered = [];
            foreach ($orderedSubjects as $sid => $summary) {
                if (strcasecmp($sid, $subjectFilter) === 0) {
                    $filtered[] = $summary;
                }
            }
            return $filtered;
        }

        return array_values($orderedSubjects);
    }

    /**
     * @return array<mixed>|null
     */
    private function readJsonFile(string $absolutePath): ?array
    {
        $raw = @file_get_contents($absolutePath);
        if ($raw === false) {
            return null;
        }
        $decoded = json_decode($raw, true);
        return is_array($decoded) ? $decoded : null;
    }
}
