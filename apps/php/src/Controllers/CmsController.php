<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Env;
use App\Middleware\RateLimitMiddleware;
use App\Middleware\RoleMiddleware;
use App\Support\AuditLogger;
use App\Support\ContentStatus;
use App\Support\HtmlSanitizer;
use App\Support\Http;
use App\Support\NotesRepository;
use App\Support\BulkActions;
use App\Support\RequestLogger;
use App\Support\Media;
use App\Support\Revisions;
use App\Support\SessionService;

/**
 * WordPress-style CMS endpoints:
 * - Chapters & Notes editor (`fullNotesHtml`, `topic_taxonomy`, live preview source)
 * - Bulk MCQ Bank tagger (`topicId` + `tier`: foundation, board, neet, jee)
 * - Media & Ebooks Manager (safe PDF/image upload + `official_ebooks.json`)
 * - Revision/snapshot/autosave/restore functionality (Phase 2.5)
 */
final class CmsController
{
    public function __construct(
        private readonly NotesRepository $notes = new NotesRepository()
    ) {
    }

    /**
     * GET /api/admin/content/chapter-full?class=class12&subject=physics&chapterId=1
     */
    public function getChapterFull(): never
    {
        RoleMiddleware::requireCan('chapters.view_full');
        $class = trim((string) ($_GET['class'] ?? 'class12'));
        $subject = trim((string) ($_GET['subject'] ?? 'physics'));
        $chapterId = max(1, (int) ($_GET['chapterId'] ?? 1));

        $rel = $this->notes->chapterRelativePath($class, $subject, $chapterId);
        if ($rel === null) {
            Http::error('Chapter not found in subjects_index.json.', 404);
        }
        $chapter = $this->notes->readSafeJson($rel);
        if ($chapter === null) {
            Http::error('Chapter JSON file is not synced on disk yet.', 404);
        }

        Http::json([
            'ok' => true,
            'file' => $rel,
            'class' => $class,
            'subject' => $subject,
            'chapterId' => $chapterId,
            'chapter' => $chapter,
        ]);
    }

