<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Middleware\AuthMiddleware;
use App\Support\Http;
use App\Support\NotesRepository;

/**
 * Study & Revision endpoints:
 * - GET  /api/revision/flashcards?class=...&subject=...&chapterId=...
 * - POST /api/revision/flashcards/master
 * - GET  /api/revision/mistakes
 * - POST /api/revision/bookmark
 */
final class RevisionController
{
    public function __construct(
        private readonly NotesRepository $notes = new NotesRepository()
    ) {
    }

    public function flashcards(): never
    {
        $class = trim((string) ($_GET['class'] ?? 'class12'));
        $subject = trim((string) ($_GET['subject'] ?? 'physics'));
        $chapterId = max(1, (int) ($_GET['chapterId'] ?? ($_GET['id'] ?? 1)));

        $chapter = $this->notes->loadChapter($class, $subject, $chapterId);
        if ($chapter === null) {
            Http::error('Chapter JSON not found for flashcards.', 404);
        }

        $subjectId = $this->notes->resolveSubjectId($class, $subject);
        $cards = $this->extractCards($chapter, $class, $subjectId, $chapterId);

        // Merge user mastery state when signed in
        $user = AuthMiddleware::optionalUser();
        $masteredMap = [];
        if ($user !== null && $cards !== []) {
            $stmt = Database::pdo()->prepare(
                'SELECT card_key, is_mastered FROM flashcard_mastery
                 WHERE user_id = :uid AND subject_id = :sid AND chapter_id = :chid'
            );
            $stmt->execute([
                ':uid' => (int) $user['id'],
                ':sid' => $subjectId,
                ':chid' => $chapterId,
            ]);
            foreach ($stmt->fetchAll() as $row) {
                $masteredMap[(string) $row['card_key']] = ((int) $row['is_mastered']) === 1;
            }
        }

        foreach ($cards as &$c) {
            $c['mastered'] = $masteredMap[$c['key']] ?? false;
        }
        unset($c);

        $masteredCount = count(array_filter($cards, static fn (array $c): bool => !empty($c['mastered'])));

        Http::json([
            'ok' => true,
            'class' => $class,
            'subjectId' => $subjectId,
            'chapterId' => $chapterId,
            'chapterTitle' => (string) ($chapter['titleEnglish'] ?? $chapter['titleHindi'] ?? "Chapter {$chapterId}"),
            'chapterTitleHi' => (string) ($chapter['titleHindi'] ?? $chapter['titleEnglish'] ?? "अध्याय {$chapterId}"),
            'total' => count($cards),
            'masteredCount' => $masteredCount,
            'cards' => $cards,
        ]);
    }

