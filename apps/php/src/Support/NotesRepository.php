<?php
declare(strict_types=1);

namespace App\Support;

use App\Config\Env;

/**
 * Realpath-confined repository for AbhyasOS JSON datasets (`subjects_index.json`,
 * `topic_taxonomy.json`, class-wise chapter JSONs, `practice_bank/`, and `neet_jee_bank/`).
 */
final class NotesRepository
{
    private const TIERS = ['foundation', 'board', 'neet', 'jee'];

    private string $baseDir;

    private string $dataRoot;

    /** @var array{fileAliases: array<string, string>, prefixAliases: array<string, string>}|null */
    private ?array $pathAliasesCache = null;

    /** @var array<string, array<string, mixed>> */
    private array $topicMetaCache = [];

    /** @var array<string, array<string, mixed>> */
    private array $taxonomyMemCache = [];

    /** @var array<string, string>|null */
    private ?array $taxonomyIndexCache = null;

    /** @var array<int, array<string, mixed>>|null */
    private ?array $subjectsIndexCache = null;

    public function __construct(?string $baseDir = null)
    {
        $configured = $baseDir ?? Env::resolvePath(Env::get('NOTES_DATA_DIR', 'data/notes_data'));
        $real = realpath($configured);
        $this->baseDir = $real !== false ? $real : $configured;
        $parent = dirname($this->baseDir);
        $parentReal = realpath($parent);
        $this->dataRoot = $parentReal !== false ? $parentReal : $parent;
    }

    /**
     * Returns the resolved parent data root (e.g. `apps/php/data`).
     */
    public function dataRoot(): string
    {
        return $this->dataRoot;
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function subjectsIndex(): array
    {
        if ($this->subjectsIndexCache !== null) {
            return $this->subjectsIndexCache;
        }
        $data = $this->readJson('subjects_index.json');
        $out = is_array($data) ? $data : [];
        $this->subjectsIndexCache = $out;
        return $out;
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
        $cleanClass = strtolower(preg_replace('/[^a-z0-9_]/i', '', $class) ?? 'class12');

        $index = $this->subjectsIndex();
        $ids = [];
        foreach ($index as $row) {
            if (isset($row['i']) && is_string($row['i'])) {
                $ids[strtolower($row['i'])] = $row['i'];
            }
        }

        // Map folder/track aliases before lookup
        $aliasSubj = match ($cleanSubj) {
            'bseb-hindi' => 'hindibseb11',
            'bseb-english' => 'englishbseb11',
            'cb-urdu' => 'urducb11',
            'maths' => 'mathematics',
            'sst', 'social' => 'socialscience',
            'bio' => 'biology',
            'phy' => 'physics',
            'chem' => 'chemistry',
            default => $cleanSubj,
        };

        // Direct match if caller already passed e.g. `physics10` or `physicscb12`
        if (isset($ids[$cleanSubj]) && ($cleanClass === '' || $cleanClass === 'class12' || $cleanClass === '12' || $cleanClass === 'neet_jee' || !preg_match('/^(physics|chemistry|biology|mathematics|hindi|english|urdu)$/', $cleanSubj))) {
            return $ids[$cleanSubj];
        }
        if (isset($ids[$aliasSubj]) && str_contains($aliasSubj, '11')) {
            return $ids[$aliasSubj];
        }

        $candidates = match ($cleanClass) {
            '12', 'class12', 'bseb12', 'neet_jee', 'neetjee' => [$aliasSubj, "{$aliasSubj}12"],
            '12cbse', 'class12cbse', 'cbse12' => ["{$aliasSubj}cb12", $aliasSubj],
            '11', 'class11', 'bseb11' => ["{$aliasSubj}bseb11", "{$aliasSubj}11", "{$aliasSubj}cb11"],
            '11cbse', 'class11cbse', 'cbse11' => ["{$aliasSubj}cb11", "{$aliasSubj}11"],
            '10', 'class10' => ["{$aliasSubj}10"],
            '9', 'class9' => ["{$aliasSubj}9"],
            '8', 'class8' => ["{$aliasSubj}8"],
            '7', 'class7' => ["{$aliasSubj}7"],
            '6', 'class6' => ["{$aliasSubj}6"],
            default => [$aliasSubj],
        };

        foreach ($candidates as $cand) {
            if (isset($ids[$cand])) {
                return $ids[$cand];
            }
        }

        if (isset($ids[$cleanSubj])) {
            return $ids[$cleanSubj];
        }

        return $aliasSubj;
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
     * Loads topic taxonomy filtered by class/subject, checking pre-built `_meta/taxonomy/` first
     * and falling back to `topic_taxonomy.json` or runtime synthesis from chapter `ncertTopics`.
     *
     * @return array<string, mixed>
     */
    public function taxonomyFor(string $class = '', string $subject = ''): array
    {
        if ($subject === '') {
            return [
                'class' => $class !== '' ? $class : 'all',
                'taxonomy' => $this->topicTaxonomy(),
            ];
        }

        $resolvedId = $this->resolveSubjectId($class !== '' ? $class : 'class12', $subject);

        // Fast path: pre-built `_meta/taxonomy/index.json` -> `<board>/<class>/<subject>.json`
        $prebuilt = $this->loadPrebuiltTaxonomy($resolvedId);
        if ($prebuilt !== null && is_array($prebuilt['chapters'] ?? null)) {
            return [
                'class' => $class !== '' ? $class : 'class12',
                'subject' => $subject,
                'subjectId' => $resolvedId,
                'chaptersMeta' => is_array($prebuilt['chaptersMeta'] ?? null) ? $prebuilt['chaptersMeta'] : [],
                'chapters' => $prebuilt['chapters'] !== [] ? $prebuilt['chapters'] : new \stdClass(),
            ];
        }

        $all = $this->topicTaxonomy();
        $baseKey = strtolower(preg_replace('/(cb12|cb11|bseb11|10|11|12|6|7|8|9)$/i', '', $resolvedId) ?? $subject);
        $cleanClass = strtolower(preg_replace('/[^a-z0-9_]/i', '', $class) ?? '');

        $chapters = $all[$resolvedId] ?? null;
        if (!is_array($chapters) && in_array($cleanClass, ['', '12', 'class12', 'bseb12', '12cbse', 'class12cbse', 'cbse12', 'neet_jee'], true)) {
            $chapters = $all[$baseKey] ?? null;
        }

        // Synthesize chapter -> ncertTopics map from subject index + chapter JSONs when missing in topic_taxonomy.json
        $entry = $this->findSubjectEntry($resolvedId);
        if (!is_array($chapters) && $entry !== null && is_array($entry['c'] ?? null)) {
            $maxMtime = 0;
            $subjectsPath = $this->resolveSafeFilePath('subjects_index.json');
            if ($subjectsPath !== null) {
                $mt = @filemtime($subjectsPath);
                if ($mt !== false && $mt > $maxMtime) {
                    $maxMtime = $mt;
                }
            }
            $chapterFiles = [];
            foreach ($entry['c'] as $chMeta) {
                if (!is_array($chMeta) || !isset($chMeta['i'], $chMeta['f'])) {
                    continue;
                }
                $cid = (string) (int) $chMeta['i'];
                $rel = (string) $chMeta['f'];
                $abs = $this->resolveSafeFilePath($rel);
                if ($abs !== null) {
                    $mt = @filemtime($abs);
                    if ($mt !== false && $mt > $maxMtime) {
                        $maxMtime = $mt;
                    }
                }
                $chapterFiles[$cid] = $rel;
            }

            $safeId = preg_replace('/[^A-Za-z0-9_\-]/', '_', $resolvedId) ?: 'subject';
            $cacheFile = "taxonomy_{$safeId}.json";
            $cached = $this->readCacheJson($cacheFile);
            if (is_array($cached) && (int) ($cached['maxMtime'] ?? -1) === $maxMtime && is_array($cached['chapters'] ?? null)) {
                $chapters = $cached['chapters'];
            } else {
                $synthesized = [];
                foreach ($chapterFiles as $cid => $rel) {
                    $chData = $this->readJson($rel);
                    if (is_array($chData) && is_array($chData['ncertTopics'] ?? null) && $chData['ncertTopics'] !== []) {
                        $synthesized[$cid] = $chData['ncertTopics'];
                    } else {
                        $synthesized[$cid] = [];
                    }
                }
                $chapters = $synthesized;
                $this->writeCacheJson($cacheFile, [
                    'subjectId' => $resolvedId,
                    'maxMtime' => $maxMtime,
                    'chapters' => $synthesized,
                ]);
            }
        }

        $chapterMeta = [];
        if ($entry !== null && is_array($entry['c'] ?? null)) {
            foreach ($entry['c'] as $chMeta) {
                if (!is_array($chMeta) || !isset($chMeta['i'])) {
                    continue;
                }
                $chapterMeta[] = [
                    'id' => (int) $chMeta['i'],
                    'titleHi' => (string) ($chMeta['h'] ?? ''),
                    'titleEn' => (string) ($chMeta['e'] ?? ''),
                    'marks' => (string) ($chMeta['m'] ?? ''),
                ];
            }
        }

        return [
            'class' => $class !== '' ? $class : 'class12',
            'subject' => $subject,
            'subjectId' => $resolvedId,
            'chaptersMeta' => $chapterMeta,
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
    public function filterMcqs(array $mcqs, array $topicIds = [], string $tier = '', string $subjectId = '', string $class = ''): array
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
                    if (
                        $mTopic === $want ||
                        $mSub === $want ||
                        ($mTopic !== '' && str_starts_with($mTopic, $want . '-')) ||
                        ($mSub !== '' && str_starts_with($mSub, $want . '-'))
                    ) {
                        $matchedTopic = true;
                        break;
                    }
                }
                if (!$matchedTopic) {
                    continue;
                }
            }

            if ($tierValid && !$this->matchesTier($mcq, $cleanTier, $subjectId, $class)) {
                continue;
            }

            $filtered[] = $mcq;
        }

        return $filtered;
    }

