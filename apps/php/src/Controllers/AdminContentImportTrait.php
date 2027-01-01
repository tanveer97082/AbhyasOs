<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Config\Env;
use App\Middleware\RoleMiddleware;
use App\Support\AuditLogger;
use App\Support\Catalog;
use App\Support\Http;

/**
 * Safe content import dry-run, rollback snapshot, and provenance handlers for AdminController.
 */
trait AdminContentImportTrait
{
    // ==================== Phase 7.5 — Safe imports & provenance ====================

    /**
     * POST /api/admin/content/import-dry-run
     * Dry-run validation of CSV/JSON import: row errors, duplicate handling.
     * Does not persist anything.
     */
    public function contentImportDryRun(): never
    {
        $actor = RoleMiddleware::requireCan('content.import');
        $body = Http::jsonBody();
        $json = $body['json'] ?? null;
        $mode = strtolower(trim((string) ($body['mode'] ?? 'append')));
        $class = trim((string) ($body['class'] ?? 'class12'));
        $subject = strtolower(trim((string) ($body['subject'] ?? '')));

        if (!is_string($json) || $json === '') Http::error('Invalid or missing "json" body.', 422);
        if (!in_array($mode, ['append', 'replace'], true)) Http::error('Invalid mode. Use append or replace.', 422);

        $rows = json_decode($json, true);
        if (!is_array($rows)) Http::error('JSON must be an array of objects.', 422);

        $errors = [];
        $warnings = [];
        $seenIds = [];
        $validRows = 0;
        $totalRows = count($rows);

        foreach ($rows as $index => $row) {
            $rowNum = $index + 1;
            $rowErrors = [];
            $question = trim((string) ($row['question'] ?? $row['questionEn'] ?? ''));
            $correctIndex = (int) ($row['correctIndex'] ?? -1);
            $options = is_array($row['options'] ?? null) ? $row['options'] : (is_array($row['optionsEn'] ?? null) ? $row['optionsEn'] : []);

            if ($question === '') $rowErrors[] = "Row {$rowNum}: Question is missing.";
            if ($correctIndex < 0 || !isset($options[$correctIndex])) $rowErrors[] = "Row {$rowNum}: Missing or invalid answer key.";
            if (count($options) < 2) $rowErrors[] = "Row {$rowNum}: At least 2 options are required.";

            $mid = (string) ($row['id'] ?? '');
            if ($mid !== '') {
                if (isset($seenIds[$mid])) {
                    $rowErrors[] = "Row {$rowNum}: Duplicate MCQ id '{$mid}'. (duplicate within import)";
                } else {
                    $seenIds[$mid] = true;
                }
            }

            if ($rowErrors === []) {
                $validRows++;
            } else {
                $errors = array_merge($errors, $rowErrors);
            }
        }

        $summary = [
            'totalRows' => $totalRows,
            'validRows' => $validRows,
            'errorRows' => $totalRows - $validRows,
            'mode' => $mode,
            'class' => $class,
            'subject' => $subject,
        ];

        AuditLogger::record($actor, 'content.import_dry_run', 'content', 'import_dry_run', [
            'totalRows' => $totalRows,
            'validRows' => $validRows,
            'errorRows' => count($errors),
            'mode' => $mode,
        ]);

        Http::json([
            'ok' => true,
            'summary' => $summary,
            'errors' => array_values($errors),
            'warnings' => array_values($warnings),
        ]);
    }

