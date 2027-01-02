<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Config\Env;
use App\Middleware\AuthMiddleware;
use App\Support\Catalog;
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
     * GET /api/feeds/official[?type=bseb|notices|jee|neet|ebooks]
     */
    public function official(): never
    {
        $type = strtolower(trim((string) ($_GET['type'] ?? 'all')));

        $files = [
            'notices' => 'bseb_2027_notices.json',
            'bseb' => 'bseb_2027_notices.json',
            'cbse' => 'bseb_2027_notices.json',
            'jee' => 'jee_official_feed.json',
            'neet' => 'neet_official_feed.json',
            'ebooks' => 'official_ebooks.json',
        ];

        if ($type !== 'all' && isset($files[$type])) {
            $rel = $files[$type];
            $filePath = $this->notes->resolveSafeFilePath($rel);
            if ($filePath === null) {
                Http::error("Feed file {$rel} not found in NOTES_DATA_DIR.", 404);
            }
            Http::cachedFileJson($filePath, function () use ($rel, $type): array {
                $data = $this->notes->readSafeJson($rel);
                if ($data === null) {
                    Http::error("Feed file {$rel} not found in NOTES_DATA_DIR.", 404);
                }
                $data = $this->transformOfficialFeed($data, $type);
                return ['ok' => true, 'type' => $type, 'data' => $data];
            }, 1800, "official:{$type}");
        }

        $bundleFiles = [
            'notices' => 'bseb_2027_notices.json',
            'jee' => 'jee_official_feed.json',
            'neet' => 'neet_official_feed.json',
            'ebooks' => 'official_ebooks.json',
        ];
        $paths = [];
        foreach ($bundleFiles as $rel) {
            $p = $this->notes->resolveSafeFilePath($rel);
            if ($p !== null) {
                $paths[] = $p;
            }
        }

        Http::cachedFileJson($paths, function () use ($bundleFiles): array {
            $bundle = [];
            foreach ($bundleFiles as $key => $file) {
                $raw = $this->notes->readSafeJson($file) ?? [];
                $bundle[$key] = $this->transformOfficialFeed($raw, $key);
            }
            return ['ok' => true, 'feeds' => $bundle];
        }, 1800, 'official:all');
    }

    /**
     * GET /api/papers/list[?subject=...&year=...]
     */
    public function listPapers(): never
    {
        $subjectFilter = strtolower(trim((string) ($_GET['subject'] ?? '')));
        $yearFilter = (int) ($_GET['year'] ?? 0);

        $indexPath = $this->notes->resolveSafeFilePath('model_papers/index.json');
        $modelPackFiles = $this->notes->listJsonPackFiles('model_papers');
        $neetPackFiles = $this->notes->listJsonPackFiles('neet_jee_bank');
        $statFiles = array_values(array_filter(array_merge(
            $indexPath !== null ? [$indexPath] : [],
            $modelPackFiles,
            $neetPackFiles
        )));

        $maxMtime = 0;
        foreach ($statFiles as $f) {
            $mt = @filemtime($f);
            if ($mt !== false && $mt > $maxMtime) {
                $maxMtime = $mt;
            }
        }

        Http::cachedFileJson($statFiles, function () use ($subjectFilter, $yearFilter, $maxMtime): array {
            $cached = $this->notes->readCacheJson('papers_meta_cache.json');
            if (
                is_array($cached)
                && (int) ($cached['maxMtime'] ?? -1) === $maxMtime
                && is_array($cached['papers'] ?? null)
                && is_array($cached['neetJeeBank'] ?? null)
            ) {
                $index = $cached['papers'];
                $neetJeePacks = $cached['neetJeeBank'];
            } else {
                $index = $this->notes->readSafeJson('model_papers/index.json') ?? [];
                $modelPaperPacks = $this->notes->listJsonPackIds('model_papers');
                $neetJeePacks = $this->notes->listJsonPackIds('neet_jee_bank');
                $modelPaperSet = array_flip($modelPaperPacks);
                $neetJeeSet = array_flip($neetJeePacks);

                foreach ($index as &$item) {
                    if (!is_array($item)) {
                        continue;
                    }
                    $id = (string) ($item['id'] ?? '');
                    $hasFull = false;
                    if ($id !== '' && preg_match('/^[A-Za-z0-9_\-]{2,120}$/', $id) === 1) {
                        if (isset($modelPaperSet[$id])) {
                            $pack = $this->notes->readSafeJson("model_papers/{$id}.json");
                            if (is_array($pack)) {
                                $hasFull = (is_array($pack['mcqs'] ?? null) && $pack['mcqs'] !== [])
                                    || (is_array($pack['questions'] ?? null) && $pack['questions'] !== [])
                                    || (is_array($pack['shortQuestions'] ?? null) && $pack['shortQuestions'] !== [])
                                    || (is_array($pack['longQuestions'] ?? null) && $pack['longQuestions'] !== []);
                            }
                        } elseif (isset($neetJeeSet[$id])) {
                            $packIdx = $this->notes->readNeetJeeBankIndex($id);
                            if (is_array($packIdx)) {
                                $hasFull = (int) ($packIdx['totalMcqs'] ?? 0) > 0
                                    || (int) ($packIdx['totalShort'] ?? 0) > 0
                                    || (int) ($packIdx['totalLong'] ?? 0) > 0;
                            } else {
                                $pack = $this->notes->readNeetJeeBankPack($id);
                                if (is_array($pack)) {
                                    $hasFull = (is_array($pack['mcqs'] ?? null) && $pack['mcqs'] !== [])
                                        || (is_array($pack['questions'] ?? null) && $pack['questions'] !== [])
                                        || (is_array($pack['shortQuestions'] ?? null) && $pack['shortQuestions'] !== [])
                                        || (is_array($pack['longQuestions'] ?? null) && $pack['longQuestions'] !== []);
                                }
                            }
                        }
                    }
                    $item['hasFullQuestions'] = $hasFull;
                    $item['canLaunchCbt'] = true;
                }
                unset($item);

                $this->notes->writeCacheJson('papers_meta_cache.json', [
                    'maxMtime' => $maxMtime,
                    'papers' => $index,
                    'neetJeeBank' => $neetJeePacks,
                ]);
            }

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

            return [
                'ok' => true,
                'count' => count($index),
                'papers' => $index,
                'neetJeeBank' => $neetJeePacks,
            ];
        }, 1800, "papers:{$subjectFilter}:{$yearFilter}");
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

        $modelPath = $this->notes->resolveSafeFilePath("model_papers/{$rawId}.json");
        $neetStatFiles = $modelPath === null ? $this->notes->getNeetJeeBankPackStatFiles($rawId) : [];
        $indexPath = $this->notes->resolveSafeFilePath('model_papers/index.json');
        $statFiles = array_values(array_filter(array_merge(
            $modelPath !== null ? [$modelPath] : $neetStatFiles,
            $indexPath !== null ? [$indexPath] : []
        )));

        Http::cachedFileJson($statFiles, function () use ($rawId): array {
            // First look up full pack JSON inside model_papers/ or neet_jee_bank/
            $fullPaper = $this->notes->readSafeJson("model_papers/{$rawId}.json");
            $source = 'model_papers';
            if ($fullPaper === null) {
                $fullPaper = $this->notes->readNeetJeeBankPack($rawId);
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

            return [
                'ok' => true,
                'id' => $rawId,
                'source' => $fullPaper !== null ? $source : 'index_meta',
                'hasFullQuestions' => $fullPaper !== null,
                'meta' => $meta,
                'paper' => $fullPaper,
            ];
        }, 1800, "paper:{$rawId}");
    }

    /**
     * GET /api/papers/competitive — Competitive exam PYQ sets (NEET/JEE/NTSE/Olympiad).
     */
    public function competitivePyq(): never
    {
        $this->serveCachedPackFile('competitive_pyq_sets.json', 'Competitive PYQ pack not found.');
    }

    /**
     * GET /api/papers/jnvst — JNVST (Jawahar Navodaya Vidyalaya) PYQ sets.
     */
    public function jnvstPyq(): never
    {
        $this->serveCachedPackFile('jnvst_pyq_sets.json', 'JNVST PYQ pack not found.');
    }

    /**
     * GET /api/papers/under10 — Under-10 / Foundation PYQ sets.
     */
    public function under10Pyq(): never
    {
        $this->serveCachedPackFile('under10_pyq_sets.json', 'Under-10 PYQ pack not found.');
    }

    /**
     * GET /api/papers/exam-track — Exam track packs (board & competitive).
     */
    public function examTrackPacks(): never
    {
        $this->serveCachedPackFile('exam_track_packs.json', 'Exam track pack not found.');
    }

    private function serveCachedPackFile(string $relativePath, string $notFoundMessage): never
    {
        $filePath = $this->notes->resolveSafeFilePath($relativePath);
        if ($filePath === null) {
            Http::error($notFoundMessage, 404);
        }
        Http::cachedFileJson($filePath, function () use ($relativePath, $notFoundMessage): array {
            $data = $this->notes->readSafeJson($relativePath);
            if ($data === null) {
                Http::error($notFoundMessage, 404);
            }
            return ['ok' => true, 'pack' => $data];
        }, 3600, "pack:{$relativePath}");
    }

    /**
     * GET /api/feeds/exam-calendar — Upcoming exam calendar (BSEB, NEET, JEE, CBSE, JNVST).
     */
    public function examCalendar(): never
    {
        $filePath = $this->notes->resolveSafeFilePath('exam_calendar.json');
        if ($filePath === null) {
            Http::error('Exam calendar not found.', 404);
        }
        $classFilter = strtolower(trim((string) ($_GET['class'] ?? '')));
        if ($classFilter !== '' && !Catalog::isValid($classFilter)) {
            $classFilter = '';
        }
        $todayKey = (new \DateTime('today'))->format('Y-m-d');
        Http::cachedFileJson($filePath, function () use ($classFilter): array {
            $data = $this->notes->readSafeJson('exam_calendar.json');
            if ($data === null) {
                Http::error('Exam calendar not found.', 404);
            }
            $today = new \DateTime('today');
            if (is_array($data['exams'] ?? null)) {
                foreach ($data['exams'] as &$exam) {
                    if (!is_array($exam) || empty($exam['date'])) {
                        continue;
                    }
                    $classes = is_array($exam['classes'] ?? null)
                        ? array_values(array_filter(array_map('strval', $exam['classes'])))
                        : [];
                    $exam['classes'] = $classes;
                    if ($classFilter !== '') {
                        $exam['matchesClass'] = in_array($classFilter, $classes, true);
                    }
                    try {
                        $d = new \DateTime((string) $exam['date']);
                        $exam['daysFromNow'] = (int) $today->diff($d)->format('%R%a');
                    } catch (\Throwable $e) {
                        \App\Support\RequestLogger::log([], true, 'feeds.examCalendar.dateParse: ' . $e->getMessage());
                        $exam['daysFromNow'] = null;
                    }
                }
                unset($exam);
            }
            return ['ok' => true, 'calendar' => $data];
        }, 3600, "calendar:{$todayKey}:{$classFilter}");
    }

    /**
     * GET /api/feeds/syllabus-scope[?class=...] — Syllabus scope per subject with chapter coverage.
     */
    public function syllabusScope(): never
    {
        $classFilter = strtolower(trim((string) ($_GET['class'] ?? '')));
        $allowedIds = null;
        if ($classFilter !== '' && $classFilter !== 'all' && Catalog::isValid($classFilter)) {
            $allowedIds = array_flip(Catalog::subjectIds($classFilter));
        }

        $rawScope = $this->notes->readSafeJson('syllabus_scope.json');
        $scopeBySubject = [];
        if (is_array($rawScope) && is_array($rawScope['subjects'] ?? null)) {
            foreach ($rawScope['subjects'] as $s) {
                if (is_array($s) && !empty($s['subjectId'])) {
                    $scopeBySubject[(string) $s['subjectId']] = $s;
                }
            }
        }

        $user = AuthMiddleware::optionalUser();
        $progressMap = [];
        if ($user !== null) {
            try {
                $stmt = Database::pdo()->prepare(
                    'SELECT subject_id, chapter_id, MAX(mastery_score) AS best_mastery, SUM(attempts_count) AS total_attempts
                     FROM user_progress
                     WHERE user_id = :uid AND chapter_id > 0
                     GROUP BY subject_id, chapter_id'
                );
                $stmt->execute([':uid' => (int) $user['id']]);
                foreach ($stmt->fetchAll() as $pRow) {
                    $sid = (string) ($pRow['subject_id'] ?? '');
                    $cid = (int) ($pRow['chapter_id'] ?? 0);
                    if ($sid !== '' && $cid > 0) {
                        $best = (int) ($pRow['best_mastery'] ?? 0);
                        $att = (int) ($pRow['total_attempts'] ?? 0);
                        $progressMap[$sid][$cid] = $best > 0 ? min(100, $best) : ($att > 0 ? 10 : 0);
                    }
                }
            } catch (\Throwable $e) {
                // Keep static coverage if DB query fails
                \App\Support\RequestLogger::log([], true, $e->getMessage());
            }
        }

        $subjects = [];
        foreach ($this->notes->subjectsIndex() as $row) {
            if (!is_array($row) || empty($row['i'])) {
                continue;
            }
            $sid = (string) $row['i'];
            if ($allowedIds !== null && !isset($allowedIds[$sid])) {
                continue;
            }

            $scopeSubj = $scopeBySubject[$sid] ?? [];
            $scopeChapters = [];
            if (is_array($scopeSubj['chapters'] ?? null)) {
                foreach ($scopeSubj['chapters'] as $sc) {
                    if (is_array($sc) && isset($sc['chapterId'])) {
                        $scopeChapters[(int) $sc['chapterId']] = $sc;
                    }
                }
            }

            $chapters = [];
            if (is_array($row['c'] ?? null)) {
                foreach ($row['c'] as $ch) {
                    if (!is_array($ch) || !isset($ch['i'])) {
                        continue;
                    }
                    $cid = (int) $ch['i'];
                    $sc = $scopeChapters[$cid] ?? [];
                    $cov = $progressMap[$sid][$cid] ?? (int) ($sc['coveragePct'] ?? 0);
                    $chapters[] = [
                        'chapterId' => $cid,
                        'title' => (string) ($ch['e'] ?? ($sc['title'] ?? '')),
                        'titleHi' => (string) ($ch['h'] ?? ($sc['titleHi'] ?? '')),
                        'marks' => (string) ($ch['m'] ?? ''),
                        'coveragePct' => $cov,
                    ];
                }
            }

            $totalChapters = count($chapters);
            $completedChapters = count(array_filter(
                $chapters,
                static fn (array $c): bool => ($c['coveragePct'] ?? 0) > 0
            ));
            $coveragePct = $totalChapters > 0 ? (int) round(($completedChapters / $totalChapters) * 100) : 0;

            $subjEn = (string) ($row['e'] ?? ($scopeSubj['subjectEnglish'] ?? $sid));
            $subjHi = (string) ($row['h'] ?? ($scopeSubj['subjectHindi'] ?? $sid));
            if (
                in_array($classFilter, ['neet_jee', 'neet-jee', 'jee_neet', 'neet', 'jee'], true)
                && in_array($sid, ['physics', 'chemistry', 'mathematics', 'biology'], true)
            ) {
                if (!str_contains($subjEn, 'Class 12')) {
                    $subjEn .= ' (Class 12 · BSEB)';
                }
                if (!str_contains($subjHi, 'कक्षा 12')) {
                    $subjHi .= ' (कक्षा 12 · BSEB)';
                }
            }

            $subjects[] = [
                'subjectId' => $sid,
                'subjectEnglish' => $subjEn,
                'subjectHindi' => $subjHi,
                'classId' => Catalog::classForSubject($sid),
                'totalChapters' => $totalChapters,
                'completedChapters' => $completedChapters,
                'coveragePct' => $coveragePct,
                'chapters' => $chapters,
            ];
        }

        $syllabusPayload = [
            'updatedAt' => is_array($rawScope) ? (string) ($rawScope['updatedAt'] ?? gmdate('Y-m-d')) : gmdate('Y-m-d'),
            'class' => $classFilter !== '' ? $classFilter : 'all',
            'authenticated' => $user !== null,
            'subjects' => $subjects,
        ];

        if ($user !== null) {
            Http::json(['ok' => true, 'syllabus' => $syllabusPayload], 200, ['Cache-Control' => 'private, no-store']);
        }
        Http::cachedJson(['ok' => true, 'syllabus' => $syllabusPayload], 3600);
    }

    /**
     * GET /api/feeds/bseb-blueprint[?subject=...] — BSEB 100M/70M exam blueprint rules.
     */
    public function bsebBlueprint(): never
    {
        $subject = strtolower(trim((string) ($_GET['subject'] ?? '')));

        $buildBlueprint = static function (string $subjectId): array {
            $base = preg_match(
                '/^(physics|chemistry|mathematics|biology|english|hindi|urdu|socialscience|sanskrit|history|politicalscience|economics)(10|[6-9]|(cb|bseb)?1[12])$/',
                $subjectId,
                $m
            ) === 1 ? $m[1] : $subjectId;

            $is100 = in_array($base, ['mathematics', 'hindi', 'english', 'urdu'], true);
            return $is100
                ? [
                    'is100' => true,
                    'totalMarks' => 100,
                    'durationMin' => 195,
                    'mcqTotal' => 100,
                    'mcqCap' => 50,
                    'shortTotal' => 30,
                    'shortCap' => 15,
                    'longTotal' => 8,
                    'longCap' => 4,
                ]
                : [
                    'is100' => false,
                    'totalMarks' => 70,
                    'durationMin' => 195,
                    'mcqTotal' => 70,
                    'mcqCap' => 35,
                    'shortTotal' => 20,
                    'shortCap' => 10,
                    'longTotal' => 6,
                    'longCap' => 3,
                ];
        };

        if ($subject !== '') {
            Http::cachedJson([
                'ok' => true,
                'subjectId' => $subject,
                'blueprint' => $buildBlueprint($subject),
            ], 3600);
        }

        $blueprints = [];
        foreach ($this->notes->subjectsIndex() as $row) {
            if (is_array($row) && !empty($row['i'])) {
                $sid = (string) $row['i'];
                $blueprints[$sid] = $buildBlueprint($sid);
            }
        }

        Http::cachedJson([
            'ok' => true,
            'patterns' => [
                '100M' => $buildBlueprint('mathematics'),
                '70M' => $buildBlueprint('physics'),
            ],
            'blueprints' => $blueprints,
        ], 3600);
    }

    /**
     * GET /api/feeds/app-release — Cached GitHub latest Android APK release metadata (1h TTL).
     */
    public function appRelease(): never
    {
        $fallback = [
            'ok' => true,
            'tag' => 'Android 7.0+',
            'url' => 'https://github.com/abhyasos/abhyasos/releases/latest',
            'htmlUrl' => 'https://github.com/abhyasos/abhyasos/releases/latest',
            'releasesUrl' => 'https://github.com/abhyasos/abhyasos/releases',
            'isFallback' => true,
            'source' => 'fallback',
        ];

        $ttl = 3600;
        $cacheDir = Env::resolvePath('database/cache');
        if (!is_dir($cacheDir)) {
            if (!@mkdir($cacheDir, 0750, true) && !is_dir($cacheDir)) {
                $cacheDir = rtrim(sys_get_temp_dir(), '/\\');
            }
        }
        $cacheFile = (is_dir($cacheDir) && is_writable($cacheDir))
            ? $cacheDir . '/app_release.json'
            : rtrim(sys_get_temp_dir(), '/\\') . '/abhyasos_app_release.json';

        $stale = null;
        if (is_file($cacheFile) && is_readable($cacheFile)) {
            $rawCached = file_get_contents($cacheFile);
            if ($rawCached !== false) {
                $decodedCached = json_decode($rawCached, true);
                if (is_array($decodedCached) && !empty($decodedCached['tag']) && !empty($decodedCached['url'])) {
                    $stale = $decodedCached;
                    $mtime = filemtime($cacheFile);
                    $age = $mtime !== false ? (time() - $mtime) : $ttl;
                    $effectiveTtl = !empty($decodedCached['isFallback']) ? 300 : $ttl;
                    if ($age >= 0 && $age < $effectiveTtl) {
                        Http::cachedJson($decodedCached, 1800);
                    }
                }
            }
        }

        $apiUrl = 'https://api.github.com/repos/abhyasos/abhyasos/releases/latest';
        $body = null;
        if (function_exists('curl_init')) {
            $ch = curl_init($apiUrl);
            if ($ch !== false) {
                curl_setopt_array($ch, [
                    CURLOPT_RETURNTRANSFER => true,
                    CURLOPT_TIMEOUT => 4,
                    CURLOPT_CONNECTTIMEOUT => 3,
                    CURLOPT_FOLLOWLOCATION => true,
                    CURLOPT_HTTPHEADER => [
                        'Accept: application/vnd.github+json',
                        'User-Agent: AbhyasOS-PHP/1.0',
                    ],
                ]);
                $resp = curl_exec($ch);
                $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
                unset($ch);
                if (is_string($resp) && $code >= 200 && $code < 300) {
                    $body = $resp;
                }
            }
        } elseif (filter_var((string) ini_get('allow_url_fopen'), FILTER_VALIDATE_BOOLEAN)) {
            $ctx = stream_context_create([
                'http' => [
                    'method' => 'GET',
                    'timeout' => 4,
                    'header' => "Accept: application/vnd.github+json\r\nUser-Agent: AbhyasOS-PHP/1.0\r\n",
                ],
            ]);
            $resp = @file_get_contents($apiUrl, false, $ctx);
            if (is_string($resp) && $resp !== '') {
                $body = $resp;
            }
        }

        if (is_string($body)) {
            $data = json_decode($body, true);
            if (is_array($data)) {
                $apkUrl = '';
                if (is_array($data['assets'] ?? null)) {
                    foreach ($data['assets'] as $asset) {
                        if (!is_array($asset)) {
                            continue;
                        }
                        $name = (string) ($asset['name'] ?? '');
                        $dlUrl = (string) ($asset['browser_download_url'] ?? '');
                        if ($name !== '' && str_ends_with(strtolower($name), '.apk') && preg_match('#^https://#i', $dlUrl) === 1) {
                            $apkUrl = $dlUrl;
                            break;
                        }
                    }
                }
                $tag = trim((string) ($data['tag_name'] ?? ''));
                if ($tag === '') {
                    $tag = $fallback['tag'];
                }
                $htmlUrl = trim((string) ($data['html_url'] ?? ''));
                if (preg_match('#^https://#i', $htmlUrl) !== 1) {
                    $htmlUrl = $fallback['url'];
                }
                $payload = [
                    'ok' => true,
                    'tag' => $tag,
                    'url' => $apkUrl !== '' ? $apkUrl : $htmlUrl,
                    'htmlUrl' => $htmlUrl,
                    'releasesUrl' => $fallback['releasesUrl'],
                    'isFallback' => false,
                    'source' => 'github',
                    'cachedAt' => gmdate('c'),
                ];
                $encoded = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                if ($encoded !== false) {
                    @file_put_contents($cacheFile, $encoded, LOCK_EX); // best-effort cache write
                }
                Http::cachedJson($payload, 1800);
            }
        }

        if (is_array($stale)) {
            $stale['stale'] = true;
            @touch($cacheFile); // best-effort cache write
            Http::cachedJson($stale, 300);
        }

        $fallbackEncoded = json_encode($fallback, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($fallbackEncoded !== false) {
            @file_put_contents($cacheFile, $fallbackEncoded, LOCK_EX); // best-effort cache write
        }
        Http::cachedJson($fallback, 300);
    }

    /**
     * GET /api/feeds/notifications — Targeted exam popup notifications feed.
     * Reads public/uploads/latest_notifications.json if present, filters legacy/archive
     * entries, decodes HTML entities, and returns an empty list if none are current.
     */
    public function notifications(): never
    {
        $feedPath = dirname(__DIR__, 2) . '/public/uploads/latest_notifications.json';
        $items = [];
        if (is_file($feedPath) && is_readable($feedPath)) {
            $raw = file_get_contents($feedPath);
            $decoded = is_string($raw) ? json_decode($raw, true) : null;
            if (is_array($decoded['items'] ?? null)) {
                $minYear = max(2025, (int) date('Y') - 1);
                foreach ($decoded['items'] as $it) {
                    if (!is_array($it)) {
                        continue;
                    }
                    $title = $this->decodeEntities((string) ($it['title'] ?? ''));
                    $url = trim((string) ($it['url'] ?? ''));
                    if ($title === '' || preg_match('/^(?:view|download)\s*\([^)]*\)\s*$/i', $title) === 1) {
                        continue;
                    }
                    if (!$this->isCurrentNotificationItem($title, $url, (string) ($it['source_id'] ?? ''), $minYear)) {
                        continue;
                    }
                    $it['title'] = $title;
                    if (isset($it['summary']) && is_string($it['summary'])) {
                        $it['summary'] = $this->decodeEntities($it['summary']);
                    }
                    if (isset($it['source']) && is_string($it['source'])) {
                        $it['source'] = $this->decodeEntities($it['source']);
                    }
                    $items[] = $it;
                }
            }
        }
        Http::json(['ok' => true, 'items' => array_values($items)]);
    }

    private function decodeEntities(string $value): string
    {
        $cur = str_replace(["\xc2\xa0", '&nbsp;'], ' ', $value);
        for ($i = 0; $i < 4; $i++) {
            $next = html_entity_decode($cur, ENT_QUOTES | ENT_HTML5, 'UTF-8');
            if ($next === $cur) {
                break;
            }
            $cur = $next;
        }
        $cur = str_replace("\xc2\xa0", ' ', $cur);
        return trim((string) (preg_replace('/\s+/u', ' ', $cur) ?? $cur));
    }

    private function isCurrentNotificationItem(string $title, string $url, string $sourceId, int $minYear): bool
    {
        $haystack = $title . ' ' . $url;
        if (preg_match('/\b(?:DUET|UGC[\s\-]?NET|JNUEE|CEEB|NCHM|IGNOU|CMAT|GPAT|CSIR[\s\-]?UGC|ASSAM\s+OLYMPIAD)\b/i', $haystack) === 1) {
            return false;
        }
        $years = [];
        if (preg_match_all('/\b(20\d{2})\b/', $haystack, $m)) {
            foreach ($m[1] as $y) {
                $years[] = (int) $y;
            }
        }
        if ($years !== []) {
            if (max($years) < $minYear) {
                return false;
            }
        } elseif ($sourceId === 'nta-main') {
            return false;
        }
        return true;
    }

    private function resolveOfficialNoticeYear(string $title, string $url, mixed $fallbackYear): int|string|null
    {
        if (preg_match('/\b(?:JEE|NEET|CBSE|BSEB|NTA)[\s\-\x{2013}\x{2014}()A-Za-z]*(202[0-9]|203[0-5])\b/iu', $title, $m) === 1) {
            return (int) $m[1];
        }
        if (preg_match('/\b(202[0-9]|203[0-5])\s*(?:Session|Re-?Exam|Result|Admit|Bulletin|Syllabus)\b/i', $title, $m) === 1) {
            return (int) $m[1];
        }
        if ($url !== '' && preg_match('/\/uploads\/(20\d{2})\//', $url, $m) === 1) {
            return (int) $m[1];
        }
        if (preg_match('/\b(202[0-9]|203[0-5])\b/', $title, $m) === 1) {
            return (int) $m[1];
        }
        return is_numeric($fallbackYear) ? (int) $fallbackYear : ($fallbackYear !== '' ? (string) $fallbackYear : null);
    }

    private function transformOfficialFeed(mixed $data, string $type): mixed
    {
        if (in_array($type, ['notices', 'bseb', 'cbse'], true) && is_array($data)) {
            $out = [];
            foreach ($data as $item) {
                if (!is_array($item)) {
                    continue;
                }
                if (($item['status'] ?? '') === 'trash' || ($item['status'] ?? '') === 'draft' || !empty($item['deletedAt'])) {
                    continue;
                }
                $scope = strtolower(trim((string) ($item['scope'] ?? '')));
                $isBseb = $scope === 'bseb' || ($scope === '' && str_starts_with(strtolower((string) ($item['id'] ?? '')), 'bseb'));
                if ($type === 'bseb' && !$isBseb) {
                    continue;
                }
                if ($type === 'cbse' && $isBseb) {
                    continue;
                }
                foreach (['titleEn', 'titleHi', 'summaryEn', 'summaryHi', 'category', 'circularNo', 'title'] as $k) {
                    if (isset($item[$k]) && is_string($item[$k])) {
                        $item[$k] = $this->decodeEntities($item[$k]);
                    }
                }
                $out[] = $item;
            }
            return array_values($out);
        }

        if (in_array($type, ['jee', 'neet'], true) && is_array($data)) {
            if (is_array($data['history'] ?? null)) {
                foreach ($data['history'] as $hk => $hv) {
                    if (is_string($hv)) {
                        $data['history'][$hk] = $this->decodeEntities($hv);
                    }
                }
            }
            if (is_array($data['notifications'] ?? null)) {
                $examTag = $type === 'neet' ? 'NEET (UG)' : 'JEE (Main)';
                $seen = [];
                $cleaned = [];
                foreach ($data['notifications'] as $item) {
                    if (!is_array($item)) {
                        continue;
                    }
                    $rawTitle = $this->decodeEntities((string) ($item['title'] ?? ''));
                    if ($rawTitle === '' || preg_match('/^(?:view|download|click\s*here)\s*(?:\([^)]*\))?\s*$/i', $rawTitle) === 1) {
                        continue;
                    }
                    $url = trim((string) ($item['url'] ?? ''));
                    $yr = $this->resolveOfficialNoticeYear($rawTitle, $url, $item['year'] ?? '');
                    if (preg_match('/^(?:f\.?a\.?q\.?s?|information bulletin|syllabus|public notice)$/i', $rawTitle) === 1) {
                        $rawTitle = $yr !== null && $yr !== ''
                            ? "{$examTag} {$yr} — {$rawTitle}"
                            : "{$examTag} — {$rawTitle}";
                    }
                    $dedupeKey = mb_strtolower($rawTitle, 'UTF-8') . '::' . mb_strtolower($url !== '' ? $url : (string) $yr, 'UTF-8');
                    if (isset($seen[$dedupeKey])) {
                        continue;
                    }
                    $seen[$dedupeKey] = true;
                    $item['title'] = $rawTitle;
                    $item['year'] = $yr;
                    if (isset($item['source']) && is_string($item['source'])) {
                        $src = $this->decodeEntities($item['source']);
                        if (is_numeric($yr) && preg_match('/^(JEE Main Public Notices)\s+\d{4}$/i', $src, $sm) === 1) {
                            $src = $sm[1] . ' ' . $yr;
                        }
                        $item['source'] = $src;
                    }
                    $cleaned[] = $item;
                }
                usort($cleaned, static fn (array $a, array $b): int => ((int) ($b['year'] ?? 0)) <=> ((int) ($a['year'] ?? 0)));
                $data['notifications'] = $cleaned;
            }
            return $data;
        }

        return $data;
    }
}
