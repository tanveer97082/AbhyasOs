<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Support\Http;
use App\Support\NotesRepository;

/**
 * Serves subjects index, class-aware topic taxonomy, and chapter JSONs
 * with strict topicId + tier MCQ filtering and ETag/gzip caching.
 */
final class NotesController
{
    public function __construct(
        private readonly NotesRepository $notes = new NotesRepository()
    ) {
    }

    public function subjects(): never
    {
        $subjects = $this->notes->subjectsIndex();
        if ($subjects === []) {
            Http::error('subjects_index.json not found in NOTES_DATA_DIR.', 404);
        }

        $classFilter = strtolower(trim((string) ($_GET['class'] ?? '')));
        if ($classFilter !== '') {
            $subjects = array_values(array_filter(
                $subjects,
                fn (array $row): bool => $this->matchesClassFilter((string) ($row['i'] ?? ''), $classFilter)
            ));
        }

        Http::cachedJson(['ok' => true, 'count' => count($subjects), 'subjects' => $subjects], 3600);
    }

    public function taxonomy(): never
    {
        $class = trim((string) ($_GET['class'] ?? ''));
        $subject = trim((string) ($_GET['subject'] ?? ''));
        $payload = $this->notes->taxonomyFor($class, $subject);

        Http::cachedJson(['ok' => true] + $payload, 3600);
    }

    /**
     * GET /api/chapter?class=class12&subject=physics&id=1[&topicId=physics-1-t2][&tier=board]
     */
    public function chapter(): never
    {
        $class = trim((string) ($_GET['class'] ?? 'class12'));
        $subject = trim((string) ($_GET['subject'] ?? 'physics'));
        $chapterId = (int) ($_GET['id'] ?? 1);
        $topicId = trim((string) ($_GET['topicId'] ?? ''));
        $tier = strtolower(trim((string) ($_GET['tier'] ?? '')));

        if ($chapterId < 1 || $chapterId > 200) {
            Http::error('Invalid chapter id.', 422);
        }

        $chapter = $this->notes->loadChapter($class, $subject, $chapterId);
        if ($chapter === null) {
            Http::error(
                'Chapter JSON not found. Run deploy/setup-notes-data.sh to sync class-wise chapters into data/notes_data.',
                404
            );
        }

        $originalMcqs = is_array($chapter['mcqs'] ?? null) ? $chapter['mcqs'] : [];
        $topicIds = $topicId !== '' ? array_map('trim', explode(',', $topicId)) : [];
        $filteredMcqs = ($topicIds !== [] || $tier !== '')
            ? $this->notes->filterMcqs($originalMcqs, $topicIds, $tier)
            : $originalMcqs;

        // If a topic filter is requested, keep only topic-scoped MCQs (never fall back to unrelated chapter MCQs).
        $chapter['mcqs'] = $filteredMcqs;
        $chapter['mcqFilter'] = [
            'topicId' => $topicId !== '' ? $topicId : null,
            'tier' => $tier !== '' ? $tier : null,
            'matchedCount' => count($filteredMcqs),
            'totalChapterMcqs' => count($originalMcqs),
        ];

        $subjectId = $this->notes->resolveSubjectId($class, $subject);

        Http::cachedJson([
            'ok' => true,
            'class' => $class,
            'subject' => $subject,
            'subjectId' => $subjectId,
            'chapterId' => $chapterId,
            'chapter' => $chapter,
        ], 900);
    }

    private function matchesClassFilter(string $subjectId, string $classFilter): bool
    {
        $id = strtolower($subjectId);
        return match ($classFilter) {
            '12', 'class12', 'bseb12' => preg_match('/^(biology|physics|chemistry|mathematics|hindi|english|urdu|history12|economics12|politicalscience12)$/', $id) === 1,
            'neet_jee', 'neetjee' => preg_match('/^(biology|physics|chemistry|mathematics)$/', $id) === 1,
            '12cbse', 'class12cbse', 'cbse12' => str_ends_with($id, 'cb12'),
            '11', 'class11', 'bseb11' => str_ends_with($id, 'bseb11') || preg_match('/^(history11|economics11|politicalscience11)$/', $id) === 1,
            '11cbse', 'class11cbse', 'cbse11' => str_ends_with($id, 'cb11'),
            '10', 'class10' => str_ends_with($id, '10'),
            '9', 'class9' => str_ends_with($id, '9'),
            '8', 'class8' => str_ends_with($id, '8'),
            '7', 'class7' => str_ends_with($id, '7'),
            '6', 'class6' => str_ends_with($id, '6'),
            default => true,
        };
    }
}