    public function toggleMastered(): never
    {
        $user = AuthMiddleware::requireUser();
        $body = Http::jsonBody();

        $cardKey = substr(trim((string) ($body['cardKey'] ?? '')), 0, 180);
        $classId = substr(trim((string) ($body['class'] ?? 'class12')), 0, 24);
        $subjectId = substr(trim((string) ($body['subjectId'] ?? 'physics')), 0, 64);
        $chapterId = max(0, (int) ($body['chapterId'] ?? 0));
        $cardType = strtolower(trim((string) ($body['type'] ?? 'point')));
        $mastered = !empty($body['mastered']) ? 1 : 0;

        if ($cardKey === '') {
            Http::error('cardKey is required.', 422);
        }
        if (!in_array($cardType, ['formula', 'definition', 'fact', 'point'], true)) {
            $cardType = 'point';
        }

        $pdo = Database::pdo();
        $sql = Database::driver() === 'mysql'
            ? 'INSERT INTO flashcard_mastery (user_id, card_key, class_id, subject_id, chapter_id, card_type, is_mastered)
               VALUES (:uid, :ck, :cid, :sid, :chid, :type, :m)
               ON DUPLICATE KEY UPDATE is_mastered = VALUES(is_mastered), updated_at = NOW()'
            : 'INSERT INTO flashcard_mastery (user_id, card_key, class_id, subject_id, chapter_id, card_type, is_mastered, updated_at)
               VALUES (:uid, :ck, :cid, :sid, :chid, :type, :m, datetime(\'now\'))
               ON CONFLICT(user_id, card_key) DO UPDATE SET is_mastered = excluded.is_mastered, updated_at = datetime(\'now\')';

        $stmt = $pdo->prepare($sql);
        $stmt->execute([
            ':uid' => (int) $user['id'],
            ':ck' => $cardKey,
            ':cid' => $classId,
            ':sid' => $subjectId,
            ':chid' => $chapterId,
            ':type' => $cardType,
            ':m' => $mastered,
        ]);

        Http::json(['ok' => true, 'cardKey' => $cardKey, 'mastered' => $mastered === 1]);
    }

    /**
     * Returns Mistake Book (wrong/skipped quiz items aggregated by topic), Bookmarks, and Pinned Topics.
     */
    public function mistakes(): never
    {
        $user = AuthMiddleware::requireUser();
        $userId = (int) $user['id'];
        $pdo = Database::pdo();

        $mistakeStmt = $pdo->prepare(
            'SELECT subject_id, topic_id, tier,
                    COUNT(*) AS total_seen,
                    SUM(CASE WHEN is_correct = 0 AND is_skipped = 0 THEN 1 ELSE 0 END) AS wrong_count,
                    SUM(CASE WHEN is_skipped = 1 THEN 1 ELSE 0 END) AS skipped_count,
                    MAX(recorded_at) AS last_seen_at
             FROM quiz_analytics
             WHERE user_id = :uid AND is_correct = 0
             GROUP BY subject_id, topic_id, tier
             ORDER BY wrong_count DESC, last_seen_at DESC
             LIMIT 100'
        );
        $mistakeStmt->execute([':uid' => $userId]);
        $mistakes = $mistakeStmt->fetchAll();

        $bmStmt = $pdo->prepare(
            'SELECT item_key, class_id, subject_id, chapter_id, title, created_at
             FROM user_bookmarks
             WHERE user_id = :uid
             ORDER BY created_at DESC
             LIMIT 200'
        );
        $bmStmt->execute([':uid' => $userId]);
        $bookmarks = $bmStmt->fetchAll();

        $pinStmt = $pdo->prepare(
            'SELECT topic_id, class_id, subject_id, chapter_id, title, created_at
             FROM pinned_topics
             WHERE user_id = :uid
             ORDER BY created_at DESC
             LIMIT 100'
        );
        $pinStmt->execute([':uid' => $userId]);
        $pinnedTopics = $pinStmt->fetchAll();

        Http::json([
            'ok' => true,
            'mistakes' => $mistakes,
            'bookmarks' => $bookmarks,
            'pinnedTopics' => $pinnedTopics,
        ]);
    }

    /**
     * Saves or removes a bookmark or pinned topic in SQLite/MySQL.
     * Body: { kind?: 'bookmark'|'pin', action?: 'add'|'remove', itemKey|topicId, class, subjectId, chapterId, title }
     */
    public function bookmark(): never
    {
        $user = AuthMiddleware::requireUser();
        $userId = (int) $user['id'];
        $body = Http::jsonBody();

        $kind = strtolower(trim((string) ($body['kind'] ?? 'bookmark')));
        $action = strtolower(trim((string) ($body['action'] ?? 'add')));
        $classId = substr(trim((string) ($body['class'] ?? $body['classId'] ?? 'class12')), 0, 24);
        $subjectId = substr(trim((string) ($body['subjectId'] ?? $body['subject'] ?? 'physics')), 0, 64);
        $chapterId = max(0, (int) ($body['chapterId'] ?? 0));
        $title = substr(trim((string) ($body['title'] ?? '')), 0, 255);

        $pdo = Database::pdo();
        $isMysql = Database::driver() === 'mysql';

        if ($kind === 'pin') {
            $topicId = substr(trim((string) ($body['topicId'] ?? $body['itemKey'] ?? '')), 0, 120);
            if ($topicId === '') {
                Http::error('topicId is required.', 422);
            }
            if ($action === 'remove') {
                $del = $pdo->prepare('DELETE FROM pinned_topics WHERE user_id = :uid AND topic_id = :tid');
                $del->execute([':uid' => $userId, ':tid' => $topicId]);
                Http::json(['ok' => true, 'kind' => 'pin', 'removed' => true, 'topicId' => $topicId]);
            }
            if ($title === '') {
                $title = $topicId;
            }
            $sql = $isMysql
                ? 'INSERT INTO pinned_topics (user_id, topic_id, class_id, subject_id, chapter_id, title)
                   VALUES (:uid, :tid, :cid, :sid, :chid, :title)
                   ON DUPLICATE KEY UPDATE title = VALUES(title)'
                : 'INSERT INTO pinned_topics (user_id, topic_id, class_id, subject_id, chapter_id, title)
                   VALUES (:uid, :tid, :cid, :sid, :chid, :title)
                   ON CONFLICT(user_id, topic_id) DO UPDATE SET title = excluded.title';
            $stmt = $pdo->prepare($sql);
            $stmt->execute([
                ':uid' => $userId,
                ':tid' => $topicId,
                ':cid' => $classId,
                ':sid' => $subjectId,
                ':chid' => $chapterId,
                ':title' => $title,
            ]);
            Http::json(['ok' => true, 'kind' => 'pin', 'topicId' => $topicId, 'title' => $title], 201);
        }

        $itemKey = substr(trim((string) ($body['itemKey'] ?? '')), 0, 160);
        if ($itemKey === '') {
            $itemKey = "{$classId}:{$subjectId}:{$chapterId}";
        }
        if ($action === 'remove') {
            $del = $pdo->prepare('DELETE FROM user_bookmarks WHERE user_id = :uid AND item_key = :key');
            $del->execute([':uid' => $userId, ':key' => $itemKey]);
            Http::json(['ok' => true, 'kind' => 'bookmark', 'removed' => true, 'itemKey' => $itemKey]);
        }
        if ($title === '') {
            $title = "{$subjectId} Chapter {$chapterId}";
        }
        $sql = $isMysql
            ? 'INSERT INTO user_bookmarks (user_id, item_key, class_id, subject_id, chapter_id, title)
               VALUES (:uid, :key, :cid, :sid, :chid, :title)
               ON DUPLICATE KEY UPDATE title = VALUES(title)'
            : 'INSERT INTO user_bookmarks (user_id, item_key, class_id, subject_id, chapter_id, title)
               VALUES (:uid, :key, :cid, :sid, :chid, :title)
               ON CONFLICT(user_id, item_key) DO UPDATE SET title = excluded.title';
        $stmt = $pdo->prepare($sql);
        $stmt->execute([
            ':uid' => $userId,
            ':key' => $itemKey,
            ':cid' => $classId,
            ':sid' => $subjectId,
            ':chid' => $chapterId,
            ':title' => $title,
        ]);
        Http::json(['ok' => true, 'kind' => 'bookmark', 'itemKey' => $itemKey, 'title' => $title], 201);
    }

    /**
     * Extracts formulas, definitions, important facts, and concise key points from a chapter JSON.
     *
     * @param array<string, mixed> $chapter
     * @return array<int, array<string, mixed>>
     */
    private function extractCards(array $chapter, string $class, string $subjectId, int $chapterId): array
    {
        $cards = [];

        // 1. Definitions
        if (is_array($chapter['definitions'] ?? null)) {
            foreach ($chapter['definitions'] as $idx => $def) {
                if (!is_array($def)) {
                    continue;
                }
                $term = trim((string) ($def['term'] ?? ''));
                $backHi = trim((string) ($def['definition'] ?? ''));
                $backEn = trim((string) ($def['definitionEn'] ?? $backHi));
                if ($term === '' || ($backHi === '' && $backEn === '')) {
                    continue;
                }
                $cards[] = [
                    'key' => "{$class}:{$subjectId}:{$chapterId}:def:{$idx}",
                    'type' => 'definition',
                    'front' => $term,
                    'frontEn' => $term,
                    'back' => $backHi !== '' ? $backHi : $backEn,
                    'backEn' => $backEn !== '' ? $backEn : $backHi,
                ];
            }
        }

        // 2. Explicit formulas array (when present in chapter JSONs)
        if (is_array($chapter['formulas'] ?? null)) {
            foreach ($chapter['formulas'] as $idx => $fm) {
                if (is_string($fm) && trim($fm) !== '') {
                    $cards[] = [
                        'key' => "{$class}:{$subjectId}:{$chapterId}:form:{$idx}",
                        'type' => 'formula',
                        'front' => 'Formula #' . ($idx + 1),
                        'frontEn' => 'Formula #' . ($idx + 1),
                        'back' => trim($fm),
                        'backEn' => trim($fm),
                    ];
                } elseif (is_array($fm)) {
                    $cards[] = [
                        'key' => "{$class}:{$subjectId}:{$chapterId}:form:{$idx}",
                        'type' => 'formula',
                        'front' => trim((string) ($fm['name'] ?? $fm['label'] ?? 'Formula')),
                        'frontEn' => trim((string) ($fm['nameEn'] ?? $fm['name'] ?? 'Formula')),
                        'back' => trim((string) ($fm['expr'] ?? $fm['formula'] ?? '')),
                        'backEn' => trim((string) ($fm['expr'] ?? $fm['formula'] ?? '')),
                    ];
                }
            }
        }

        // 3. Important facts / formula lines
        $factsHi = is_array($chapter['importantFacts'] ?? null) ? $chapter['importantFacts'] : [];
        $factsEn = is_array($chapter['importantFactsEn'] ?? null) ? $chapter['importantFactsEn'] : [];
        foreach ($factsHi as $idx => $fact) {
            if (!is_string($fact) || trim($fact) === '') {
                continue;
            }
            $isFormula = preg_match('/[=≈∝∑∫√]|\\\\frac|\\\\times|\\^/', $fact) === 1;
            $cards[] = [
                'key' => "{$class}:{$subjectId}:{$chapterId}:fact:{$idx}",
                'type' => $isFormula ? 'formula' : 'fact',
                'front' => $isFormula ? 'Key Formula / Relation #' . ($idx + 1) : 'Important Fact #' . ($idx + 1),
                'frontEn' => $isFormula ? 'Key Formula / Relation #' . ($idx + 1) : 'Important Fact #' . ($idx + 1),
                'back' => trim($fact),
                'backEn' => isset($factsEn[$idx]) && is_string($factsEn[$idx]) ? trim($factsEn[$idx]) : trim($fact),
            ];
        }

        // 4. Concise key points (first 2 points per group, capped to keep decks focused)
        $groupsHi = is_array($chapter['keyPointGroups'] ?? null) ? $chapter['keyPointGroups'] : [];
        $groupsEn = is_array($chapter['keyPointGroupsEn'] ?? null) ? $chapter['keyPointGroupsEn'] : [];
        $pCount = 0;
        foreach ($groupsHi as $gi => $group) {
            if (!is_array($group) || !is_array($group['points'] ?? null) || $pCount >= 16) {
                continue;
            }
            $heading = trim((string) ($group['heading'] ?? 'Key Concept'));
            $headingEn = isset($groupsEn[$gi]['heading']) ? trim((string) $groupsEn[$gi]['heading']) : $heading;
            foreach (array_slice($group['points'], 0, 2) as $pi => $pt) {
                if (!is_string($pt) || trim($pt) === '') {
                    continue;
                }
                $ptEn = isset($groupsEn[$gi]['points'][$pi]) && is_string($groupsEn[$gi]['points'][$pi])
                    ? trim($groupsEn[$gi]['points'][$pi])
                    : trim($pt);
                $cards[] = [
                    'key' => "{$class}:{$subjectId}:{$chapterId}:pt:{$gi}:{$pi}",
                    'type' => 'point',
                    'front' => $heading,
                    'frontEn' => $headingEn,
                    'back' => trim($pt),
                    'backEn' => $ptEn,
                ];
                $pCount++;
            }
        }

        return $cards;
    }
}
