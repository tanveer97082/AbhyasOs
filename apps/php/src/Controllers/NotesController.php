<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Support\Catalog;
use App\Support\Http;
use App\Support\NotesRepository;

/**
 * Serves subjects index, class-aware topic taxonomy, and chapter JSONs
 * with strict topicId + tier MCQ filtering and ETag/gzip caching.
 */
final class NotesController
{
    public function __construct(
        private readonly NotesRepository $notes = new NotesRepository()
    ) {
    }

    public function subjects(): never
    {
        $subjectsPath = $this->notes->resolveSafeFilePath('subjects_index.json');
        if ($subjectsPath === null) {
            Http::error('subjects_index.json not found in NOTES_DATA_DIR.', 404);
        }

        $classFilter = strtolower(trim((string) ($_GET['class'] ?? '')));
        $compact = ($_GET['compact'] ?? '') === '1';
        $withChapters = ($_GET['withChapters'] ?? '') === '1';
        $queryKey = "subjects:{$classFilter}:" . ($compact ? '1' : '0') . ':' . ($withChapters ? '1' : '0');

        Http::cachedFileJson($subjectsPath, function () use ($classFilter, $compact, $withChapters): array {
            $subjects = $this->notes->subjectsIndex();
            if ($subjects === []) {
                Http::error('subjects_index.json not found in NOTES_DATA_DIR.', 404);
            }

            if ($classFilter !== '') {
                $subjects = array_values(array_filter(
                    $subjects,
                    fn (array $row): bool => $this->matchesClassFilter((string) ($row['i'] ?? ''), $classFilter)
                ));
                if ($this->canonicalClassAlias($classFilter) === 'neet_jee') {
                    $bseb12Bare = ['physics', 'chemistry', 'mathematics', 'biology'];
                    $subjects = array_map(static function (array $row) use ($bseb12Bare): array {
                        $id = (string) ($row['i'] ?? '');
                        if (in_array($id, $bseb12Bare, true)) {
                            $row['e'] = trim((string) ($row['e'] ?? $id)) . ' (Class 12 · BSEB)';
                            if (isset($row['h']) && is_string($row['h'])) {
                                $row['h'] = trim($row['h']) . ' (कक्षा 12 · BSEB)';
                            }
                        }
                        return $row;
                    }, $subjects);
                }
            }

            if ($compact) {
                $subjects = array_map(static function (array $row) use ($withChapters): array {
                    $chapters = is_array($row['c'] ?? null) ? $row['c'] : [];
                    $item = [
                        'i' => $row['i'] ?? '',
                        'h' => $row['h'] ?? '',
                        'e' => $row['e'] ?? '',
                        's' => $row['s'] ?? '',
                        'chapterCount' => count($chapters),
                    ];
                    if ($withChapters) {
                        $minChapters = [];
                        foreach ($chapters as $ch) {
                            if (!is_array($ch)) {
                                continue;
                            }
                            $minChapters[] = [
                                'i' => $ch['i'] ?? 0,
                                'h' => $ch['h'] ?? '',
                                'e' => $ch['e'] ?? '',
                            ];
                        }
                        $item['c'] = $minChapters;
                    }
                    return $item;
                }, $subjects);
            }

            return ['ok' => true, 'count' => count($subjects), 'subjects' => $subjects];
        }, 3600, $queryKey);
    }