    /**
     * Collects MCQs for CBT quiz generation from `practice_bank/{subjectId}.json`,
     * chapter JSONs (`mcqs` + `expected2027.mcqs`), and `neet_jee_bank/` when applicable.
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
        $seenKeys = [];
        $pool = [];

        $pushMcq = static function (mixed $mcq, int $fallbackCid = 0) use (&$pool, &$seenKeys): void {
            if (!is_array($mcq)) {
                return;
            }
            $qText = strtolower(trim((string) ($mcq['questionEn'] ?? $mcq['question'] ?? '')));
            $dedupeKey = (string) ($mcq['id'] ?? '') !== ''
                ? 'id:' . (string) $mcq['id']
                : 'q:' . substr($qText, 0, 90);
            if ($dedupeKey === 'q:' || isset($seenKeys[$dedupeKey])) {
                return;
            }
            $seenKeys[$dedupeKey] = true;
            if ($fallbackCid > 0 && empty($mcq['chapterId'])) {
                $mcq['chapterId'] = $fallbackCid;
            }
            $pool[] = $mcq;
        };

        $bankData = $this->readJson("practice_bank/{$subjectId}.json");
        if (is_array($bankData) && isset($bankData['mcqs']) && is_array($bankData['mcqs'])) {
            foreach ($bankData['mcqs'] as $mcq) {
                $pushMcq($mcq);
            }
        }

        // Also merge individual chapter MCQs & expected2027 MCQs so newly synced chapters work even without practice_bank
        $targets = $chapterIds !== [] ? $chapterIds : $this->chapterIdsFor($subjectId);
        foreach ($targets as $cid) {
            $ch = $this->loadChapter($class, $subject, $cid);
            if (!is_array($ch)) {
                continue;
            }
            if (isset($ch['mcqs']) && is_array($ch['mcqs'])) {
                foreach ($ch['mcqs'] as $mcq) {
                    $pushMcq($mcq, $cid);
                }
            }
            if (isset($ch['expected2027']['mcqs']) && is_array($ch['expected2027']['mcqs'])) {
                foreach ($ch['expected2027']['mcqs'] as $mcq) {
                    $pushMcq($mcq, $cid);
                }
            }
        }

        // Include neet_jee_bank packs when tier is neet/jee or class is neet_jee
        $cleanTier = strtolower(trim($tier));
        $cleanClass = strtolower(trim($class));
        if (in_array($cleanTier, ['neet', 'jee', 'jee_adv'], true) || str_contains($cleanClass, 'neet') || str_contains($cleanClass, 'jee')) {
            $baseSubj = strtolower(preg_replace('/(cb12|cb11|bseb11|10|11|12|6|7|8|9)$/i', '', $subjectId) ?? $subject);
            foreach ($this->listJsonPackIds('neet_jee_bank') as $packId) {
                $lowerPack = strtolower($packId);
                if (!str_contains($lowerPack, $baseSubj)) {
                    continue;
                }
                if ($cleanTier === 'neet' && str_contains($lowerPack, 'jee') && !str_contains($lowerPack, 'neet')) {
                    continue;
                }
                if (in_array($cleanTier, ['jee', 'jee_adv'], true) && str_contains($lowerPack, 'neet') && !str_contains($lowerPack, 'jee')) {
                    continue;
                }
                if ($chapterIds !== []) {
                    $loadedAnyChapter = false;
                    foreach ($chapterIds as $wantedCid) {
                        $cidInt = (int) $wantedCid;
                        if ($cidInt <= 0) {
                            continue;
                        }
                        $chData = $this->readNeetJeeBankChapter($packId, $cidInt);
                        if (is_array($chData) && is_array($chData['mcqs'] ?? null)) {
                            $loadedAnyChapter = true;
                            foreach ($chData['mcqs'] as $mcq) {
                                $pushMcq($mcq, $cidInt);
                            }
                        }
                    }
                    if (!$loadedAnyChapter && $this->readNeetJeeBankIndex($packId) === null) {
                        $packData = $this->readNeetJeeBankPack($packId);
                        if (is_array($packData) && is_array($packData['mcqs'] ?? null)) {
                            foreach ($packData['mcqs'] as $mcq) {
                                $pushMcq($mcq);
                            }
                        }
                    }
                } else {
                    $packData = $this->readNeetJeeBankPack($packId);
                    if (is_array($packData) && is_array($packData['mcqs'] ?? null)) {
                        foreach ($packData['mcqs'] as $mcq) {
                            $pushMcq($mcq);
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

        return $this->filterMcqs($pool, $topicIds, $tier, $subjectId, $class);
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
     * Determines whether NEET / JEE tiers apply to a given subject and class.
     *
     * @param array<string, mixed> $mcq
     * @return array{neet: bool, jee: bool}
     */
    private function allowedExamTiers(string $subjectId = '', string $class = '', array $mcq = []): array
    {
        $s = strtolower(trim($subjectId));
        if ($s === '') {
            $hint = strtolower(trim((string) ($mcq['topicId'] ?? $mcq['id'] ?? '')));
            if ($hint !== '' && preg_match('/^([a-z0-9]+)-/', $hint, $m) === 1) {
                $s = $m[1];
            }
        }
        $c = strtolower(trim($class));
        $isLowerClass = preg_match('/^(class)?(6|7|8|9|10)$/', $c) === 1
            || preg_match('/(6|7|8|9|10)$/', $s) === 1;
        $isNonStem = preg_match('/^(urdu|urd|hindi|hin|english|eng|sanskrit|sans|socialscience|sst|history|hist|politicalscience|pol|economics|eco|cb-urdu|bseb-hindi|bseb-english)/', $s) === 1;

        if ($s === '') {
            return ['neet' => !$isLowerClass, 'jee' => !$isLowerClass];
        }

        return [
            'neet' => !$isLowerClass && !$isNonStem && preg_match('/^(phy|physics|chem|chemistry|bio|biology)/', $s) === 1,
            'jee' => !$isLowerClass && !$isNonStem && preg_match('/^(phy|physics|chem|chemistry|math|mathematics)/', $s) === 1,
        ];
    }