    /**
     * POST /api/admin/content/chapter-notes
     * Body: { class, subject, chapterId, titleEnglish?, titleHindi?, fullNotesHtml?, fullNotesHtmlEn?, overview?, status? }
     */
    public function saveChapterNotes(): never
    {
        $actor = RoleMiddleware::requireCan('chapters.save_notes');
        SessionService::verifyCsrfForMutation();
        $body = Http::jsonBody();

        $class = trim((string) ($body['class'] ?? 'class12'));
        $subject = trim((string) ($body['subject'] ?? 'physics'));
        $chapterId = max(1, (int) ($body['chapterId'] ?? 1));

        $rel = $this->notes->chapterRelativePath($class, $subject, $chapterId);
        if ($rel === null) {
            Http::error('Unknown chapter mapping.', 404);
        }

        $chapter = $this->notes->readSafeJson($rel) ?? ['id' => $chapterId, 'mcqs' => []];
        $chapterBefore = $chapter;

        if (isset($body['titleEnglish']) && is_string($body['titleEnglish'])) {
            $chapter['titleEnglish'] = trim($body['titleEnglish']);
        }
        if (isset($body['titleHindi']) && is_string($body['titleHindi'])) {
            $chapter['titleHindi'] = trim($body['titleHindi']);
        }
        if (isset($body['overview']) && is_string($body['overview'])) {
            $chapter['overview'] = trim($body['overview']);
        }
        if (isset($body['fullNotesHtml']) && is_string($body['fullNotesHtml'])) {
            $chapter['fullNotesHtml'] = HtmlSanitizer::sanitize($body['fullNotesHtml']);
        }
        if (isset($body['fullNotesHtmlEn']) && is_string($body['fullNotesHtmlEn'])) {
            $chapter['fullNotesHtmlEn'] = HtmlSanitizer::sanitize($body['fullNotesHtmlEn']);
        }
        $fromStatus = ContentStatus::currentStatus($chapter);
        $toStatus = $fromStatus;
        $requestedStatus = $body['status'] ?? $body['publishStatus'] ?? null;
        if ($requestedStatus !== null) {
            $toStatus = ContentStatus::normalizeStatus($requestedStatus);
            if ($toStatus === null) {
                Http::error('Invalid status. Allowed: ' . implode(', ', ContentStatus::STATUSES) . '.', 422);
            }
            if ($toStatus !== $fromStatus) {
                if (!ContentStatus::isValidTransition($fromStatus, $toStatus)) {
                    Http::error("Invalid status transition: {$fromStatus} -> {$toStatus}.", 422);
                }
                $requiredAction = ContentStatus::requiredAction($fromStatus, $toStatus);
                if ($requiredAction !== null && !RoleMiddleware::can($actor, $requiredAction)) {
                    Http::error("Transition {$fromStatus} -> {$toStatus} requires the {$requiredAction} capability.", 403);
                }
            }
            if ($toStatus === 'scheduled') {
                $rawPublishAt = isset($body['publishAt']) && is_string($body['publishAt']) && trim($body['publishAt']) !== ''
                    ? $body['publishAt']
                    : (isset($chapter['publishAt']) && is_string($chapter['publishAt']) ? $chapter['publishAt'] : null);
                $normalizedPublishAt = $rawPublishAt !== null ? ContentStatus::parsePublishAt($rawPublishAt) : null;
                if ($normalizedPublishAt === null) {
                    Http::error('Scheduled status requires a valid publishAt.', 422);
                }
                if (($toStatus !== $fromStatus || isset($body['publishAt'])) && !ContentStatus::isFuturePublishAt($normalizedPublishAt)) {
                    Http::error('Scheduled status requires publishAt in the future.', 422);
                }
                $chapter['publishAt'] = $normalizedPublishAt;
            } elseif ($fromStatus === 'scheduled') {
                unset($chapter['publishAt']);
            }
            $chapter['publishStatus'] = $toStatus;
        }

        // $chapterBefore captured before mutations (line 81); $chapterAfter is current mutated state
        $chapterAfter = $chapter;

        $existingVersion = isset($chapter['version']) && is_numeric($chapter['version'])
            ? (int) $chapter['version']
            : 0;
        $chapter['version'] = max(1, $existingVersion + 1);
        $chapter['updatedAt'] = gmdate('Y-m-d\TH:i:s\Z');
        $chapter['editedBy'] = (int) ($actor['id'] ?? 0);

        // Record a revision snapshot (stores previous state in chapter's "revisions" array, capped at 5)
        // The revision records the before/after state, version transition, and a change summary.
        // The method also writes the updated chapter JSON to disk (incorporating the revisions array).
        try {
            $record = Revisions::recordRevision($rel, $chapterBefore, $chapterAfter, (string) ($actor['id'] ?? '0'), '');
            // Merge the returned chapter data (which now includes the revisions array) back into $chapter
            // so the response fields are consistent with what was written to disk.
            if (isset($record['chapter']) && is_array($record['chapter'])) {
                $chapter = array_merge($chapter, $record['chapter']);
            }
        } catch (\Exception $e) {
            // Recording failure should not block the save; the audit trail will be incomplete if revision fails.
            \App\Support\RequestLogger::log([], true, 'cms.saveChapterNotes.revision: ' . $e->getMessage());
        }

        // Conflict detection: re-read the chapter from disk and check if its version is newer
        // than what we just recorded. If so, another session modified it concurrently.
        $currentOnDisk = $this->notes->readSafeJson($rel);
        if (is_array($currentOnDisk) && isset($currentOnDisk['version']) && is_numeric($currentOnDisk['version'])
            && (int) $currentOnDisk['version'] > (int) $chapter['version']) {
            Http::json([
                'ok' => false,
                'error' => 'Conflict: the chapter has been modified by another session since it was fetched.',
                'currentVersion' => (int) $currentOnDisk['version'],
                'currentChapter' => $currentOnDisk,
            ], 409);
            exit;
        }

        if (!$this->notes->writeSafeJson($rel, $chapter)) {
            Http::error('Unable to save chapter JSON.', 500);
        }

        AuditLogger::record($actor, 'cms.chapter_save', 'chapter', $rel, [
            'status' => $chapter['publishStatus'] ?? 'published',
            'fromStatus' => $fromStatus,
            'toStatus' => $toStatus,
            'version' => $chapter['version'],
        ]);

        Http::json([
            'ok' => true,
            'file' => $rel,
            'status' => $chapter['publishStatus'] ?? 'published',
            'publishAt' => $chapter['publishAt'] ?? null,
            'version' => $chapter['version'],
            'revisionId' => isset($record['revisionId']) ? $record['revisionId'] : ($chapter['revisionId'] ?? null),
        ]);
    }