    public function taxonomy(): never
    {
        $class = trim((string) ($_GET['class'] ?? ''));
        $subject = trim((string) ($_GET['subject'] ?? ''));
        $compact = ($_GET['compact'] ?? '') === '1';

        $filePaths = array_values(array_filter([
            $this->notes->resolveSafeFilePath('topic_taxonomy.json'),
            $this->notes->resolveSafeFilePath('subjects_index.json'),
        ]));
        $queryKey = "taxonomy:{$class}:{$subject}:" . ($compact ? '1' : '0');

        Http::cachedFileJson($filePaths, function () use ($class, $subject, $compact): array {
            $payload = $this->notes->taxonomyFor($class, $subject);
            if ($compact) {
                if (isset($payload['taxonomy']) && is_array($payload['taxonomy'])) {
                    $compactTax = [];
                    foreach ($payload['taxonomy'] as $subjKey => $chaps) {
                        if (is_array($chaps)) {
                            $compactTax[$subjKey] = $this->compactChaptersMap($chaps);
                        }
                    }
                    $payload['taxonomy'] = $compactTax;
                }
                if (isset($payload['chapters']) && is_array($payload['chapters'])) {
                    $payload['chapters'] = $this->compactChaptersMap($payload['chapters']);
                }
            }
            return ['ok' => true] + $payload;
        }, 3600, $queryKey);
    }

    /**
     * GET /api/chapter?class=class12&subject=physics&id=1[&topicId=physics-1-t2][&tier=board][&lang=en|hi]
     */
    public function chapter(): never
    {
        $class = trim((string) ($_GET['class'] ?? 'class12'));
        $subject = trim((string) ($_GET['subject'] ?? 'physics'));
        $chapterId = (int) ($_GET['id'] ?? 1);
        $topicId = trim((string) ($_GET['topicId'] ?? ''));
        $tier = strtolower(trim((string) ($_GET['tier'] ?? '')));
        $lang = strtolower(trim((string) ($_GET['lang'] ?? '')));
        if (!in_array($lang, ['hi', 'en'], true)) {
            $lang = '';
        }

        if ($chapterId < 1 || $chapterId > 200) {
            Http::error('Invalid chapter id.', 422);
        }

        $chapterPath = $this->notes->chapterFilePath($class, $subject, $chapterId);
        if ($chapterPath === null) {
            Http::error(
                'Chapter JSON not found. Run deploy/setup-notes-data.sh to sync class-wise chapters into data/notes_data.',
                404
            );
        }

        $queryKey = "ch:{$class}:{$subject}:{$chapterId}:{$topicId}:{$tier}:{$lang}";
        Http::cachedFileJson($chapterPath, function () use ($class, $subject, $chapterId, $topicId, $tier, $lang): array {
            $chapter = $this->notes->loadChapter($class, $subject, $chapterId);
            if ($chapter === null) {
                Http::error(
                    'Chapter JSON not found. Run deploy/setup-notes-data.sh to sync class-wise chapters into data/notes_data.',
                    404
                );
            }

            $originalMcqs = is_array($chapter['mcqs'] ?? null) ? $chapter['mcqs'] : [];
            $topicIds = $topicId !== '' ? array_map('trim', explode(',', $topicId)) : [];
            $filteredMcqs = ($topicIds !== [] || $tier !== '')
                ? $this->notes->filterMcqs($originalMcqs, $topicIds, $tier)
                : $originalMcqs;

            // If a topic filter is requested, keep only topic-scoped MCQs (never fall back to unrelated chapter MCQs).
            $chapter['mcqs'] = $filteredMcqs;
            $chapter['mcqFilter'] = [
                'topicId' => $topicId !== '' ? $topicId : null,
                'tier' => $tier !== '' ? $tier : null,
                'matchedCount' => count($filteredMcqs),
                'totalChapterMcqs' => count($originalMcqs),
            ];

            if ($lang !== '') {
                $chapter = $this->trimChapterLanguage($chapter, $lang);
            }

            $subjectId = $this->notes->resolveSubjectId($class, $subject);

            return [
                'ok' => true,
                'class' => $class,
                'subject' => $subject,
                'subjectId' => $subjectId,
                'chapterId' => $chapterId,
                'lang' => $lang !== '' ? $lang : 'bilingual',
                'chapter' => $chapter,
            ];
        }, 900, $queryKey);
    }

