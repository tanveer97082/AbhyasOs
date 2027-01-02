<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Middleware\AuthMiddleware;
use App\Support\Catalog;
use App\Support\Http;
use App\Support\NotesRepository;

/**
 * Analytics & Test History endpoints:
 * - GET /api/analytics/history
 * - GET /api/analytics/attempt?id=...
 * - GET /api/leaderboard[?class=...&subject=...]
 */
final class AnalyticsController
{
    public function __construct(
        private readonly NotesRepository $notes = new NotesRepository()
    ) {
    }

    public function history(): never
    {
        $user = AuthMiddleware::requireUser();
        $userId = (int) $user['id'];
        $userClass = (string) ($user['student_class'] ?? 'class12');
        $pdo = Database::pdo();

        $attemptsStmt = $pdo->prepare(
            'SELECT id, class_id, subject_id, tier, chapter_ids_json, answer_key_json, total_questions,
                    correct_count, wrong_count, skipped_count, score, max_score,
                    accuracy_pct, duration_sec, submitted_at
             FROM quiz_attempts
             WHERE user_id = :uid AND status = :status
             ORDER BY submitted_at DESC
             LIMIT 100'
        );
        $attemptsStmt->execute([':uid' => $userId, ':status' => 'submitted']);
        $rawAttempts = $attemptsStmt->fetchAll();

        $attempts = [];
        $poolCache = [];
        $tagBuckets = [
            'byLevel' => [],
            'byPyq' => [],
            'bySubtype' => [],
            'bySkill' => [],
            'byMedium' => [],
            'byExamAligned' => [],
            'byTopic' => [],
            'bySubTopic' => [],
            'bySuperSubTopic' => [],
        ];
        $bumpBucket = static function (array &$bucket, string $key, string $label, bool $isCorrect, bool $isSkipped): void {
            if ($key === '') {
                return;
            }
            if (!isset($bucket[$key])) {
                $bucket[$key] = ['key' => $key, 'label' => $label !== '' ? $label : $key, 'total' => 0, 'correct' => 0, 'wrong' => 0, 'skipped' => 0, 'accuracyPct' => 0.0];
            }
            $bucket[$key]['total']++;
            if ($isSkipped) {
                $bucket[$key]['skipped']++;
            } elseif ($isCorrect) {
                $bucket[$key]['correct']++;
            } else {
                $bucket[$key]['wrong']++;
            }
        };

        foreach ($rawAttempts as $a) {
            $sid = (string) ($a['subject_id'] ?? '');
            $cid = (string) ($a['class_id'] ?? $userClass);
            $meta = $this->notes->resolveTopicMeta($sid, '', $cid);
            $a['subjectNameEn'] = $meta['subjectNameEn'] ?? '';
            $a['subjectNameHi'] = $meta['subjectNameHi'] ?? '';

            // Aggregate tag & 4-level hierarchy intelligence from answer_key_json without returning raw answer key
            $akRaw = (string) ($a['answer_key_json'] ?? '');
            unset($a['answer_key_json']);
            if ($akRaw !== '') {
                $ak = json_decode($akRaw, true);
                if (is_array($ak) && $ak !== []) {
                    $poolKey = "{$cid}|{$sid}";
                    if (!array_key_exists($poolKey, $poolCache)) {
                        $idx = [];
                        try {
                            foreach ($this->notes->collectQuizPool($cid, $sid) as $qObj) {
                                if (!is_array($qObj)) {
                                    continue;
                                }
                                if (!empty($qObj['id'])) {
                                    $idx[(string) $qObj['id']] = $qObj;
                                }
                                if (!empty($qObj['legacyId'])) {
                                    $idx[(string) $qObj['legacyId']] = $qObj;
                                }
                            }
                        } catch (\Throwable $e) {
                            \App\Support\RequestLogger::log([], true, 'analytics.history.quizPool: ' . $e->getMessage());
                            $idx = [];
                        }
                        $poolCache[$poolKey] = $idx;
                    }
                    $qIndex = $poolCache[$poolKey];
                    foreach ($ak as $qid => $ansMeta) {
                        if (!is_array($ansMeta)) {
                            continue;
                        }
                        $outcome = (string) ($ansMeta['outcome'] ?? '');
                        if ($outcome === '') {
                            $sel = $ansMeta['selectedIndex'] ?? null;
                            $corIdx = $ansMeta['correctIndex'] ?? null;
                            if ($sel === null || $sel === '' || (int) $sel < 0) {
                                $outcome = 'skipped';
                            } elseif ($corIdx !== null && (int) $sel === (int) $corIdx) {
                                $outcome = 'correct';
                            } else {
                                $outcome = 'wrong';
                            }
                        }
                        $isCor = ($outcome === 'correct');
                        $isSkp = ($outcome === 'skipped');
                        $qObj = $qIndex[(string) $qid] ?? null;
                        if (!is_array($qObj)) {
                            continue;
                        }
                        $idMeta = is_array($qObj['idMeta'] ?? null) ? $qObj['idMeta'] : [];
                        $tags = is_array($qObj['tags'] ?? null) ? $qObj['tags'] : [];
                        $hier = is_array($qObj['hierarchy'] ?? null) ? $qObj['hierarchy'] : [];
                        $pyq = is_array($qObj['pyq'] ?? null) ? $qObj['pyq'] : [];

                        $lvl = strtoupper((string) ($idMeta['level'] ?? ''));
                        if ($lvl !== '') {
                            $lvlLbl = match ($lvl) {
                                'L1' => 'L1 · Easy',
                                'L2' => 'L2 · Board',
                                'L3' => 'L3 · HOTS',
                                'L4' => 'L4 · Entrance',
                                default => $lvl,
                            };
                            $bumpBucket($tagBuckets['byLevel'], $lvl, $lvlLbl, $isCor, $isSkp);
                        }

                        $isPyq = !empty($pyq['isPyq']) || in_array('pyq', $tags, true);
                        $bumpBucket($tagBuckets['byPyq'], $isPyq ? 'pyq' : 'practice', $isPyq ? 'PYQ Questions' : 'Practice / Non-PYQ', $isCor, $isSkp);
                        if (!empty($pyq['repeated']) || in_array('pyq:repeated', $tags, true)) {
                            $bumpBucket($tagBuckets['byPyq'], 'repeated', 'Repeated PYQ (2+ yrs)', $isCor, $isSkp);
                        }

                        $med = (string) ($qObj['medium'] ?? '');
                        if ($med !== '') {
                            $bumpBucket($tagBuckets['byMedium'], $med, strtoupper($med), $isCor, $isSkp);
                        }

                        foreach ($tags as $tg) {
                            $tStr = (string) $tg;
                            if (str_starts_with($tStr, 'subtype:')) {
                                $val = substr($tStr, 8);
                                $bumpBucket($tagBuckets['bySubtype'], $val, ucwords(str_replace('-', ' ', $val)), $isCor, $isSkp);
                            } elseif (str_starts_with($tStr, 'skill:')) {
                                $val = substr($tStr, 6);
                                $bumpBucket($tagBuckets['bySkill'], $val, ucwords(str_replace('-', ' ', $val)), $isCor, $isSkp);
                            } elseif (str_starts_with($tStr, 'exam:') && str_ends_with($tStr, '-aligned')) {
                                $val = substr($tStr, 5);
                                $bumpBucket($tagBuckets['byExamAligned'], $val, strtoupper(str_replace('-aligned', '', $val)) . ' Aligned', $isCor, $isSkp);
                            }
                        }

                        if (is_array($hier['topic'] ?? null) && !empty($hier['topic']['code'])) {
                            $tc = (string) $hier['topic']['code'];
                            $tl = trim($tc . ' · ' . (string) ($hier['topic']['titleEn'] ?? $hier['topic']['title'] ?? ''));
                            $bumpBucket($tagBuckets['byTopic'], $tc, $tl, $isCor, $isSkp);
                        }
                        if (is_array($hier['subTopic'] ?? null) && !empty($hier['subTopic']['code'])) {
                            $stc = (string) $hier['subTopic']['code'];
                            $stl = trim($stc . ' · ' . (string) ($hier['subTopic']['titleEn'] ?? $hier['subTopic']['title'] ?? ''));
                            $bumpBucket($tagBuckets['bySubTopic'], $stc, $stl, $isCor, $isSkp);
                        }
                        if (is_array($hier['superSubTopic'] ?? null) && !empty($hier['superSubTopic']['code'])) {
                            $ssc = (string) $hier['superSubTopic']['code'];
                            $ssl = trim($ssc . ' · ' . (string) ($hier['superSubTopic']['titleEn'] ?? $hier['superSubTopic']['title'] ?? ''));
                            $bumpBucket($tagBuckets['bySuperSubTopic'], $ssc, $ssl, $isCor, $isSkp);
                        }
                    }
                }
            }
            $attempts[] = $a;
        }

        $finalizeBucket = static function (array $bucket, int $limit = 12): array {
            $out = [];
            foreach ($bucket as $row) {
                $att = $row['correct'] + $row['wrong'];
                $row['attempted'] = $att;
                $row['accuracyPct'] = $att > 0 ? round(($row['correct'] / $att) * 100, 1) : 0.0;
                $out[] = $row;
            }
            usort($out, static fn (array $x, array $y): int => $x['accuracyPct'] <=> $y['accuracyPct']);
            return array_slice($out, 0, $limit);
        };
        $tagAnalytics = [
            'byLevel' => $finalizeBucket($tagBuckets['byLevel'], 8),
            'byPyq' => $finalizeBucket($tagBuckets['byPyq'], 6),
            'bySubtype' => $finalizeBucket($tagBuckets['bySubtype'], 12),
            'bySkill' => $finalizeBucket($tagBuckets['bySkill'], 12),
            'byMedium' => $finalizeBucket($tagBuckets['byMedium'], 6),
            'byExamAligned' => $finalizeBucket($tagBuckets['byExamAligned'], 8),
            'byTopic' => $finalizeBucket($tagBuckets['byTopic'], 15),
            'bySubTopic' => $finalizeBucket($tagBuckets['bySubTopic'], 15),
            'bySuperSubTopic' => $finalizeBucket($tagBuckets['bySuperSubTopic'], 10),
        ];

        // Topic-wise / chapter-wise accuracy breakdown
        $topicStmt = $pdo->prepare(
            'SELECT subject_id, topic_id,
                    COUNT(*) AS total,
                    SUM(CASE WHEN is_correct = 1 THEN 1 ELSE 0 END) AS correct,
                    SUM(CASE WHEN is_correct = 0 AND is_skipped = 0 THEN 1 ELSE 0 END) AS wrong,
                    SUM(CASE WHEN is_skipped = 1 THEN 1 ELSE 0 END) AS skipped
             FROM quiz_analytics
             WHERE user_id = :uid
             GROUP BY subject_id, topic_id
             ORDER BY total DESC
             LIMIT 100'
        );
        $topicStmt->execute([':uid' => $userId]);
        $topicRows = $topicStmt->fetchAll();

        $chapterMap = [];
        $weakAreas = [];
        foreach ($topicRows as $row) {
            $total = max(0, (int) $row['total']);
            $correct = max(0, (int) $row['correct']);
            $wrong = max(0, (int) $row['wrong']);
            $attempted = $correct + $wrong;
            $acc = $attempted > 0 ? round(($correct / $attempted) * 100, 1) : 0.0;
            $tid = (string) $row['topic_id'];
            $sid = (string) $row['subject_id'];
            $meta = $this->notes->resolveTopicMeta($sid, $tid, $userClass);
            $chId = (int) ($meta['chapterId'] ?? 0);

            $chKey = $chId > 0 ? "{$sid}:ch{$chId}" : "{$sid}:general";

            if (!isset($chapterMap[$chKey])) {
                $chLabel = $chId > 0 ? "Ch {$chId}" : 'General';
                $chapterMap[$chKey] = [
                    'key' => $chKey,
                    'subjectId' => $sid,
                    'subjectNameEn' => $meta['subjectNameEn'] ?? '',
                    'subjectNameHi' => $meta['subjectNameHi'] ?? '',
                    'chapterId' => $chId,
                    'chapter' => (($meta['chapterTitleEn'] ?? '') !== '') ? "{$chLabel} · {$meta['chapterTitleEn']}" : $chLabel,
                    'chapterHi' => (($meta['chapterTitleHi'] ?? '') !== '') ? "अध्याय {$chId} · {$meta['chapterTitleHi']}" : ($chId > 0 ? "अध्याय {$chId}" : 'सामान्य'),
                    'total' => 0,
                    'correct' => 0,
                    'wrong' => 0,
                    'accuracyPct' => 0.0,
                ];
            }
            $chapterMap[$chKey]['total'] += $total;
            $chapterMap[$chKey]['correct'] += $correct;
            $chapterMap[$chKey]['wrong'] += $wrong;

            if ($attempted >= 1 && $acc < 60.0) {
                $weakAreas[] = [
                    'classId' => (($meta['classId'] ?? '') !== '') ? $meta['classId'] : $userClass,
                    'subjectId' => $sid,
                    'subjectNameEn' => $meta['subjectNameEn'] ?? '',
                    'subjectNameHi' => $meta['subjectNameHi'] ?? '',
                    'chapterId' => $chId,
                    'chapterTitleEn' => $meta['chapterTitleEn'] ?? '',
                    'chapterTitleHi' => $meta['chapterTitleHi'] ?? '',
                    'topicId' => $tid,
                    'topicTitleEn' => $meta['topicTitleEn'] ?? '',
                    'topicTitleHi' => $meta['topicTitleHi'] ?? '',
                    'attempted' => $attempted,
                    'correct' => $correct,
                    'wrong' => $wrong,
                    'accuracyPct' => $acc,
                ];
            }
        }

        $chapterBreakdown = [];
        foreach ($chapterMap as $c) {
            $att = $c['correct'] + $c['wrong'];
            $c['accuracyPct'] = $att > 0 ? round(($c['correct'] / $att) * 100, 1) : 0.0;
            $chapterBreakdown[] = $c;
        }
        usort($chapterBreakdown, static fn (array $a, array $b): int => $a['accuracyPct'] <=> $b['accuracyPct']);
        usort($weakAreas, static fn (array $a, array $b): int => $a['accuracyPct'] <=> $b['accuracyPct']);

        $totalTests = count($attempts);
        $avgAcc = 0.0;
        $totalCorrect = 0;
        $totalWrong = 0;
        $totalSkipped = 0;
        $totalQuestions = 0;
        foreach ($attempts as $a) {
            $avgAcc += (float) ($a['accuracy_pct'] ?? 0);
            $totalCorrect += (int) ($a['correct_count'] ?? 0);
            $totalWrong += (int) ($a['wrong_count'] ?? 0);
            $totalSkipped += (int) ($a['skipped_count'] ?? 0);
            $totalQuestions += (int) ($a['total_questions'] ?? 0);
        }
        $totalAttempted = $totalCorrect + $totalWrong;

        Http::json([
            'ok' => true,
            'summary' => [
                'totalTests' => $totalTests,
                'avgAccuracyPct' => $totalTests > 0 ? round($avgAcc / $totalTests, 1) : 0.0,
                'totalAttempted' => $totalAttempted,
                'totalCorrect' => $totalCorrect,
                'totalWrong' => $totalWrong,
                'totalSkipped' => $totalSkipped,
                'totalQuestions' => $totalQuestions,
                'weakAreasCount' => count($weakAreas),
            ],
            'attempts' => $attempts,
            'chapterBreakdown' => $chapterBreakdown,
            'weakAreas' => array_slice($weakAreas, 0, 20),
            'tagAnalytics' => $tagAnalytics,
        ]);
    }