    /**
     * Maps AbhyasOS MCQ metadata (`layer`, `level`, `difficulty`, `source`) to the 4 tiers.
     *
     * @param array<string, mixed> $mcq
     */
    private function matchesTier(array $mcq, string $tier, string $subjectId = '', string $class = ''): bool
    {
        $layer = (int) ($mcq['layer'] ?? 0);
        $level = strtoupper((string) ($mcq['level'] ?? ''));
        $diff = strtolower((string) ($mcq['difficulty'] ?? ''));
        $source = strtolower((string) ($mcq['source'] ?? ''));
        $tiers = $this->allowedExamTiers($subjectId, $class, $mcq);
        $allowNeet = $tiers['neet'];
        $allowJee = $tiers['jee'];

        $isL1 = $layer === 1 || $level === 'L1';
        $isL2 = $layer === 2 || $level === 'L2';

        return match ($tier) {
            'foundation' => $isL1 || in_array($diff, ['easy', 'foundation'], true),
            'board' => $isL2
                || in_array($diff, ['ncert', 'vvi', 'medium', 'normal', 'board'], true)
                || in_array($source, ['ncert', 'board', 'vvi'], true)
                || (!$allowNeet && !$allowJee && !$isL1 && !in_array($diff, ['easy', 'foundation'], true)),
            'neet' => $allowNeet
                && !$isL1
                && (!$isL2 || $diff === 'neet' || $source === 'neet')
                && (
                    $layer === 3
                    || $level === 'L3'
                    || ($layer === 4 && !$allowJee && $source !== 'jee')
                    || in_array($diff, ['neet', 'vvi'], true)
                    || in_array($source, ['neet', 'pyq', 'vvi'], true)
                    || ($diff === 'hard' && !$allowJee)
                ),
            'jee' => $allowJee
                && !$isL1
                && !$isL2
                && (
                    $layer === 4
                    || $level === 'L4'
                    || ($layer === 3 && !$allowNeet && $source !== 'neet')
                    || in_array($diff, ['hard', 'jee'], true)
                    || in_array($source, ['jee', 'advanced'], true)
                ),
            'jee_adv' => $allowJee
                && !$isL1
                && !$isL2
                && (
                    strtoupper((string) ($mcq['examLevel'] ?? '')) === 'JEE_ADV'
                    || strtolower((string) ($mcq['qtype'] ?? '')) === 'jee-adv'
                    || (is_array($mcq['exams'] ?? null) && in_array('JEE_ADV', $mcq['exams'], true))
                    || (is_array($mcq['tags'] ?? null) && in_array('jee-adv', $mcq['tags'], true))
                ),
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
     * Atomically writes JSON strictly confined inside `$this->dataRoot` (for aliased v2 paths)
     * or `NOTES_DATA_DIR` (`$this->baseDir`). Prevents path traversal and partial writes via
     * temp file + rename.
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

        // Default confinement root is NOTES_DATA_DIR; switch to dataRoot when path maps via v2 alias.
        $confineDir = $this->baseDir;
        $targetRel = $cleanRel;

        $baseRealCheck = realpath($this->baseDir);
        $directExists = $baseRealCheck !== false && is_file($baseRealCheck . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $cleanRel));
        if (!$directExists) {
            $aliases = $this->pathAliases();
            if (isset($aliases['fileAliases'][$cleanRel])) {
                $confineDir = $this->dataRoot;
                $targetRel = $aliases['fileAliases'][$cleanRel];
            } else {
                foreach ($aliases['prefixAliases'] as $prefix => $targetPrefix) {
                    if (str_starts_with($cleanRel, $prefix)) {
                        $confineDir = $this->dataRoot;
                        $targetRel = $targetPrefix . substr($cleanRel, strlen($prefix));
                        break;
                    }
                }
            }
        }

        $rootReal = realpath($confineDir);
        if ($rootReal === false) {
            return false;
        }

        $targetPath = $rootReal . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $targetRel);
        $parentDir = dirname($targetPath);
        if (!is_dir($parentDir) && !mkdir($parentDir, 0750, true) && !is_dir($parentDir)) {
            return false;
        }

