<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Middleware\AuthMiddleware;
use App\Support\Http;
use App\Support\SessionService;

/**
 * Syncs and reads student topic mastery, bookmarks, and CBT test history.
 */
final class ProgressController
{
    public function index(): never
    {
        $user = AuthMiddleware::requireUser();
        $userId = (int) $user['id'];
        $pdo = Database::pdo();

        $masteryStmt = $pdo->prepare(
            'SELECT topic_id, subject_id, class_id, chapter_id, mastery_score, attempts_count, correct_count, is_bookmarked, last_seen_at
             FROM user_progress
             WHERE user_id = :uid
             ORDER BY last_seen_at DESC
             LIMIT 500'
        );
        $masteryStmt->execute([':uid' => $userId]);
        $mastery = $masteryStmt->fetchAll();

        $bookmarksStmt = $pdo->prepare(
            'SELECT item_key, class_id, subject_id, chapter_id, title, created_at
             FROM user_bookmarks
             WHERE user_id = :uid
             ORDER BY created_at DESC
             LIMIT 300'
        );
        $bookmarksStmt->execute([':uid' => $userId]);
        $bookmarks = $bookmarksStmt->fetchAll();

        $historyStmt = $pdo->prepare(
            'SELECT id, class_id, subject_id, tier, total_questions, correct_count, wrong_count, skipped_count,
                    score, max_score, accuracy_pct, duration_sec, submitted_at
             FROM quiz_attempts
             WHERE user_id = :uid AND status = :status
             ORDER BY submitted_at DESC
             LIMIT 50'
        );
        $historyStmt->execute([':uid' => $userId, ':status' => 'submitted']);
        $history = $historyStmt->fetchAll();

        $pinStmt = $pdo->prepare(
            'SELECT topic_id, class_id, subject_id, chapter_id, title, created_at
             FROM pinned_topics
             WHERE user_id = :uid
             ORDER BY created_at DESC
             LIMIT 100'
        );
        $pinStmt->execute([':uid' => $userId]);
        $pinnedTopics = $pinStmt->fetchAll();

        $avgAccuracy = 0.0;
        if ($history !== []) {
            $sum = 0.0;
            foreach ($history as $h) {
                $sum += (float) ($h['accuracy_pct'] ?? 0);
            }
            $avgAccuracy = round($sum / count($history), 1);
        }

        Http::json([
            'ok' => true,
            'summary' => [
                'topicsTracked' => count($mastery),
                'bookmarksCount' => count($bookmarks),
                'pinnedCount' => count($pinnedTopics),
                'testsCompleted' => count($history),
                'avgAccuracyPct' => $avgAccuracy,
            ],
            'mastery' => $mastery,
            'bookmarks' => $bookmarks,
            'pinnedTopics' => $pinnedTopics,
            'history' => $history,
        ]);
    }