    /**
     * GET /api/analytics/attempt?id=... — Detailed review & solutions for a single past quiz attempt.
     */
    public function attemptDetail(): never
    {
        $user = AuthMiddleware::requireUser();
        $userId = (int) $user['id'];
        $attemptId = trim((string) ($_GET['id'] ?? ''));
        if ($attemptId === '') {
            Http::error('Attempt ID is required.', 422);
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            'SELECT id, class_id, subject_id, tier, chapter_ids_json, answer_key_json,
                    total_questions, correct_count, wrong_count, skipped_count,
                    score, max_score, accuracy_pct, duration_sec, status, submitted_at
             FROM quiz_attempts
             WHERE id = :id AND user_id = :uid AND status = :status
             LIMIT 1'
        );
        $stmt->execute([':id' => $attemptId, ':uid' => $userId, ':status' => 'submitted']);
        $attempt = $stmt->fetch();

        if (!is_array($attempt)) {
            Http::error('Quiz attempt not found.', 404);
        }

        $classId = (string) ($attempt['class_id'] ?? 'class12');
        $subjectId = (string) ($attempt['subject_id'] ?? '');
        $subjMeta = $this->notes->resolveTopicMeta($subjectId, '', $classId);
        $answerKey = json_decode((string) ($attempt['answer_key_json'] ?? '{}'), true);
        if (!is_array($answerKey)) {
            $answerKey = [];
        }

        // Lazy-enrich missing options for legacy attempts submitted before options were stored
        $missingOptionsIds = [];
        foreach ($answerKey as $qid => $meta) {
            if (is_array($meta) && empty($meta['options']) && empty($meta['optionsEn'])) {
                $missingOptionsIds[(string) $qid] = true;
            }
        }
        $mcqIndex = [];
        if ($missingOptionsIds !== []) {
            foreach ($this->notes->collectQuizPool($classId, $subjectId) as $mcq) {
                if (is_array($mcq) && !empty($mcq['id']) && isset($missingOptionsIds[(string) $mcq['id']])) {
                    $mcqIndex[(string) $mcq['id']] = $mcq;
                }
            }
        }

        $reviewData = [];
        foreach ($answerKey as $qid => $meta) {
            if (!is_array($meta)) {
                continue;
            }
            $qidStr = (string) $qid;
            $topicId = (string) ($meta['topicId'] ?? '');
            $tMeta = $this->notes->resolveTopicMeta($subjectId, $topicId, $classId);
            $fallbackMcq = $mcqIndex[$qidStr] ?? [];
            $optsHi = is_array($meta['options'] ?? null) && $meta['options'] !== []
                ? $meta['options']
                : (is_array($fallbackMcq['options'] ?? null) ? $fallbackMcq['options'] : []);
            $optsEn = is_array($meta['optionsEn'] ?? null) && $meta['optionsEn'] !== []
                ? $meta['optionsEn']
                : (is_array($fallbackMcq['optionsEn'] ?? null) ? $fallbackMcq['optionsEn'] : []);

            $selIdx = array_key_exists('selectedIndex', $meta) && $meta['selectedIndex'] !== null
                ? (int) $meta['selectedIndex']
                : null;
            $corIdx = (int) ($meta['correctIndex'] ?? 0);
            $outcome = (string) ($meta['outcome'] ?? ($selIdx === null ? 'reviewed' : ($selIdx === $corIdx ? 'correct' : 'wrong')));

            $reviewData[] = [
                'id' => $qidStr,
                'chapterId' => (int) ($meta['chapterId'] ?? ($tMeta['chapterId'] ?? 0)),
                'topicId' => $topicId,
                'topicTitleEn' => $tMeta['topicTitleEn'] ?? '',
                'topicTitleHi' => $tMeta['topicTitleHi'] ?? '',
                'question' => (string) ($meta['question'] ?? ($fallbackMcq['question'] ?? '')),
                'questionEn' => (string) ($meta['questionEn'] ?? ($fallbackMcq['questionEn'] ?? '')),
                'options' => $optsHi,
                'optionsEn' => $optsEn,
                'correctIndex' => $corIdx,
                'selectedIndex' => $selIdx,
                'outcome' => $outcome,
                'explanation' => (string) ($meta['explanation'] ?? ($fallbackMcq['explanation'] ?? '')),
                'explanationEn' => (string) ($meta['explanationEn'] ?? ($fallbackMcq['explanationEn'] ?? '')),
            ];
        }

        unset($attempt['answer_key_json']);
        $attempt['subjectNameEn'] = $subjMeta['subjectNameEn'] ?? '';
        $attempt['subjectNameHi'] = $subjMeta['subjectNameHi'] ?? '';

        Http::json([
            'ok' => true,
            'attempt' => $attempt,
            'reviewData' => $reviewData,
        ], 200, ['Cache-Control' => 'private, no-store']);
    }

