<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Middleware\RoleMiddleware;
use App\Support\AuditLogger;
use App\Support\Catalog;
use App\Support\Http;

/**
 * Bilingual completeness and MCQ quality-assurance report/action handlers for AdminController.
 */
trait AdminContentQaTrait
{
    // ==================== Phase 7.3 — Bilingual completeness ====================

    /**
     * GET /api/admin/content/bilingual-report
     * Returns EN/HI/UR completion status per chapter, missing-field report,
     * and per-language preview data.
     */
    public function contentBilingualReport(): never
    {
        $actor = RoleMiddleware::requireCan('content.bilingual');
        $subjectFilter = strtolower(trim((string) ($_GET['subject'] ?? '')));
        $classFilter = strtolower(trim((string) ($_GET['class'] ?? '')));
        $missingOnly = $_GET['missingOnly'] ?? '0';
        [$page, $limit] = $this->checksPageLimit();

        $subjects = $this->notes->subjectsIndex();
        $entries = [];
        foreach ($subjects as $subjectEntry) {
            if (!is_array($subjectEntry) || !isset($subjectEntry['c']) || !is_array($subjectEntry['c'])) {
                continue;
            }
            $subjectId = (string) ($subjectEntry['i'] ?? '');
            if ($subjectId === '') continue;
            $resolvedClass = Catalog::classForSubject($subjectId);
            if ($classFilter !== '' && $resolvedClass !== $classFilter) continue;
            if ($subjectFilter !== '' && !str_contains(strtolower($subjectId), $subjectFilter)
                && !str_contains(strtolower((string) ($subjectEntry['e'] ?? '')), $subjectFilter)
                && !str_contains(strtolower((string) ($subjectEntry['h'] ?? '')), $subjectFilter)) continue;
            foreach ($subjectEntry['c'] as $ch) {
                if (!is_array($ch)) continue;
                $rel = ltrim(str_replace('\\', '/', (string) ($ch['f'] ?? '')), '/');
                if ($rel === '' || !str_ends_with(strtolower($rel), '.json')) continue;
                $chapterId = (int) ($ch['i'] ?? 0);
                $chapter = $this->notes->readSafeJson($rel);
                if (!is_array($chapter)) continue;

                $titleEn = (string) ($chapter['titleEnglish'] ?? $ch['e'] ?? '');
                $titleHi = (string) ($chapter['titleHindi'] ?? $ch['h'] ?? '');
                $fullNotesHtml = (string) ($chapter['fullNotesHtml'] ?? '');
                $fullNotesHtmlEn = (string) ($chapter['fullNotesHtmlEn'] ?? '');
                $overview = (string) ($chapter['overview'] ?? '');

                $missingEn = $titleEn === '' || ($fullNotesHtmlEn === '' && $overview === '');
                $missingHi = $titleHi === '' || $fullNotesHtml === '';
                $hasUrdu = str_contains(strtolower($fullNotesHtml . ' ' . $fullNotesHtmlEn . ' ' . $titleEn . ' ' . $titleHi), 'ا')
                    || str_contains(strtolower($fullNotesHtml . ' ' . $fullNotesHtmlEn . ' ' . $titleEn . ' ' . $titleHi), ' اردو');

                $completionPct = 0;
                $totalFields = 4;
                $filledFields = 0;
                if ($titleEn !== '') $filledFields++;
                if ($titleHi !== '') $filledFields++;
                if ($fullNotesHtml !== '' || $fullNotesHtmlEn !== '' || $overview !== '') $filledFields++;
                if ($fullNotesHtml !== '' && $fullNotesHtmlEn !== '') $filledFields++;
                if ($totalFields > 0) $completionPct = (int) round(($filledFields / $totalFields) * 100);

                $entries[] = [
                    'file' => $rel,
                    'class' => $resolvedClass,
                    'subject' => $subjectId,
                    'subjectEn' => (string) ($subjectEntry['e'] ?? ''),
                    'subjectHi' => (string) ($subjectEntry['h'] ?? ''),
                    'chapterId' => $chapterId,
                    'titleEn' => $titleEn,
                    'titleHi' => $titleHi,
                    'fullNotesHtml' => $fullNotesHtml,
                    'fullNotesHtmlEn' => $fullNotesHtmlEn,
                    'overview' => $overview,
                    'missingEn' => $missingEn,
                    'missingHi' => $missingHi,
                    'hasUrdu' => $hasUrdu,
                    'completionPct' => $completionPct,
                    'issues' => [],
                ];
                if ($missingEn || $missingHi) {
                    $entries[count($entries) - 1]['issues'][] = $missingEn ? 'Missing English title/content' : '';
                    $entries[count($entries) - 1]['issues'][] = $missingHi ? 'Missing Hindi title/content' : '';
                    $entries[count($entries) - 1]['issues'] = array_filter($entries[count($entries) - 1]['issues']);
                }
            }
        }

        if ($missingOnly === '1') {
            $entries = array_values(array_filter($entries, static function (array $e): bool {
                return $e['missingEn'] || $e['missingHi'];
            }));
        }

        usort($entries, static fn (array $a, array $b): int => strcmp((string) $a['file'], (string) $b['file']));

        [$paginated, $meta] = $this->paginateItems($entries, $page, $limit);

        $summary = [
            'totalChapters' => count($entries),
            'totalMissingHi' => count(array_filter($entries, static fn (array $e): bool => $e['missingHi'])),
            'totalMissingEn' => count(array_filter($entries, static fn (array $e): bool => $e['missingEn'])),
            'totalWithUrdu' => count(array_filter($entries, static fn (array $e): bool => $e['hasUrdu'])),
            'avgCompletionPct' => count($entries) > 0
                ? (int) round(array_sum(array_column($entries, 'completionPct')) / count($entries))
                : 0,
        ];

        AuditLogger::record($actor, 'content.bilingual_report', 'content', 'bilingual_report', [
            'subject' => $subjectFilter,
            'class' => $classFilter,
            'missingOnly' => $missingOnly,
            'totalChapters' => count($entries),
        ]);

        Http::json([
            'ok' => true,
            'summary' => $summary,
            'items' => $paginated,
            'meta' => $meta,
            'filters' => [
                'subject' => $subjectFilter,
                'class' => $classFilter,
                'missingOnly' => $missingOnly,
            ],
        ]);
    }

