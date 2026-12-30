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
