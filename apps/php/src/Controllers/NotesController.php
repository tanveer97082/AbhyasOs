<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Support\Catalog;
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
        $canonical = $this->canonicalClassAlias($classFilter);
        // Unrecognized class filter keeps previous default behaviour (all subjects).
        if (!Catalog::isValid($canonical)) {
            return true;
        }
        return in_array($id, Catalog::subjectIds($canonical), true);
    }

    private function canonicalClassAlias(string $classFilter): string
    {
        return match ($classFilter) {
            '12', 'bseb12' => 'class12',
            '12cbse', 'cbse12' => 'class12cbse',
            '11', 'bseb11' => 'class11',
            '11cbse', 'cbse11' => 'class11cbse',
            'neetjee' => 'neet_jee',
            '6', '7', '8', '9', '10' => 'class' . $classFilter,
            default => $classFilter,
        };
    }
}