    /**
     * POST /api/admin/content/import
     * Import CSV/JSON import with real rollback snapshot stored outside public/.
     */
    public function contentImport(): never
    {
        $actor = RoleMiddleware::requireCan('content.import');
        $body = Http::jsonBody();
        $json = $body['json'] ?? $body['data'] ?? null;
        $mode = strtolower(trim((string) ($body['mode'] ?? 'append')));
        $class = trim((string) ($body['class'] ?? 'class12'));
        $subject = strtolower(trim((string) ($body['subject'] ?? '')));
        $citation = substr(trim((string) ($body['citation'] ?? '')), 0, 255);
        $syllabusVersion = substr(trim((string) ($body['syllabusVersion'] ?? '')), 0, 80);
        $lastVerified = substr(trim((string) ($body['lastVerified'] ?? '')), 0, 40);
        $target = strtolower(trim((string) ($body['target'] ?? 'mcqs')));

        if (!is_string($json) || $json === '') Http::error('Invalid or missing "json" body.', 422);
        if (!in_array($mode, ['append', 'replace'], true)) Http::error('Invalid mode. Use append or replace.', 422);

        $rows = json_decode($json, true);
        if (!is_array($rows)) Http::error('JSON must be an array of objects.', 422);

        $snapshotId = 'import_' . gmdate('Ymd_His') . '_' . bin2hex(random_bytes(3));
        $subjects = $this->notes->subjectsIndex();
        $snapshotChapters = [];
        $importedCount = 0;
        $errors = [];

        // Capture full original chapter JSON snapshots before writing anything.
        $targets = [];
        foreach ($subjects as $subjectEntry) {
            if (!is_array($subjectEntry) || !isset($subjectEntry['c']) || !is_array($subjectEntry['c'])) continue;
            $subjectId = (string) ($subjectEntry['i'] ?? '');
            if ($subjectId === '') continue;
            $resolvedClass = Catalog::classForSubject($subjectId);
            if ($class !== '' && $resolvedClass !== $class) continue;
            if ($subject !== '' && !str_contains(strtolower($subjectId), $subject)) continue;
            foreach ($subjectEntry['c'] as $ch) {
                if (!is_array($ch)) continue;
                $rel = ltrim(str_replace('\\', '/', (string) ($ch['f'] ?? '')), '/');
                if ($rel === '' || !str_ends_with(strtolower($rel), '.json')) continue;
                $chapterId = (int) ($ch['i'] ?? 0);
                $chapter = $this->notes->readSafeJson($rel);
                if (!is_array($chapter)) continue;
                $snapshotChapters[] = [
                    'path' => $rel,
                    'chapterId' => $chapterId,
                    'data' => $chapter,
                ];
                $targets[] = ['path' => $rel, 'chapterId' => $chapterId, 'chapter' => $chapter];
            }
        }

        // Persist rollback snapshot outside public/ before mutating any chapter file.
        $snapshotDir = $this->importSnapshotDir();
        $snapshotPayload = [
            'snapshotId' => $snapshotId,
            'target' => $target,
            'class' => $class,
            'subject' => $subject,
            'mode' => $mode,
            'importedAt' => gmdate('Y-m-d\TH:i:s\Z'),
            'importedBy' => (int) ($actor['id'] ?? 0),
            'rowCount' => count($rows),
            'chapters' => $snapshotChapters,
        ];
        $snapshotJson = json_encode($snapshotPayload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($snapshotJson === false || @file_put_contents($snapshotDir . DIRECTORY_SEPARATOR . $snapshotId . '.json', $snapshotJson, LOCK_EX) === false) {
            Http::error('Failed to persist rollback snapshot before import.', 500);
        }

        foreach ($targets as $t) {
            $rel = $t['path'];
            $chapterId = $t['chapterId'];
            $chapter = $t['chapter'];

            $mcqs = ($mode === 'replace') ? [] : (is_array($chapter['mcqs'] ?? null) ? $chapter['mcqs'] : []);
            foreach ($rows as $row) {
                if (!is_array($row)) continue;
                $question = trim((string) ($row['question'] ?? $row['questionEn'] ?? ''));
                if ($question === '') continue;
                $mcqs[] = [
                    'id' => $row['id'] ?? 'import_' . uniqid(),
                    'questionEn' => $question,
                    'question' => $row['questionHi'] ?? $question,
                    'optionsEn' => $row['optionsEn'] ?? $row['options'] ?? [],
                    'options' => $row['optionsHi'] ?? $row['optionsEn'] ?? $row['options'] ?? [],
                    'correctIndex' => (int) ($row['correctIndex'] ?? 0),
                    'explanation' => $row['explanationEn'] ?? $row['explanation'] ?? '',
                    'explanationEn' => $row['explanationEn'] ?? $row['explanation'] ?? '',
                    'topicId' => $row['topicId'] ?? '',
                    'difficulty' => $row['difficulty'] ?? 'board',
                    'importedAt' => gmdate('Y-m-d\TH:i:s\Z'),
                    'importedBy' => (int) ($actor['id'] ?? 0),
                ];
                $importedCount++;
            }
            $chapter['mcqs'] = $mcqs;
            $chapter['updatedAt'] = gmdate('Y-m-d\TH:i:s\Z');
            $chapter['editedBy'] = (int) ($actor['id'] ?? 0);
            if (!$this->notes->writeSafeJson($rel, $chapter)) {
                $errors[] = "Failed to write chapter {$chapterId}. Import may be partial.";
                break;
            }
        }

        $provenanceRecord = [
            'snapshotId' => $snapshotId,
            'target' => $target,
            'source' => strtolower(trim((string) ($body['source'] ?? 'json'))),
            'citation' => $citation,
            'syllabusVersion' => $syllabusVersion,
            'lastVerified' => $lastVerified,
            'importedAt' => gmdate('Y-m-d\TH:i:s\Z'),
            'importedBy' => (int) ($actor['id'] ?? 0),
            'importedByName' => (string) ($actor['name'] ?? ''),
            'rowCount' => $importedCount,
            'errorCount' => count($errors),
            'mode' => $mode,
            'class' => $class,
            'subject' => $subject,
        ];
        try {
            $pdo = Database::pdo();
            $provKey = 'import_provenance_' . $snapshotId;
            $provJson = json_encode($provenanceRecord, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}';
            $nowExpr = Database::driver() === 'mysql' ? 'NOW()' : "datetime('now')";
            $uStmt = $pdo->prepare("UPDATE site_settings SET setting_value = :v, updated_at = {$nowExpr} WHERE setting_key = :k");
            $uStmt->execute([':k' => $provKey, ':v' => $provJson]);
            if ($uStmt->rowCount() === 0) {
                $iSql = Database::driver() === 'mysql'
                    ? 'INSERT INTO site_settings (setting_key, setting_value) VALUES (:k, :v)'
                    : 'INSERT OR IGNORE INTO site_settings (setting_key, setting_value) VALUES (:k, :v)';
                $pdo->prepare($iSql)->execute([':k' => $provKey, ':v' => $provJson]);
            }
        } catch (\Throwable $e) {
            // Non-fatal: audit log and snapshot file still record the batch.
            \App\Support\RequestLogger::log([], true, $e->getMessage());
        }

        $summary = [
            'importedRows' => $importedCount,
            'totalRows' => count($rows),
            'mode' => $mode,
            'class' => $class,
            'subject' => $subject,
            'snapshotId' => $snapshotId,
            'snapshotChapters' => count($snapshotChapters),
        ];

        AuditLogger::record($actor, 'content.import', 'content', $snapshotId, [
            'importedRows' => $importedCount,
            'totalRows' => count($rows),
            'mode' => $mode,
            'class' => $class,
            'subject' => $subject,
            'snapshotId' => $snapshotId,
            'snapshotChapters' => count($snapshotChapters),
        ]);

        Http::json([
            'ok' => true,
            'snapshotId' => $snapshotId,
            'importedCount' => $importedCount,
            'errorCount' => count($errors),
            'summary' => $summary,
            'errors' => array_values($errors),
        ]);
    }

    /**
     * POST /api/admin/content/import-rollback
     * Restores previous chapter JSON files from the stored rollback snapshot.
     */
    public function contentImportRollback(): never
    {
        $actor = RoleMiddleware::requireCan('content.import_rollback');
        $body = Http::jsonBody();
        $snapshotId = trim((string) ($body['snapshotId'] ?? ''));

        if ($snapshotId === '' || preg_match('/^import_[A-Za-z0-9_\-]+$/', $snapshotId) !== 1) {
            Http::error('A valid snapshotId is required.', 422);
        }

        $snapshotPath = $this->importSnapshotDir() . DIRECTORY_SEPARATOR . $snapshotId . '.json';
        if (!is_file($snapshotPath) || !is_readable($snapshotPath)) {
            Http::error('Rollback snapshot not found.', 404);
        }

        $snapshot = json_decode((string) file_get_contents($snapshotPath), true);
        if (!is_array($snapshot) || !is_array($snapshot['chapters'] ?? null)) {
            Http::error('Rollback snapshot is corrupt or incomplete.', 500);
        }

        $restoredCount = 0;
        $errors = [];
        foreach ($snapshot['chapters'] as $entry) {
            if (!is_array($entry) || empty($entry['path']) || !is_array($entry['data'] ?? null)) {
                $errors[] = 'Skipped malformed snapshot entry.';
                continue;
            }
            $rel = (string) $entry['path'];
            if (!$this->notes->writeSafeJson($rel, $entry['data'])) {
                $errors[] = "Failed to restore chapter {$rel}.";
                continue;
            }
            $restoredCount++;
        }

        AuditLogger::record($actor, 'content.import_rollback', 'content', $snapshotId, [
            'snapshotId' => $snapshotId,
            'restoredChapters' => $restoredCount,
            'errorCount' => count($errors),
        ]);

        if ($errors === []) {
            @unlink($snapshotPath);
        }

        Http::json([
            'ok' => $errors === [],
            'snapshotId' => $snapshotId,
            'restoredChapters' => $restoredCount,
            'errors' => $errors,
            'message' => $errors === []
                ? "Rollback complete. Restored {$restoredCount} chapter file(s)."
                : "Rollback completed with errors. Restored {$restoredCount} chapter file(s).",
        ], $errors === [] ? 200 : 500);
    }

    /**
     * GET /api/admin/content/provenance
     * Returns import provenance: source, citation, syllabus version,
     * last-verified date, and import actor per batch.
     */
    public function contentProvenance(): never
    {
        RoleMiddleware::requireCan('content.provenance');
        $targetFilter = strtolower(trim((string) ($_GET['target'] ?? '')));
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT setting_key, setting_value FROM site_settings WHERE setting_key LIKE :prefix');
        $stmt->execute([':prefix' => 'import_provenance_%']);
        $rows = $stmt->fetchAll();
        $provenance = [];
        foreach ($rows as $r) {
            $decoded = json_decode((string) $r['setting_value'], true);
            if (!is_array($decoded)) {
                continue;
            }
            if ($targetFilter !== '' && $targetFilter !== 'all' && strtolower((string) ($decoded['target'] ?? '')) !== $targetFilter) {
                continue;
            }
            $provenance[] = $decoded;
        }
        usort($provenance, static fn (array $a, array $b): int => strcmp((string) ($b['importedAt'] ?? ''), (string) ($a['importedAt'] ?? '')));
        $list = array_values($provenance);

        Http::json([
            'ok' => true,
            'provenance' => $list,
            'items' => $list,
        ]);
    }

    private function importSnapshotDir(): string
    {
        $dir = Env::resolvePath('database/import_snapshots');
        if (!is_dir($dir)) {
            @mkdir($dir, 0750, true);
        }
        if (is_dir($dir) && is_writable($dir)) {
            return $dir;
        }
        $fallback = $this->notes->cacheDir() . DIRECTORY_SEPARATOR . 'import_snapshots';
        if (!is_dir($fallback)) {
            @mkdir($fallback, 0750, true);
        }
        return $fallback;
    }
}