        $parentReal = realpath($parentDir);
        if ($parentReal === false || ($parentReal !== $rootReal && !str_starts_with($parentReal, $rootReal . DIRECTORY_SEPARATOR))) {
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
     * Resolves a v2 relative directory path under `$this->dataRoot` for a `neet_jee_bank` pack ID
     * (e.g. `neet-physics12` -> `pyq_data/competitive/neet/physics/class12`).
     */
    private function neetJeeBankV2RelDir(string $packId): ?string
    {
        if (preg_match('/^(neet|jee)-([a-z]+)(\d+)$/', $packId, $m) !== 1) {
            return null;
        }
        return "pyq_data/competitive/{$m[1]}/{$m[2]}/class{$m[3]}";
    }

    /**
     * Lists safe JSON pack filenames (without `.json`) inside an allowlisted subdirectory,
     * supporting both v2 (`model_papers/{bseb,cbse}/`, `pyq_data/competitive/<exam>/<subject>/class<N>/`)
     * and legacy `notes_data/` layouts.
     *
     * @return array<int, string>
     */
    public function listJsonPackIds(string $subdir): array
    {
        $cleanSub = trim(str_replace('\\', '/', $subdir), '/');
        if (!in_array($cleanSub, ['model_papers', 'neet_jee_bank'], true)) {
            return [];
        }
        $ids = [];
        $baseReal = realpath($this->baseDir);
        $rootReal = realpath($this->dataRoot);

        if ($cleanSub === 'model_papers') {
            $scanDirs = [];
            if ($rootReal !== false) {
                $scanDirs[] = [$rootReal, $rootReal . DIRECTORY_SEPARATOR . 'model_papers'];
                $scanDirs[] = [$rootReal, $rootReal . DIRECTORY_SEPARATOR . 'model_papers' . DIRECTORY_SEPARATOR . 'bseb'];
                $scanDirs[] = [$rootReal, $rootReal . DIRECTORY_SEPARATOR . 'model_papers' . DIRECTORY_SEPARATOR . 'cbse'];
            }
            if ($baseReal !== false) {
                $scanDirs[] = [$baseReal, $baseReal . DIRECTORY_SEPARATOR . 'model_papers'];
            }
            foreach ($scanDirs as [$confine, $candidate]) {
                $dirReal = realpath($candidate);
                if ($dirReal === false || !is_dir($dirReal) || !str_starts_with($dirReal, $confine . DIRECTORY_SEPARATOR)) {
                    continue;
                }
                foreach (glob($dirReal . DIRECTORY_SEPARATOR . '*.json') ?: [] as $f) {
                    $name = basename($f, '.json');
                    if ($name !== 'index' && preg_match('/^[A-Za-z0-9_\-]+$/', $name) === 1 && is_file($f)) {
                        $ids[$name] = true;
                    }
                }
            }
        } else {
            // v2 competitive banks: pyq_data/competitive/<exam>/<subject>/class<N>/index.json
            if ($rootReal !== false) {
                $compRoot = realpath($rootReal . DIRECTORY_SEPARATOR . 'pyq_data' . DIRECTORY_SEPARATOR . 'competitive');
                if ($compRoot !== false && is_dir($compRoot) && str_starts_with($compRoot, $rootReal . DIRECTORY_SEPARATOR)) {
                    foreach (glob($compRoot . DIRECTORY_SEPARATOR . '*' . DIRECTORY_SEPARATOR . '*' . DIRECTORY_SEPARATOR . 'class*' . DIRECTORY_SEPARATOR . 'index.json') ?: [] as $idxFile) {
                        $rel = str_replace('\\', '/', substr($idxFile, strlen($compRoot) + 1));
                        if (preg_match('#^(neet|jee)/([a-z]+)/class(\d+)/index\.json$#', $rel, $m) === 1) {
                            $ids["{$m[1]}-{$m[2]}{$m[3]}"] = true;
                        }
                    }
                }
            }
            // Legacy fallback: notes_data/neet_jee_bank/
            if ($baseReal !== false) {
                $dirReal = realpath($baseReal . DIRECTORY_SEPARATOR . 'neet_jee_bank');
                if ($dirReal !== false && is_dir($dirReal) && str_starts_with($dirReal, $baseReal . DIRECTORY_SEPARATOR)) {
                    foreach (glob($dirReal . DIRECTORY_SEPARATOR . '*.json') ?: [] as $f) {
                        $name = basename($f, '.json');
                        if ($name !== 'index' && preg_match('/^[A-Za-z0-9_\-]+$/', $name) === 1 && is_file($f)) {
                            $ids[$name] = true;
                        }
                    }
                    foreach (glob($dirReal . DIRECTORY_SEPARATOR . '*', GLOB_ONLYDIR) ?: [] as $d) {
                        $name = basename($d);
                        if (preg_match('/^[A-Za-z0-9_\-]+$/', $name) === 1 && is_file($d . DIRECTORY_SEPARATOR . 'index.json')) {
                            $ids[$name] = true;
                        }
                    }
                }
            }
        }

        $out = array_keys($ids);
        sort($out);
        return $out;
    }

    public function readNeetJeeBankIndex(string $packId): ?array
    {
        if (preg_match('/^[A-Za-z0-9_\-]+$/', $packId) !== 1) {
            return null;
        }
        $data = $this->readSafeJson("neet_jee_bank/{$packId}/index.json");
        if ($data !== null) {
            return $data;
        }
        $v2Dir = $this->neetJeeBankV2RelDir($packId);
        if ($v2Dir !== null) {
            $path = $this->resolveDataFilePath("{$v2Dir}/index.json");
            if ($path !== null) {
                $raw = @file_get_contents($path);
                $decoded = $raw !== false ? json_decode($raw, true) : null;
                return is_array($decoded) ? $decoded : null;
            }
        }
        return null;
    }

    public function readNeetJeeBankChapter(string $packId, int $chapterId): ?array
    {
        if ($chapterId <= 0 || preg_match('/^[A-Za-z0-9_\-]+$/', $packId) !== 1) {
            return null;
        }
        $data = $this->readSafeJson("neet_jee_bank/{$packId}/ch-{$chapterId}.json");
        if ($data !== null) {
            return $data;
        }
        $v2Dir = $this->neetJeeBankV2RelDir($packId);
        if ($v2Dir !== null) {
            $path = $this->resolveDataFilePath("{$v2Dir}/ch-{$chapterId}.json");
            if ($path !== null) {
                $raw = @file_get_contents($path);
                $decoded = $raw !== false ? json_decode($raw, true) : null;
                return is_array($decoded) ? $decoded : null;
            }
        }
        return null;
    }

    /**
     * Returns all file paths backing a neet_jee_bank pack (v2 structured dir, legacy flat JSON,
     * or legacy split dir files) for cache invalidation / ETag generation.
     *
     * @return array<int, string>
     */
    public function getNeetJeeBankPackStatFiles(string $packId): array
    {
        if (preg_match('/^[A-Za-z0-9_\-]+$/', $packId) !== 1) {
            return [];
        }
        $flat = $this->resolveSafeFilePath("neet_jee_bank/{$packId}.json");
        if ($flat !== null) {
            return [$flat];
        }
        $v2Dir = $this->neetJeeBankV2RelDir($packId);
        $idxPath = $this->resolveSafeFilePath("neet_jee_bank/{$packId}/index.json");
        $useV2Direct = false;
        if ($idxPath === null && $v2Dir !== null) {
            $idxPath = $this->resolveDataFilePath("{$v2Dir}/index.json");
            $useV2Direct = $idxPath !== null;
        }
        if ($idxPath === null) {
            return [];
        }
        $paths = [$idxPath];
        $idx = $this->readNeetJeeBankIndex($packId);
        if (is_array($idx)) {
            foreach ($idx['chapters'] ?? [] as $ch) {
                $file = is_array($ch) ? (string) ($ch['file'] ?? '') : '';
                if ($file !== '' && preg_match('/^ch-\d+\.json$/', $file) === 1) {
                    $p = $useV2Direct && $v2Dir !== null
                        ? $this->resolveDataFilePath("{$v2Dir}/{$file}")
                        : $this->resolveSafeFilePath("neet_jee_bank/{$packId}/{$file}");
                    if ($p !== null) {
                        $paths[] = $p;
                    }
                }
            }
            $unassigned = (string) ($idx['unassignedFile'] ?? '');
            if ($unassigned === 'general.json') {
                $gp = $useV2Direct && $v2Dir !== null
                    ? $this->resolveDataFilePath("{$v2Dir}/general.json")
                    : $this->resolveSafeFilePath("neet_jee_bank/{$packId}/general.json");
                if ($gp !== null) {
                    $paths[] = $gp;
                }
            }
        }
        return $paths;
    }

    /**
     * Reads a full neet_jee_bank pack, transparently supporting both legacy flat
     * `neet_jee_bank/{packId}.json` files and chapter-wise split directories.
     */
    public function readNeetJeeBankPack(string $packId): ?array
    {
        if (preg_match('/^[A-Za-z0-9_\-]+$/', $packId) !== 1) {
            return null;
        }
        $flat = $this->readSafeJson("neet_jee_bank/{$packId}.json");
        if ($flat !== null) {
            return $flat;
        }
        $idx = $this->readNeetJeeBankIndex($packId);
        if ($idx === null) {
            return null;
        }
        $mcqs = [];
        $shortQuestions = [];
        $longQuestions = [];
        foreach ($idx['chapters'] ?? [] as $ch) {
            $file = is_array($ch) ? (string) ($ch['file'] ?? '') : '';
            if ($file === '' || preg_match('/^ch-\d+\.json$/', $file) !== 1) {
                continue;
            }
            $part = $this->readSafeJson("neet_jee_bank/{$packId}/{$file}");
            if (!is_array($part)) {
                continue;
            }
            foreach ($part['mcqs'] ?? [] as $m) {
                $mcqs[] = $m;
            }
            foreach ($part['shortQuestions'] ?? [] as $s) {
                $shortQuestions[] = $s;
            }
            foreach ($part['longQuestions'] ?? [] as $l) {
                $longQuestions[] = $l;
            }
        }
        if ((string) ($idx['unassignedFile'] ?? '') === 'general.json') {
            $gen = $this->readSafeJson("neet_jee_bank/{$packId}/general.json");
            if (is_array($gen)) {
                foreach ($gen['mcqs'] ?? [] as $m) {
                    $mcqs[] = $m;
                }
                foreach ($gen['shortQuestions'] ?? [] as $s) {
                    $shortQuestions[] = $s;
                }
                foreach ($gen['longQuestions'] ?? [] as $l) {
                    $longQuestions[] = $l;
                }
            }
        }
        return [
            'subjectId' => (string) ($idx['subjectId'] ?? $packId),
            'totalMcqs' => count($mcqs),
            'mcqs' => $mcqs,
            'shortQuestions' => $shortQuestions,
            'longQuestions' => $longQuestions,
        ];
    }

    /**
     * Resolves the realpath of a file strictly inside `$this->dataRoot` (e.g. `apps/php/data`),
     * or null if missing or unsafe.
     */
    public function resolveDataFilePath(string $relativePath): ?string
    {
        $cleanRel = ltrim(str_replace('\\', '/', $relativePath), '/');
        if ($cleanRel === '' || str_contains($cleanRel, '..') || str_contains($cleanRel, "\0")) {
            return null;
        }

        $rootReal = realpath($this->dataRoot);
        if ($rootReal === false) {
            return null;
        }

        $targetReal = realpath($rootReal . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $cleanRel));
        if ($targetReal === false || !is_file($targetReal)) {
            return null;
        }

        if (!str_starts_with($targetReal, $rootReal . DIRECTORY_SEPARATOR)) {
            return null;
        }

        return $targetReal;
    }