    // ==================== Phase 7.4 — Question bank QA ====================

    /**
     * GET /api/admin/content/mcqs/qa-report
     * Returns QA report: missing answer key, missing explanation, missing
     * difficulty, missing topic mapping, duplicate questions.
     */
    public function contentMcqQaReport(): never
    {
        $actor = RoleMiddleware::requireCan('mcqs.qa_report');
        $subjectFilter = strtolower(trim((string) ($_GET['subject'] ?? '')));
        $classFilter = strtolower(trim((string) ($_GET['class'] ?? '')));
        $severityFilter = strtolower(trim((string) ($_GET['severity'] ?? '')));
        if ($severityFilter !== '' && !in_array($severityFilter, ['error', 'warning', 'all'], true)) {
            Http::error('Invalid severity filter. Use error, warning, or all.', 422);
        }
        [$page, $limit] = $this->checksPageLimit();

        $subjects = $this->notes->subjectsIndex();
        $entries = [];
        $idCounts = [];
        foreach ($subjects as $subjectEntry) {
            if (!is_array($subjectEntry) || !isset($subjectEntry['c']) || !is_array($subjectEntry['c'])) continue;
            $subjectId = (string) ($subjectEntry['i'] ?? '');
            if ($subjectId === '') continue;
            $resolvedClass = Catalog::classForSubject($subjectId);
            if ($classFilter !== '' && $resolvedClass !== $classFilter) continue;
            if ($subjectFilter !== '' && !str_contains(strtolower($subjectId), $subjectFilter)
                && !str_contains(strtolower((string) ($subjectEntry['e'] ?? '')), $subjectFilter)
                && !str_contains(strtolower((string) ($subjectEntry['h'] ?? '')), $subjectFilter)) continue;
            foreach ($subjectEntry['c'] as $ch) {
                if (!is_array($ch)) continue;
                $rel = ltrim(str_replace('\\', '/', (string) ($ch['f'] ?? '')), '/');
                if ($rel === '' || !str_ends_with(strtolower($rel), '.json')) continue;
                $chapterId = (int) ($ch['i'] ?? 0);
                $chapter = $this->notes->readSafeJson($rel);
                if (!is_array($chapter)) continue;
                $mcqs = is_array($chapter['mcqs'] ?? null) ? $chapter['mcqs'] : [];
                foreach ($mcqs as $mcq) {
                    if (!is_array($mcq)) continue;
                    $mid = (string) ($mcq['id'] ?? '');
                    if ($mid !== '') $idCounts[$mid] = ($idCounts[$mid] ?? 0) + 1;
                }
                foreach ($mcqs as $mcq) {
                    if (!is_array($mcq)) continue;
                    $mid = (string) ($mcq['id'] ?? '');
                    $question = (string) ($mcq['questionEn'] ?? $mcq['question'] ?? '');
                    $explanation = (string) ($mcq['explanationEn'] ?? $mcq['explanation'] ?? '');
                    $difficulty = (string) ($mcq['difficulty'] ?? '');
                    $topicId = (string) ($mcq['topicId'] ?? '');
                    $options = is_array($mcq['optionsEn'] ?? null)
                        ? $mcq['optionsEn']
                        : (is_array($mcq['options'] ?? null) ? $mcq['options'] : []);
                    $correctIndex = (int) ($mcq['correctIndex'] ?? -1);

                    $issues = [];
                    if ($mid === '') $issues[] = ['code' => 'missing_mcq_id', 'severity' => 'error', 'field' => 'id', 'message' => 'MCQ is missing an ID.'];
                    if ($question === '') $issues[] = ['code' => 'missing_question', 'severity' => 'error', 'field' => 'question', 'message' => 'MCQ question is missing.'];
                    if ($correctIndex < 0 || !isset($options[$correctIndex])) $issues[] = ['code' => 'missing_answer_key', 'severity' => 'error', 'field' => 'correctIndex', 'message' => 'MCQ is missing a valid answer key.'];
                    if ($explanation === '') $issues[] = ['code' => 'missing_explanation', 'severity' => 'warning', 'field' => 'explanation', 'message' => 'MCQ is missing an explanation.'];
                    if ($difficulty === '') $issues[] = ['code' => 'missing_difficulty', 'severity' => 'warning', 'field' => 'difficulty', 'message' => 'MCQ is missing difficulty.'];
                    if ($topicId === '') $issues[] = ['code' => 'missing_topic', 'severity' => 'warning', 'field' => 'topicId', 'message' => 'MCQ is missing topic mapping.'];
                    if ($mid !== '' && isset($idCounts[$mid]) && $idCounts[$mid] > 1) $issues[] = ['code' => 'duplicate_mcq_id', 'severity' => 'error', 'field' => 'id', 'message' => "MCQ id {$mid} appears {$idCounts[$mid]} time(s)."];

                    if ($issues !== []) {
                        $entries[] = [
                            'file' => $rel,
                            'class' => $resolvedClass,
                            'subject' => $subjectId,
                            'chapterId' => $chapterId,
                            'mcqId' => $mid,
                            'question' => mb_substr($question, 0, 100),
                            'difficulty' => $difficulty,
                            'topicId' => $topicId,
                            'issues' => array_values($issues),
                        ];
                    }
                }
            }
        }

        if ($severityFilter !== '' && $severityFilter !== 'all') {
            $entries = array_values(array_filter($entries, static function (array $e) use ($severityFilter): bool {
                foreach ($e['issues'] ?? [] as $issue) {
                    if (is_array($issue) && ($issue['severity'] ?? '') === $severityFilter) return true;
                }
                return false;
            }));
        }

        usort($entries, static fn (array $a, array $b): int => strcmp((string) $a['mcqId'], (string) $b['mcqId']));

        [$paginated, $meta] = $this->paginateItems($entries, $page, $limit);

        $summary = [
            'totalMcqs' => count($entries),
            'totalErrors' => array_reduce($entries, static fn ($c, $e): int => $c + count(array_filter($e['issues'] ?? [], static fn ($i): bool => $i['severity'] === 'error')), 0),
            'totalWarnings' => array_reduce($entries, static fn ($c, $e): int => $c + count(array_filter($e['issues'] ?? [], static fn ($i): bool => $i['severity'] === 'warning')), 0),
        ];

        AuditLogger::record($actor, 'content.mcq_qa_report', 'content', 'mcq_qa_report', [
            'subject' => $subjectFilter,
            'class' => $classFilter,
            'severity' => $severityFilter,
            'totalMcqs' => count($entries),
        ]);

        Http::json([
            'ok' => true,
            'summary' => $summary,
            'items' => $paginated,
            'meta' => $meta,
            'filters' => [
                'subject' => $subjectFilter,
                'class' => $classFilter,
                'severity' => $severityFilter,
            ],
        ]);
    }

