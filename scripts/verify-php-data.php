<?php
declare(strict_types=1);

/**
 * scripts/verify-php-data.php
 *
 * Reports present vs missing AbhyasOS data files under apps/php/data/notes_data/,
 * compared against subjects_index.json (chapters) and model_papers/index.json
 * (model papers), plus practice_bank / neet_jee_bank presence.
 *
 * Usage:
 *   php scripts/verify-php-data.php [--notes-data-dir <path>] [--verify-sha256 <bundles/index.json>]
 *
 * Exit code: 0 if everything expected is present; 1 if anything is missing or fails verification.
 */

$root = __DIR__ . '/..';
$phpRoot = "$root/apps/php";

$notesDataDir = null;
$verifySha256 = null;

$args = $_SERVER['argv'] ?? [];
array_shift($args); // drop script name
for ($i = 0; $i < count($args); $i++) {
    $a = $args[$i];
    if ($a === '--notes-data-dir' && isset($args[$i + 1])) {
        $notesDataDir = $args[++$i];
        continue;
    }
    if ($a === '--verify-sha256' && isset($args[$i + 1])) {
        $verifySha256 = $args[++$i];
        continue;
    }
    if ($a === '-h' || $a === '--help') {
        echo "Usage: php scripts/verify-php-data.php [--notes-data-dir <path>] [--verify-sha256 <bundles/index.json>]\n";
        echo "Reports present vs missing chapters, question banks, and model papers.\n";
        exit(0);
    }
}

if ($notesDataDir === null) {
    // Respect apps/php/.env NOTES_DATA_DIR if present, else default.
    $envFile = "$phpRoot/.env";
    if (is_file($envFile)) {
        foreach (file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
            $line = trim($line);
            if ($line === '' || str_starts_with($line, '#')) {
                continue;
            }
            if (str_starts_with($line, 'NOTES_DATA_DIR=')) {
                $notesDataDir = substr($line, strlen('NOTES_DATA_DIR='));
                break;
            }
        }
    }
    $notesDataDir = $notesDataDir ?? 'data/notes_data';
}
if (!is_string($notesDataDir) || $notesDataDir === '' || $notesDataDir[0] !== '/') {
    $notesDataDir = "$phpRoot/$notesDataDir";
}
$notesDataDir = realpath($notesDataDir) ?? $notesDataDir;

$failures = 0;
$checks = 0;

function note(string $msg): void
{
    echo "   $msg\n";
}

function ok(string $msg): void
{
    global $checks;
    $checks++;
    echo "   [OK] $msg\n";
}

function miss(string $msg): void
{
    global $failures, $checks;
    $checks++;
    $failures++;
    echo "   [MISSING] $msg\n";
}

echo "=== AbhyasOS PHP data verification ===\n";
echo "NOTES_DATA_DIR: $notesDataDir\n\n";

// ------------------------------------------------------------------
// 1. subjects_index.json -> chapter presence
// ------------------------------------------------------------------
$subjectsIndexPath = "$notesDataDir/subjects_index.json";
if (!is_file($subjectsIndexPath)) {
    echo "[FATAL] subjects_index.json not found at $subjectsIndexPath\n";
    exit(2);
}
$subjects = json_decode(file_get_contents($subjectsIndexPath), true);
if (!is_array($subjects)) {
    echo "[FATAL] subjects_index.json did not decode to an array\n";
    exit(2);
}
echo "Subjects indexed: " . count($subjects) . " (expected 79)\n";

$expectedChapters = 0;
$presentChapters = 0;
$missing = [];

foreach ($subjects as $subject) {
    $subjectId = (string) ($subject['i'] ?? 'unknown');
    $chapters = $subject['c'] ?? [];
    if (!is_array($chapters)) {
        continue;
    }
    foreach ($chapters as $chapter) {
        $chapterId = (int) ($chapter['i'] ?? 0);
        $relFile = $chapter['f'] ?? '';
        if ($chapterId === 0 || $relFile === '') {
            continue;
        }
        $expectedChapters++;
        $fullPath = rtrim($notesDataDir, '/') . '/' . ltrim($relFile, '/');
        if (is_file($fullPath)) {
            $presentChapters++;
        } else {
            $missing[] = "$subjectId/ch$chapterId ($relFile)";
        }
    }
}

