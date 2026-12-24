<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Middleware\AuthMiddleware;
use App\Support\Http;

/**
 * Analytics & Test History endpoints:
 * - GET /api/analytics/history
 */
final class AnalyticsController
{
    public function history(): never
    {
        $user = AuthMiddleware::requireUser();
        $userId = (int) $user['id'];
        $pdo = Database::pdo();

        $attemptsStmt = $pdo->prepare(
            'SELECT id, class_id, subject_id, tier, chapter_ids_json, total_questions,
                    correct_count, wrong_count, skipped_count, score, max_score,
                    accuracy_pct, duration_sec, submitted_at
             FROM quiz_attempts
             WHERE user_id = :uid AND status = :status
             ORDER BY submitted_at DESC
             LIMIT 100'
        );
        $attemptsStmt->execute([':uid' => $userId, ':status' => 'submitted']);
        $attempts = $attemptsStmt->fetchAll();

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

            // Derive chapter bucket from topicId format like `physics-1-t2`
            $chKey = "{$sid}:general";
            if (preg_match('/^[a-z0-9]+-(\d+)/i', $tid, $m) === 1) {
                $chKey = "{$sid}:ch{$m[1]}";
            }

            if (!isset($chapterMap[$chKey])) {
                $chapterMap[$chKey] = [
                    'key' => $chKey,
                    'subjectId' => $sid,
                    'chapter' => str_contains($chKey, ':ch') ? 'Ch ' . substr($chKey, strpos($chKey, ':ch') + 3) : 'General',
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
                    'subjectId' => $sid,
                    'topicId' => $tid,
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
        $totalQuestions = 0;
        foreach ($attempts as $a) {
            $avgAcc += (float) ($a['accuracy_pct'] ?? 0);
            $totalCorrect += (int) ($a['correct_count'] ?? 0);
            $totalQuestions += (int) ($a['total_questions'] ?? 0);
        }

        Http::json([
            'ok' => true,
            'summary' => [
                'totalTests' => $totalTests,
                'avgAccuracyPct' => $totalTests > 0 ? round($avgAcc / $totalTests, 1) : 0.0,
                'totalCorrect' => $totalCorrect,
                'totalQuestions' => $totalQuestions,
                'weakAreasCount' => count($weakAreas),
            ],
            'attempts' => $attempts,
            'chapterBreakdown' => $chapterBreakdown,
            'weakAreas' => array_slice($weakAreas, 0, 20),
        ]);
    }

    /**
     * GET /api/leaderboard — Public aggregate rankings from quiz_attempts (no PII).
     * Returns top students by best score with tests taken and average accuracy.
     */
    public function leaderboard(): never
    {
        $pdo = Database::pdo();
        $isMysql = Database::driver() === 'mysql';
        $nowSql = $isMysql ? 'NOW()' : "datetime('now')";

        $rows = $pdo->query(
            'SELECT u.id, u.name, u.student_class,
                    MAX(qa.score) AS best_score,
                    COUNT(qa.id) AS tests_taken,
                    ROUND(AVG(qa.accuracy_pct), 1) AS avg_accuracy,
                    MAX(qa.submitted_at) AS last_test
             FROM quiz_attempts qa
             JOIN users u ON u.id = qa.user_id
             WHERE qa.status = :status AND u.is_banned = 0
             GROUP BY u.id, u.name, u.student_class
             ORDER BY best_score DESC, tests_taken DESC, avg_accuracy DESC
             LIMIT 100'
        );
        // PDO::query with bound param not supported directly; redo with prepare
        $stmt = $pdo->prepare(
            'SELECT u.id, u.name, u.student_class,
                    MAX(qa.score) AS best_score,
                    COUNT(qa.id) AS tests_taken,
                    ROUND(AVG(qa.accuracy_pct), 1) AS avg_accuracy,
                    MAX(qa.submitted_at) AS last_test
             FROM quiz_attempts qa
             JOIN users u ON u.id = qa.user_id
             WHERE qa.status = :status AND u.is_banned = 0
             GROUP BY u.id, u.name, u.student_class
             ORDER BY best_score DESC, tests_taken DESC, avg_accuracy DESC
             LIMIT 100'
        );
        $stmt->execute([':status' => 'submitted']);
        $rows = $stmt->fetchAll();

        $leaderboard = [];
        $rank = 0;
        foreach ($rows as $row) {
            $rank++;

            // Pseudonymous handle — no PII (no email/phone/district)
            $handle = 'Std-' . strtoupper(substr(hash('md5', 'abhyasos-' . (int) $row['id']), 0, 6));

            $leaderboard[] = [
                'rank' => $rank,
                'handle' => $handle,
                'classId' => (string) ($row['student_class'] ?? ''),
                'bestScore' => (float) $row['best_score'],
                'testsTaken' => (int) $row['tests_taken'],
                'avgAccuracyPct' => (float) ($row['avg_accuracy'] ?? 0),
                'lastTest' => (string) ($row['last_test'] ?? ''),
            ];
        }

        Http::cachedJson(['ok' => true, 'count' => count($leaderboard), 'leaderboard' => $leaderboard], 300);
    }
}
