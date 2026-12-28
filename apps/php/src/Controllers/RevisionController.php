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
        $isFormulaSubject = preg_match('/^(physics|chemistry|mathematics)/i', $subjectId) === 1;
        $chTitleHi = trim((string) ($chapter['titleHindi'] ?? $chapter['titleEnglish'] ?? "अध्याय {$chapterId}"));
        $chTitleEn = trim((string) ($chapter['titleEnglish'] ?? $chapter['titleHindi'] ?? "Chapter {$chapterId}"));

        // 1. Definitions
        if (is_array($chapter['definitions'] ?? null)) {
            foreach ($chapter['definitions'] as $idx => $def) {
                if (!is_array($def)) {
                    continue;
                }
                $term = trim((string) ($def['term'] ?? ''));
                $termEn = trim((string) ($def['englishTerm'] ?? $term));
                $backHi = trim((string) ($def['definition'] ?? $def['def'] ?? ''));
                $backEn = trim((string) ($def['definitionEn'] ?? $backHi));
                if (($term === '' && $termEn === '') || ($backHi === '' && $backEn === '')) {
                    continue;
                }
                $cards[] = [
                    'key' => "{$class}:{$subjectId}:{$chapterId}:def:{$idx}",
                    'type' => 'definition',
                    'front' => $term !== '' ? $term : $termEn,
                    'frontEn' => $termEn !== '' ? $termEn : $term,
                    'back' => $backHi !== '' ? $backHi : $backEn,
                    'backEn' => $backEn !== '' ? $backEn : $backHi,
                ];
            }
        }

        // 2. Explicit formulas array (when present in chapter JSONs)
        if (is_array($chapter['formulas'] ?? null)) {
            foreach ($chapter['formulas'] as $idx => $fm) {
                $cardType = $isFormulaSubject ? 'formula' : 'fact';
                if (is_string($fm) && trim($fm) !== '') {
                    $fmTrim = trim($fm);
                    $front = $this->extractFactFrontTitle($fmTrim, $chTitleHi, $idx, $isFormulaSubject);
                    $frontEn = $this->extractFactFrontTitle($fmTrim, $chTitleEn, $idx, $isFormulaSubject);
                    $cards[] = [
                        'key' => "{$class}:{$subjectId}:{$chapterId}:form:{$idx}",
                        'type' => $cardType,
                        'front' => $front,
                        'frontEn' => $frontEn,
                        'back' => $fmTrim,
                        'backEn' => $fmTrim,
                    ];
                } elseif (is_array($fm)) {
                    $expr = trim((string) ($fm['expr'] ?? $fm['formula'] ?? ''));
                    if ($expr === '') {
                        continue;
                    }
                    $cards[] = [
                        'key' => "{$class}:{$subjectId}:{$chapterId}:form:{$idx}",
                        'type' => $cardType,
                        'front' => trim((string) ($fm['name'] ?? $fm['label'] ?? $this->extractFactFrontTitle($expr, $chTitleHi, $idx, $isFormulaSubject))),
                        'frontEn' => trim((string) ($fm['nameEn'] ?? $fm['name'] ?? $this->extractFactFrontTitle($expr, $chTitleEn, $idx, $isFormulaSubject))),
                        'back' => $expr,
                        'backEn' => $expr,
                    ];
                }
            }
        }

        // 3. Important facts / formula lines
        $factsEn = is_array($chapter['importantFactsEn'] ?? null) ? $chapter['importantFactsEn'] : [];
        $factsHi = (is_array($chapter['importantFacts'] ?? null) && $chapter['importantFacts'] !== [])
            ? $chapter['importantFacts']
            : $factsEn;
        foreach ($factsHi as $idx => $fact) {
            if (!is_string($fact) || trim($fact) === '') {
                continue;
            }
            $factTrim = trim($fact);
            $factEn = isset($factsEn[$idx]) && is_string($factsEn[$idx]) && trim($factsEn[$idx]) !== ''
                ? trim($factsEn[$idx])
                : $factTrim;
            $isFormula = $isFormulaSubject && $this->isMathFormulaLine($factTrim);
            $cards[] = [
                'key' => "{$class}:{$subjectId}:{$chapterId}:fact:{$idx}",
                'type' => $isFormula ? 'formula' : 'fact',
                'front' => $this->extractFactFrontTitle($factTrim, $chTitleHi, $idx, $isFormula),
                'frontEn' => $this->extractFactFrontTitle($factEn, $chTitleEn, $idx, $isFormula),
                'back' => $factTrim,
                'backEn' => $factEn,
            ];
        }

        // 4. Concise key points (first 2 points per group, capped to keep decks focused)
        $groupsEn = is_array($chapter['keyPointGroupsEn'] ?? null) ? $chapter['keyPointGroupsEn'] : [];
        $groupsHi = (is_array($chapter['keyPointGroups'] ?? null) && $chapter['keyPointGroups'] !== [])
            ? $chapter['keyPointGroups']
            : $groupsEn;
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

    private function isMathFormulaLine(string $fact): bool
    {
        if (preg_match('/[≈∝∑∫√]|\\\\frac|\\\\times|\\\\sqrt|\\\\cdot|\\\\Delta|\\\\theta|\\\\pi|\\\\lambda|\\\\omega|\\\\epsilon|\\^|\\$(?:[^$]+)\\$/u', $fact) === 1) {
            return true;
        }
        if (str_contains($fact, '=') && preg_match('/[×÷±]|\\\\[A-Za-z]+|\b(?:sin|cos|tan|log|ln|lim)\b/u', $fact) === 1) {
            return true;
        }
        return preg_match('/(?:^|[\s,(])(?:[A-Za-z0-9α-ωΑ-ΩΔ]\S{0,18})\s*=\s*[-+]?(?:\d|\\\\|[A-Za-z0-9α-ωΑ-Ωπ]\s*(?:[\+\-\*\/\^×÷]|$|\s|,|;|\)|।))/u', $fact) === 1;
    }

    private function extractFactFrontTitle(string $fact, string $fallbackTitle, int $idx, bool $isFormula): string
    {
        $plain = trim((string) preg_replace('/\s+/u', ' ', strip_tags($fact)));
        if ($plain !== '') {
            if (preg_match('/^([^:।?!]{4,72}?)\s*(?::|—|–)\s+.+$/u', $plain, $m) === 1 && !preg_match('/https?$/i', $m[1])) {
                return $this->truncateTitle($m[1], 68);
            }
            if ($isFormula && preg_match('/^([^=।?!]{4,68}?)\s*=\s*.+$/u', $plain, $m) === 1) {
                $lhs = trim($m[1]);
                $isProseCondition = preg_match('/^(?:(?:if|for|when|let|given|where)\b|यदि\s|अगर\s|जब\s|माना\s|जहाँ\s)/iu', $lhs) === 1
                    || preg_match('/^\d/', $lhs) === 1
                    || str_contains($lhs, ',');
                if (!$isProseCondition && mb_strlen($lhs, 'UTF-8') >= 4 && preg_match('/[\p{L}]/u', $lhs) === 1) {
                    return $this->truncateTitle($lhs, 68);
                }
            }
        }
        $cleanFallback = preg_replace('/^\d+\.(?!\d)\s*/u', '', trim($fallbackTitle)) ?? trim($fallbackTitle);
        $cleanBase = $this->truncateTitle($cleanFallback !== '' ? $cleanFallback : ($isFormula ? 'Formula' : 'Key Fact'), 48);
        return $cleanBase . ' #' . ($idx + 1);
    }

    private function truncateTitle(string $text, int $maxLen): string
    {
        $trimmed = trim($text);
        if (mb_strlen($trimmed, 'UTF-8') <= $maxLen) {
            return $trimmed;
        }
        $slice = mb_substr($trimmed, 0, $maxLen - 1, 'UTF-8');
        $lastSpace = mb_strrpos($slice, ' ', 0, 'UTF-8');
        if ($lastSpace !== false && $lastSpace >= (int) floor($maxLen * 0.5)) {
            $slice = mb_substr($slice, 0, $lastSpace, 'UTF-8');
        }
        return rtrim($slice, " \t\n\r\0\x0B,.;:-—–") . '…';
    }
}
