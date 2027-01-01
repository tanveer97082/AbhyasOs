<?php
declare(strict_types=1);

namespace App\Support;

use App\Support\Http;
use App\Support\NotesRepository;

final class Revisions
{
    /**
     * Record a revision of the chapter state.
     *
     * Stores a revision entry at the end of a `revisions` array inside the chapter JSON
     * (capped at 5 total revisions). Each entry includes a snapshot of the chapter content
     * at the time of saving, along with version transition metadata.
     *
     * @return array{revisionId: string, savedAt: string, by: string, versionFrom: int, versionTo: int, changeSummary: string, chapterId: int, chapterTitle: string, chapter: array}
     */
    public static function recordRevision(string $chapterRelativePath, array $chapterBefore, array $chapterAfter, string $actorId, string $changeSummary = ''): array
    {
        // Get current revisions from the chapter JSON
        $currentRevisions = self::getRevisions($chapterRelativePath);

        // Compute versionFrom (version before this save) and versionTo (version after this save)
        $versionFrom = isset($chapterBefore['version']) && is_numeric($chapterBefore['version'])
            ? (int) $chapterBefore['version']
            : 0;
        $versionTo = isset($chapterAfter['version']) && is_numeric($chapterAfter['version'])
            ? (int) $chapterAfter['version']
            : 0;

        // Generate a unique revision ID
        $revisionId = Http::uuidV4();

        // Build the revision entry with a chapter content snapshot for restore capability
        $newRevision = [
            'revisionId' => $revisionId,
            'savedAt' => gmdate('Y-m-d\TH:i:s\Z'),
            'by' => $actorId,
            'versionFrom' => $versionFrom,
            'versionTo' => $versionTo,
            'changeSummary' => $changeSummary,
            'chapterId' => isset($chapterAfter['chapterId']) ? (int) $chapterAfter['chapterId'] : 0,
            'chapterTitle' => isset($chapterAfter['titleEnglish']) ? $chapterAfter['titleEnglish'] : '',
            // Store a snapshot of the chapter content at this revision for restore capability
            'chapterContent' => $chapterAfter,
        ];

        // Add the new revision to the front (most recent first), cap at 5
        $revisions = array_merge([$newRevision], $currentRevisions);
        if (count($revisions) > 5) {
            $revisions = array_slice($revisions, 0, 5);
        }

        // Create a copy of the after chapter data with the revisions array added
        $chapterWithRevisions = array_merge($chapterAfter, ['revisions' => $revisions]);

        // Write the chapter JSON back to disk with the revisions array
        $repo = new NotesRepository();
        if (!$repo->writeSafeJson($chapterRelativePath, $chapterWithRevisions)) {
            throw new \RuntimeException('Failed to write chapter revision to disk.');
        }

        // Return the revision record alongside the updated chapter content
        return [
            'revisionId' => $revisionId,
            'savedAt' => $newRevision['savedAt'],
            'by' => $actorId,
            'versionFrom' => $versionFrom,
            'versionTo' => $versionTo,
            'changeSummary' => $changeSummary,
            'chapterId' => $newRevision['chapterId'],
            'chapterTitle' => $newRevision['chapterTitle'],
            'chapter' => $chapterWithRevisions,
        ];
    }

    /**
     * Read the `revisions` array from the chapter JSON.
     *
     * @return array{revisionId: string, savedAt: string, by: string, versionFrom: int, versionTo: int, changeSummary: string, chapterId: int, chapterTitle: string, chapterContent: array}[]
     */
    public static function getRevisions(string $chapterRelativePath): array
    {
        $repo = new NotesRepository();
        $chapter = $repo->readSafeJson($chapterRelativePath);
        if (is_array($chapter) && isset($chapter['revisions']) && is_array($chapter['revisions'])) {
            return array_values($chapter['revisions']);
        }
        return [];
    }

    /**
     * Restore a chapter from a previous revision.
     *
     * Finds the revision with the given revisionId in the chapter's revisions array,
     * and returns the chapter content from that revision.
     *
     * @return array{revisionId: string, savedAt: string, by: string, versionFrom: int, versionTo: int, changeSummary: string, chapterId: int, chapterTitle: string, chapter: array}|null
     */
    public static function restoreFromRevision(string $chapterRelativePath, string $revisionId): ?array
    {
        $revisions = self::getRevisions($chapterRelativePath);

        // Find the revision with the given revisionId
        foreach ($revisions as $revision) {
            if ($revision['revisionId'] === $revisionId) {
                // Return the chapter content snapshot from that revision
                $chapterContent = $revision['chapterContent'] ?? null;
                if (is_array($chapterContent)) {
                    // Return a minimal useful chapter structure with key fields
                    return [
                        'revisionId' => $revision['revisionId'],
                        'savedAt' => $revision['savedAt'],
                        'by' => $revision['by'],
                        'versionFrom' => $revision['versionFrom'],
                        'versionTo' => $revision['versionTo'],
                        'changeSummary' => $revision['changeSummary'],
                        'chapterId' => $revision['chapterId'],
                        'chapterTitle' => $revision['chapterTitle'],
                        // Return the chapter content as it was at that revision
                        'chapter' => $chapterContent,
                    ];
                }
                return null;
            }
        }

        return null;
    }

    /**
     * Check for conflict when attempting to restore or save a chapter.
     *
     * Reads the current chapter version from disk and compares it with the provided
     * revisionId. If the chapter's current version on disk is newer than the revision's
     * version, returns conflict information indicating the client must re-fetch and merge.
     *
     * @return array{'hasConflict': bool, 'currentVersion': int, 'currentChapter': array}|null
     *               Returns null if the revisionId is not found or chapter has no version.
     */
    public static function checkConflict(string $chapterRelativePath, string $revisionIdProvided): ?array
    {
        // Read the current chapter version from disk
        $repo = new NotesRepository();
        $chapter = $repo->readSafeJson($chapterRelativePath);

        if ($chapter === null) {
            return null;
        }

        $currentVersion = isset($chapter['version']) && is_numeric($chapter['version'])
            ? (int) $chapter['version']
            : 0;

        // Get the revisions to find the one with the provided revisionId
        $revisions = self::getRevisions($chapterRelativePath);

        $targetRevision = null;
        foreach ($revisions as $revision) {
            if ($revision['revisionId'] === (string) $revisionIdProvided) {
                $targetRevision = $revision;
                break;
            }
        }

        if ($targetRevision === null) {
            // Revision not found - cannot compare versions
            return null;
        }

        $revisionVersionFrom = isset($targetRevision['versionFrom']) && is_numeric($targetRevision['versionFrom'])
            ? (int) $targetRevision['versionFrom']
            : 0;

        // If the chapter's current version on disk is newer than the revision's versionFrom,
        // the chapter has been modified since that revision was saved -> conflict
        if ($currentVersion > $revisionVersionFrom) {
            return [
                'hasConflict' => true,
                'currentVersion' => $currentVersion,
                'currentChapter' => $chapter,
            ];
        }

        return [ 'hasConflict' => false ];
    }
}