    /**
     * Resolves the realpath of a JSON file strictly inside `NOTES_DATA_DIR`, falling back to
     * v2 path aliases in `_meta/path_aliases.json` confined inside `$this->dataRoot`.
     * Returns null if missing or unsafe.
     */
    public function resolveSafeFilePath(string $relativePath): ?string
    {
        $cleanRel = ltrim(str_replace('\\', '/', $relativePath), '/');
        if ($cleanRel === '' || str_contains($cleanRel, '..') || str_contains($cleanRel, "\0")) {
            return null;
        }

        // 1) Direct lookup inside legacy NOTES_DATA_DIR (zero regression).
        $baseReal = realpath($this->baseDir);
        if ($baseReal !== false) {
            $targetReal = realpath($baseReal . DIRECTORY_SEPARATOR . $cleanRel);
            if ($targetReal !== false && is_file($targetReal) && str_starts_with($targetReal, $baseReal . DIRECTORY_SEPARATOR)) {
                return $targetReal;
            }
        }

        // 2) Exact file alias lookup under dataRoot.
        $aliases = $this->pathAliases();
        if (isset($aliases['fileAliases'][$cleanRel])) {
            $mapped = $this->resolveDataFilePath($aliases['fileAliases'][$cleanRel]);
            if ($mapped !== null) {
                return $mapped;
            }
        }

        // 3) Longest-matching prefix alias lookup under dataRoot.
        foreach ($aliases['prefixAliases'] as $prefix => $targetPrefix) {
            if (str_starts_with($cleanRel, $prefix)) {
                $candidate = $targetPrefix . substr($cleanRel, strlen($prefix));
                $mapped = $this->resolveDataFilePath($candidate);
                if ($mapped !== null) {
                    return $mapped;
                }
            }
        }

        return null;
    }

