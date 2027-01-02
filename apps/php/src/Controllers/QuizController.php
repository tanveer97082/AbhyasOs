<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Middleware\AuthMiddleware;
use App\Middleware\RateLimitMiddleware;
use App\Support\Catalog;
use App\Support\Http;
use App\Support\NotesRepository;
use App\Support\SessionService;

/**
 * CBT quiz generation (strips answer keys) and server-side scoring + analytics persistence.
 */
final class QuizController
{
    public function __construct(
        private readonly NotesRepository $notes = new NotesRepository()
    ) {
    }

    /**
     * POST /api/quiz/generate
     * Body: { class, subject, chapterIds: [], topicIds: [], tier, count, teamCode? }
     */
    public function generate(): never
    {
        RateLimitMiddleware::check('quiz_generate', 40);
        SessionService::verifyCsrfForMutation();
        $user = AuthMiddleware::requireUser();
        $body = Http::jsonBody();

        $class = trim((string) ($body['class'] ?? $body['classId'] ?? 'class12'));
        $subject = trim((string) ($body['subject'] ?? $body['subjectId'] ?? 'physics'));
        $tier = strtolower(trim((string) ($body['tier'] ?? 'board')));
        $count = max(1, min(100, (int) ($body['count'] ?? 15)));
        $bsebChoice = !empty($body['bsebChoice']);
        $teamCode = strtoupper(trim((string) ($body['teamCode'] ?? '')));
        $lang = strtolower(trim((string) ($_GET['lang'] ?? $body['lang'] ?? '')));
        if (!in_array($lang, ['hi', 'en'], true)) {
            $lang = '';
        }

        if (!in_array($tier, ['foundation', 'board', 'neet', 'jee', 'jee_adv'], true)) {
            $tier = 'board';
        }

        $chapterIds = [];
        $rawCh = $body['chapterIds'] ?? (isset($body['chapterId']) ? [$body['chapterId']] : null);
        if (is_array($rawCh)) {
            foreach ($rawCh as $cid) {
                $n = (int) $cid;
                if ($n >= 1 && $n <= 200) {
                    $chapterIds[] = $n;
                }
            }
        }

        $topicIds = [];
        $rawTop = $body['topicIds'] ?? (isset($body['topicId']) && $body['topicId'] !== '' ? [$body['topicId']] : null);
        if (is_array($rawTop)) {
            foreach ($rawTop as $tid) {
                if (is_string($tid) && trim($tid) !== '') {
                    $topicIds[] = trim($tid);
                }
            }
        }

        $subjectId = $this->notes->resolveSubjectId($class, $subject);
        $pool = $this->notes->collectQuizPool($class, $subject, $chapterIds, $topicIds, $tier);

        if ($pool === []) {
            Http::error(
                'No matching questions found for the selected class, subject, topic, and tier. Sync full notes data into data/notes_data if needed.',
                404
            );
        }

        $pool = $this->shufflePrioritizingQualityTier($pool);
        $selected = array_slice($pool, 0, $count);

        $attemptId = Http::uuidV4();
        $publicQuestions = [];
        $answerKey = [];

        foreach ($selected as $idx => $mcq) {
            $qid = (string) ($mcq['id'] ?? "{$subjectId}-q{$idx}");
            $answerKey[$qid] = $this->buildAnswerKeyEntry($mcq, $subjectId);

            // Strip answer keys & explanations before sending to client
            $publicQuestions[] = $this->buildPublicQuestion($mcq, $qid, $lang);
        }

        $teamId = null;
        if ($teamCode !== '') {
            $tStmt = Database::pdo()->prepare('SELECT id FROM teams WHERE code = :code LIMIT 1');
            $tStmt->execute([':code' => $teamCode]);
            $found = $tStmt->fetchColumn();
            if ($found !== false) {
                $teamId = (int) $found;
            }
        }

        $marking = $this->markingScheme($tier);
        $totalSelected = count($publicQuestions);
        $choiceCap = ($bsebChoice && $totalSelected >= 2) ? (int) ceil($totalSelected / 2) : 0;
        $maxScoreTotal = ($choiceCap > 0 ? $choiceCap : $totalSelected) * $marking['correct'];

        // Persist server-side attempt & answer key when signed in
        if ($user !== null) {
            if ($choiceCap > 0) {
                $answerKey['__meta__'] = ['choiceCap' => $choiceCap];
            }
            $stmt = Database::pdo()->prepare(
                'INSERT INTO quiz_attempts
                   (id, user_id, team_id, class_id, subject_id, tier, chapter_ids_json, topic_ids_json, answer_key_json, total_questions, max_score, status)
                 VALUES
                   (:id, :uid, :teamId, :cid, :sid, :tier, :chIds, :tIds, :key, :total, :maxScore, :status)'
            );
            $stmt->execute([
                ':id' => $attemptId,
                ':uid' => (int) $user['id'],
                ':teamId' => $teamId,
                ':cid' => substr($class, 0, 24),
                ':sid' => substr($subjectId, 0, 64),
                ':tier' => $tier,
                ':chIds' => json_encode($chapterIds),
                ':tIds' => json_encode($topicIds),
                ':key' => json_encode($answerKey, JSON_UNESCAPED_UNICODE),
                ':total' => $totalSelected,
                ':maxScore' => $maxScoreTotal,
                ':status' => 'active',
            ]);
        }

        Http::json([
            'ok' => true,
            'attemptId' => $attemptId,
            'persisted' => $user !== null,
            'class' => $class,
            'subjectId' => $subjectId,
            'tier' => $tier,
            'lang' => $lang !== '' ? $lang : 'bilingual',
            'marking' => $marking,
            'choiceCap' => $choiceCap,
            'maxScore' => $maxScoreTotal,
            'durationSec' => max(180, ($choiceCap > 0 ? $choiceCap : $totalSelected) * $marking['secondsPerQuestion']),
            'questions' => $publicQuestions,
        ]);
    }