    /**
     * GET /api/content/<relpath> — raw notes_data JSON file served directly by
     * the PHP server (single source: NOTES_DATA_DIR). Accepts paths with or
     * without the `notes_data/` prefix. JSON files only, realpath-confined.
     */
    public function contentFile(string $relPath): never
    {
        $rel = ltrim(str_replace('\\', '/', $relPath), '/');
        if (str_starts_with($rel, 'notes_data/')) {
            $rel = substr($rel, strlen('notes_data/'));
        }
        $segments = $rel !== '' ? explode('/', $rel) : [];
        $hasDisallowedSegment = false;
        foreach ($segments as $seg) {
            if ($seg === '' || str_starts_with($seg, '.') || str_starts_with($seg, '_')) {
                $hasDisallowedSegment = true;
                break;
            }
        }
        if (
            $rel === '' ||
            $hasDisallowedSegment ||
            str_contains($rel, '..') ||
            str_contains($rel, "\0") ||
            !str_ends_with(strtolower($rel), '.json')
        ) {
            Http::error('Content file not found.', 404);
        }

        // Public read-only JSON endpoint (no credentials) so WebView appassets origin can fetch directly.
        header('Access-Control-Allow-Origin: *');
        header('Access-Control-Allow-Methods: GET, HEAD, OPTIONS');
        header('Access-Control-Allow-Headers: If-None-Match');

        // Backward-compatible virtual endpoint for chapter-wise split neet_jee_bank packs:
        // - GET /api/content/neet_jee_bank/{packId}.json?chapter=N -> returns only ch-N.json
        // - GET /api/content/neet_jee_bank/{packId}.json           -> reassembles full pack
        $path = $this->notes->resolveSafeFilePath($rel);
        if ($path === null && preg_match('#^neet_jee_bank/([A-Za-z0-9_\-]+)\.json$#', $rel, $pm) === 1) {
            $packId = $pm[1];
            $chapterParam = isset($_GET['chapter']) ? (int) $_GET['chapter'] : 0;
            if ($chapterParam > 0) {
                $chPath = $this->notes->resolveSafeFilePath("neet_jee_bank/{$packId}/ch-{$chapterParam}.json");
                if ($chPath === null) {
                    Http::error('Content chapter not found.', 404);
                }
                Http::cachedFileJson($chPath, static function () use ($chPath): array {
                    $raw = @file_get_contents($chPath);
                    $decoded = $raw !== false ? json_decode($raw, true) : null;
                    if (!is_array($decoded)) {
                        Http::error('Content file is not valid JSON.', 500);
                    }
                    return $decoded;
                });
            }
            $statFiles = $this->notes->getNeetJeeBankPackStatFiles($packId);
            if ($statFiles === []) {
                Http::error('Content file not found.', 404);
            }
            Http::cachedFileJson($statFiles, function () use ($packId): array {
                $pack = $this->notes->readNeetJeeBankPack($packId);
                if (!is_array($pack)) {
                    Http::error('Content file is not valid JSON.', 500);
                }
                return $pack;
            });
        }
        if ($path === null) {
            Http::error('Content file not found.', 404);
        }

        Http::cachedFileJson($path, static function () use ($path): array {
            $raw = @file_get_contents($path);
            $decoded = $raw !== false ? json_decode($raw, true) : null;
            if (!is_array($decoded)) {
                Http::error('Content file is not valid JSON.', 500);
            }
            return $decoded;
        }, 3600, 'content:' . $rel);
    }