    /**
     * GET /api/leaderboard[?class=...&subject=...] — Public aggregate rankings from quiz_attempts (no PII).
     */
    public function leaderboard(): never
    {
        $pdo = Database::pdo();
        $user = AuthMiddleware::optionalUser();
        $uid = $user !== null ? (int) ($user['id'] ?? 0) : 0;

        $classFilter = strtolower(trim((string) ($_GET['class'] ?? '')));
        $subjectFilter = strtolower(trim((string) ($_GET['subject'] ?? '')));

        $where = ['qa.status = :status', 'u.is_banned = 0'];
        $params = [':status' => 'submitted'];
        if ($classFilter !== '' && $classFilter !== 'all' && Catalog::isValid($classFilter)) {
            $where[] = 'qa.class_id = :cid';
            $params[':cid'] = $classFilter;
        }
        if ($subjectFilter !== '' && $subjectFilter !== 'all') {
            $cleanSubj = preg_replace('/[^a-z0-9_\-]/i', '', $subjectFilter) ?? '';
            if ($cleanSubj !== '') {
                $where[] = 'qa.subject_id = :sid';
                $params[':sid'] = $cleanSubj;
            }
        }

        $sql = 'SELECT u.id, u.name, u.student_class,
                    MAX(qa.score) AS best_score,
                    COUNT(qa.id) AS tests_taken,
                    ROUND(AVG(qa.accuracy_pct), 1) AS avg_accuracy,
                    MAX(qa.submitted_at) AS last_test
                FROM quiz_attempts qa
                JOIN users u ON u.id = qa.user_id
                WHERE ' . implode(' AND ', $where) . '
                GROUP BY u.id, u.name, u.student_class
                ORDER BY best_score DESC, tests_taken DESC, avg_accuracy DESC
                LIMIT 100';

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        $leaderboard = [];
        $rank = 0;
        foreach ($rows as $row) {
            $rank++;
            $rowUid = (int) $row['id'];
            $isSelf = $uid > 0 && $rowUid === $uid;

            // Pseudonymous handle — no PII (no email/phone/district)
            $handle = 'Std-' . strtoupper(substr(hash('md5', 'abhyasos-' . $rowUid), 0, 6));

            $leaderboard[] = [
                'rank' => $rank,
                'handle' => $handle,
                'isSelf' => $isSelf,
                'classId' => (string) ($row['student_class'] ?? ''),
                'bestScore' => (float) $row['best_score'],
                'testsTaken' => (int) $row['tests_taken'],
                'avgAccuracyPct' => (float) ($row['avg_accuracy'] ?? 0),
                'lastTest' => (string) ($row['last_test'] ?? ''),
            ];
        }

        $payload = ['ok' => true, 'count' => count($leaderboard), 'leaderboard' => $leaderboard];
        if ($uid > 0) {
            Http::json($payload, 200, ['Cache-Control' => 'private, no-store']);
        }
        header('Vary: Cookie, Authorization');
        Http::cachedJson($payload, 300);
    }
}
