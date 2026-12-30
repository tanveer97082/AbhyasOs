<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Middleware\RoleMiddleware;
use App\Support\Catalog;
use App\Support\Http;

/**
 * JSON-dataset content search across subjects, chapters, topics, notices, and ebooks for AdminController.
 */
trait AdminContentSearchTrait
{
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
}