    /**
     * Soft-demote `qualityTier === 'drill'` items after `high_yield` and `core`/untagged
     * items, shuffling within each tier without dropping drills when pool size needs them.
     *
     * @param array<int, array<string, mixed>> $pool
     * @return array<int, array<string, mixed>>
     */
    private function shufflePrioritizingQualityTier(array $pool): array
    {
        $highYield = [];
        $core = [];
        $drill = [];
        foreach ($pool as $item) {
            $tier = strtolower(trim((string) ($item['qualityTier'] ?? '')));
            if ($tier === 'high_yield') {
                $highYield[] = $item;
            } elseif ($tier === 'drill') {
                $drill[] = $item;
            } else {
                $core[] = $item;
            }
        }
        shuffle($highYield);
        shuffle($core);
        shuffle($drill);
        return array_merge($highYield, $core, $drill);
    }

    /**
     * POST /api/quiz/generate-from-paper
     * Body: { paperId, teamCode? }
     * Launches a timed CBT session from a full model paper / bank pack.
     */
    public function generateFromPaper(): never
    {
        RateLimitMiddleware::check('quiz_generate_from_paper', 30);
        SessionService::verifyCsrfForMutation();
        $user = AuthMiddleware::requireUser();
        $body = Http::jsonBody();

        $paperId = strtolower(trim((string) ($body['paperId'] ?? '')));
        if ($paperId === '' || preg_match('/^[A-Za-z0-9_\-]{2,120}$/', $paperId) !== 1) {
            Http::error('Invalid paper ID.', 422);
        }
        $teamCode = strtoupper(trim((string) ($body['teamCode'] ?? '')));
        $lang = strtolower(trim((string) ($_GET['lang'] ?? $body['lang'] ?? '')));
        if (!in_array($lang, ['hi', 'en'], true)) {
            $lang = '';
        }

        if ($paperId === '') {
            Http::error('paperId is required.', 422);
        }

        // Load full pack JSON from model_papers/ or neet_jee_bank/
        $fullPaper = $this->notes->readSafeJson("model_papers/{$paperId}.json");
        $fileSource = 'model_paper';
        if ($fullPaper === null) {
            $fullPaper = $this->notes->readNeetJeeBankPack($paperId);
            $fileSource = 'neet_jee_bank';
        }

        // Match metadata from model_papers/index.json
        $meta = null;
        $index = $this->notes->readSafeJson('model_papers/index.json') ?? [];
        foreach ($index as $row) {
            if (is_array($row) && (string) ($row['id'] ?? '') === $paperId) {
                $meta = $row;
                break;
            }
        }

        if ($fullPaper === null && $meta === null) {
            Http::error('Model paper or bank pack not found.', 404);
        }

        $patternLabel = (string) ($meta['patternLabel'] ?? ($fullPaper['patternLabel'] ?? ''));
        $subjectId = (string) ($meta['subjectId'] ?? $fullPaper['subjectId'] ?? 'physics');
        $class = Catalog::classForSubject($subjectId);

        $baseSubj = strtolower((string) preg_replace('/(10|[6-9]|(cb|bseb)?1[12])$/', '', $subjectId));
        $is100Mark = in_array($baseSubj, ['mathematics', 'hindi', 'english', 'urdu'], true) || str_ends_with(strtolower($subjectId), '10');
        $defaultTotalMarks = $is100Mark ? 100 : 70;
        $defaultMcqCap = $is100Mark ? 50 : 35;

        $totalMarks = (int) ($meta['totalMarks'] ?? $fullPaper['totalMarks'] ?? $defaultTotalMarks);
        $durationMinutes = (int) ($meta['durationMinutes'] ?? $fullPaper['durationMinutes'] ?? 195);
        $mcqChoiceCap = (int) ($meta['mcqChoiceCap'] ?? $fullPaper['mcqChoiceCap'] ?? $defaultMcqCap);

        // Determine tier strictly from paper/exam/category (never force +4/-1 NEET marking on BSEB board papers)
        $exam = strtoupper((string) ($meta['exam'] ?? $fullPaper['exam'] ?? ''));
        $category = strtoupper((string) ($meta['category'] ?? $fullPaper['category'] ?? ''));
        $isNeetJeeBankFile = ($fullPaper !== null && $fileSource === 'neet_jee_bank');

        if (str_contains($paperId, 'jee') || str_contains($exam, 'JEE') || str_contains($category, 'JEE')) {
            $tier = 'jee';
        } elseif (str_contains($paperId, 'neet') || str_contains($exam, 'NEET') || str_contains($category, 'NEET') || $isNeetJeeBankFile) {
            $tier = 'neet';
        } else {
            $tier = 'board';
        }

        $marking = $this->markingScheme($tier);

        // Build question pool from full paper questions, else fallback to practice_bank
        $pool = [];
        $questionsSource = $fileSource;
        $rawMcqs = is_array($fullPaper['mcqs'] ?? null)
            ? $fullPaper['mcqs']
            : (is_array($fullPaper['questions'] ?? null) ? $fullPaper['questions'] : []);
        if ($fullPaper !== null && count($rawMcqs) > 0) {
            $pool = $rawMcqs;
        } else {
            $questionsSource = 'practice_bank_fallback';
            $pool = $this->notes->collectQuizPool($class, $subjectId, [], [], $tier);
            if ($pool === [] && $tier === 'board') {
                $pool = $this->notes->collectQuizPool($class, $subjectId, [], [], '');
            }
        }

        if ($pool === []) {
            Http::error(
                'No questions available for this paper. Sync full notes data into data/notes_data if needed.',
                404
            );
        }

        // Respect mcqChoiceCap: if paper says attempt N out of M, pick N prioritizing higher quality tiers
        $selectedCount = $mcqChoiceCap > 0 && $mcqChoiceCap < count($pool) ? $mcqChoiceCap : count($pool);
        $pool = $this->shufflePrioritizingQualityTier($pool);
        $selected = array_slice($pool, 0, $selectedCount);

        $attemptId = Http::uuidV4();
        $publicQuestions = [];
        $answerKey = [];

        foreach ($selected as $idx => $mcq) {
            $qid = (string) ($mcq['id'] ?? "{$paperId}-q{$idx}");
            $answerKey[$qid] = $this->buildAnswerKeyEntry($mcq, $subjectId);

            $publicQuestions[] = $this->buildPublicQuestion($mcq, $qid, $lang);
        }

        $teamId = null;
        if ($teamCode !== '') {
            $tStmt = Database::pdo()->prepare('SELECT id FROM teams WHERE code = :code LIMIT 1');
            $tStmt->execute([':code' => $teamCode]);
            $found = $tStmt->fetchColumn();
            if ($found !== false) {
                $teamId = (int) $found;
            }
        }

        $durationSec = max(60, $durationMinutes * 60);

        // Persist server-side attempt & answer key when signed in
        if ($user !== null) {
            $stmt = Database::pdo()->prepare(
                'INSERT INTO quiz_attempts
                   (id, user_id, team_id, class_id, subject_id, tier, chapter_ids_json, topic_ids_json, answer_key_json, total_questions, max_score, status)
                 VALUES
                   (:id, :uid, :teamId, :cid, :sid, :tier, :chIds, :tIds, :key, :total, :maxScore, :status)'
            );
            $stmt->execute([
                ':id' => $attemptId,
                ':uid' => (int) $user['id'],
                ':teamId' => $teamId,
                ':cid' => substr($class, 0, 24),
                ':sid' => substr($subjectId, 0, 64),
                ':tier' => $tier,
                ':chIds' => json_encode([]),
                ':tIds' => json_encode([]),
                ':key' => json_encode($answerKey, JSON_UNESCAPED_UNICODE),
                ':total' => count($publicQuestions),
                ':maxScore' => count($publicQuestions) * $marking['correct'],
                ':status' => 'active',
            ]);
        }

        Http::json([
            'ok' => true,
            'attemptId' => $attemptId,
            'persisted' => $user !== null,
            'class' => $class,
            'subjectId' => $subjectId,
            'tier' => $tier,
            'lang' => $lang !== '' ? $lang : 'bilingual',
            'paperId' => $paperId,
            'source' => $questionsSource,
            'patternLabel' => $patternLabel,
            'marking' => $marking,
            'durationSec' => $durationSec,
            'totalMarks' => $totalMarks,
            'mcqChoiceCap' => $mcqChoiceCap,
            'questions' => $publicQuestions,
        ]);
    }

