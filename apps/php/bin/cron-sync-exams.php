<?php
declare(strict_types=1);

/**
 * AbhyasOS Official Exam & Registration Notice Sync (Cron Job)
 *
 * Run via Linux crontab on Oracle Server 1 (every 6 hours):
 *   0 0,6,12,18 * * * php /var/www/abhyasos/bin/cron-sync-exams.php >> /var/log/abhyasos-cron.log 2>&1
 *
 * Options:
 *   --dry-run   Fetch & parse without writing state or notification feed files.
 *
 * Writes:
 *   - data/cron_seen_notices.json              (dedup state)
 *   - public/uploads/latest_notifications.json (popup notification feed for website & Android app)
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("CLI only.\n");
}

$dryRun = in_array('--dry-run', $argv ?? [], true);
$rootDir = dirname(__DIR__);
if (is_file($rootDir . '/autoload.php')) {
    require_once $rootDir . '/autoload.php';
}
use App\Support\JobRunner;
$statePath = $rootDir . '/data/cron_seen_notices.json';
$feedPath = $rootDir . '/public/uploads/latest_notifications.json';

$jobRunner = new JobRunner('cron_sync_exams');
if (!$jobRunner->start()) {
    echo "[{$nowIso}] SKIP: Another cron_sync_exams run is already in progress.\n";
    exit(0);
}
$sources = [
    [
        'id' => 'jee-main',
        'name' => 'JEE Main (NTA)',
        'url' => 'https://jeemain.nta.nic.in/',
        'target_exam' => 'jee',
    ],
    [
        'id' => 'jee-adv',
        'name' => 'JEE Advanced',
        'url' => 'https://jeeadv.ac.in/',
        'target_exam' => 'jee',
    ],
    [
        'id' => 'neet-ug',
        'name' => 'NEET UG (NTA)',
        'url' => 'https://neet.nta.nic.in/',
        'target_exam' => 'neet',
    ],
    [
        'id' => 'bseb',
        'name' => 'Bihar Board (BSEB)',
        'url' => 'https://biharboardonline.bihar.gov.in/',
        'target_exam' => 'bseb',
    ],
    [
        'id' => 'bseb-sr',
        'name' => 'BSEB Senior Secondary',
        'url' => 'https://seniorsecondary.biharboardonline.com/',
        'target_exam' => 'bseb',
    ],
    [
        'id' => 'cbse',
        'name' => 'CBSE Official',
        'url' => 'https://www.cbse.gov.in/cbsenew/cbse.html',
        'target_exam' => 'cbse',
    ],
    [
        'id' => 'cbse-academic',
        'name' => 'CBSE Academic',
        'url' => 'https://cbseacademic.nic.in/',
        'target_exam' => 'cbse',
    ],
    [
        'id' => 'iiser-iat',
        'name' => 'IISER IAT',
        'url' => 'https://iiseradmission.in/',
        'target_exam' => 'iiser_iat',
    ],
    [
        'id' => 'navodaya-jnvst',
        'name' => 'Navodaya Vidyalaya (JNVST)',
        'url' => 'https://navodaya.gov.in/',
        'target_exam' => 'under10_entrance',
    ],
    [
        'id' => 'sainik-aissee',
        'name' => 'Sainik School (AISSEE)',
        'url' => 'https://exams.nta.ac.in/AISSEE/',
        'target_exam' => 'under10_entrance',
    ],
];

$keywords = [
    'registration' => '/\b(registration|apply|application|form|deadline|last date|re-?open)\b/i',
    'admit_card'   => '/\b(admit\s*card|hall\s*ticket|city\s*intimation|exam\s*city)\b/i',
    'result'       => '/\b(result|score\s*card|answer\s*key|rank|cut-?off|merit)\b/i',
    'exam_notice'  => '/\b(exam|schedule|date\s*sheet|time\s*table|notification|notice|circular|bulletin|syllabus)\b/i',
];

function fetchHtml(string $url): ?string
{
    $ch = curl_init($url);
    if ($ch === false) {
        return null;
    }
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_MAXREDIRS => 4,
        CURLOPT_TIMEOUT => 20,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_USERAGENT => 'AbhyasOS-NoticeBot/1.0 (+https://abhyasos.dpdns.org)',
    ]);
    $body = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    if (PHP_VERSION_ID < 80000) {
        curl_close($ch);
    }

    if (!is_string($body) || $body === '' || $status < 200 || $status >= 400) {
        return null;
    }
    return $body;
}

function resolveUrl(string $base, string $href): string
{
    $href = trim($href);
    if ($href === '' || str_starts_with($href, '#') || stripos($href, 'javascript:') === 0) {
        return '';
    }
    if (preg_match('#^https?://#i', $href)) {
        return $href;
    }
    $parts = parse_url($base);
    if (!$parts || empty($parts['scheme']) || empty($parts['host'])) {
        return '';
    }
    $origin = $parts['scheme'] . '://' . $parts['host'];
    if (str_starts_with($href, '/')) {
        return $origin . $href;
    }
    return $origin . '/' . ltrim($href, '/');
}

function detectCategory(string $text, array $keywords): ?string
{
    foreach ($keywords as $cat => $regex) {
        if (preg_match($regex, $text)) {
            return $cat;
        }
    }
    return null;
}

$seen = [];
if (is_file($statePath)) {
    $raw = file_get_contents($statePath);
    $decoded = is_string($raw) ? json_decode($raw, true) : null;
    if (is_array($decoded)) {
        $seen = $decoded;
    }
}

function decodeHtmlEntitiesClean(string $text): string
{
    $cur = str_replace(["\xc2\xa0", '&nbsp;'], ' ', $text);
    for ($i = 0; $i < 4; $i++) {
        $next = html_entity_decode($cur, ENT_QUOTES | ENT_HTML5, 'UTF-8');
        if ($next === $cur) {
            break;
        }
        $cur = $next;
    }
    $cur = str_replace("\xc2\xa0", ' ', $cur);
    return trim((string) (preg_replace('/\s+/u', ' ', strip_tags($cur)) ?? $cur));
}

function isCurrentExamNotice(string $title, string $url, string $sourceId, int $minYear): bool
{
    if ($title === '' || strlen($title) < 12 || strlen($title) > 220) {
        return false;
    }
    if (preg_match('/^(?:view|download|click\s*here)\s*(?:\([^)]*\))?\s*$/i', $title) === 1) {
        return false;
    }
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

$minNoticeYear = max(2025, (int) date('Y') - 1);
$feed = [];
$prunedStale = false;
if (is_file($feedPath)) {
    $raw = file_get_contents($feedPath);
    $decoded = is_string($raw) ? json_decode($raw, true) : null;
    if (is_array($decoded['items'] ?? null)) {
        foreach ($decoded['items'] as $oldItem) {
            if (!is_array($oldItem)) {
                $prunedStale = true;
                continue;
            }
            $cleanTitle = decodeHtmlEntitiesClean((string) ($oldItem['title'] ?? ''));
            $oldUrl = trim((string) ($oldItem['url'] ?? ''));
            $oldSrc = (string) ($oldItem['source_id'] ?? '');
            if (!isCurrentExamNotice($cleanTitle, $oldUrl, $oldSrc, $minNoticeYear)) {
                $prunedStale = true;
                continue;
            }
            if ($cleanTitle !== ($oldItem['title'] ?? '')) {
                $oldItem['title'] = $cleanTitle;
                $prunedStale = true;
            }
            $feed[] = $oldItem;
        }
    }
}

$nowIso = gmdate('c');
$newItems = [];

foreach ($sources as $src) {
    $html = fetchHtml($src['url']);
    if ($html === null) {
        echo "[{$nowIso}] WARN {$src['id']}: fetch failed or non-2xx, skipping.\n";
        continue;
    }

    if (!preg_match_all('/<a\s+[^>]*href=["\']([^"\']+)["\'][^>]*>(.*?)<\/a>/is', $html, $matches, PREG_SET_ORDER)) {
        continue;
    }

    $foundForSource = 0;
    foreach ($matches as $m) {
        $url = resolveUrl($src['url'], decodeHtmlEntitiesClean($m[1]));
        $title = decodeHtmlEntitiesClean($m[2]);

        if ($url === '' || !isCurrentExamNotice($title, $url, $src['id'], $minNoticeYear)) {
            continue;
        }
        $category = detectCategory($title, $keywords);
        if ($category === null) {
            continue;
        }

        $id = substr(hash('sha256', $src['id'] . '|' . $url . '|' . $title), 0, 16);
        if (isset($seen[$id])) {
            continue;
        }

        $item = [
            'id' => $id,
            'title' => $title,
            'url' => $url,
            'source' => $src['name'],
            'source_id' => $src['id'],
            'target_exam' => $src['target_exam'],
            'category' => $category,
            'created_at' => $nowIso,
        ];
        $newItems[] = $item;
        $seen[$id] = $nowIso;
        $foundForSource++;
        if ($foundForSource >= 5) {
            break; // cap per source per run to avoid noise
        }
    }

    echo "[{$nowIso}] OK {$src['id']}: {$foundForSource} new notices.\n";
}

if (empty($newItems) && !$prunedStale) {
    echo "[{$nowIso}] DONE: No new notices.\n";
    $jobRunner->finish('ok');
    exit(0);
}

/**
 * Optional AI polish: if global AI config has an API key (OpenAI-compatible or Gemini)
 * and auto_publish is enabled, ask AI to format short, crisp headlines + 1-line summaries.
 */