    /**
     * POST /api/admin/content/mcqs/qa-action
     * Approve/reject/flag MCQs from QA report.
     * Body: { mcqId, action: approve|reject|flag, comment?, class?, subject? }
     */
    public function contentMcqQaAction(): never
    {
        $actor = RoleMiddleware::requireCan('mcqs.qa_review');
        $body = Http::jsonBody();
        $mcqId = trim((string) ($body['mcqId'] ?? ''));
        $action = strtolower(trim((string) ($body['action'] ?? '')));
        $comment = trim((string) ($body['comment'] ?? ''));
        $class = strtolower(trim((string) ($body['class'] ?? '')));
        $subject = strtolower(trim((string) ($body['subject'] ?? '')));

        if ($mcqId === '') Http::error('mcqId is required.', 422);
        if (!in_array($action, ['approve', 'reject', 'flag'], true)) Http::error('Invalid action. Use approve, reject, or flag.', 422);

        $subjects = $this->notes->subjectsIndex();
        $found = false;
        foreach ($subjects as $subjectEntry) {
            if (!is_array($subjectEntry) || !isset($subjectEntry['c']) || !is_array($subjectEntry['c'])) continue;
            $subjectId = (string) ($subjectEntry['i'] ?? '');
            if ($subjectId === '') continue;
            $resolvedClass = Catalog::classForSubject($subjectId);
            if ($class !== '' && $resolvedClass !== $class) continue;
            if ($subject !== '' && !str_contains(strtolower($subjectId), $subject)) continue;
            foreach ($subjectEntry['c'] as $ch) {
                if (!is_array($ch)) continue;
                $rel = ltrim(str_replace('\\', '/', (string) ($ch['f'] ?? '')), '/');
                if ($rel === '' || !str_ends_with(strtolower($rel), '.json')) continue;
                $chapterId = (int) ($ch['i'] ?? 0);
                $chapter = $this->notes->readSafeJson($rel);
                if (!is_array($chapter)) continue;
                $mcqs = is_array($chapter['mcqs'] ?? null) ? $chapter['mcqs'] : [];
                foreach ($mcqs as &$mcq) {
                    if (!is_array($mcq)) continue;
                    if ((string) ($mcq['id'] ?? '') !== $mcqId) continue;
                    $found = true;
                    $mcq['qaAction'] = $action;
                    $mcq['qaComment'] = $comment;
                    $mcq['qaActionBy'] = (int) ($actor['id'] ?? 0);
                    $mcq['qaActionAt'] = gmdate('Y-m-d\TH:i:s\Z');
                    $mcq['updatedAt'] = gmdate('Y-m-d\TH:i:s\Z');
                    $mcq['editedBy'] = (int) ($actor['id'] ?? 0);
                    break 2;
                }
            }
        }
        if (!$found) Http::error('MCQ not found.', 404);

        if (!$this->notes->writeSafeJson($rel, $chapter)) Http::error('Failed to save MCQ QA action.', 500);

        AuditLogger::record($actor, 'content.mcq_qa_action', 'content', 'mcq_qa_action', [
            'mcqId' => $mcqId,
            'action' => $action,
            'comment' => $comment,
        ]);

        Http::json(['ok' => true, 'mcqId' => $mcqId, 'action' => $action, 'comment' => $comment]);
    }
}