    /**
     * GET /api/notes/topic-recall
     * Returns unified Topic / SubTopic / SuperSubTopic recall tree and
     * all-level (L1-L4 + PYQ) deduped Universal Questions across BSEB, CBSE, NEET, JEE.
     */
    public function topicRecall(): never
    {
        $idxPath = $this->notes->resolveDataFilePath('_meta/universal_topic_recall_index.json');
        $mapPath = $this->notes->resolveDataFilePath('_meta/universal_chapters_map.json');
        if ($idxPath === null || $mapPath === null) {
            Http::error('Universal topic recall index not found.', 404);
        }

        $uChId = trim((string) ($_GET['universalChapterId'] ?? ''));
        $classParam = (int) preg_replace('/\D+/', '', (string) ($_GET['class'] ?? ''));
        $subjectParam = strtolower(trim((string) ($_GET['subject'] ?? '')));
        $chapterParam = (int) ($_GET['chapter'] ?? 0);
        $boardParam = strtoupper(trim((string) ($_GET['board'] ?? 'BSEB')));
        if (!in_array($boardParam, ['BSEB', 'CBSE', 'NEET', 'JEE'], true)) {
            $boardParam = 'BSEB';
        }
        $topicCode = trim((string) ($_GET['topicCode'] ?? ''));
        $levelFilter = strtoupper(trim((string) ($_GET['level'] ?? 'ALL')));
        $pyqOnly = in_array(strtolower(trim((string) ($_GET['pyq'] ?? ''))), ['1', 'true', 'yes'], true);
        $limit = max(1, min(100, (int) ($_GET['limit'] ?? 40)));

        $idxData = json_decode((string) @file_get_contents($idxPath), true);
        $mapData = json_decode((string) @file_get_contents($mapPath), true);
        if (!is_array($idxData) || !is_array($mapData)) {
            Http::error('Universal topic recall data is invalid.', 500);
        }

        // Locate requested chapter entry (strict board chapter number first, BSEB fallback only if no strict match)
        $target = null;
        $fallbackTarget = null;
        foreach ($idxData['chapters'] ?? [] as $c) {
            if (!is_array($c)) {
                continue;
            }
            if ($uChId !== '' && (string) ($c['universalChapterId'] ?? '') === $uChId) {
                $target = $c;
                break;
            }
            if ($uChId === '' && $classParam > 0 && $subjectParam !== '' && $chapterParam > 0) {
                if ((int) ($c['class'] ?? 0) !== $classParam || strtolower((string) ($c['subject'] ?? '')) !== $subjectParam) {
                    continue;
                }
                $strictNum = $c['boardChapterNumbers'][$boardParam] ?? null;
                if ($strictNum !== null && (int) $strictNum === $chapterParam) {
                    $target = $c;
                    break;
                }
                $bsebNum = (int) ($c['boardChapterNumbers']['BSEB'] ?? 0);
                if ($fallbackTarget === null && $strictNum === null && $bsebNum === $chapterParam) {
                    $fallbackTarget = $c;
                }
            }
        }
        if ($target === null) {
            $target = $fallbackTarget;
        }

        if ($target === null) {
            // If no chapter requested, return compact chapter list for Class/Subject picker
            $list = [];
            foreach ($idxData['chapters'] ?? [] as $c) {
                if ($classParam > 0 && (int) ($c['class'] ?? 0) !== $classParam) {
                    continue;
                }
                if ($subjectParam !== '' && strtolower((string) ($c['subject'] ?? '')) !== $subjectParam) {
                    continue;
                }
                $list[] = [
                    'universalChapterId' => $c['universalChapterId'],
                    'class' => $c['class'],
                    'subject' => $c['subject'],
                    'title' => $c['title'],
                    'titleEn' => $c['titleEn'],
                    'exams' => $c['exams'],
                    'rationalizationStatus' => $c['rationalizationStatus'],
                    'boardChapterNumbers' => $c['boardChapterNumbers'],
                    'stats' => [
                        'total' => $c['stats']['total'] ?? 0,
                        'L1' => $c['stats']['L1'] ?? 0,
                        'L2' => $c['stats']['L2'] ?? 0,
                        'L3' => $c['stats']['L3'] ?? 0,
                        'L4' => $c['stats']['L4'] ?? 0,
                        'pyq' => $c['stats']['pyq'] ?? 0,
                    ],
                ];
            }
            Http::json([
                'ok' => true,
                'board' => $boardParam,
                'count' => count($list),
                'totals' => $idxData['totals'] ?? [],
                'chapters' => $list,
            ]);
        }

        $resolvedId = (string) $target['universalChapterId'];
        // Build compact topic tree (omit heavy qids arrays from summary response)
        $cleanStats = static fn (array $s): array => [
            'total' => $s['total'] ?? 0,
            'L1' => $s['L1'] ?? 0,
            'L2' => $s['L2'] ?? 0,
            'L3' => $s['L3'] ?? 0,
            'L4' => $s['L4'] ?? 0,
            'pyq' => $s['pyq'] ?? 0,
            'mcq' => $s['mcq'] ?? 0,
            'short' => $s['short'] ?? 0,
            'long' => $s['long'] ?? 0,
        ];

        $wantedQids = [];
        $compactTopics = [];
        foreach ($target['topics'] ?? [] as $t) {
            if ($topicCode !== '' && (string) $t['code'] === $topicCode) {
                $wantedQids = is_array($t['stats']['qids'] ?? null) ? $t['stats']['qids'] : [];
            }
            $subs = [];
            foreach ($t['subTopics'] ?? [] as $st) {
                if ($topicCode !== '' && (string) $st['code'] === $topicCode) {
                    $wantedQids = is_array($st['stats']['qids'] ?? null) ? $st['stats']['qids'] : [];
                }
                $supers = [];
                foreach ($st['superSubTopics'] ?? [] as $ss) {
                    if ($topicCode !== '' && (string) $ss['code'] === $topicCode) {
                        $wantedQids = is_array($ss['stats']['qids'] ?? null) ? $ss['stats']['qids'] : [];
                    }
                    $supers[] = [
                        'code' => $ss['code'],
                        'title' => $ss['title'],
                        'titleEn' => $ss['titleEn'],
                        'stats' => $cleanStats($ss['stats'] ?? []),
                    ];
                }
                $subs[] = [
                    'code' => $st['code'],
                    'title' => $st['title'],
                    'titleEn' => $st['titleEn'],
                    'stats' => $cleanStats($st['stats'] ?? []),
                    'superSubTopics' => $supers,
                ];
            }
            $compactTopics[] = [
                'code' => $t['code'],
                'title' => $t['title'],
                'titleEn' => $t['titleEn'],
                'stats' => $cleanStats($t['stats'] ?? []),
                'subTopics' => $subs,
            ];
        }

        $questions = [];
        if ($topicCode !== '' && $wantedQids !== []) {
            $wantedSet = array_flip($wantedQids);
            $mapEntry = null;
            foreach ($mapData['chapters'] ?? [] as $me) {
                if ((string) ($me['universalChapterId'] ?? '') === $resolvedId) {
                    $mapEntry = $me;
                    break;
                }
            }
            $seenQ = [];
            if (is_array($mapEntry['sources'] ?? null)) {
                // Load selected board first so its wording/framing takes priority
                $order = array_values(array_unique([$boardParam, 'BSEB', 'CBSE', 'NEET', 'JEE']));
                foreach ($order as $srcKey) {
                    $relFile = $mapEntry['sources'][$srcKey]['file'] ?? null;
                    if (!is_string($relFile) || $relFile === '') {
                        continue;
                    }
                    $fp = $this->notes->resolveDataFilePath($relFile);
                    if ($fp === null) {
                        continue;
                    }
                    $doc = json_decode((string) @file_get_contents($fp), true);
                    if (!is_array($doc)) {
                        continue;
                    }
                    foreach (['mcqs', 'shortQuestions', 'longQuestions', 'expected2027'] as $lk) {
                        foreach ($doc[$lk] ?? [] as $qObj) {
                            if (!is_array($qObj) || empty($qObj['id'])) {
                                continue;
                            }
                            $qid = (string) $qObj['id'];
                            if (!isset($wantedSet[$qid]) || isset($seenQ[$qid])) {
                                continue;
                            }
                            $idMeta = is_array($qObj['idMeta'] ?? null) ? $qObj['idMeta'] : [];
                            $lv = strtoupper((string) ($idMeta['level'] ?? 'L2'));
                            if ($levelFilter !== '' && $levelFilter !== 'ALL' && $lv !== $levelFilter) {
                                continue;
                            }
                            $pyq = is_array($qObj['pyq'] ?? null) ? $qObj['pyq'] : [];
                            $isPyq = !empty($pyq['isPyq']);
                            if ($pyqOnly && !$isPyq) {
                                continue;
                            }
                            $seenQ[$qid] = true;
                            $qObj['boardPyqYears'] = is_array($pyq['byExam'] ?? null) ? ($pyq['byExam'][$boardParam] ?? []) : [];
                            $qObj['primarySource'] = $srcKey;
                            $questions[] = $qObj;
                        }
                    }
                }
            }
            // Sort L1 -> L2 -> L3 -> L4, then PYQ first within each level
            $lvRank = ['L1' => 1, 'L2' => 2, 'L3' => 3, 'L4' => 4];
            usort($questions, static function (array $a, array $b) use ($lvRank): int {
                $la = $lvRank[strtoupper((string) ($a['idMeta']['level'] ?? 'L2'))] ?? 2;
                $lb = $lvRank[strtoupper((string) ($b['idMeta']['level'] ?? 'L2'))] ?? 2;
                if ($la !== $lb) {
                    return $la <=> $lb;
                }
                return (!empty($b['pyq']['isPyq']) ? 1 : 0) <=> (!empty($a['pyq']['isPyq']) ? 1 : 0);
            });
            $questions = array_slice($questions, 0, $limit);
        }

        Http::json([
            'ok' => true,
            'board' => $boardParam,
            'universalChapterId' => $resolvedId,
            'class' => $target['class'],
            'subject' => $target['subject'],
            'title' => $target['title'],
            'titleEn' => $target['titleEn'],
            'exams' => $target['exams'],
            'rationalizationStatus' => $target['rationalizationStatus'],
            'boardChapterNumbers' => $target['boardChapterNumbers'],
            'stats' => $cleanStats($target['stats'] ?? []),
            'topicCode' => $topicCode,
            'level' => $levelFilter,
            'pyqOnly' => $pyqOnly,
            'topics' => $compactTopics,
            'questionCount' => count($questions),
            'questions' => $questions,
        ]);
    }