    /**
     * POST /api/admin/content/chapter-autosave
     * Body: { class, subject, chapterId, titleEnglish?, titleHindi?, fullNotesHtml?, fullNotesHtmlEn?, overview?, status? }
     * Saves an autosave snapshot. Increments the version counter and records a revision
     * entry in the chapter's revisions array (capped at 5). Returns the revisionId.
     * The autosave is distinguishable by the changeSummary 'autosave'.
     */
    public function chapterAutosave(): never
    {
        $actor = RoleMiddleware::requireCan('chapters.save_notes');
        SessionService::verifyCsrfForMutation();
        $body = Http::jsonBody();

        $class = trim((string) ($body['class'] ?? 'class12'));
        $subject = trim((string) ($body['subject'] ?? 'physics'));
        $chapterId = max(1, (int) ($body['chapterId'] ?? 1));

        $rel = $this->notes->chapterRelativePath($class, $subject, $chapterId);
        if ($rel === null) {
            Http::error('Unknown chapter mapping.', 404);
        }

        $chapter = $this->notes->readSafeJson($rel) ?? ['id' => $chapterId, 'mcqs' => []];
        $chapterBefore = $chapter;

        if (isset($body['titleEnglish']) && is_string($body['titleEnglish'])) {
            $chapter['titleEnglish'] = trim($body['titleEnglish']);
        }
        if (isset($body['titleHindi']) && is_string($body['titleHindi'])) {
            $chapter['titleHindi'] = trim($body['titleHindi']);
        }
        if (isset($body['overview']) && is_string($body['overview'])) {
            $chapter['overview'] = trim($body['overview']);
        }
        if (isset($body['fullNotesHtml']) && is_string($body['fullNotesHtml'])) {
            $chapter['fullNotesHtml'] = HtmlSanitizer::sanitize($body['fullNotesHtml']);
        }
        if (isset($body['fullNotesHtmlEn']) && is_string($body['fullNotesHtmlEn'])) {
            $chapter['fullNotesHtmlEn'] = HtmlSanitizer::sanitize($body['fullNotesHtmlEn']);
        }
        $chapter['updatedAt'] = gmdate('Y-m-d\TH:i:s\Z');
        $chapter['editedBy'] = (int) ($actor['id'] ?? 0);

        // For autosave, we still increment version and create a revision entry
        $existingVersion = isset($chapter['version']) && is_numeric($chapter['version'])
            ? (int) $chapter['version']
            : 0;
        $chapter['version'] = max(1, $existingVersion + 1);
        $chapter['revisionId'] = Http::uuidV4();

        // Record a revision for autosave (changeSummary marks it as autosave)
        try {
            $record = Revisions::recordRevision($rel, $chapterBefore ?? $this->notes->readSafeJson($rel) ?? [], $chapter, (string) ($actor['id'] ?? '0'), 'autosave');
            // Merge the returned chapter data
            if (isset($record['chapter']) && is_array($record['chapter'])) {
                $chapter = array_merge($chapter, $record['chapter']);
            }
        } catch (\Exception $e) {
            // Recording failure should not block the save
            \App\Support\RequestLogger::log([], true, 'cms.chapterAutosave.revision: ' . $e->getMessage());
        }

        if (!$this->notes->writeSafeJson($rel, $chapter)) {
            Http::error('Unable to save chapter JSON.', 500);
        }

        AuditLogger::record($actor, 'cms.chapter_autosave', 'chapter', $rel, [
            'status' => $chapter['publishStatus'] ?? 'published',
            'version' => $chapter['version'],
            'revisionId' => isset($record['revisionId']) ? $record['revisionId'] : ($chapter['revisionId'] ?? null),
        ]);

        Http::json([
            'ok' => true,
            'file' => $rel,
            'status' => $chapter['publishStatus'] ?? 'published',
            'publishAt' => $chapter['publishAt'] ?? null,
            'version' => $chapter['version'],
            'revisionId' => isset($record['revisionId']) ? $record['revisionId'] : ($chapter['revisionId'] ?? null),
        ]);
    }

    /**
     * GET /api/admin/content/chapter-revisions
     * Query: ?class=class12&subject=physics&chapterId=1
     * Returns the list of revisions for a chapter.
     * Gated via chapters.view_full capability.
     */
    public function chapterRevisions(): never
    {
        RoleMiddleware::requireCan('chapters.view_full');
        $class = trim((string) ($_GET['class'] ?? 'class12'));
        $subject = trim((string) ($_GET['subject'] ?? 'physics'));
        $chapterId = max(1, (int) ($_GET['chapterId'] ?? 1));

        $rel = $this->notes->chapterRelativePath($class, $subject, $chapterId);
        if ($rel === null) {
            Http::error('Unknown chapter mapping.', 404);
        }

        $revisions = Revisions::getRevisions($rel);

        Http::json([
            'ok' => true,
            'file' => $rel,
            'chapterId' => $chapterId,
            'revisions' => $revisions,
        ]);
    }

    /**
     * POST /api/admin/content/chapter-restore
     * Body: { chapterId, revisionId, class?, subject? }
     * Restores a chapter from a previous revision.
     * Gated via chapters.save_notes capability.
     */
    public function chapterRestore(): never
    {
        $actor = RoleMiddleware::requireCan('chapters.save_notes');
        SessionService::verifyCsrfForMutation();
        $body = Http::jsonBody();

        $chapterId = max(1, (int) ($body['chapterId'] ?? 1));
        $revisionId = trim((string) ($body['revisionId'] ?? ''));

        if ($revisionId === '') {
            Http::error('revisionId is required.', 422);
        }

        $class = trim((string) ($body['class'] ?? 'class12'));
        $subject = trim((string) ($body['subject'] ?? 'physics'));

        $rel = $this->notes->chapterRelativePath($class, $subject, $chapterId);
        if ($rel === null) {
            Http::error('Unknown chapter mapping.', 404);
        }

        // Restore the chapter from the specified revision
        $restored = Revisions::restoreFromRevision($rel, $revisionId);
        if ($restored === null) {
            Http::error('Revision not found.', 404);
        }

        // Record the restore in the audit log
        AuditLogger::record($actor, 'cms.chapter_restore', 'chapter', $rel, [
            'fromRevisionId' => $revisionId,
            'toStatus' => $restored['publishStatus'] ?? 'published',
        ]);

        // Write the restored chapter back to disk
        if (!$this->notes->writeSafeJson($rel, $restored['chapter'])) {
            Http::error('Failed to restore chapter from revision.', 500);
        }

        Http::json([
            'ok' => true,
            'file' => $rel,
            'status' => $restored['publishStatus'] ?? 'published',
            'publishAt' => $restored['chapter']['publishAt'] ?? null,
            'version' => $restored['chapter']['version'],
            'revisionId' => $restored['revisionId'],
        ]);
    }

