<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Support\Http;
use App\Support\NotesRepository;

/**
 * Official exam feeds, notices, NCERT ebooks, and model paper / exam bank packs
 * with ETag + gzip conditional caching.
 */
final class FeedsController
{
    public function __construct(
        private readonly NotesRepository $notes = new NotesRepository()
    ) {
    }

    /**
     * GET /api/feeds/official[?type=notices|jee|neet|ebooks]
     */
    public function official(): never
    {
        $type = strtolower(trim((string) ($_GET['type'] ?? 'all')));

        $files = [
            'notices' => 'bseb_2027_notices.json',
            'jee' => 'jee_official_feed.json',
            'neet' => 'neet_official_feed.json',
            'ebooks' => 'official_ebooks.json',
        ];

        if ($type !== 'all' && isset($files[$type])) {
            $data = $this->notes->readSafeJson($files[$type]);
            if ($data === null) {
                Http::error("Feed file {$files[$type]} not found in NOTES_DATA_DIR.", 404);
            }
            Http::cachedJson(['ok' => true, 'type' => $type, 'data' => $data], 1800);
        }

        $bundle = [];
        foreach ($files as $key => $file) {
            $bundle[$key] = $this->notes->readSafeJson($file) ?? [];
        }

        Http::cachedJson(['ok' => true, 'feeds' => $bundle], 1800);
    }

    /**
     * GET /api/papers/list[?subject=...&year=...]
     */
    public function listPapers(): never
    {
        $subjectFilter = strtolower(trim((string) ($_GET['subject'] ?? '')));
        $yearFilter = (int) ($_GET['year'] ?? 0);

        $index = $this->notes->readSafeJson('model_papers/index.json') ?? [];
        if ($subjectFilter !== '' || $yearFilter > 0) {
            $index = array_values(array_filter(
                $index,
                static function (mixed $item) use ($subjectFilter, $yearFilter): bool {
                    if (!is_array($item)) {
                        return false;
                    }
                    if ($subjectFilter !== '' && stripos((string) ($item['subjectId'] ?? ''), $subjectFilter) === false) {
                        return false;
                    }
                    if ($yearFilter > 0 && (int) ($item['year'] ?? 0) !== $yearFilter) {
                        return false;
                    }
                    return true;
                }
            ));
        }

        $neetJeePacks = $this->notes->listJsonPackIds('neet_jee_bank');

        Http::cachedJson([
            'ok' => true,
            'count' => count($index),
            'papers' => $index,
            'neetJeeBank' => $neetJeePacks,
        ], 1800);
    }

    /**
     * GET /api/papers/get?id=...
     */
    public function getPaper(): never
    {
        $rawId = trim((string) ($_GET['id'] ?? ''));
        if ($rawId === '' || preg_match('/^[A-Za-z0-9_\-]{2,120}$/', $rawId) !== 1) {
            Http::error('Invalid paper id.', 422);
        }

        // First look up full pack JSON inside model_papers/ or neet_jee_bank/
        $fullPaper = $this->notes->readSafeJson("model_papers/{$rawId}.json");
        $source = 'model_papers';
        if ($fullPaper === null) {
            $fullPaper = $this->notes->readSafeJson("neet_jee_bank/{$rawId}.json");
            $source = 'neet_jee_bank';
        }

        // Always match metadata from model_papers/index.json
        $meta = null;
        $index = $this->notes->readSafeJson('model_papers/index.json') ?? [];
        foreach ($index as $row) {
            if (is_array($row) && ($row['id'] ?? '') === $rawId) {
                $meta = $row;
                break;
            }
        }

        if ($fullPaper === null && $meta === null) {
            Http::error('Model paper or bank pack not found.', 404);
        }

        Http::cachedJson([
            'ok' => true,
            'id' => $rawId,
            'source' => $fullPaper !== null ? $source : 'index_meta',
            'hasFullQuestions' => $fullPaper !== null,
            'meta' => $meta,
            'paper' => $fullPaper,
        ], 1800);
    }

    /**
     * GET /api/papers/competitive — Competitive exam PYQ sets (NEET/JEE/NTSE/Olympiad).
     */
    public function competitivePyq(): never
    {
        $data = $this->notes->readSafeJson('competitive_pyq_sets.json');
        if ($data === null) {
            Http::error('Competitive PYQ pack not found.', 404);
        }
        Http::cachedJson(['ok' => true, 'pack' => $data], 3600);
    }

    /**
     * GET /api/papers/jnvst — JNVST (Jawahar Navodaya Vidyalaya) PYQ sets.
     */
    public function jnvstPyq(): never
    {
        $data = $this->notes->readSafeJson('jnvst_pyq_sets.json');
        if ($data === null) {
            Http::error('JNVST PYQ pack not found.', 404);
        }
        Http::cachedJson(['ok' => true, 'pack' => $data], 3600);
    }

    /**
     * GET /api/papers/under10 — Under-10 / Foundation PYQ sets.
     */
    public function under10Pyq(): never
    {
        $data = $this->notes->readSafeJson('under10_pyq_sets.json');
        if ($data === null) {
            Http::error('Under-10 PYQ pack not found.', 404);
        }
        Http::cachedJson(['ok' => true, 'pack' => $data], 3600);
    }

    /**
     * GET /api/papers/exam-track — Exam track packs (board & competitive).
     */
    public function examTrackPacks(): never
    {
        $data = $this->notes->readSafeJson('exam_track_packs.json');
        if ($data === null) {
            Http::error('Exam track pack not found.', 404);
        }
        Http::cachedJson(['ok' => true, 'pack' => $data], 3600);
    }

    /**
     * GET /api/feeds/exam-calendar — Upcoming exam calendar (BSEB, NEET, JEE, CBSE, JNVST).
     */
    public function examCalendar(): never
    {
        $data = $this->notes->readSafeJson('exam_calendar.json');
        if ($data === null) {
            Http::error('Exam calendar not found.', 404);
        }
        $today = new DateTime('today');
        foreach ($data['exams'] as &$exam) {
            $d = new DateTime((string) $exam['date']);
            $exam['daysFromNow'] = (int) $today->diff($d)->format('%R%a');
        }
        unset($exam);
        Http::cachedJson(['ok' => true, 'calendar' => $data], 3600);
    }

    /**
     * GET /api/feeds/syllabus-scope — Syllabus scope per subject with chapter coverage.
     */
    public function syllabusScope(): never
    {
        $data = $this->notes->readSafeJson('syllabus_scope.json');
        if ($data === null) {
            Http::error('Syllabus scope not found.', 404);
        }
        Http::cachedJson(['ok' => true, 'syllabus' => $data], 3600);
    }
}