    /**
     * @param array<string, mixed> $chapters
     * @return array<string, mixed>
     */
    private function compactChaptersMap(array $chapters): array
    {
        $out = [];
        foreach ($chapters as $cid => $topics) {
            if (!is_array($topics)) {
                $out[$cid] = $topics;
                continue;
            }
            $minTopics = [];
            foreach ($topics as $t) {
                if (!is_array($t)) {
                    continue;
                }
                $minTopics[] = [
                    'id' => $t['id'] ?? '',
                    'code' => $t['code'] ?? '',
                    'titleEn' => $t['titleEn'] ?? '',
                    'titleHi' => $t['titleHi'] ?? '',
                ];
            }
            $out[$cid] = $minTopics;
        }
        return $out;
    }

    /**
     * Strips inactive-language heavy fields while keeping fallback when the active language is absent.
     *
     * @param array<string, mixed> $ch
     * @return array<string, mixed>
     */
    private function trimChapterLanguage(array $ch, string $lang): array
    {
        $isNonEmptyField = static function (mixed $val): bool {
            if (is_string($val)) {
                return trim($val) !== '';
            }
            if (is_array($val)) {
                if (array_key_exists('headers', $val)) {
                    return is_array($val['headers']) && $val['headers'] !== [];
                }
                return $val !== [];
            }
            return false;
        };

        $pairs = [
            ['unitLabel', 'unitLabelEn'],
            ['overview', 'overviewEn'],
            ['keyPointGroups', 'keyPointGroupsEn'],
            ['importantFacts', 'importantFactsEn'],
            ['fullNotesHtml', 'fullNotesHtmlEn'],
            ['table', 'tableEn'],
            ['secondaryTable', 'secondaryTableEn'],
        ];
        foreach ($pairs as [$hiKey, $enKey]) {
            if ($lang === 'en' && $isNonEmptyField($ch[$enKey] ?? null)) {
                unset($ch[$hiKey]);
            } elseif ($lang === 'hi' && $isNonEmptyField($ch[$hiKey] ?? null)) {
                unset($ch[$enKey]);
            }
        }

        if (is_array($ch['definitions'] ?? null)) {
            foreach ($ch['definitions'] as &$d) {
                if (!is_array($d)) {
                    continue;
                }
                if ($lang === 'en' && $isNonEmptyField($d['definitionEn'] ?? null)) {
                    unset($d['definition']);
                } elseif ($lang === 'hi' && $isNonEmptyField($d['definition'] ?? null)) {
                    unset($d['definitionEn']);
                }
            }
            unset($d);
        }

        $trimMcqList = static function (array $list) use ($lang, $isNonEmptyField): array {
            foreach ($list as &$m) {
                if (!is_array($m)) {
                    continue;
                }
                foreach ([
                    ['question', 'questionEn'],
                    ['options', 'optionsEn'],
                    ['explanation', 'explanationEn'],
                    ['chapterTitle', 'chapterTitleEn'],
                ] as [$hiK, $enK]) {
                    if ($lang === 'en' && $isNonEmptyField($m[$enK] ?? null)) {
                        unset($m[$hiK]);
                    } elseif ($lang === 'hi' && $isNonEmptyField($m[$hiK] ?? null)) {
                        unset($m[$enK]);
                    }
                }
            }
            unset($m);
            return $list;
        };

        $trimSubjList = static function (array $list) use ($lang, $isNonEmptyField): array {
            foreach ($list as &$q) {
                if (!is_array($q)) {
                    continue;
                }
                foreach ([
                    ['question', 'questionEn'],
                    ['answerPoints', 'answerPointsEn'],
                ] as [$hiK, $enK]) {
                    if ($lang === 'en' && $isNonEmptyField($q[$enK] ?? null)) {
                        unset($q[$hiK]);
                    } elseif ($lang === 'hi' && $isNonEmptyField($q[$hiK] ?? null)) {
                        unset($q[$enK]);
                    }
                }
            }
            unset($q);
            return $list;
        };

        if (is_array($ch['mcqs'] ?? null)) {
            $ch['mcqs'] = $trimMcqList($ch['mcqs']);
        }
        if (is_array($ch['shortQuestions'] ?? null)) {
            $ch['shortQuestions'] = $trimSubjList($ch['shortQuestions']);
        }
        if (is_array($ch['longQuestions'] ?? null)) {
            $ch['longQuestions'] = $trimSubjList($ch['longQuestions']);
        }
        if (is_array($ch['expected2027'] ?? null)) {
            if (is_array($ch['expected2027']['mcqs'] ?? null)) {
                $ch['expected2027']['mcqs'] = $trimMcqList($ch['expected2027']['mcqs']);
            }
            if (is_array($ch['expected2027']['shortQuestions'] ?? null)) {
                $ch['expected2027']['shortQuestions'] = $trimSubjList($ch['expected2027']['shortQuestions']);
            }
            if (is_array($ch['expected2027']['longQuestions'] ?? null)) {
                $ch['expected2027']['longQuestions'] = $trimSubjList($ch['expected2027']['longQuestions']);
            }
        }

        return $ch;
    }