    /**
     * POST /api/admin/content/chapter-review
     * Body: { class, subject, chapterId, action, ... }
     * Actions:
     *   assign_reviewer  { reviewerId, reviewerName }  — gate chapters.review_assign
     *   add_comment      { comment, reviewerId }        — gate chapters.review_approve
     *   transition       { status, comment?, changeSummary? }  — gate via ContentStatus requiredAction
     *   schedule_publish { publishAt }                  — gate chapters.schedule_publish
     *   unpublish        { status: 'draft'|'archived' } — gate chapters.unpublish
     * Records a revision snapshot + audit entry on every state-changing action.
     */
    public function chapterReview(): never
    {
        $actor = RoleMiddleware::requireUser();
        $body = Http::jsonBody();

        $class = trim((string) ($body['class'] ?? 'class12'));
        $subject = trim((string) ($body['subject'] ?? 'physics'));
        $chapterId = max(1, (int) ($body['chapterId'] ?? 1));
        $action = trim((string) ($body['action'] ?? ''));

        if ($chapterId < 1) {
            Http::error('Valid chapterId is required.', 422);
        }
        if ($action === '') {
            Http::error('action is required (assign_reviewer, add_comment, transition, schedule_publish, unpublish).', 422);
        }

        $rel = $this->notes->chapterRelativePath($class, $subject, $chapterId);
        if ($rel === null) {
            Http::error('Unknown chapter mapping.', 404);
        }

        $chapter = $this->notes->readSafeJson($rel) ?? ['id' => $chapterId, 'mcqs' => []];
        $chapterBefore = $chapter;
        $fromStatus = ContentStatus::currentStatus($chapter);

        switch ($action) {
            case 'assign_reviewer':
                $actor = RoleMiddleware::requireCan('chapters.review_assign');
                $reviewerId = trim((string) ($body['reviewerId'] ?? ''));
                $reviewerName = trim((string) ($body['reviewerName'] ?? ''));
                if ($reviewerId === '' || $reviewerName === '') {
                    Http::error('reviewerId and reviewerName are required.', 422);
                }
                $chapter['reviewerId'] = $reviewerId;
                $chapter['reviewerName'] = $reviewerName;
                $chapter['reviewerAssignedAt'] = gmdate('Y-m-d\TH:i:s\Z');
                $chapter['reviewerAssignedBy'] = (int) ($actor['id'] ?? 0);
                $chapter['updatedAt'] = gmdate('Y-m-d\TH:i:s\Z');
                $chapter['editedBy'] = (int) ($actor['id'] ?? 0);
                $changeSummary = 'Reviewer assigned: ' . $reviewerName;
                break;

            case 'add_comment':
                $actor = RoleMiddleware::requireCan('chapters.review_approve');
                $comment = trim((string) ($body['comment'] ?? ''));
                $reviewerId = trim((string) ($body['reviewerId'] ?? ''));
                if ($comment === '' || $reviewerId === '') {
                    Http::error('comment and reviewerId are required.', 422);
                }
                $chapter['reviewComment'] = $comment;
                $chapter['reviewedAt'] = gmdate('Y-m-d\TH:i:s\Z');
                $chapter['reviewedBy'] = $reviewerId;
                $chapter['updatedAt'] = gmdate('Y-m-d\TH:i:s\Z');
                $chapter['editedBy'] = (int) ($actor['id'] ?? 0);
                $changeSummary = 'Review comment added';
                break;

            case 'transition':
                $requestedStatus = trim((string) ($body['status'] ?? ''));
                if ($requestedStatus === '') {
                    Http::error('status is required for transition.', 422);
                }
                $toStatus = ContentStatus::normalizeStatus($requestedStatus);
                if ($toStatus === null) {
                    Http::error('Invalid status. Allowed: ' . implode(', ', ContentStatus::STATUSES) . '.', 422);
                }
                if ($toStatus === $fromStatus) {
                    Http::json([
                        'ok' => true,
                        'file' => $rel,
                        'status' => $fromStatus,
                        'message' => 'Already in ' . $fromStatus . '.',
                    ]);
                }
                if (!ContentStatus::isValidTransition($fromStatus, $toStatus)) {
                    Http::error("Invalid status transition: {$fromStatus} -> {$toStatus}.", 422);
                }
                $requiredAction = ContentStatus::requiredAction($fromStatus, $toStatus);
                if ($requiredAction !== null && !RoleMiddleware::can($actor ?? RoleMiddleware::requireUser(), $requiredAction)) {
                    Http::error("Transition {$fromStatus} -> {$toStatus} requires the {$requiredAction} capability.", 403);
                }
                $actor = $actor ?? RoleMiddleware::requireUser();
                $chapter['publishStatus'] = $toStatus;
                $chapter['updatedAt'] = gmdate('Y-m-d\TH:i:s\Z');
                $chapter['editedBy'] = (int) ($actor['id'] ?? 0);
                if (isset($body['comment']) && is_string($body['comment']) && trim($body['comment']) !== '') {
                    $chapter['reviewComment'] = trim($body['comment']);
                    $chapter['reviewedAt'] = gmdate('Y-m-d\TH:i:s\Z');
                    $chapter['reviewedBy'] = (string) ($actor['id'] ?? '');
                }
                $changeSummary = $body['changeSummary'] ?? ('Transition: ' . $fromStatus . ' → ' . $toStatus);
                break;

            case 'schedule_publish':
                $actor = RoleMiddleware::requireCan('chapters.schedule_publish');
                $rawPublishAt = trim((string) ($body['publishAt'] ?? ''));
                if ($rawPublishAt === '') {
                    Http::error('publishAt is required for schedule_publish.', 422);
                }
                $normalizedPublishAt = ContentStatus::parsePublishAt($rawPublishAt);
                if ($normalizedPublishAt === null) {
                    Http::error('Invalid publishAt. Use ISO-8601 datetime.', 422);
                }
                if (!ContentStatus::isFuturePublishAt($normalizedPublishAt)) {
                    Http::error('Scheduled publishAt must be in the future.', 422);
                }
                $toStatus = 'scheduled';
                if (!ContentStatus::isValidTransition($fromStatus, $toStatus)) {
                    Http::error("Invalid status transition: {$fromStatus} -> {$toStatus}.", 422);
                }
                $requiredAction = ContentStatus::requiredAction($fromStatus, $toStatus);
                if ($requiredAction !== null && !RoleMiddleware::can($actor, $requiredAction)) {
                    Http::error("Transition {$fromStatus} -> {$toStatus} requires the {$requiredAction} capability.", 403);
                }
                $chapter['publishStatus'] = $toStatus;
                $chapter['publishAt'] = $normalizedPublishAt;
                $chapter['updatedAt'] = gmdate('Y-m-d\TH:i:s\Z');
                $chapter['editedBy'] = (int) ($actor['id'] ?? 0);
                $changeSummary = 'Scheduled for publish at ' . $normalizedPublishAt;
                break;

            case 'unpublish':
                $actor = RoleMiddleware::requireCan('chapters.unpublish');
                $targetStatus = trim((string) ($body['status'] ?? 'draft'));
                $toStatus = ContentStatus::normalizeStatus($targetStatus);
                if ($toStatus === null || !in_array($toStatus, ['draft', 'archived'], true)) {
                    Http::error('Unpublish target must be draft or archived.', 422);
                }
                if (!ContentStatus::isValidTransition($fromStatus, $toStatus)) {
                    Http::error("Invalid status transition: {$fromStatus} -> {$toStatus}.", 422);
                }
                $requiredAction = ContentStatus::requiredAction($fromStatus, $toStatus);
                if ($requiredAction !== null && !RoleMiddleware::can($actor, $requiredAction)) {
                    Http::error("Transition {$fromStatus} -> {$toStatus} requires the {$requiredAction} capability.", 403);
                }
                if (isset($chapter['publishAt']) && $toStatus !== 'scheduled') {
                    unset($chapter['publishAt']);
                }
                $chapter['publishStatus'] = $toStatus;
                $chapter['updatedAt'] = gmdate('Y-m-d\TH:i:s\Z');
                $chapter['editedBy'] = (int) ($actor['id'] ?? 0);
                $changeSummary = 'Unpublished to ' . $toStatus;
                break;

            default:
                Http::error('Unknown action: ' . $action . '.', 422);
        }

        // Bump version + record revision snapshot (capped at 5)
        $existingVersion = isset($chapter['version']) && is_numeric($chapter['version'])
            ? (int) $chapter['version']
            : 0;
        $chapter['version'] = max(1, $existingVersion + 1);
        $chapter['revisionId'] = Http::uuidV4();

        try {
            $record = Revisions::recordRevision($rel, $chapterBefore, $chapter, (string) ($actor['id'] ?? '0'), $changeSummary);
            if (isset($record['chapter']) && is_array($record['chapter'])) {
                $chapter = array_merge($chapter, $record['chapter']);
            }
        } catch (\Exception $e) {
            // Revision failure should not block the review action.
            \App\Support\RequestLogger::log([], true, 'cms.chapterReview.revision: ' . $e->getMessage());
        }

        // Conflict detection: re-read and reject if a newer version exists on disk
        $currentOnDisk = $this->notes->readSafeJson($rel);
        if (is_array($currentOnDisk) && isset($currentOnDisk['version']) && is_numeric($currentOnDisk['version'])
            && (int) $currentOnDisk['version'] > (int) $chapter['version']) {
            Http::json([
                'ok' => false,
                'error' => 'Conflict: the chapter has been modified by another session since it was fetched.',
                'currentVersion' => (int) $currentOnDisk['version'],
                'currentChapter' => $currentOnDisk,
            ], 409);
            exit;
        }

        if (!$this->notes->writeSafeJson($rel, $chapter)) {
            Http::error('Unable to save chapter review state.', 500);
        }

        AuditLogger::record($actor, 'content.chapter_review', 'chapter', $rel, [
            'action' => $action,
            'fromStatus' => $fromStatus,
            'toStatus' => $chapter['publishStatus'] ?? $fromStatus,
            'changeSummary' => $changeSummary,
            'version' => $chapter['version'],
        ]);

        Http::json([
            'ok' => true,
            'file' => $rel,
            'chapterId' => $chapterId,
            'fromStatus' => $fromStatus,
            'status' => $chapter['publishStatus'] ?? $fromStatus,
            'publishAt' => $chapter['publishAt'] ?? null,
            'version' => $chapter['version'],
            'revisionId' => isset($record['revisionId']) ? $record['revisionId'] : ($chapter['revisionId'] ?? null),
            'reviewerId' => $chapter['reviewerId'] ?? null,
            'reviewComment' => $chapter['reviewComment'] ?? null,
            'changeSummary' => $changeSummary,
        ]);
    }