    /**
     * Lazily loads `_meta/path_aliases.json` once per repository instance.
     *
     * @return array{fileAliases: array<string, string>, prefixAliases: array<string, string>}
     */
    private function pathAliases(): array
    {
        if ($this->pathAliasesCache !== null) {
            return $this->pathAliasesCache;
        }

        $empty = ['fileAliases' => [], 'prefixAliases' => []];
        $path = $this->resolveDataFilePath('_meta/path_aliases.json');
        if ($path === null) {
            $this->pathAliasesCache = $empty;
            return $empty;
        }

        $raw = @file_get_contents($path);
        $decoded = $raw !== false ? json_decode($raw, true) : null;
        if (!is_array($decoded)) {
            $this->pathAliasesCache = $empty;
            return $empty;
        }

        $fileAliases = [];
        if (is_array($decoded['fileAliases'] ?? null)) {
            foreach ($decoded['fileAliases'] as $src => $dst) {
                if (is_string($src) && is_string($dst) && $src !== '' && $dst !== '' && !str_contains($dst, '..') && !str_contains($dst, "\0")) {
                    $fileAliases[ltrim(str_replace('\\', '/', $src), '/')] = ltrim(str_replace('\\', '/', $dst), '/');
                }
            }
        }

        $prefixAliases = [];
        if (is_array($decoded['prefixAliases'] ?? null)) {
            foreach ($decoded['prefixAliases'] as $src => $dst) {
                if (is_string($src) && is_string($dst) && $src !== '' && $dst !== '' && !str_contains($dst, '..') && !str_contains($dst, "\0")) {
                    $prefixAliases[ltrim(str_replace('\\', '/', $src), '/')] = ltrim(str_replace('\\', '/', $dst), '/');
                }
            }
            uksort(
                $prefixAliases,
                static fn (string $a, string $b): int => strlen($b) <=> strlen($a)
            );
        }

        $this->pathAliasesCache = [
            'fileAliases' => $fileAliases,
            'prefixAliases' => $prefixAliases,
        ];
        return $this->pathAliasesCache;
    }

    /**
     * Resolves the absolute realpath for a chapter JSON, or null if not found.
     */
    public function chapterFilePath(string $class, string $subject, int $chapterId): ?string
    {
        $rel = $this->chapterRelativePath($class, $subject, $chapterId);
        return $rel !== null ? $this->resolveSafeFilePath($rel) : null;
    }

    /**
     * Resolves the writable cache directory (`database/cache` with temp-dir fallback).
     */
    public function cacheDir(): string
    {
        $cacheDir = Env::resolvePath('database/cache');
        if (!is_dir($cacheDir)) {
            @mkdir($cacheDir, 0750, true);
        }
        if (is_dir($cacheDir) && is_writable($cacheDir)) {
            return $cacheDir;
        }
        return rtrim(sys_get_temp_dir(), '/\\');
    }

    /**
     * @return array<mixed>|null
     */
    public function readCacheJson(string $filename): ?array
    {
        $clean = basename($filename);
        if ($clean === '' || !str_ends_with($clean, '.json')) {
            return null;
        }
        $path = $this->cacheDir() . DIRECTORY_SEPARATOR . $clean;
        if (!is_file($path) || !is_readable($path)) {
            return null;
        }
        $raw = @file_get_contents($path);
        if ($raw === false) {
            return null;
        }
        $decoded = json_decode($raw, true);
        return is_array($decoded) ? $decoded : null;
    }

    /**
     * @param array<mixed> $payload
     */
    public function writeCacheJson(string $filename, array $payload): bool
    {
        $clean = basename($filename);
        if ($clean === '' || !str_ends_with($clean, '.json')) {
            return false;
        }
        $dir = $this->cacheDir();
        if (!is_dir($dir) || !is_writable($dir)) {
            return false;
        }
        $target = $dir . DIRECTORY_SEPARATOR . $clean;
        $encoded = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($encoded === false) {
            return false;
        }
        $tmp = $target . '.tmp.' . bin2hex(random_bytes(4));
        if (@file_put_contents($tmp, $encoded, LOCK_EX) === false) {
            @unlink($tmp);
            return false;
        }
        if (!@rename($tmp, $target)) {
            @unlink($tmp);
            return false;
        }
        return true;
    }