    private function matchesClassFilter(string $subjectId, string $classFilter): bool
    {
        $id = strtolower($subjectId);
        $canonical = $this->canonicalClassAlias($classFilter);
        // Unrecognized class filter keeps previous default behaviour (all subjects).
        if (!Catalog::isValid($canonical)) {
            return true;
        }
        return in_array($id, Catalog::subjectIds($canonical), true);
    }

    private function canonicalClassAlias(string $classFilter): string
    {
        return match ($classFilter) {
            '12', 'bseb12' => 'class12',
            '12cbse', 'cbse12' => 'class12cbse',
            '11', 'bseb11' => 'class11',
            '11cbse', 'cbse11' => 'class11cbse',
            'neetjee' => 'neet_jee',
            '6', '7', '8', '9', '10' => 'class' . $classFilter,
            default => $classFilter,
        };
    }

    /**
     * GET /api/offline/manifest?class=class12
     * Returns the complete list of URLs (pages + API JSONs) needed to make a
     * selected class/track work 100% offline in browser Cache Storage & Service Worker.
     */
    public function offlineManifest(): never
    {
        $rawClass = strtolower(trim((string) ($_GET['class'] ?? 'class12')));
        $canonical = $this->canonicalClassAlias($rawClass);
        if (!Catalog::isValid($canonical)) {
            $canonical = 'class12';
        }

        $subjectsPath = $this->notes->resolveSafeFilePath('subjects_index.json');
        if ($subjectsPath === null) {
            Http::error('subjects_index.json not found in NOTES_DATA_DIR.', 404);
        }

        $queryKey = "offline_manifest:{$canonical}";
        Http::cachedFileJson($subjectsPath, function () use ($canonical): array {
            $subjectIds = Catalog::subjectIds($canonical);
            $idSet = array_flip($subjectIds);
            $index = $this->notes->subjectsIndex();

            $pages = [
                '/',
                '/dashboard',
                '/notes',
                '/cbt',
                '/flashcards',
                '/revision',
                '/syllabus',
                '/feeds',
                '/ai-class',
                '/settings',
            ];

            $apis = [
                '/api/subjects?class=' . rawurlencode($canonical) . '&compact=1',
                '/api/subjects?class=' . rawurlencode($canonical) . '&compact=1&withChapters=1',
                '/api/feeds/official?type=notices',
                '/api/feeds/official?type=ebooks',
                '/api/feeds/exam-calendar',
                '/api/papers/list',
                '/api/taxonomy?compact=1',
            ];
            if ($canonical === 'class11' || $canonical === 'class12' || $canonical === 'neet_jee') {
                $apis[] = '/api/feeds/bseb-blueprint';
            }
            if ($canonical === 'neet_jee') {
                $apis[] = '/api/feeds/official?type=neet';
                $apis[] = '/api/feeds/official?type=jee';
                $apis[] = '/api/papers/competitive';
            }

            $chaptersCount = 0;
            $subjectsCount = 0;
            foreach ($index as $row) {
                $sid = (string) ($row['i'] ?? '');
                if ($sid === '' || !isset($idSet[$sid])) {
                    continue;
                }
                $subjectsCount++;
                $apis[] = '/api/taxonomy?class=' . rawurlencode($canonical)
                    . '&subject=' . rawurlencode($sid) . '&compact=1';

                $chapters = is_array($row['c'] ?? null) ? $row['c'] : [];
                foreach ($chapters as $ch) {
                    $cid = (int) ($ch['i'] ?? 0);
                    if ($cid < 1 || $cid > 200) {
                        continue;
                    }
                    $chaptersCount++;
                    $apis[] = '/api/chapter?class=' . rawurlencode($canonical)
                        . '&subject=' . rawurlencode($sid)
                        . '&id=' . $cid;
                }
            }

            $apis = array_values(array_unique($apis));

            return [
                'ok' => true,
                'class' => $canonical,
                'classLabel' => Catalog::label($canonical, false),
                'classLabelHi' => Catalog::label($canonical, true),
                'subjectsCount' => $subjectsCount,
                'chaptersCount' => $chaptersCount,
                'pages' => $pages,
                'apis' => $apis,
                'totalUrls' => count($pages) + count($apis),
            ];
        }, 3600, $queryKey);
    }
}