    /**
     * POST /api/admin/content/mcqs/bulk-tag
     * Body: { class, subject, chapterId, tags: [{ mcqId, topicId, tier }] }
     * Delegates business logic to BulkActions::tagMCQsChapter().
     */
    public function bulkTagMcqs(): never
    {
        $actor = RoleMiddleware::requireCan('mcqs.bulk_tag');
        SessionService::verifyCsrfForMutation();
        $body = Http::jsonBody();

        $class = trim((string) ($body['class'] ?? 'class12'));
        $subject = trim((string) ($body['subject'] ?? 'physics'));
        $chapterId = max(1, (int) ($body['chapterId'] ?? 1));
        $tags = is_array($body['tags'] ?? null) ? array_slice($body['tags'], 0, 200) : [];

        if ($tags === []) {
            Http::error('No MCQ tags provided.', 422);
        }

        $result = BulkActions::tagMCQsChapter($class, $subject, $chapterId, $tags);

        if (! $result['ok']) {
            Http::error($result['error'] ?? 'Failed to tag MCQs.', 422);
        }

        AuditLogger::record($actor, 'cms.mcq_bulk_tag', 'chapter', $result['class'] . '/' . $result['subject'] . '/ chapter-' . $result['chapterId'], ['updatedCount' => $result['updatedCount']]);
        Http::json(['ok' => true, 'file' => $result['class'] . '/' . $result['subject'] . '/' . $result['chapterId'], 'updatedCount' => $result['updatedCount'], 'chapterId' => $result['chapterId'], 'subject' => $result['subject'], 'class' => $result['class'], 'subjectId' => $result['subjectId']]);
    }

