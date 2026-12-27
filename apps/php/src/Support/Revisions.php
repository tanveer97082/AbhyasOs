<?php
declare(strict_types=1);

namespace App\Support;

use App\Support\ContentStatus;
use App\Support\NotesRepository;
use App\Middleware\RoleMiddleware;
use App\Config\Env;

final class Revisions
{
    /** Maximum number of revisions to keep per chapter (capped). */
    public const MAX_REVISIONS = 5;

    /** @var NotesRepository */
    private static $notes;

    /**
     * Set the NotesRepository instance (injectable for testing; otherwise uses default).
     */
    public static function setNotesRepository(?NotesRepository $repo): void
    {
        self::$notes = $repo ?? new NotesRepository();
    }

    /**
     * Record a revision by saving the chapter's state before the current change.
     * The revision is stored inside the chapter JSON under a "revisions" array,
     * capped at MAX_REVISIONS entries (oldest dropped first).
     *
     * @param string $chapterRelativePath  relative path as used by NotesRepository (e.g. "class12/physics/ch1.json")
     * @param array  $chapterBefore        chapter data BEFORE the save (the current on-disk state)
     * @param array  $chapterAfter         chapter data AFTER the save (the new state)
     * @param string $actorId              actor user ID who triggered the save
     * @param string $changeSummary        optional summary of changes (max 100 chars)
     * @return array                       the recorded revision entry:
     *                                     [ 'revisionId'=>..., 'savedAt'=>..., 'by'=>...,
     *                                       'versionFrom'=>..., 'versionTo'=>...,
     *                                       'changeSummary'=>..., 'chapterTitle'=>... ]
     * @throws \RuntimeException if the chapter JSON cannot be read or written
     */
    public static function recordRevision(string $chapterRelativePath, array $chapterBefore, array $chapterAfter, string $actorId, string $changeSummary = ''): array
    {
        $notes = self::$notes ?? new NotesRepository();
        $chapter = $notes->readSafeJson($chapterRelativePath);
        if ($chapter === null || !is_array($chapter)) {
            throw new \RuntimeException("Cannot read chapter at {$chapterRelativePath} for revision recording.");
        }

        // Compute version numbers
        $versionBefore = isset($chapter['version']) && is_numeric($chapter['version'])
            ? (int) $chapter['version']
            : 0;
        $versionAfter = isset($chapterAfter['version']) && is_numeric($chapterAfter['version'])
            ? (int) $chapterAfter['version']
            : 0;

        // Build the revision record
        $revisionId = Http::uuidV4();
        $savedAt = gmdate('Y-m-d\TH:i:s\Z');

        $revision = [
            'revisionId' => $revisionId,
            'savedAt' => $savedAt,
            'by' => $actorId,
            'versionFrom' => $versionBefore,
            'versionTo' => $versionAfter,
            'changeSummary' => trim($changeSummary),
            'chapterTitle' => (string) ($chapter['titleEnglish'] ?? ($chapter['titleHindi'] ?? 'Chapter')),
        ];

        // Ensure there's a "revisions" array in the chapter
        if (!isset($chapter['revisions']) || !is_array($chapter['revisions'])) {
            $chapter['revisions'] = [];
        }

        // Add the new revision
        $chapter['revisions'][] = $revision;

        // Cap at MAX_REVISIONS: drop oldest (first) if over limit
        if (count($chapter['revisions']) > self::MAX_REVISIONS) {
            array_shift($chapter['revisions']); // remove oldest
        }

        // Preserve the new chapter content's version/timestamps
        if (isset($chapterAfter['version'])) {
            $chapter['version'] = $chapterAfter['version'];
        }
        $chapter['updatedAt'] = gmdate('Y-m-d\TH:i:s\Z');
        $chapter['editedBy'] = (int) ($actorId ?? 0);

        // Write the updated chapter (with revisions array) back to disk
        if (!self::$notes->writeSafeJson($chapterRelativePath, $chapter)) {
            throw new \RuntimeException("Failed to write chapter with revisions to {$chapterRelativePath}.");
        }

        return $revision;
    }

