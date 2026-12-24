<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Middleware\AuthMiddleware;
use App\Middleware\RateLimitMiddleware;
use App\Support\Http;
use App\Support\NotesRepository;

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
        $user = AuthMiddleware::optionalUser();
        $body = Http::jsonBody();

        $class = trim((string) ($body['class'] ?? $body['classId'] ?? 'class12'));
        $subject = trim((string) ($body['subject'] ?? $body['subjectId'] ?? 'physics'));
        $tier = strtolower(trim((string) ($body['tier'] ?? 'board')));
        $count = max(1, min(60, (int) ($body['count'] ?? 15)));
        $teamCode = strtoupper(trim((string) ($body['teamCode'] ?? '')));

        if (!in_array($tier, ['foundation', 'board', 'neet', 'jee'], true)) {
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

        shuffle($pool);
        $selected = array_slice($pool, 0, $count);

        $attemptId = Http::uuidV4();
        $publicQuestions = [];
        $answerKey = [];

        foreach ($selected as $idx => $mcq) {
            $qid = (string) ($mcq['id'] ?? "{$subjectId}-q{$idx}");
            $correctIdx = (int) ($mcq['correctIndex'] ?? 0);

            $answerKey[$qid] = [
                'correctIndex' => $correctIdx,
                'topicId' => (string) ($mcq['topicId'] ?? "{$subjectId}-ch" . (int) ($mcq['chapterId'] ?? 0)),
                'chapterId' => (int) ($mcq['chapterId'] ?? 0),
                'question' => (string) ($mcq['question'] ?? ''),
                'questionEn' => (string) ($mcq['questionEn'] ?? ''),
                'explanation' => (string) ($mcq['explanation'] ?? ''),
                'explanationEn' => (string) ($mcq['explanationEn'] ?? ''),
            ];

            // Strip answer keys & explanations before sending to client
            $publicQuestions[] = [
                'id' => $qid,
                'chapterId' => (int) ($mcq['chapterId'] ?? 0),
                'topicId' => (string) ($mcq['topicId'] ?? ''),
                'topicCode' => (string) ($mcq['topicCode'] ?? ''),
                'level' => (string) ($mcq['level'] ?? ''),
                'difficulty' => (string) ($mcq['difficulty'] ?? ''),
                'source' => (string) ($mcq['source'] ?? ''),
                'year' => (string) ($mcq['year'] ?? ''),
                'question' => (string) ($mcq['question'] ?? ''),
                'questionEn' => (string) ($mcq['questionEn'] ?? ''),
                'options' => array_values(is_array($mcq['options'] ?? null) ? $mcq['options'] : []),
                'optionsEn' => array_values(is_array($mcq['optionsEn'] ?? null) ? $mcq['optionsEn'] : []),
            ];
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
                ':chIds' => json_encode($chapterIds),
                ':tIds' => json_encode($topicIds),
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
            'marking' => $marking,
            'durationSec' => max(180, count($publicQuestions) * $marking['secondsPerQuestion']),
            'questions' => $publicQuestions,
        ]);
    }

    /**
     * POST /api/quiz/generate-from-paper
     * Body: { paperId, teamCode? }
     * Launches a timed CBT session from a full model paper / bank pack.
     */
    public function generateFromPaper(): never
    {
        RateLimitMiddleware::check('quiz_generate_from_paper', 30);
        $user = AuthMiddleware::optionalUser();
        $body = Http::jsonBody();

        $paperId = strtolower(trim((string) ($body['paperId'] ?? '')));
        $teamCode = strtoupper(trim((string) ($body['teamCode'] ?? '')));

        if ($paperId === '') {
            Http::error('paperId is required.', 422);
        }

        // Load full pack JSON from model_papers/ or neet_jee_bank/
        $fullPaper = $this->notes->readSafeJson("model_papers/{$paperId}.json");
        $source = 'model_papers';
        if ($fullPaper === null) {
            $fullPaper = $this->notes->readSafeJson("neet_jee_bank/{$paperId}.json");
            $source = 'neet_jee_bank';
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

        $patternLabel = $meta['patternLabel'] ?? ($fullPaper['patternLabel'] ?? '');
        $totalMarks = (int) ($meta['totalMarks'] ?? $fullPaper['totalMarks'] ?? 70);
        $durationMinutes = (int) ($meta['durationMinutes'] ?? $fullPaper['durationMinutes'] ?? 180);
        $mcqChoiceCap = (int) ($meta['mcqChoiceCap'] ?? $fullPaper['mcqChoiceCap'] ?? 35);
        $subjectId = (string) ($meta['subjectId'] ?? $fullPaper['subjectId'] ?? 'physics');
        $class = $this->classForSubject($subjectId);

        // Determine tier from subject/paper
        $tier = 'board';
        if (in_array($subjectId, ['physics', 'chemistry', 'biology', 'mathematics'], true)) {
            $tier = 'neet';
        }

        $marking = $this->markingScheme($tier);

        // Build question pool from full paper questions, else fallback to practice_bank
        $pool = [];
        $questionsSource = 'paper_pack';
        if ($fullPaper !== null && is_array($fullPaper['mcqs'] ?? null) && count($fullPaper['mcqs']) > 0) {
            $pool = $fullPaper['mcqs'];
        } else {
            $questionsSource = 'practice_bank_fallback';
            $chapterIds = [];
            $topicIds = [];
            $pool = $this->notes->collectQuizPool($class, $subjectId, $chapterIds, $topicIds, $tier);
        }

        if ($pool === []) {
            Http::error(
                'No questions available for this paper. Sync full notes data into data/notes_data if needed.',
                404
            );
        }

        // Respect mcqChoiceCap: if paper says attempt N out of M, randomly pick N
        $selectedCount = $mcqChoiceCap > 0 && $mcqChoiceCap < count($pool) ? $mcqChoiceCap : count($pool);
        shuffle($pool);
        $selected = array_slice($pool, 0, $selectedCount);

        $attemptId = Http::uuidV4();
        $publicQuestions = [];
        $answerKey = [];

        foreach ($selected as $idx => $mcq) {
            $qid = (string) ($mcq['id'] ?? "{$paperId}-q{$idx}");
            $correctIdx = (int) ($mcq['correctIndex'] ?? 0);

            $answerKey[$qid] = [
                'correctIndex' => $correctIdx,
                'topicId' => (string) ($mcq['topicId'] ?? "{$subjectId}-ch" . (int) ($mcq['chapterId'] ?? 0)),
                'chapterId' => (int) ($mcq['chapterId'] ?? 0),
                'question' => (string) ($mcq['question'] ?? ''),
                'questionEn' => (string) ($mcq['questionEn'] ?? ''),
                'explanation' => (string) ($mcq['explanation'] ?? ''),
                'explanationEn' => (string) ($mcq['explanationEn'] ?? ''),
            ];

            $publicQuestions[] = [
                'id' => $qid,
                'chapterId' => (int) ($mcq['chapterId'] ?? 0),
                'topicId' => (string) ($mcq['topicId'] ?? ''),
                'topicCode' => (string) ($mcq['topicCode'] ?? ''),
                'level' => (string) ($mcq['level'] ?? ''),
                'difficulty' => (string) ($mcq['difficulty'] ?? ''),
                'source' => (string) ($mcq['source'] ?? ''),
                'year' => (string) ($mcq['year'] ?? ''),
                'question' => (string) ($mcq['question'] ?? ''),
                'questionEn' => (string) ($mcq['questionEn'] ?? ''),
                'options' => array_values(is_array($mcq['options'] ?? null) ? $mcq['options'] : []),
                'optionsEn' => array_values(is_array($mcq['optionsEn'] ?? null) ? $mcq['optionsEn'] : []),
            ];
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
            'paperId' => $paperId,
            'source' => $questionsSource,
            'patternLabel' => $patternLabel,
            'marking' => $marking,
            'durationSec' => $durationSec,
            'totalMarks' => $totalMarks,
            'questions' => $publicQuestions,
        ]);
    }

    private function classForSubject(string $subjectId): string
    {
        $map = [
            'physics' => 'class12',
            'chemistry' => 'class12',
            'biology' => 'class12',
            'mathematics' => 'class12',
            'hindi' => 'class12',
            'english' => 'class12',
            'urdu' => 'class12',
        ];
        return $map[$subjectId] ?? 'class12';
    }

    /**
     * POST /api/quiz/submit
     * Body: { attemptId, answers: { [questionId]: selectedIndex }, durationSec }
     */
    public function submit(): never
    {
        $user = AuthMiddleware::requireUser();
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
            } elseif ($selectedIdx === $correctIdx) {
                $correct++;
                $outcome = 'correct';
            } else {
                $wrong++;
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

            $review[] = [
                'id' => $qid,
                'selectedIndex' => $hasSelection ? $selectedIdx : null,
                'correctIndex' => $correctIdx,
                'outcome' => $outcome,
                'topicId' => $topicId,
                'question' => (string) ($meta['question'] ?? ''),
                'questionEn' => (string) ($meta['questionEn'] ?? ''),
                'explanation' => (string) ($meta['explanation'] ?? ''),
                'explanationEn' => (string) ($meta['explanationEn'] ?? ''),
            ];
        }

        $total = count($answerKey);
        $score = round(($correct * $marking['correct']) - ($wrong * $marking['negative']), 2);
        $maxScore = round($total * $marking['correct'], 2);
        $accuracy = ($correct + $wrong) > 0 ? round(($correct / ($correct + $wrong)) * 100, 1) : 0.0;
        $isMysql = Database::driver() === 'mysql';

        $pdo->beginTransaction();
        try {
            $updSql = $isMysql
                ? 'UPDATE quiz_attempts
                   SET correct_count = :cor, wrong_count = :wrg, skipped_count = :skp,
                       score = :score, max_score = :maxScore, accuracy_pct = :acc,
                       duration_sec = :dur, status = :status, submitted_at = NOW()
                   WHERE id = :id AND user_id = :uid'
                : 'UPDATE quiz_attempts
                   SET correct_count = :cor, wrong_count = :wrg, skipped_count = :skp,
                       score = :score, max_score = :maxScore, accuracy_pct = :acc,
                       duration_sec = :dur, status = :status, submitted_at = datetime(\'now\')
                   WHERE id = :id AND user_id = :uid';

            $upd = $pdo->prepare($updSql);
            $upd->execute([
                ':cor' => $correct,
                ':wrg' => $wrong,
                ':skp' => $skipped,
                ':score' => $score,
                ':maxScore' => $maxScore,
                ':acc' => $accuracy,
                ':dur' => $durationSec,
                ':status' => 'submitted',
                ':id' => $attemptId,
                ':uid' => $userId,
            ]);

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
     * @return array{correct: float, negative: float, secondsPerQuestion: int}
     */
    private function markingScheme(string $tier): array
    {
        return match ($tier) {
            'neet', 'jee' => ['correct' => 4.0, 'negative' => 1.0, 'secondsPerQuestion' => 60],
            'foundation' => ['correct' => 1.0, 'negative' => 0.0, 'secondsPerQuestion' => 45],
            default => ['correct' => 1.0, 'negative' => 0.0, 'secondsPerQuestion' => 50],
        };
    }
}