    /**
     * POST /api/admin/content/bulk-tag-notices
     * Body: { noticeIds: [...], topicIds: [...], tier: "foundation"|"board"|"neet"|"jee" }
     */
    public function bulkTagNotices(): never
    {
        $actor = RoleMiddleware::requireCan('notice.bulk_tag');
        SessionService::verifyCsrfForMutation();
        $body = Http::jsonBody();

        $rawNoticeIds = $body['noticeIds'] ?? [];
        $noticeIds = is_array($rawNoticeIds)
            ? array_values(array_filter(array_map('trim', array_map('strval', $rawNoticeIds)), static fn (string $id): bool => $id !== ''))
            : array_values(array_filter(array_map('trim', explode(',', (string) $rawNoticeIds)), static fn (string $id): bool => $id !== ''));
        $topicIds = is_array($body['topicIds'] ?? null) ? $body['topicIds'] : [];
        $tier = trim((string) ($body['tier'] ?? ''));

        if ($noticeIds === [] || $topicIds === [] || $tier === '') {
            Http::error('noticeIds, topicIds, and tier are required.', 422);
        }

        $results = BulkActions::bulkTagNotices(implode(',', $noticeIds), $topicIds, $tier);

        if (isset($results['ok']) && $results['ok'] === false) {
            Http::error((string) ($results['error'] ?? 'Failed to bulk tag notices.'), 422);
        }

        AuditLogger::record($actor, 'cms.bulk_tag_notices', 'notice', implode(',', $noticeIds), [
            'count' => count($results),
            'successful' => count(array_filter($results, fn ($r) => is_array($r) && !empty($r['ok']))),
        ]);
        Http::json(['ok' => true, 'results' => $results]);
    }

    /**
     * POST /api/admin/content/bulk-move-media
     * Body: { filenameCommaSeparated: "file1.png,file2.jpg", targetStatus: "trash"|"published"|... }
     */
    public function bulkMoveMedia(): never
    {
        $actor = RoleMiddleware::requireCan('media.bulk_move');
        SessionService::verifyCsrfForMutation();
        $body = Http::jsonBody();

        $filenameList = trim((string) ($body['filenameCommaSeparated'] ?? ''));
        $targetStatus = trim((string) ($body['targetStatus'] ?? ''));

        if ($filenameList === '' || $targetStatus === '') {
            Http::error('filenameCommaSeparated and targetStatus are required.', 422);
        }

        $results = BulkActions::bulkMoveMedia($filenameList, $targetStatus);

        AuditLogger::record($actor, 'cms.bulk_move_media', 'media', $filenameList, [
            'count' => count($results),
            'successful' => count(array_filter($results, fn ($r) => $r['ok'])),
        ]);
        Http::json(['ok' => true, 'results' => $results]);
    }

    /**
     * POST /api/admin/content/bulk-update-chapters
     * Body: { class: "class10", subject: "physics", chapterIds: [1,2,3], updates: { "1": { titleEnglish: "...", status: "draft" }, ... } }
     */
    public function bulkUpdateChapters(): never
    {
        $actor = RoleMiddleware::requireCan('chapters.bulk_update');
        SessionService::verifyCsrfForMutation();
        $body = Http::jsonBody();

        $class = trim((string) ($body['class'] ?? 'class12'));
        $subject = trim((string) ($body['subject'] ?? 'physics'));
        $chapterIds = is_array($body['chapterIds'] ?? null) ? array_map('intval', $body['chapterIds']) : [];
        $updates = is_array($body['updates'] ?? null) ? $body['updates'] : [];

        if ($class === '' || $subject === '' || $chapterIds === []) {
            Http::error('class, subject, and chapterIds are required.', 422);
        }

        $results = BulkActions::bulkUpdateChapters($class, $subject, $chapterIds, $updates);

        AuditLogger::record($actor, 'cms.bulk_update_chapters', 'chapter', implode(',', array_map('strval', $chapterIds)), [
            'count' => count($results),
            'successful' => count(array_filter($results, fn ($r) => $r['ok'])),
        ]);
        Http::json(['ok' => true, 'results' => $results]);
    }