    /**
     * Lists safe JSON pack file paths inside an allowlisted subdirectory,
     * supporting both v2 (`model_papers/{bseb,cbse}/`, `pyq_data/competitive/<exam>/<subject>/class<N>/`)
     * and legacy `notes_data/` layouts.
     *
     * @return array<int, string>
     */
    public function listJsonPackFiles(string $subdir): array
    {
        $cleanSub = trim(str_replace('\\', '/', $subdir), '/');
        if (!in_array($cleanSub, ['model_papers', 'neet_jee_bank'], true)) {
            return [];
        }
        $out = [];
        $baseReal = realpath($this->baseDir);
        $rootReal = realpath($this->dataRoot);

        if ($cleanSub === 'model_papers') {
            $scanDirs = [];
            if ($rootReal !== false) {
                $scanDirs[] = [$rootReal, $rootReal . DIRECTORY_SEPARATOR . 'model_papers'];
                $scanDirs[] = [$rootReal, $rootReal . DIRECTORY_SEPARATOR . 'model_papers' . DIRECTORY_SEPARATOR . 'bseb'];
                $scanDirs[] = [$rootReal, $rootReal . DIRECTORY_SEPARATOR . 'model_papers' . DIRECTORY_SEPARATOR . 'cbse'];
            }
            if ($baseReal !== false) {
                $scanDirs[] = [$baseReal, $baseReal . DIRECTORY_SEPARATOR . 'model_papers'];
            }
            foreach ($scanDirs as [$confine, $candidate]) {
                $dirReal = realpath($candidate);
                if ($dirReal === false || !is_dir($dirReal) || !str_starts_with($dirReal, $confine . DIRECTORY_SEPARATOR)) {
                    continue;
                }
                foreach (glob($dirReal . DIRECTORY_SEPARATOR . '*.json') ?: [] as $f) {
                    $name = basename($f, '.json');
                    if ($name !== 'index' && preg_match('/^[A-Za-z0-9_\-]+$/', $name) === 1 && is_file($f)) {
                        $out[$f] = true;
                    }
                }
            }
        } else {
            if ($rootReal !== false) {
                $compRoot = realpath($rootReal . DIRECTORY_SEPARATOR . 'pyq_data' . DIRECTORY_SEPARATOR . 'competitive');
                if ($compRoot !== false && is_dir($compRoot) && str_starts_with($compRoot, $rootReal . DIRECTORY_SEPARATOR)) {
                    foreach (glob($compRoot . DIRECTORY_SEPARATOR . '*' . DIRECTORY_SEPARATOR . '*' . DIRECTORY_SEPARATOR . 'class*' . DIRECTORY_SEPARATOR . 'index.json') ?: [] as $idxFile) {
                        if (is_file($idxFile)) {
                            $out[$idxFile] = true;
                        }
                    }
                }
            }
            if ($baseReal !== false) {
                $dirReal = realpath($baseReal . DIRECTORY_SEPARATOR . 'neet_jee_bank');
                if ($dirReal !== false && is_dir($dirReal) && str_starts_with($dirReal, $baseReal . DIRECTORY_SEPARATOR)) {
                    foreach (glob($dirReal . DIRECTORY_SEPARATOR . '*.json') ?: [] as $f) {
                        $name = basename($f, '.json');
                        if ($name !== 'index' && preg_match('/^[A-Za-z0-9_\-]+$/', $name) === 1 && is_file($f)) {
                            $out[$f] = true;
                        }
                    }
                    foreach (glob($dirReal . DIRECTORY_SEPARATOR . '*', GLOB_ONLYDIR) ?: [] as $d) {
                        $name = basename($d);
                        $idxFile = $d . DIRECTORY_SEPARATOR . 'index.json';
                        if (preg_match('/^[A-Za-z0-9_\-]+$/', $name) === 1 && is_file($idxFile)) {
                            $out[$idxFile] = true;
                        }
                    }
                }
            }
        }

        $files = array_keys($out);
        sort($files);
        return $files;
    }

