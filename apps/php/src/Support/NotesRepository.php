<?php
declare(strict_types=1);

namespace App\Support;

use App\Config\Env;

/**
 * Realpath-confined repository for AbhyasOS JSON datasets (`subjects_index.json`,
 * `topic_taxonomy.json`, class-wise chapter JSONs, and practice_bank MCQs).
 */
final class NotesRepository
{
    private const TIERS = ['foundation', 'board', 'neet', 'jee'];

    private string $baseDir;

    public function __construct(?string $baseDir = null)
    {
        $configured = $baseDir ?? Env::resolvePath(Env::get('NOTES_DATA_DIR', 'data/notes_data'));
        $real = realpath($configured);
        $this->baseDir = $real !== false ? $real : $configured;
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function subjectsIndex(): array
    {
        $data = $this->readJson('subjects_index.json');
        return is_array($data) ? $data : [];
    }

    /**
     * @return array<string, mixed>
     */
    public function topicTaxonomy(): array
    {
        $data = $this->readJson('topic_taxonomy.json');
        return is_array($data) ? $data : [];
    }

    /**
     * Normalizes `(class, subject)` into the exact AbhyasOS subjectId inside `subjects_index.json`.
     */
    public function resolveSubjectId(string $class, string $subject): string
    {
        $cleanSubj = strtolower(preg_replace('/[^a-z0-9\-]/i', '', $subject) ?? '');
        $cleanClass = strtolower(preg_replace('/[^a-z0-9]/i', '', $class) ?? 'class12');

        $index = $this->subjectsIndex();
        $ids = [];
        foreach ($index as $row) {
            if (isset($row['i']) && is_string($row['i'])) {
                $ids[strtolower($row['i'])] = $row['i'];
            }
        }

        // Direct match if caller already passed e.g. `physics10` or `physicscb11`
        if (isset($ids[$cleanSubj])) {
            return $ids[$cleanSubj];
        }

        $candidates = match ($cleanClass) {
            '12', 'class12', 'bseb12' => [$cleanSubj, "{$cleanSubj}12"],
            '12cbse', 'class12cbse', 'cbse12' => ["{$cleanSubj}cb12", $cleanSubj],
            '11', 'class11', 'bseb11' => ["{$cleanSubj}bseb11", "{$cleanSubj}11", "{$cleanSubj}cb11"],
            '11cbse', 'class11cbse', 'cbse11' => ["{$cleanSubj}cb11", "{$cleanSubj}11"],
            '10', 'class10' => ["{$cleanSubj}10"],
            '9', 'class9' => ["{$cleanSubj}9"],
            '8', 'class8' => ["{$cleanSubj}8"],
            '7', 'class7' => ["{$cleanSubj}7"],
            '6', 'class6' => ["{$cleanSubj}6"],
            default => [$cleanSubj],
        };

        foreach ($candidates as $cand) {
            if (isset($ids[$cand])) {
                return $ids[$cand];
            }
        }

        return $cleanSubj;
    }

    /**
     * @return array<string, mixed>|null
     */
    public function findSubjectEntry(string $subjectId): ?array
    {
        foreach ($this->subjectsIndex() as $row) {
            if (is_array($row) && isset($row['i']) && strcasecmp((string) $row['i'], $subjectId) === 0) {
                return $row;
            }
        }
        return null;
    }

    /**
     * Loads a chapter JSON strictly confined inside `NOTES_DATA_DIR`.
     *
     * @return array<string, mixed>|null
     */
    public function loadChapter(string $class, string $subject, int $chapterId): ?array
    {
        if ($chapterId < 1 || $chapterId > 200) {
            return null;
        }

        $subjectId = $this->resolveSubjectId($class, $subject);
        $entry = $this->findSubjectEntry($subjectId);
        if ($entry === null || !isset($entry['c']) || !is_array($entry['c'])) {
            return null;
        }

        $relativeFile = null;
        foreach ($entry['c'] as $ch) {
            if (is_array($ch) && (int) ($ch['i'] ?? 0) === $chapterId && isset($ch['f']) && is_string($ch['f'])) {
                $relativeFile = $ch['f'];
                break;
            }
        }

        if ($relativeFile === null) {
            return null;
        }

        $chapter = $this->readJson($relativeFile);
        return is_array($chapter) ? $chapter : null;
    }

    /**
     * Loads topic taxonomy filtered by class/subject, merging chapter `ncertTopics` if needed.
     *
     * @return array<string, mixed>
     */
    public function taxonomyFor(string $class = '', string $subject = ''): array
    {
        $all = $this->topicTaxonomy();
        if ($subject === '') {
            return [
                'class' => $class !== '' ? $class : 'all',
                'taxonomy' => $all,
            ];
        }

        $resolvedId = $this->resolveSubjectId($class !== '' ? $class : 'class12', $subject);
        $baseKey = strtolower(preg_replace('/(cb12|cb11|bseb11|10|11|12|6|7|8|9)$/i', '', $resolvedId) ?? $subject);

        $chapters = $all[$resolvedId] ?? $all[$baseKey] ?? null;

        return [
            'class' => $class !== '' ? $class : 'class12',
            'subject' => $subject,
            'subjectId' => $resolvedId,
            'chapters' => is_array($chapters) ? $chapters : new \stdClass(),
        ];
    }

    /**
     * Filters MCQs strictly by `topicId` (or `subTopicId`) and `tier` so notes never leak
     * unrelated questions from the rest of the chapter.
     *
     * @param array<int, array<string, mixed>> $mcqs
     * @param array<int, string> $topicIds
     * @return array<int, array<string, mixed>>
     */
    public function filterMcqs(array $mcqs, array $topicIds = [], string $tier = ''): array
    {
        $cleanTopics = array_values(array_filter(array_map('trim', $topicIds), static fn (string $t): bool => $t !== ''));
        $cleanTier = strtolower(trim($tier));
        $tierValid = in_array($cleanTier, self::TIERS, true);

        $filtered = [];
        foreach ($mcqs as $mcq) {
            if (!is_array($mcq)) {
                continue;
            }

            if ($cleanTopics !== []) {
                $mTopic = (string) ($mcq['topicId'] ?? '');
                $mSub = (string) ($mcq['subTopicId'] ?? '');
                $matchedTopic = false;
                foreach ($cleanTopics as $want) {
                    if ($mTopic === $want || $mSub === $want || ($mTopic !== '' && str_starts_with($mTopic, $want . '-'))) {
                        $matchedTopic = true;
                        break;
                    }
                }
                if (!$matchedTopic) {
                    continue;
                }
            }

            if ($tierValid && !$this->matchesTier($mcq, $cleanTier)) {
                continue;
            }

            $filtered[] = $mcq;
        }

        return $filtered;
    }

    /**
     * Collects MCQs for CBT quiz generation from `practice_bank/{subjectId}.json`
     * with fallback to individual chapter JSON files.
     *
     * @param array<int, int> $chapterIds
     * @param array<int, string> $topicIds
     * @return array<int, array<string, mixed>>
     */
    public function collectQuizPool(
        string $class,
        string $subject,
        array $chapterIds = [],
        array $topicIds = [],
        string $tier = ''
    ): array {
        $subjectId = $this->resolveSubjectId($class, $subject);
        $pool = [];

        $bankData = $this->readJson("practice_bank/{$subjectId}.json");
        if (is_array($bankData) && isset($bankData['mcqs']) && is_array($bankData['mcqs'])) {
            $pool = $bankData['mcqs'];
        } else {
            $targets = $chapterIds !== [] ? $chapterIds : $this->chapterIdsFor($subjectId);
            foreach ($targets as $cid) {
                $ch = $this->loadChapter($class, $subject, $cid);
                if (is_array($ch) && isset($ch['mcqs']) && is_array($ch['mcqs'])) {
                    foreach ($ch['mcqs'] as $mcq) {
                        if (is_array($mcq)) {
                            $mcq['chapterId'] = (int) ($mcq['chapterId'] ?? $cid);
                            $pool[] = $mcq;
                        }
                    }
                }
            }
        }

        if ($chapterIds !== []) {
            $idSet = array_flip(array_map('intval', $chapterIds));
            $pool = array_values(array_filter(
                $pool,
                static fn (mixed $m): bool => is_array($m) && isset($idSet[(int) ($m['chapterId'] ?? 0)])
            ));
        }

        return $this->filterMcqs($pool, $topicIds, $tier);
    }

    /**
     * @return array<int, int>
     */
    private function chapterIdsFor(string $subjectId): array
    {
        $entry = $this->findSubjectEntry($subjectId);
        if ($entry === null || !isset($entry['c']) || !is_array($entry['c'])) {
            return [];
        }
        $ids = [];
        foreach ($entry['c'] as $ch) {
            if (is_array($ch) && isset($ch['i'])) {
                $ids[] = (int) $ch['i'];
            }
        }
        return $ids;
    }

    /**
     * Maps AbhyasOS MCQ metadata (`layer`, `level`, `difficulty`, `source`) to the 4 tiers.
     *
     * @param array<string, mixed> $mcq
     */
    private function matchesTier(array $mcq, string $tier): bool
    {
        $layer = (int) ($mcq['layer'] ?? 0);
        $level = strtoupper((string) ($mcq['level'] ?? ''));
        $diff = strtolower((string) ($mcq['difficulty'] ?? ''));
        $source = strtolower((string) ($mcq['source'] ?? ''));

        return match ($tier) {
            'foundation' => $layer === 1 || $level === 'L1' || in_array($diff, ['easy', 'foundation'], true),
            'board' => $layer === 2 || $level === 'L2' || in_array($diff, ['ncert', 'vvi', 'medium'], true)
                || in_array($source, ['ncert', 'board', 'vvi'], true),
            'neet' => $layer === 3 || $level === 'L3' || in_array($diff, ['neet', 'vvi'], true)
                || in_array($source, ['neet', 'pyq', 'vvi'], true),
            'jee' => $layer === 4 || $level === 'L4' || in_array($diff, ['hard', 'jee'], true)
                || in_array($source, ['jee', 'advanced'], true),
            default => true,
        };
    }

    /**
     * Public safe JSON reader strictly confined inside `NOTES_DATA_DIR`.
     *
     * @return array<mixed>|null
     */
    public function readSafeJson(string $relativePath): ?array
    {
        return $this->readJson($relativePath);
    }

    /**
     * Resolves the relative JSON file path for a chapter from `subjects_index.json`.
     */
    public function chapterRelativePath(string $class, string $subject, int $chapterId): ?string
    {
        if ($chapterId < 1 || $chapterId > 200) {
            return null;
        }
        $subjectId = $this->resolveSubjectId($class, $subject);
        $entry = $this->findSubjectEntry($subjectId);
        if ($entry === null || !isset($entry['c']) || !is_array($entry['c'])) {
            return null;
        }
        foreach ($entry['c'] as $ch) {
            if (is_array($ch) && (int) ($ch['i'] ?? 0) === $chapterId && isset($ch['f']) && is_string($ch['f'])) {
                $rel = ltrim(str_replace('\\', '/', $ch['f']), '/');
                if ($rel !== '' && !str_contains($rel, '..') && !str_contains($rel, "\0") && str_ends_with($rel, '.json')) {
                    return $rel;
                }
            }
        }
        return null;
    }

    /**
     * Atomically writes JSON strictly confined inside `NOTES_DATA_DIR`.
     * Prevents path traversal and partial writes via temp file + rename.
     *
     * @param array<mixed> $payload
     */
    public function writeSafeJson(string $relativePath, array $payload): bool
    {
        $cleanRel = ltrim(str_replace('\\', '/', $relativePath), '/');
        if (
            $cleanRel === '' ||
            str_contains($cleanRel, '..') ||
            str_contains($cleanRel, "\0") ||
            !str_ends_with(strtolower($cleanRel), '.json')
        ) {
            return false;
        }

        $baseReal = realpath($this->baseDir);
        if ($baseReal === false) {
            return false;
        }

        $targetPath = $baseReal . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $cleanRel);
        $parentDir = dirname($targetPath);
        if (!is_dir($parentDir) && !mkdir($parentDir, 0750, true) && !is_dir($parentDir)) {
            return false;
        }

        $parentReal = realpath($parentDir);
        if ($parentReal === false || ($parentReal !== $baseReal && !str_starts_with($parentReal, $baseReal . DIRECTORY_SEPARATOR))) {
            return false;
        }

        $finalPath = $parentReal . DIRECTORY_SEPARATOR . basename($targetPath);
        $encoded = json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($encoded === false) {
            return false;
        }

        $tmpPath = $finalPath . '.tmp.' . bin2hex(random_bytes(4));
        if (file_put_contents($tmpPath, $encoded, LOCK_EX) === false) {
            @unlink($tmpPath);
            return false;
        }

        if (!rename($tmpPath, $finalPath)) {
            @unlink($tmpPath);
            return false;
        }
        return true;
    }