    /**
     * POST /api/admin/content/bulk-delete-chapters
     * Body: { chapterIds: [1,2,3] }
     * Soft-deletes chapters: sets publishStatus=trash, adds trash timestamp.
     */
    public function bulkDeleteChapters(): never
    {
        $actor = RoleMiddleware::requireCan('chapters.bulk_delete');
        SessionService::verifyCsrfForMutation();
        $body = Http::jsonBody();

        $chapterIds = is_array($body['chapterIds'] ?? null) ? array_map('intval', $body['chapterIds']) : [];

        if ($chapterIds === []) {
            Http::error('chapterIds are required.', 422);
        }

        // Default class+subject to class12/physics if not specified in body
        $class = trim((string) ($body['class'] ?? 'class12'));
        $subject = trim((string) ($body['subject'] ?? 'physics'));

        $results = BulkActions::bulkDeleteChapters($chapterIds, $class, $subject);

        AuditLogger::record($actor, 'cms.bulk_delete_chapters', 'chapter', implode(',', array_map('strval', $chapterIds)), [
            'count' => count($results),
            'successful' => count(array_filter($results, fn ($r) => $r['ok'])),
        ]);
        Http::json(['ok' => true, 'results' => $results]);
    }

    /**
     * GET /api/admin/content/taxonomy?class=class12&subject=physics
     */
    public function getTaxonomy(): never
    {
        RoleMiddleware::requireCan('chapters.view_full');
        $class = trim((string) ($_GET['class'] ?? ''));
        $subject = trim((string) ($_GET['subject'] ?? 'physics'));
        $payload = $this->notes->taxonomyFor($class, $subject);
        $topics = $payload['chapters'] ?? null;
        if (!is_array($topics) && !$topics instanceof \stdClass) {
            $all = $this->notes->topicTaxonomy();
            $fallbackKey = strtolower($subject);
            $topics = $all[$fallbackKey] ?? new \stdClass();
        }
        Http::json([
            'ok' => true,
            'class' => $payload['class'] ?? ($class !== '' ? $class : 'class12'),
            'subject' => $payload['subjectId'] ?? strtolower($subject),
            'chaptersMeta' => $payload['chaptersMeta'] ?? [],
            'topics' => $topics,
        ]);
    }

    /**
     * POST /api/admin/content/taxonomy  { subject, topics: { ... } }
     */
    public function saveTaxonomy(): never
    {
        $actor = RoleMiddleware::requireCan('chapters.save_taxonomy');
        SessionService::verifyCsrfForMutation();
        $body = Http::jsonBody();
        $subject = strtolower(preg_replace('/[^a-z0-9]/', '', (string) ($body['subject'] ?? '')) ?? '');
        if ($subject === '' || !is_array($body['topics'] ?? null)) {
            Http::error('Valid subject and topics object required.', 422);
        }
        $all = $this->notes->topicTaxonomy();
        $all[$subject] = $body['topics'];
        if (!$this->notes->writeSafeJson('topic_taxonomy.json', $all)) {
            Http::error('Failed to save topic_taxonomy.json.', 500);
        }
        AuditLogger::record($actor, 'cms.taxonomy_update', 'taxonomy', $subject, []);
        Http::json(['ok' => true, 'subject' => $subject]);
    }

    /**
     * GET /api/admin/media/list
     * Query: ?type=image|video  &  ?search=substring
     */
    public function listMedia(): never
    {
        RoleMiddleware::requireCan('media.list');
        $uploadDir = $this->uploadDir();
        $type = $_GET['type'] ?? null;
        $search = $_GET['search'] ?? null;
        $files = Media::listMedia($uploadDir, $type, $search);
        // Normalise keys to match previous UI expectations
        $normalised = [];
        foreach ($files as $f) {
            $normalised[] = [
                'name' => $f['filename'],
                'url' => '/uploads/' . rawurlencode($f['filename']),
                'sizeBytes' => $f['size'],
                'modifiedAt' => $f['uploadedAt'],
            ];
        }
        $rawEbooks = $this->notes->readSafeJson('official_ebooks.json');
        $rawSubjects = is_array($rawEbooks['subjects'] ?? null) ? $rawEbooks['subjects'] : [];
        $ebookSubjectFilter = strtolower(preg_replace('/[^a-z0-9]/', '', (string) ($_GET['ebookSubject'] ?? '')) ?? '');
        $ebookSubjectsIndex = [];
        $filteredSubjects = [];
        foreach ($rawSubjects as $sid => $entry) {
            if (!is_string($sid) || !is_array($entry)) {
                continue;
            }
            $chapters = is_array($entry['chapters'] ?? null) ? $entry['chapters'] : [];
            $ebookSubjectsIndex[] = [
                'subjectId' => $sid,
                'bookTitleEn' => (string) ($entry['bookTitleEn'] ?? ucfirst($sid)),
                'bookTitleHi' => (string) ($entry['bookTitleHi'] ?? ''),
                'chapterCount' => count($chapters),
            ];
            if ($ebookSubjectFilter === '' || $ebookSubjectFilter === strtolower($sid)) {
                $filteredSubjects[$sid] = [
                    'bookTitleEn' => (string) ($entry['bookTitleEn'] ?? ucfirst($sid)),
                    'bookTitleHi' => (string) ($entry['bookTitleHi'] ?? ''),
                    'chapters' => $chapters,
                ];
            }
        }
        $ebooks = [
            'version' => (string) ($rawEbooks['version'] ?? '2027.1'),
            'subjects' => $filteredSubjects,
            'subjectIndex' => $ebookSubjectsIndex,
        ];
        Http::json(['ok' => true, 'files' => $normalised, 'ebooks' => $ebooks]);
    }