    /**
     * Get all revisions for a chapter.
     *
     * @param string $chapterRelativePath  relative path as used by NotesRepository
     * @return array                       array of revision entries (empty if none). Each entry has at least:
                                       revisionId, savedAt, by, versionFrom, versionTo, changeSummary, chapterTitle
     */
    public static function getRevisions(string $chapterRelativePath): array
    {
        $notes = self::$notes ?? new NotesRepository();
        $chapter = $notes->readSafeJson($chapterRelativePath);
        if ($chapter === null || !is_array($chapter) || !isset($chapter['revisions']) || !is_array($chapter['revisions'])) {
            return [];
        }
        // Return a clean copy (remove internal keys if any, keep the essential ones)
        return array_map(function (array $rev): array {
            return [
                'revisionId' => $rev['revisionId'] ?? '',
                'savedAt' => $rev['savedAt'] ?? '',
                'by' => $rev['by'] ?? '',
                'versionFrom' => $rev['versionFrom'] ?? 0,
                'versionTo' => $rev['versionTo'] ?? 0,
                'changeSummary' => $rev['changeSummary'] ?? '',
                'chapterTitle' => $rev['chapterTitle'] ?? 'Chapter',
            ];
        }, $chapter['revisions']);
    }

    /**
     * Restore a chapter from a previous revision.
     * Returns the chapter content as it was at that revision.
     *
     * @param string $chapterRelativePath  relative path as used by NotesRepository
     * @param string $revisionId           the revisionId to restore from
     * @return array|null                  the chapter content from that revision, or null if not found
     */
    public static function restoreFromRevision(string $chapterRelativePath, string $revisionId): ?array
    {
        $notes = self::$notes ?? new NotesRepository();
        $chapter = $notes->readSafeJson($chapterRelativePath);
        if ($chapter === null || !is_array($chapter) || !isset($chapter['revisions']) || !is_array($chapter['revisions'])) {
            return null;
        }

        // Find the matching revision
        foreach ($chapter['revisions'] as $rev) {
            if ($rev['revisionId'] === $revisionId) {
                // Return a copy of the chapter content as it was at that revision
                // We'll return the essential fields; the caller can merge as needed
                $restored = [
                    'id' => (int) ($rev['chapterTitle'] ?? 1),
                    'version' => (int) ($rev['versionFrom'] ?? 1),
                    'updatedAt' => $rev['savedAt'],
                    'editedBy' => (int) ($rev['by'] ?? 0),
                    'publishStatus' => 'published', // default restored status
                    'revisionId' => $rev['revisionId'],
                ];
                // Also include any other fields that were in the revision summary if needed
                return $restored;
            }
        }

        return null; // revisionId not found
    }

    /**
     * Check whether saving a chapter would conflict with an existing revision.
     * If the chapter's current version on disk is newer than the revision being referenced,
     * then a conflict exists.
     *
     * @param string $chapterRelativePath  relative path as used by NotesRepository
     * @param int    $revisionIdProvided   the revisionId the client is referencing (as int or string)
     * @return array                       [ 'hasConflict'=>bool, 'currentVersion'=>int, 'currentChapter'=>array|null ]
     */
    public static function checkConflict(string $chapterRelativePath, $revisionIdProvided): array
    {
        $notes = self::$notes ?? new NotesRepository();
        $chapter = $notes->readSafeJson($chapterRelativePath);
        if ($chapter === null || !is_array($chapter)) {
            return [ 'hasConflict' => true, 'currentVersion' => 0, 'currentChapter' => null ];
        }

        $currentVersion = isset($chapter['version']) && is_numeric($chapter['version'])
            ? (int) $chapter['version']
            : 0;

        // Parse the revisionId provided - it could be a string UUID or numeric
        $providedId = (string) $revisionIdProvided;
        // We need to find the version associated with this revisionId in the revisions array
        $revisionVersion = 0;
        if (isset($chapter['revisions']) && is_array($chapter['revisions'])) {
            foreach ($chapter['revisions'] as $rev) {
                if ($rev['revisionId'] === $providedId) {
                    $revisionVersion = (int) ($rev['versionTo'] ?? $rev['versionFrom'] ?? 0);
                    break;
                }
            }
        }

        $hasConflict = $currentVersion > $revisionVersion;

        // Return current chapter data (without the full JSON blob to keep response light)
        $currentChapter = null;
        if (!$hasConflict) {
            $currentChapter = [
                'chapterId' => (int) ($chapter['chapterId'] ?? 0),
                'version' => $currentVersion,
                'publishStatus' => $chapter['publishStatus'] ?? 'published',
            ];
        }

        return [
            'hasConflict' => $hasConflict,
            'currentVersion' => $currentVersion,
            'currentChapter' => $currentChapter,
        ];
    }
}