$aiCfg = null;
if (class_exists(\App\Config\Database::class)) {
    try {
        $pdo = \App\Config\Database::pdo();
        $stmt = $pdo->prepare('SELECT setting_value FROM site_settings WHERE setting_key = :k LIMIT 1');
        $stmt->execute([':k' => 'ai_global_config']);
        $rawAi = $stmt->fetchColumn();
        $dec = is_string($rawAi) ? json_decode($rawAi, true) : null;
        if (is_array($dec)) {
            $aiCfg = $dec;
        }
    } catch (\Throwable $e) {
        // Safe fallback to rule-based formatting
    }
}

$categoryLabels = [
    'registration' => 'Registration',
    'admit_card'   => 'Admit Card',
    'result'       => 'Result',
    'exam_notice'  => 'Exam Notice',
];

foreach ($newItems as &$ni) {
    $ni['badge'] = $categoryLabels[$ni['category']] ?? 'Exam Notice';
    $ni['priority'] = in_array($ni['category'], ['registration', 'admit_card', 'result'], true) ? 'high' : 'normal';
    $ni['summary'] = $ni['source'] . ' — ' . ($categoryLabels[$ni['category']] ?? 'Official Update');
}
unset($ni);

if (
    !$dryRun
    && is_array($aiCfg)
    && !empty($aiCfg['auto_publish'])
    && (
        (!empty($aiCfg['base_url']) && !empty($aiCfg['api_key']) && !empty($aiCfg['model']))
        || !empty($aiCfg['gemini_api_key'])
    )
) {
    $batchPrompt = "Rewrite each exam notice into a crisp <=90-char headline and a helpful 1-line student summary (English/Hinglish). Respond ONLY with a valid JSON array of objects [{\"id\":\"...\",\"title\":\"...\",\"summary\":\"...\",\"priority\":\"high|normal\"}]:\n"
        . json_encode(array_map(fn($x) => [
            'id' => $x['id'],
            'source' => $x['source'],
            'category' => $x['category'],
            'raw_title' => $x['title'],
        ], $newItems), JSON_UNESCAPED_UNICODE);

    $aiText = null;
    if (!empty($aiCfg['base_url']) && !empty($aiCfg['api_key']) && !empty($aiCfg['model'])) {
        $ep = rtrim((string) $aiCfg['base_url'], '/');
        if (!str_ends_with($ep, '/chat/completions')) {
            $ep .= '/chat/completions';
        }
        $ch = curl_init($ep);
        if ($ch !== false) {
            curl_setopt_array($ch, [
                CURLOPT_POST => true,
                CURLOPT_POSTFIELDS => json_encode([
                    'model' => $aiCfg['model'],
                    'messages' => [
                        ['role' => 'system', 'content' => 'Return valid JSON only. No markdown fences.'],
                        ['role' => 'user', 'content' => $batchPrompt],
                    ],
                    'temperature' => 0.2,
                ]),
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => 30,
                CURLOPT_HTTPHEADER => [
                    'Content-Type: application/json',
                    'Authorization: Bearer ' . $aiCfg['api_key'],
                ],
            ]);
            $res = curl_exec($ch);
            $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
            if (PHP_VERSION_ID < 80000) {
                curl_close($ch);
            }
            if (is_string($res) && $code >= 200 && $code < 300) {
                $d = json_decode($res, true);
                $aiText = $d['choices'][0]['message']['content'] ?? null;
            }
        }
    }

    if (!is_string($aiText) && !empty($aiCfg['gemini_api_key'])) {
        $ep = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=' . rawurlencode((string) $aiCfg['gemini_api_key']);
        $ch = curl_init($ep);
        if ($ch !== false) {
            curl_setopt_array($ch, [
                CURLOPT_POST => true,
                CURLOPT_POSTFIELDS => json_encode(['contents' => [['parts' => [['text' => $batchPrompt]]]]]),
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => 30,
                CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
            ]);
            $res = curl_exec($ch);
            $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
            if (PHP_VERSION_ID < 80000) {
                curl_close($ch);
            }
            if (is_string($res) && $code >= 200 && $code < 300) {
                $d = json_decode($res, true);
                $aiText = $d['candidates'][0]['content']['parts'][0]['text'] ?? null;
            }
        }
    }

    if (is_string($aiText) && trim($aiText) !== '') {
        $cleanJson = preg_replace('/^```(?:json)?\s*|\s*```$/m', '', trim($aiText));
        $parsed = json_decode((string) $cleanJson, true);
        if (is_array($parsed)) {
            $byId = [];
            foreach ($parsed as $row) {
                if (is_array($row) && !empty($row['id'])) {
                    $byId[(string) $row['id']] = $row;
                }
            }
            foreach ($newItems as &$ni) {
                if (isset($byId[$ni['id']])) {
                    if (!empty($byId[$ni['id']]['title'])) {
                        $ni['title'] = substr(trim((string) $byId[$ni['id']]['title']), 0, 140);
                    }
                    if (!empty($byId[$ni['id']]['summary'])) {
                        $ni['summary'] = substr(trim((string) $byId[$ni['id']]['summary']), 0, 260);
                    }
                    if (in_array($byId[$ni['id']]['priority'] ?? '', ['high', 'normal'], true)) {
                        $ni['priority'] = $byId[$ni['id']]['priority'];
                    }
                }
            }
            unset($ni);
            echo "[{$nowIso}] AI: Formatted " . count($byId) . " notice(s) cleanly.\n";
        }
    }
}

$merged = array_slice(array_merge($newItems, $feed), 0, 30);

if ($dryRun) {
    echo "[{$nowIso}] DRY-RUN: Would write " . count($newItems) . " new notices (total feed: " . count($merged) . ").\n";
    $jobRunner->finish('ok');
    exit(0);
}

@mkdir(dirname($statePath), 0755, true);
@mkdir(dirname($feedPath), 0755, true);

// Keep dedup state bounded to most recent 500 entries
if (count($seen) > 500) {
    $seen = array_slice($seen, -500, null, true);
}

file_put_contents($statePath, json_encode($seen, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));
file_put_contents($feedPath, json_encode([
    'updated_at' => $nowIso,
    'count' => count($merged),
    'items' => $merged,
], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE));

$jobRunner->finish('ok');
echo "[{$nowIso}] DONE: Published " . count($newItems) . " new popup notification(s) to latest_notifications.json.\n";