    /**
     * POST /api/admin/media/upload (multipart/form-data field `media`; up to 5 files).
     * Each file is validated, stored under UPLOAD_DIR, and a thumbnail (128×128)
     * is generated when GD is available.  Returns JSON with uploaded file infos and
     * a `thumb` flag per file.
     */
    public function uploadMedia(): never
    {
        $actor = RoleMiddleware::requireCan('media.upload');
        SessionService::verifyCsrfForMutation();
        // Upload-specific abuse limit: per-IP sliding-window rate limit.
        RateLimitMiddleware::check('media_upload', 20, 3600);

        $uploadDir = $this->uploadDir();
        $files = Media::uploadFiles($_FILES['media'] ?? [], $uploadDir);

        // Generate thumbnails for each uploaded file (GD-based, 128×128)
        $responseFiles = [];
        foreach ($files as $fileInfo) {
            $origPath = $uploadDir . DIRECTORY_SEPARATOR . $fileInfo['filename'];
            $thumbFilename = pathinfo($fileInfo['filename'], PATHINFO_FILENAME) . '_thumb.' . pathinfo($fileInfo['filename'], PATHINFO_EXTENSION);
            $thumbPath = $uploadDir . DIRECTORY_SEPARATOR . $thumbFilename;
            $thumbOk = Media::makeThumbnail($origPath, $thumbPath);
            $responseFiles[] = [
                'name' => $fileInfo['filename'],
                'url' => '/uploads/' . rawurlencode($fileInfo['filename']),
                'sizeBytes' => $fileInfo['size'],
                'mime' => $fileInfo['mime'],
                'thumb' => $thumbOk, // false if GD unavailable or on error
            ];
        }

        AuditLogger::record($actor, 'media.upload', 'media', implode(',', array_column($responseFiles, 'name')), [
            'count' => count($responseFiles),
        ]);
        Http::json([
            'ok' => true,
            'files' => $responseFiles,
        ], 201);
    }

    /**
     * POST /api/admin/media/ebook
     * Adds or updates an entry inside `official_ebooks.json`.
     */
    public function saveEbook(): never
    {
        $actor = RoleMiddleware::requireCan('media.save_ebook');
        SessionService::verifyCsrfForMutation();
        $body = Http::jsonBody();

        $subjectId = strtolower(preg_replace('/[^a-z0-9]/', '', (string) ($body['subjectId'] ?? '')) ?? '');
        $chNum = max(1, (int) ($body['ch'] ?? 1));
        $titleEn = substr(trim((string) ($body['titleEn'] ?? '')), 0, 200);
        $rawTitleHi = trim((string) ($body['titleHi'] ?? ''));
        $titleHi = substr($rawTitleHi !== '' ? $rawTitleHi : $titleEn, 0, 200);
        $urlEn = \App\Support\UrlValidator::http((string) ($body['urlEn'] ?? ''));
        $urlHi = \App\Support\UrlValidator::http((string) ($body['urlHi'] ?? ''));

        if ($subjectId === '' || $titleEn === '') {
            Http::error('subjectId and titleEn are required.', 422);
        }

        $ebooks = $this->notes->readSafeJson('official_ebooks.json') ?? ['version' => '2027.1', 'subjects' => []];
        if (!isset($ebooks['subjects'][$subjectId]) || !is_array($ebooks['subjects'][$subjectId])) {
            $ebooks['subjects'][$subjectId] = [
                'bookTitleEn' => ucfirst($subjectId) . ' Textbook',
                'bookTitleHi' => ucfirst($subjectId),
                'chapters' => [],
            ];
        }

        $chapters = &$ebooks['subjects'][$subjectId]['chapters'];
        $entry = [
            'ch' => $chNum,
            'titleHi' => $titleHi,
            'titleEn' => $titleEn,
            'bsebRationalized' => true,
            'urlHi' => $urlHi,
            'urlEn' => $urlEn,
        ];
        $replaced = false;
        foreach ($chapters as &$existing) {
            if (is_array($existing) && (int) ($existing['ch'] ?? 0) === $chNum) {
                $existing = $entry;
                $replaced = true;
                break;
            }
        }
        unset($existing);
        if (!$replaced) {
            $chapters[] = $entry;
        }
        usort($chapters, static fn (mixed $a, mixed $b): int => ((int) ($a['ch'] ?? 0)) <=> ((int) ($b['ch'] ?? 0)));
        unset($chapters);

        if (!$this->notes->writeSafeJson('official_ebooks.json', $ebooks)) {
            Http::error('Failed to update official_ebooks.json.', 500);
        }

        AuditLogger::record($actor, 'media.ebook_save', 'ebook', "{$subjectId}:{$chNum}", ['titleEn' => $titleEn]);
        Http::json(['ok' => true, 'entry' => $entry]);
    }

    private function uploadDir(): string
    {
        return Env::baseDir() . '/public/uploads';
    }
}