    /**
     * Lists safe JSON pack filenames (without `.json`) inside an allowlisted subdirectory.
     *
     * @return array<int, string>
     */
    public function listJsonPackIds(string $subdir): array
    {
        $cleanSub = trim(str_replace('\\', '/', $subdir), '/');
        if (!in_array($cleanSub, ['model_papers', 'neet_jee_bank'], true)) {
            return [];
        }
        $baseReal = realpath($this->baseDir);
        if ($baseReal === false) {
            return [];
        }
        $dirReal = realpath($baseReal . DIRECTORY_SEPARATOR . $cleanSub);
        if ($dirReal === false || !is_dir($dirReal) || !str_starts_with($dirReal, $baseReal . DIRECTORY_SEPARATOR)) {
            return [];
        }
        $files = glob($dirReal . DIRECTORY_SEPARATOR . '*.json');
        if ($files === false) {
            return [];
        }
        $ids = [];
        foreach ($files as $f) {
            $name = basename($f, '.json');
            if ($name !== 'index' && preg_match('/^[A-Za-z0-9_\-]+$/', $name) === 1) {
                $ids[] = $name;
            }
        }
        sort($ids);
        return $ids;
    }

    /**
     * Reads JSON strictly inside `$this->baseDir` with realpath boundary validation.
     *
     * @return array<mixed>|null
     */
    private function readJson(string $relativePath): ?array
    {
        $cleanRel = ltrim(str_replace('\\', '/', $relativePath), '/');
        if ($cleanRel === '' || str_contains($cleanRel, '..') || str_contains($cleanRel, "\0")) {
            return null;
        }

        $baseReal = realpath($this->baseDir);
        if ($baseReal === false) {
            return null;
        }

        $targetReal = realpath($baseReal . DIRECTORY_SEPARATOR . $cleanRel);
        if ($targetReal === false || !is_file($targetReal)) {
            return null;
        }

        if (!str_starts_with($targetReal, $baseReal . DIRECTORY_SEPARATOR)) {
            return null;
        }

        $raw = file_get_contents($targetReal);
        if ($raw === false) {
            return null;
        }

        $decoded = json_decode($raw, true);
        return is_array($decoded) ? $decoded : null;
    }
}