    /**
     * POST /api/quiz/submit
     * Body: { attemptId, answers: { [questionId]: selectedIndex }, durationSec }
     */
    public function submit(): never
    {
        $user = AuthMiddleware::requireUser();
        SessionService::verifyCsrfForMutation();
        $userId = (int) $user['id'];
        $body = Http::jsonBody();

        $attemptId = trim((string) ($body['attemptId'] ?? ''));
        $answers = is_array($body['answers'] ?? null) ? $body['answers'] : [];
        $durationSec = max(0, min(14400, (int) ($body['durationSec'] ?? 0)));

        if ($attemptId === '') {
            Http::error('attemptId is required.', 422);
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT * FROM quiz_attempts WHERE id = :id AND user_id = :uid LIMIT 1');
        $stmt->execute([':id' => $attemptId, ':uid' => $userId]);
        $attempt = $stmt->fetch();

        if (!is_array($attempt)) {
            Http::error('Quiz attempt not found for this user.', 404);
        }
        if (($attempt['status'] ?? '') === 'submitted') {
            Http::error('This quiz attempt has already been submitted.', 409);
        }

        // Validate answers keys correspond to the attempt's question IDs.
        $validQids = [];
        if (is_array($answerKey ?? null)) {
            foreach ($answerKey as $qid => $meta) {
                if (is_array($meta) && isset($meta['correctIndex'])) {
                    $validQids[] = $qid;
                }
            }
        }
        foreach ($answers as $qid => $rawSel) {
            if (!in_array($qid, $validQids, true)) {
                Http::error('Invalid question ID in answers.', 422);
            }
            if (!is_int($rawSel) && !is_numeric($rawSel)) {
                Http::error('Invalid answer selection.', 422);
            }
            $sel = (int) $rawSel;
            $correctIdx = (int) (($answerKey[$qid]['correctIndex'] ?? 0));
            $metaArr = is_array($answerKey[$qid] ?? null) ? $answerKey[$qid] : [];
            $optionCount = count($metaArr['options'] ?? []);
            if ($optionCount > 0 && ($sel < 0 || $sel >= $optionCount)) {
                Http::error('Answer selection out of range.', 422);
            }
        }

        $answerKey = json_decode((string) $attempt['answer_key_json'], true);
        if (!is_array($answerKey) || $answerKey === []) {
            Http::error('Stored answer key is missing.', 500);
        }

        $tier = (string) $attempt['tier'];
        $marking = $this->markingScheme($tier);

        $correct = 0;
        $wrong = 0;
        $skipped = 0;
        $review = [];
        $topicDeltas = [];

        $choiceCap = 0;
        if (isset($answerKey['__meta__']) && is_array($answerKey['__meta__'])) {
            $choiceCap = max(0, (int) ($answerKey['__meta__']['choiceCap'] ?? 0));
            unset($answerKey['__meta__']);
        }

        $countedAttempts = 0;
        foreach ($answerKey as $qid => $meta) {
            if (!is_array($meta)) {
                continue;
            }
            $correctIdx = (int) ($meta['correctIndex'] ?? 0);
            $topicId = (string) ($meta['topicId'] ?? 'general');
            $chapterId = (int) ($meta['chapterId'] ?? 0);

            $rawSel = $answers[$qid] ?? null;
            $hasSelection = $rawSel !== null && $rawSel !== '' && is_numeric($rawSel);
            $selectedIdx = $hasSelection ? (int) $rawSel : -1;

            if (!$hasSelection || $selectedIdx < 0) {
                $skipped++;
                $outcome = 'skipped';
            } elseif ($choiceCap > 0 && $countedAttempts >= $choiceCap) {
                $skipped++;
                $outcome = 'skipped';
            } elseif ($selectedIdx === $correctIdx) {
                $correct++;
                $countedAttempts++;
                $outcome = 'correct';
            } else {
                $wrong++;
                $countedAttempts++;
                $outcome = 'wrong';
            }

            if (!isset($topicDeltas[$topicId])) {
                $topicDeltas[$topicId] = ['chapterId' => $chapterId, 'attempts' => 0, 'correct' => 0];
            }
            if ($outcome !== 'skipped') {
                $topicDeltas[$topicId]['attempts']++;
                if ($outcome === 'correct') {
                    $topicDeltas[$topicId]['correct']++;
                }
            }

            $answerKey[$qid]['selectedIndex'] = $hasSelection ? $selectedIdx : null;
            $answerKey[$qid]['outcome'] = $outcome;

            $review[] = [
                'id' => $qid,
                'selectedIndex' => $hasSelection ? $selectedIdx : null,
                'correctIndex' => $correctIdx,
                'outcome' => $outcome,
                'topicId' => $topicId,
                'question' => (string) ($meta['question'] ?? ''),
                'questionEn' => (string) ($meta['questionEn'] ?? ''),
                'options' => is_array($meta['options'] ?? null) ? array_values($meta['options']) : [],
                'optionsEn' => is_array($meta['optionsEn'] ?? null) ? array_values($meta['optionsEn']) : [],
                'explanation' => (string) ($meta['explanation'] ?? ''),
                'explanationEn' => (string) ($meta['explanationEn'] ?? ''),
            ];
        }

        $total = count($answerKey);
        $score = round(($correct * $marking['correct']) - ($wrong * $marking['negative']), 2);
        $maxScore = round(($choiceCap > 0 ? $choiceCap : $total) * $marking['correct'], 2);
        $accuracy = ($correct + $wrong) > 0 ? round(($correct / ($correct + $wrong)) * 100, 1) : 0.0;
        $isMysql = Database::driver() === 'mysql';
        $persistedKeyJson = json_encode($answerKey, JSON_UNESCAPED_UNICODE) ?: (string) $attempt['answer_key_json'];

        $pdo->beginTransaction();
        try {
            $updSql = $isMysql
                ? 'UPDATE quiz_attempts
                   SET correct_count = :cor, wrong_count = :wrg, skipped_count = :skp,
                       score = :score, max_score = :maxScore, accuracy_pct = :acc,
                       duration_sec = :dur, answer_key_json = :keyJson, status = :status, submitted_at = NOW()
                   WHERE id = :id AND user_id = :uid AND status != :status'
                : 'UPDATE quiz_attempts
                   SET correct_count = :cor, wrong_count = :wrg, skipped_count = :skp,
                       score = :score, max_score = :maxScore, accuracy_pct = :acc,
                       duration_sec = :dur, answer_key_json = :keyJson, status = :status, submitted_at = datetime(\'now\')
                   WHERE id = :id AND user_id = :uid AND status != :status';

            $upd = $pdo->prepare($updSql);
            $upd->execute([
                ':cor' => $correct,
                ':wrg' => $wrong,
                ':skp' => $skipped,
                ':score' => $score,
                ':maxScore' => $maxScore,
                ':acc' => $accuracy,
                ':dur' => $durationSec,
                ':keyJson' => $persistedKeyJson,
                ':status' => 'submitted',
                ':id' => $attemptId,
                ':uid' => $userId,
            ]);
            if ($upd->rowCount() === 0) {
                $pdo->rollBack();
                Http::error('Quiz already submitted.', 409);
            }

            $insAna = $pdo->prepare(
                'INSERT INTO quiz_analytics (attempt_id, user_id, subject_id, topic_id, tier, is_correct, is_skipped)
                 VALUES (:aid, :uid, :sid, :tid, :tier, :cor, :skp)'
            );
            foreach ($review as $item) {
                $insAna->execute([
                    ':aid' => $attemptId,
                    ':uid' => $userId,
                    ':sid' => (string) $attempt['subject_id'],
                    ':tid' => substr((string) $item['topicId'], 0, 120),
                    ':tier' => $tier,
                    ':cor' => $item['outcome'] === 'correct' ? 1 : 0,
                    ':skp' => $item['outcome'] === 'skipped' ? 1 : 0,
                ]);
            }

            // Update topic mastery aggregate
            $progSql = $isMysql
                ? 'INSERT INTO user_progress (user_id, topic_id, subject_id, class_id, chapter_id, mastery_score, attempts_count, correct_count, last_seen_at)
                   VALUES (:uid, :tid, :sid, :cid, :chid, :score, :att, :cor, NOW())
                   ON DUPLICATE KEY UPDATE
                     attempts_count = attempts_count + VALUES(attempts_count),
                     correct_count = correct_count + VALUES(correct_count),
                     mastery_score = LEAST(100, ROUND((correct_count / GREATEST(1, attempts_count)) * 100)),
                     last_seen_at = NOW()'
                : 'INSERT INTO user_progress (user_id, topic_id, subject_id, class_id, chapter_id, mastery_score, attempts_count, correct_count, last_seen_at)
                   VALUES (:uid, :tid, :sid, :cid, :chid, :score, :att, :cor, datetime(\'now\'))
                   ON CONFLICT(user_id, topic_id) DO UPDATE SET
                     attempts_count = attempts_count + excluded.attempts_count,
                     correct_count = correct_count + excluded.correct_count,
                     mastery_score = MIN(100, CAST(ROUND(((correct_count + excluded.correct_count) * 100.0) / MAX(1, attempts_count + excluded.attempts_count)) AS INTEGER)),
                     last_seen_at = datetime(\'now\')';

            $progStmt = $pdo->prepare($progSql);
            foreach ($topicDeltas as $tid => $d) {
                if ($d['attempts'] <= 0) {
                    continue;
                }
                $initialMastery = (int) round(($d['correct'] / $d['attempts']) * 100);
                $progStmt->execute([
                    ':uid' => $userId,
                    ':tid' => substr((string) $tid, 0, 120),
                    ':sid' => (string) $attempt['subject_id'],
                    ':cid' => (string) $attempt['class_id'],
                    ':chid' => (int) $d['chapterId'],
                    ':score' => $initialMastery,
                    ':att' => (int) $d['attempts'],
                    ':cor' => (int) $d['correct'],
                ]);
            }

            // If this was a team test, update team leaderboard stats
            if (!empty($attempt['team_id'])) {
                $tmSql = $isMysql
                    ? 'UPDATE team_members
                       SET best_score = GREATEST(best_score, :score), tests_taken = tests_taken + 1
                       WHERE team_id = :teamId AND user_id = :uid'
                    : 'UPDATE team_members
                       SET best_score = MAX(best_score, :score), tests_taken = tests_taken + 1
                       WHERE team_id = :teamId AND user_id = :uid';
                $tmStmt = $pdo->prepare($tmSql);
                $tmStmt->execute([
                    ':score' => $score,
                    ':teamId' => (int) $attempt['team_id'],
                    ':uid' => $userId,
                ]);
            }

            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        Http::json([
            'ok' => true,
            'attemptId' => $attemptId,
            'score' => $score,
            'maxScore' => $maxScore,
            'correct' => $correct,
            'wrong' => $wrong,
            'skipped' => $skipped,
            'total' => $total,
            'accuracyPct' => $accuracy,
            'durationSec' => $durationSec,
            'review' => $review,
        ]);
    }

    /**
     * Builds a sanitized client question payload, stripping inactive-language fields when requested.
     *
     * @param array<string, mixed> $mcq
     * @return array<string, mixed>
     */
    private function buildPublicQuestion(array $mcq, string $qid, string $lang): array
    {
        $qHi = (string) ($mcq['question'] ?? '');
        $qEn = (string) ($mcq['questionEn'] ?? '');
        $optsHi = array_values(is_array($mcq['options'] ?? null) ? $mcq['options'] : []);
        $optsEn = array_values(is_array($mcq['optionsEn'] ?? null) ? $mcq['optionsEn'] : []);

        $item = [
            'id' => $qid,
            'chapterId' => (int) ($mcq['chapterId'] ?? 0),
            'topicId' => (string) ($mcq['topicId'] ?? ''),
            'topicCode' => (string) ($mcq['topicCode'] ?? ''),
            'level' => (string) ($mcq['level'] ?? ''),
            'difficulty' => (string) ($mcq['difficulty'] ?? ''),
            'source' => (string) ($mcq['source'] ?? ''),
            'year' => (string) ($mcq['year'] ?? ''),
        ];

        if ($lang === 'en' && $qEn !== '') {
            $item['questionEn'] = $qEn;
            $item['optionsEn'] = $optsEn !== [] ? $optsEn : $optsHi;
        } elseif ($lang === 'hi' && $qHi !== '') {
            $item['question'] = $qHi;
            $item['options'] = $optsHi !== [] ? $optsHi : $optsEn;
        } else {
            $item['question'] = $qHi;
            $item['questionEn'] = $qEn;
            $item['options'] = $optsHi;
            $item['optionsEn'] = $optsEn;
        }

        return $item;
    }

    /**
     * POST /api/quiz/localize
     * Body: { class, subject, paperId?, questionIds: [], lang: 'hi'|'en' }
     * Refetches localized question/option text for an active CBT session without creating a new attempt.
     */
    public function localize(): never
    {
        RateLimitMiddleware::check('quiz_localize', 60);
        SessionService::verifyCsrfForMutation();
        AuthMiddleware::requireUser();
        $body = Http::jsonBody();

        $class = trim((string) ($body['class'] ?? 'class12'));
        $subject = trim((string) ($body['subject'] ?? 'physics'));
        $paperId = strtolower(trim((string) ($body['paperId'] ?? '')));
        $lang = strtolower(trim((string) ($_GET['lang'] ?? $body['lang'] ?? '')));
        if (!in_array($lang, ['hi', 'en'], true)) {
            $lang = '';
        }

        $rawIds = is_array($body['questionIds'] ?? null) ? $body['questionIds'] : [];
        $wantIds = [];
        foreach ($rawIds as $qid) {
            if (is_string($qid) && $qid !== '') {
                $wantIds[$qid] = true;
            }
        }
        if ($wantIds === []) {
            Http::error('questionIds is required.', 422);
        }

        $pool = [];
        if ($paperId !== '' && preg_match('/^[A-Za-z0-9_\-]{2,120}$/', $paperId) === 1) {
            $fullPaper = $this->notes->readSafeJson("model_papers/{$paperId}.json")
                ?? $this->notes->readNeetJeeBankPack($paperId);
            if (is_array($fullPaper)) {
                $rawMcqs = is_array($fullPaper['mcqs'] ?? null)
                    ? $fullPaper['mcqs']
                    : (is_array($fullPaper['questions'] ?? null) ? $fullPaper['questions'] : []);
                if ($rawMcqs !== []) {
                    $pool = $rawMcqs;
                }
            }
        }
        if ($pool === []) {
            $pool = $this->notes->collectQuizPool($class, $subject);
        }

        $byId = [];
        foreach ($pool as $idx => $mcq) {
            if (!is_array($mcq)) {
                continue;
            }
            $id = (string) ($mcq['id'] ?? '');
            if ($id !== '' && isset($wantIds[$id])) {
                $byId[$id] = $this->buildPublicQuestion($mcq, $id, $lang);
            }
            $paperFallbackId = $paperId !== '' ? "{$paperId}-q{$idx}" : '';
            if ($paperFallbackId !== '' && isset($wantIds[$paperFallbackId])) {
                $byId[$paperFallbackId] = $this->buildPublicQuestion($mcq, $paperFallbackId, $lang);
            }
        }

        Http::json([
            'ok' => true,
            'lang' => $lang !== '' ? $lang : 'bilingual',
            'questions' => $byId,
        ]);
    }

    /**
     * @param array<string, mixed> $mcq
     * @return array<string, mixed>
     */
    private function buildAnswerKeyEntry(array $mcq, string $subjectId): array
    {
        $optsHi = is_array($mcq['options'] ?? null) ? array_values(array_map('strval', $mcq['options'])) : [];
        $optsEn = is_array($mcq['optionsEn'] ?? null) ? array_values(array_map('strval', $mcq['optionsEn'])) : [];
        return [
            'correctIndex' => (int) ($mcq['correctIndex'] ?? 0),
            'topicId' => (string) ($mcq['topicId'] ?? "{$subjectId}-ch" . (int) ($mcq['chapterId'] ?? 0)),
            'chapterId' => (int) ($mcq['chapterId'] ?? 0),
            'question' => (string) ($mcq['question'] ?? ''),
            'questionEn' => (string) ($mcq['questionEn'] ?? ''),
            'options' => $optsHi,
            'optionsEn' => $optsEn,
            'explanation' => (string) ($mcq['explanation'] ?? ''),
            'explanationEn' => (string) ($mcq['explanationEn'] ?? ''),
        ];
    }

    /**
     * @return array{correct: float, negative: float, secondsPerQuestion: int}
     */
    private function markingScheme(string $tier): array
    {
        return match ($tier) {
            'neet', 'jee', 'jee_adv' => ['correct' => 4.0, 'negative' => 1.0, 'secondsPerQuestion' => 60],
            'foundation' => ['correct' => 1.0, 'negative' => 0.0, 'secondsPerQuestion' => 45],
            default => ['correct' => 1.0, 'negative' => 0.0, 'secondsPerQuestion' => 50],
        };
    }
}
