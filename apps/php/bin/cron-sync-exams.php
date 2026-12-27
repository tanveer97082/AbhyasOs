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
$statePath = $rootDir . '/data/cron_seen_notices.json';
$feedPath = $rootDir . '/public/uploads/latest_notifications.json';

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
        'id' => 'nta-main',
        'name' => 'NTA Official Notices',
        'url' => 'https://nta.ac.in/NoticeBoardArchive',
        'target_exam' => 'competitive',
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
    curl_close($ch);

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

$feed = [];
if (is_file($feedPath)) {
    $raw = file_get_contents($feedPath);
    $decoded = is_string($raw) ? json_decode($raw, true) : null;
    if (is_array($decoded['items'] ?? null)) {
        $feed = $decoded['items'];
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
        $url = resolveUrl($src['url'], html_entity_decode($m[1], ENT_QUOTES | ENT_HTML5, 'UTF-8'));
        $title = trim(preg_replace('/\s+/', ' ', strip_tags(html_entity_decode($m[2], ENT_QUOTES | ENT_HTML5, 'UTF-8'))));

        if ($url === '' || strlen($title) < 12 || strlen($title) > 220) {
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

if (empty($newItems)) {
    echo "[{$nowIso}] DONE: No new notices.\n";
    exit(0);
}

$merged = array_slice(array_merge($newItems, $feed), 0, 30);

if ($dryRun) {
    echo "[{$nowIso}] DRY-RUN: Would write " . count($newItems) . " new notices (total feed: " . count($merged) . ").\n";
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

echo "[{$nowIso}] DONE: Published " . count($newItems) . " new popup notification(s) to latest_notifications.json.\n";