echo "Expected chapters: $expectedChapters (expected 1,110)\n";
echo "Present chapters:  $presentChapters\n";
echo "Missing chapters:  " . count($missing) . "\n";
if ($missing !== []) {
    foreach (array_slice($missing, 0, 40) as $m) {
        miss("chapter $m");
    }
    if (count($missing) > 40) {
        note("…and " . (count($missing) - 40) . " more missing chapters.");
    }
} else {
    ok("all $expectedChapters chapters present on disk");
}

// ------------------------------------------------------------------
// 2. SHA-256 verification against bundles/index.json (optional)
// ------------------------------------------------------------------
if ($verifySha256 !== null && is_file($verifySha256)) {
    $bundleIndex = json_decode(file_get_contents($verifySha256), true);
    $bundles = $bundleIndex['bundles'] ?? [];
    $shaChecked = 0;
    $shaFailed = 0;
    foreach ($bundles as $bundle) {
        foreach ($bundle['files'] ?? [] as $file) {
            $path = $file['path'] ?? '';
            $sha = $file['sha256'] ?? '';
            if ($path === '' || $sha === '') {
                continue;
            }
            $fullPath = rtrim($notesDataDir, '/') . '/' . ltrim($path, '/');
            if (!is_file($fullPath)) {
                continue; // reported missing above
            }
            $shaChecked++;
            $actual = hash_file('sha256', $fullPath);
            if ($actual !== $sha) {
                $shaFailed++;
                miss("SHA-256 mismatch: $path");
            }
        }
    }
    if ($shaFailed === 0) {
        ok("SHA-256 verified for $shaChecked file(s) from bundles/index.json");
    }
} elseif ($verifySha256 !== null) {
    note("bundles/index.json not found at $verifySha256; skipping SHA-256 verification.");
}

// ------------------------------------------------------------------
// 3. Question banks
// ------------------------------------------------------------------
foreach (['practice_bank', 'neet_jee_bank'] as $bank) {
    $bankDir = "$notesDataDir/$bank";
    $count = is_dir($bankDir) ? (int) count(glob("$bankDir/*.json")) : 0;
    echo "$bank: $count JSON file(s)\n";
    if ($count === 0) {
        miss("$bank has no JSON files");
    } else {
        ok("$bank has $count JSON file(s)");
    }
}

// ------------------------------------------------------------------
// 4. Model papers vs model_papers/index.json
// ------------------------------------------------------------------
$mpIndexPath = "$notesDataDir/model_papers/index.json";
$mpExpected = 0;
$mpIndex = [];
if (is_file($mpIndexPath)) {
    $mpIndex = json_decode(file_get_contents($mpIndexPath), true);
    $mpExpected = is_array($mpIndex) ? count($mpIndex) : 0;
    echo "model_papers indexed: $mpExpected (expected 116)\n";
}
$mpDir = "$notesDataDir/model_papers";
$mpPresent = 0;
$mpMissing = [];
$indexIds = [];
if (is_array($mpIndex)) {
    foreach ($mpIndex as $entry) {
        $indexIds[] = (string) ($entry['id'] ?? $entry['file'] ?? '');
    }
}
if (is_dir($mpDir)) {
    foreach (glob("$mpDir/*.json") as $f) {
        $base = basename($f, '.json');
        if ($base === 'index') {
            continue;
        }
        $mpPresent++;
        if ($indexIds !== [] && !in_array($base, $indexIds, true)) {
            note("model paper not in index: $base");
        }
    }
    if ($mpExpected > 0 && $indexIds !== []) {
        foreach ($indexIds as $id) {
            if ($id === '' || !is_file("$mpDir/$id.json")) {
                $mpMissing[] = $id;
            }
        }
    }
}
echo "model_papers present: $mpPresent\n";
if ($mpMissing !== []) {
    foreach ($mpMissing as $id) {
        miss("model paper missing: $id.json");
    }
} elseif ($mpExpected > 0) {
    ok("all $mpExpected model papers present");
}

// ------------------------------------------------------------------
// Summary
// ------------------------------------------------------------------
echo "\n=== Summary ===\n";
$chapterMissing = $expectedChapters - $presentChapters;
echo "Chapters:   $presentChapters / $expectedChapters present ($chapterMissing missing)\n";
echo "Total checks: $checks, failures: $failures\n";
if ($failures > 0) {
    echo "RESULT: FAIL — $failures issue(s) found.\n";
    exit(1);
}
echo "RESULT: PASS — all expected data present.\n";
exit(0);