    /**
     * Resolves a raw `(subjectId, topicId)` pair into localized subject, chapter, and topic titles.
     *
     * @return array{
     *   subjectId: string,
     *   subjectNameEn: string,
     *   subjectNameHi: string,
     *   classId: string,
     *   chapterId: int,
     *   chapterTitleEn: string,
     *   chapterTitleHi: string,
     *   topicTitleEn: string,
     *   topicTitleHi: string
     * }
     */
    public function resolveTopicMeta(string $subjectId, string $topicId = '', string $classHint = ''): array
    {
        $cleanSubj = strtolower(trim($subjectId));
        $cleanTopic = trim($topicId);
        $cleanClass = strtolower(trim($classHint));
        $cacheKey = "{$cleanClass}|{$cleanSubj}|{$cleanTopic}";
        if (isset($this->topicMetaCache[$cacheKey])) {
            return $this->topicMetaCache[$cacheKey];
        }

        $effectiveClass = $cleanClass !== '' ? $cleanClass : Catalog::classForSubject($cleanSubj);
        $entry = $this->findSubjectEntry($cleanSubj);
        $resolvedId = $cleanSubj;
        if ($entry === null) {
            $resolvedId = $this->resolveSubjectId($effectiveClass !== '' ? $effectiveClass : 'class12', $cleanSubj);
            $entry = $this->findSubjectEntry($resolvedId);
        } elseif (!empty($entry['i'])) {
            $resolvedId = (string) $entry['i'];
        }

        $subjClass = Catalog::classForSubject($resolvedId);
        if ($subjClass !== '') {
            $effectiveClass = $subjClass;
        }
        $fallbackSubj = ucwords(str_replace(['-', '_'], ' ', (string) (preg_replace('/(cb12|cb11|bseb11|\d+)$/', '', $resolvedId) ?? $cleanSubj)));
        $subjEn = trim((string) ($entry['e'] ?? '')) ?: $fallbackSubj;
        $subjHi = trim((string) ($entry['h'] ?? '')) ?: $subjEn;

        $chapterId = 0;
        $topicNum = 0;
        if ($cleanTopic !== '' && preg_match('/^[a-z0-9_]+-(\d+)(?:-t(\d+))?/i', $cleanTopic, $m) === 1) {
            $chapterId = (int) $m[1];
            $topicNum = isset($m[2]) ? (int) $m[2] : 0;
        } elseif ($cleanTopic !== '' && preg_match('/ch(?:apter)?[\-_]?(\d+)/i', $cleanTopic, $m) === 1) {
            $chapterId = (int) $m[1];
        }

        $taxKey = "{$effectiveClass}|{$resolvedId}";
        if (!isset($this->taxonomyMemCache[$taxKey])) {
            $this->taxonomyMemCache[$taxKey] = $this->taxonomyFor($effectiveClass, $resolvedId);
        }
        $tax = $this->taxonomyMemCache[$taxKey];

        $chTitleEn = '';
        $chTitleHi = '';
        if ($chapterId > 0 && is_array($tax['chaptersMeta'] ?? null)) {
            foreach ($tax['chaptersMeta'] as $cm) {
                if (is_array($cm) && (int) ($cm['id'] ?? 0) === $chapterId) {
                    $chTitleEn = trim((string) ($cm['titleEn'] ?? ''));
                    $chTitleHi = trim((string) ($cm['titleHi'] ?? ''));
                    break;
                }
            }
        }

        $topicTitleEn = '';
        $topicTitleHi = '';
        if ($cleanTopic !== '' && $chapterId > 0) {
            $chTopics = is_array($tax['chapters'][(string) $chapterId] ?? null)
                ? $tax['chapters'][(string) $chapterId]
                : (is_array($tax['chapters'][$chapterId] ?? null) ? $tax['chapters'][$chapterId] : []);
            foreach ($chTopics as $t) {
                if (is_array($t) && strcasecmp((string) ($t['id'] ?? ''), $cleanTopic) === 0) {
                    $topicTitleEn = trim((string) ($t['titleEn'] ?? ''));
                    $topicTitleHi = trim((string) ($t['titleHi'] ?? ''));
                    break;
                }
            }
            if ($topicTitleEn === '' && $topicTitleHi === '') {
                $chData = $this->loadChapter($effectiveClass, $resolvedId, $chapterId);
                if (is_array($chData)) {
                    if ($chTitleEn === '') {
                        $chTitleEn = trim((string) ($chData['titleEnglish'] ?? ''));
                    }
                    if ($chTitleHi === '') {
                        $chTitleHi = trim((string) ($chData['titleHindi'] ?? ''));
                    }
                    if (is_array($chData['ncertTopics'] ?? null)) {
                        foreach ($chData['ncertTopics'] as $t) {
                            if (is_array($t) && strcasecmp((string) ($t['id'] ?? ''), $cleanTopic) === 0) {
                                $topicTitleEn = trim((string) ($t['titleEn'] ?? ''));
                                $topicTitleHi = trim((string) ($t['titleHi'] ?? ''));
                                break;
                            }
                        }
                    }
                }
            }
        }

        if ($topicTitleEn === '') {
            if ($chTitleEn !== '' && $topicNum > 0) {
                $topicTitleEn = "{$chTitleEn} · Topic {$topicNum}";
            } elseif ($chTitleEn !== '') {
                $topicTitleEn = $chTitleEn;
            } elseif ($chapterId > 0 && $topicNum > 0) {
                $topicTitleEn = "{$subjEn} · Ch {$chapterId} Topic {$topicNum}";
            } elseif ($cleanTopic !== '') {
                $topicTitleEn = ucwords(str_replace(['-', '_'], ' ', $cleanTopic));
            }
        }
        if ($topicTitleHi === '') {
            if ($chTitleHi !== '' && $topicNum > 0) {
                $topicTitleHi = "{$chTitleHi} · टॉपिक {$topicNum}";
            } elseif ($chTitleHi !== '') {
                $topicTitleHi = $chTitleHi;
            } else {
                $topicTitleHi = $topicTitleEn;
            }
        }

        $out = [
            'subjectId' => $resolvedId,
            'subjectNameEn' => $subjEn,
            'subjectNameHi' => $subjHi,
            'classId' => $effectiveClass,
            'chapterId' => $chapterId,
            'chapterTitleEn' => $chTitleEn,
            'chapterTitleHi' => $chTitleHi,
            'topicTitleEn' => $topicTitleEn,
            'topicTitleHi' => $topicTitleHi,
        ];
        $this->topicMetaCache[$cacheKey] = $out;
        return $out;
    }

    /**
     * Reads JSON strictly inside `$this->baseDir` with realpath boundary validation.
     *
     * @return array<mixed>|null
     */
    private function readJson(string $relativePath): ?array
    {
        $targetReal = $this->resolveSafeFilePath($relativePath);
        if ($targetReal === null) {
            return null;
        }

        $raw = file_get_contents($targetReal);
        if ($raw === false) {
            return null;
        }

        $decoded = json_decode($raw, true);
        return is_array($decoded) ? $decoded : null;
    }

    /**
     * Lazily loads `_meta/taxonomy/index.json` (`subjectId -> relativeFile`) and returns
     * the pre-built taxonomy payload when available.
     *
     * @return array<string, mixed>|null
     */
    private function loadPrebuiltTaxonomy(string $subjectId): ?array
    {
        if ($this->taxonomyIndexCache === null) {
            $map = [];
            $indexPath = $this->resolveDataFilePath('_meta/taxonomy/index.json');
            if ($indexPath !== null) {
                $raw = @file_get_contents($indexPath);
                $decoded = $raw !== false ? json_decode($raw, true) : null;
                if (is_array($decoded) && is_array($decoded['subjects'] ?? null)) {
                    foreach ($decoded['subjects'] as $sid => $rel) {
                        if (is_string($sid) && is_string($rel) && $rel !== '' && !str_contains($rel, '..') && !str_contains($rel, "\0")) {
                            $map[strtolower($sid)] = ltrim(str_replace('\\', '/', $rel), '/');
                        }
                    }
                }
            }
            $this->taxonomyIndexCache = $map;
        }

        $rel = $this->taxonomyIndexCache[strtolower($subjectId)] ?? null;
        if ($rel === null) {
            return null;
        }

        $path = $this->resolveDataFilePath("_meta/taxonomy/{$rel}");
        if ($path === null) {
            return null;
        }

        $raw = @file_get_contents($path);
        if ($raw === false) {
            return null;
        }

        $decoded = json_decode($raw, true);
        return is_array($decoded) ? $decoded : null;
    }
}