    public function sync(): never
    {
        $user = AuthMiddleware::requireUser();
        SessionService::verifyCsrfForMutation();
        $userId = (int) $user['id'];
        $body = Http::jsonBody();

        $topics = is_array($body['mastery'] ?? null) ? array_slice($body['mastery'], 0, 200) : [];
        $bookmarks = is_array($body['bookmarks'] ?? null) ? array_slice($body['bookmarks'], 0, 200) : [];
        $removeBookmarks = is_array($body['removeBookmarks'] ?? null) ? array_slice($body['removeBookmarks'], 0, 100) : [];

        $pdo = Database::pdo();
        $isMysql = Database::driver() === 'mysql';
        $syncedTopics = 0;
        $syncedBookmarks = 0;

        $pdo->beginTransaction();
        try {
            if ($topics !== []) {
                $sql = $isMysql
                    ? 'INSERT INTO user_progress (user_id, topic_id, subject_id, class_id, chapter_id, mastery_score, attempts_count, correct_count, is_bookmarked, last_seen_at)
                       VALUES (:uid, :tid, :sid, :cid, :chid, :score, :att, :cor, :bm, NOW())
                       ON DUPLICATE KEY UPDATE
                         mastery_score = GREATEST(mastery_score, VALUES(mastery_score)),
                         attempts_count = GREATEST(attempts_count, VALUES(attempts_count)),
                         correct_count = GREATEST(correct_count, VALUES(correct_count)),
                         is_bookmarked = VALUES(is_bookmarked),
                         last_seen_at = NOW()'
                    : 'INSERT INTO user_progress (user_id, topic_id, subject_id, class_id, chapter_id, mastery_score, attempts_count, correct_count, is_bookmarked, last_seen_at)
                       VALUES (:uid, :tid, :sid, :cid, :chid, :score, :att, :cor, :bm, datetime(\'now\'))
                       ON CONFLICT(user_id, topic_id) DO UPDATE SET
                         mastery_score = MAX(mastery_score, excluded.mastery_score),
                         attempts_count = MAX(attempts_count, excluded.attempts_count),
                         correct_count = MAX(correct_count, excluded.correct_count),
                         is_bookmarked = excluded.is_bookmarked,
                         last_seen_at = datetime(\'now\')';

                $stmt = $pdo->prepare($sql);
                foreach ($topics as $t) {
                    if (!is_array($t)) {
                        continue;
                    }
                    $topicId = substr(trim((string) ($t['topicId'] ?? $t['topic_id'] ?? '')), 0, 120);
                    $subjectId = substr(trim((string) ($t['subjectId'] ?? $t['subject_id'] ?? 'physics')), 0, 64);
                    if ($topicId === '') {
                        continue;
                    }
                    $stmt->execute([
                        ':uid' => $userId,
                        ':tid' => $topicId,
                        ':sid' => $subjectId,
                        ':cid' => substr(trim((string) ($t['classId'] ?? $t['class_id'] ?? $t['class'] ?? 'class12')), 0, 24),
                        ':chid' => max(0, (int) ($t['chapterId'] ?? $t['chapter_id'] ?? 0)),
                        ':score' => max(0, min(100, (int) ($t['masteryScore'] ?? $t['mastery_score'] ?? 0))),
                        ':att' => max(0, (int) ($t['attemptsCount'] ?? $t['attempts_count'] ?? 0)),
                        ':cor' => max(0, (int) ($t['correctCount'] ?? $t['correct_count'] ?? 0)),
                        ':bm' => !empty($t['isBookmarked'] ?? $t['is_bookmarked']) ? 1 : 0,
                    ]);
                    $syncedTopics++;
                }
            }

            if ($bookmarks !== []) {
                $bmSql = $isMysql
                    ? 'INSERT INTO user_bookmarks (user_id, item_key, class_id, subject_id, chapter_id, title)
                       VALUES (:uid, :key, :cid, :sid, :chid, :title)
                       ON DUPLICATE KEY UPDATE title = VALUES(title)'
                    : 'INSERT INTO user_bookmarks (user_id, item_key, class_id, subject_id, chapter_id, title)
                       VALUES (:uid, :key, :cid, :sid, :chid, :title)
                       ON CONFLICT(user_id, item_key) DO UPDATE SET title = excluded.title';

                $bmStmt = $pdo->prepare($bmSql);
                foreach ($bookmarks as $bm) {
                    if (!is_array($bm)) {
                        continue;
                    }
                    $key = substr(trim((string) ($bm['itemKey'] ?? $bm['item_key'] ?? '')), 0, 160);
                    $title = substr(trim((string) ($bm['title'] ?? $bm['chapterTitle'] ?? '')), 0, 255);
                    if ($key === '' || $title === '') {
                        continue;
                    }
                    $bmStmt->execute([
                        ':uid' => $userId,
                        ':key' => $key,
                        ':cid' => substr(trim((string) ($bm['classId'] ?? $bm['class_id'] ?? $bm['class'] ?? 'class12')), 0, 24),
                        ':sid' => substr(trim((string) ($bm['subjectId'] ?? $bm['subject_id'] ?? 'physics')), 0, 64),
                        ':chid' => max(0, (int) ($bm['chapterId'] ?? $bm['chapter_id'] ?? 0)),
                        ':title' => $title,
                    ]);
                    $syncedBookmarks++;
                }
            }

            if ($removeBookmarks !== []) {
                $delStmt = $pdo->prepare('DELETE FROM user_bookmarks WHERE user_id = :uid AND item_key = :key');
                foreach ($removeBookmarks as $itemKey) {
                    if (is_string($itemKey) && trim($itemKey) !== '') {
                        $delStmt->execute([':uid' => $userId, ':key' => substr(trim($itemKey), 0, 160)]);
                    }
                }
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
            'syncedTopics' => $syncedTopics,
            'syncedBookmarks' => $syncedBookmarks,
        ]);
    }
}
