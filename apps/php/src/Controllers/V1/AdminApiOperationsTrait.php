<?php
declare(strict_types=1);

namespace App\Controllers\V1;

use App\Config\Database;
use App\Config\Env;
use App\Middleware\RoleMiddleware;
use App\Support\AuditLogger;
use App\Support\Http;
use App\Support\JobRunner;
use DateTime;
use DateTimeInterface;
use DateTimeZone;

/**
 * Health checks, background jobs, backups, and deploy lifecycle handlers for AdminApiController.
 */
trait AdminApiOperationsTrait
{
    /**
     * GET /api/v1/health — system health/readiness status.
     * Public read-only (no PII). Degrades gracefully: never returns 500 for a
     * single failing dependency.
     * Response: { ok, checkedAt, requestId, checks: [{ name, status, latencyMs, detail? }] }
     */
    public function health(): never
    {
        // Phase 10.5: feature-flag gating — ff_health_endpoint defaults off.
        if (!$this->isFeatureFlagEnabled('ff_health_endpoint')) {
            Http::error('Endpoint not available.', 404);
        }
        $checkedAt = (new DateTime('now', new DateTimeZone('UTC')))->format(DateTimeInterface::ATOM);
        $requestId = Http::uuidV4();
        $checks = [];
        $allCriticalOk = true;

        $checks[] = $this->checkDatabase();
        $checks[] = $this->checkSiteSettings();
        $checks[] = $this->checkStorage();
        $checks[] = $this->checkContentOrigin();
        $checks[] = $this->checkFirebase();
        $checks[] = $this->checkJobs();

        foreach ($checks as $c) {
            if ($c['status'] === 'down') {
                $allCriticalOk = false;
            }
        }

        Http::json([
            'ok' => $allCriticalOk,
            'checkedAt' => $checkedAt,
            'requestId' => $requestId,
            'checks' => $checks,
        ]);
    }

    /**
     * GET /api/v1/jobs — job visibility: last status, retries, errors, alerts.
     * Admin-only. Response: { ok, jobs: [{ name, status, lastRun, lastFinished, retries, lastError?, nextRun?, alert? }] }
     */
    public function jobs(): never
    {
        RoleMiddleware::requireStaff();

        $jobs = JobRunner::allJobsStatus();
        Http::json([
            'ok' => true,
            'checkedAt' => (new DateTime('now', new DateTimeZone('UTC')))->format(DateTimeInterface::ATOM),
            'jobs' => $jobs,
        ]);
    }

    /**
     * GET /api/v1/backup — last backup status (from backup_status.json written by deploy/backup-db.sh).
     * Admin-only.
     */
    public function backupStatus(): never
    {
        // Phase 10.5: feature-flag gating — ff_backup_endpoint defaults off.
        if (!$this->isFeatureFlagEnabled('ff_backup_endpoint')) {
            Http::error('Endpoint not available.', 404);
        }
        RoleMiddleware::requireCan('settings.read');

        $statusFile = dirname(__DIR__, 3) . '/database/backup_status.json';
        $status = [
            'status' => 'never_run',
            'path' => null,
            'sizeBytes' => 0,
            'encrypted' => false,
            'integrity' => 0,
            'recoveryTimeMs' => 0,
            'completedAt' => null,
            'driver' => null,
        ];
        if (is_file($statusFile)) {
            $decoded = json_decode((string) file_get_contents($statusFile), true);
            if (is_array($decoded)) {
                $status = array_merge($status, $decoded);
            }
        }
        Http::json([
            'ok' => true,
            'checkedAt' => (new DateTime('now', new DateTimeZone('UTC')))->format(DateTimeInterface::ATOM),
            'backup' => $status,
        ]);
    }

    /**
     * POST /api/v1/backup — trigger a backup run via deploy/backup-db.sh.
     * Admin-only. Guards concurrent runs with a flock.
     */
    public function backupTrigger(): never
    {
        // Phase 10.5: feature-flag gating — ff_backup_endpoint defaults off.
        if (!$this->isFeatureFlagEnabled('ff_backup_endpoint')) {
            Http::error('Endpoint not available.', 404);
        }
        RoleMiddleware::requireCan('settings.save');

        $rootDir = dirname(__DIR__, 3);
        $script = $rootDir . '/deploy/backup-db.sh';
        $lockFile = $rootDir . '/database/backup_trigger.lock';

        // Concurrency guard
        $fp = @fopen($lockFile, 'c+');
        if ($fp === false) {
            Http::error('Could not acquire backup lock.', 500);
        }
        $locked = @flock($fp, LOCK_EX | LOCK_NB);
        if (!$locked) {
            @fclose($fp);
            Http::error('A backup is already in progress. Try again shortly.', 423);
        }

        $output = [];
        $exitCode = null;
        exec('bash ' . escapeshellarg($script) . ' 2>&1', $output, $exitCode);
        @flock($fp, LOCK_UN);
        @fclose($fp);

        if ($exitCode !== 0) {
            Http::json([
                'ok' => false,
                'error' => 'Backup script failed (exit ' . $exitCode . ').',
                'output' => implode("\n", $output),
            ], 500);
        }

        Http::json([
            'ok' => true,
            'message' => 'Backup triggered successfully.',
            'output' => implode("\n", $output),
        ]);
    }
    private function check(string $name, callable $fn): array
    {
        $start = microtime(true);
        try {
            $res = $fn();
            $latencyMs = (int) round((microtime(true) - $start) * 1000);
            $status = $res['status'] ?? 'down';
            if (!in_array($status, ['ok', 'degraded', 'down'], true)) {
                $status = 'down';
            }
            $out = ['name' => $name, 'status' => $status, 'latencyMs' => $latencyMs];
            if (isset($res['detail']) && is_string($res['detail'])) {
                $out['detail'] = $res['detail'];
            }
            return $out;
        } catch (\Throwable $e) {
            $latencyMs = (int) round((microtime(true) - $start) * 1000);
            return ['name' => $name, 'status' => 'down', 'latencyMs' => $latencyMs, 'detail' => $e->getMessage()];
        }
    }

    private function checkDatabase(): array
    {
        return $this->check('database', function (): array {
            $pdo = Database::pdo();
            $stmt = $pdo->prepare('SELECT 1');
            $stmt->execute();
            $row = $stmt->fetchColumn();
            if ($row === false || (int) $row !== 1) {
                return ['status' => 'down', 'detail' => 'SELECT 1 returned unexpected value'];
            }
            return ['status' => 'ok', 'detail' => 'database reachable'];
        });
    }

    private function checkSiteSettings(): array
    {
        return $this->check('site_settings', function (): array {
            $pdo = Database::pdo();
            try {
                $stmt = $pdo->prepare('SELECT setting_value FROM site_settings WHERE setting_key = :k LIMIT 1');
                $stmt->execute([':k' => 'site_title']);
                $val = $stmt->fetchColumn();
                if ($val === false) {
                    return ['status' => 'down', 'detail' => 'site_settings table empty or key missing'];
                }
                return ['status' => 'ok', 'detail' => 'site_settings readable'];
            } catch (\Throwable $e) {
                // Table may not exist on fresh install -> degrade, not 500
                return ['status' => 'down', 'detail' => 'site_settings table unavailable: ' . $e->getMessage()];
            }
        });
    }

    private function checkStorage(): array
    {
        return $this->check('storage', function (): array {
            $uploadDir = Env::resolvePath('public/uploads');
            if (!is_dir($uploadDir) && !@mkdir($uploadDir, 0750, true) && !is_dir($uploadDir)) {
                return ['status' => 'down', 'detail' => 'uploads dir missing and not creatable'];
            }
            $testFile = $uploadDir . DIRECTORY_SEPARATOR . '.health_' . Http::uuidV4() . '.tmp';
            $ok = @file_put_contents($testFile, 'health') !== false;
            if ($ok) {
                @unlink($testFile);
            }
            if (!$ok) {
                return ['status' => 'down', 'detail' => 'uploads dir not writable'];
            }
            return ['status' => 'ok', 'detail' => 'uploads dir writable'];
        });
    }

    private function checkContentOrigin(): array
    {
        return $this->check('content_origin', function (): array {
            $url = rtrim(Env::get('APP_URL', ''), '/') . '/r2/';
            if ($url === '/r2/') {
                $url = 'https://abhyasos.dpdns.org/r2/';
            }
            $parsed = parse_url($url);
            if ($parsed === false || !isset($parsed['scheme']) || !isset($parsed['host'])) {
                return ['status' => 'down', 'detail' => 'invalid content origin URL'];
            }
            $ctx = stream_context_create(['http' => [
                'method' => 'HEAD',
                'timeout' => 5,
                'ignore_errors' => true,
            ]]);
            $res = @file_get_contents($url, false, $ctx);
            if ($res === false) {
                return ['status' => 'degraded', 'detail' => 'content origin HEAD request failed'];
            }
            return ['status' => 'ok', 'detail' => 'content origin reachable'];
        });
    }

    private function checkFirebase(): array
    {
        return $this->check('firebase', function (): array {
            $configFile = Env::resolvePath('firebase-applet-config.json');
            if (!is_file($configFile)) {
                return ['status' => 'degraded', 'detail' => 'firebase config file not present'];
            }
            $json = json_decode(file_get_contents($configFile), true);
            if (!is_array($json) || empty($json)) {
                return ['status' => 'degraded', 'detail' => 'firebase config unreadable'];
            }
            return ['status' => 'ok', 'detail' => 'firebase config present'];
        });
    }

    private function checkJobs(): array
    {
        return $this->check('jobs', function (): array {
            $cronFile = Env::resolvePath('data/cron_seen_notices.json');
            $ts = null;
            if (is_file($cronFile)) {
                $data = json_decode(file_get_contents($cronFile), true);
                if (is_array($data) && isset($data['last_run_at'])) {
                    $ts = (string) $data['last_run_at'];
                }
            }
            if ($ts === null) {
                // Fall back to a site_setting timestamp if present
                try {
                    $pdo = Database::pdo();
                    $stmt = $pdo->prepare('SELECT setting_value FROM site_settings WHERE setting_key = :k LIMIT 1');
                    $stmt->execute([':k' => 'last_cron_sync_exams_at']);
                    $ts = $stmt->fetchColumn();
                } catch (\Throwable $e) {
                    \App\Support\RequestLogger::log([], true, 'AdminApiOperationsTrait.checkJobs: ' . $e->getMessage());
                    $ts = null;
                }
            }
            if ($ts === null) {
                return ['status' => 'degraded', 'detail' => 'no last cron-sync-exams timestamp found'];
            }
            return ['status' => 'ok', 'detail' => 'last cron-sync-exams at ' . $ts];
        });
    }

    /**
     * GET /api/v1/deploy/version — deploy version + DB version preflight.
     * Returns { deployVersion, dbVersion, ready: bool }. No auth (readiness probe).
     */
    public function deployVersion(): never
    {
        $pdo = Database::pdo();
        $ready = true;
        $dbVersion = null;

        // Preflight: verify site_settings schema / required tables exist.
        try {
            $stmt = $pdo->prepare('SELECT COUNT(*) FROM site_settings');
            $stmt->execute();
            $stmt->fetchColumn();
        } catch (\Throwable $e) {
            \App\Support\RequestLogger::log([], true, 'AdminApiOperationsTrait.deployVersion: ' . $e->getMessage());
            $ready = false;
        }

        // Read deploy_version + db_version from site_settings.
        $map = $this->readSiteSettingsMap($pdo, ['deploy_version', 'db_version']);
        $deployVersion = $map['deploy_version'] ?? null;
        $dbVersion = $map['db_version'] ?? null;

        Http::json([
            'ok' => $ready,
            'deployVersion' => $deployVersion,
            'dbVersion' => $dbVersion,
            'ready' => $ready,
        ]);
    }

    /**
     * POST /api/v1/deploy/rollback - Rollback to a previous deploy version.
     * Body: { targetVersion?, reason? }
     * Returns { ok, previousVersion, targetVersion, reason }
     */
    public function deployRollback(): never
    {
        $actor = RoleMiddleware::requireCan('deploy.rollback');
        $body = Http::jsonBody();
        $targetVersion = trim((string) ($body['targetVersion'] ?? ''));
        $reason = trim((string) ($body['reason'] ?? 'Manual rollback'));

        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            // Lock the deploy_version and deploy_version_history rows to prevent concurrent rollbacks.
            $stmt = $pdo->prepare('SELECT setting_value FROM site_settings WHERE setting_key = :k FOR UPDATE');
            $map = [];
            foreach (['deploy_version', 'deploy_version_history'] as $k) {
                $stmt->execute([':k' => $k]);
                $row = $stmt->fetch();
                $map[$k] = is_array($row) ? (string) ($row['setting_value'] ?? '') : '';
            }
            $currentVersion = $map['deploy_version'] ?? '';
            $historyDecoded = isset($map['deploy_version_history']) && $map['deploy_version_history'] !== ''
                ? json_decode($map['deploy_version_history'], true)
                : [];
            $history = is_array($historyDecoded) ? array_values($historyDecoded) : [];
            $previousVersion = '';

            // If a target version is specified, validate it exists in history.
            if ($targetVersion !== '') {
                $found = false;
                foreach ($history as $entry) {
                    $ver = is_array($entry) ? (string) ($entry['version'] ?? '') : '';
                    if ($ver === $targetVersion) {
                        $found = true;
                        break;
                    }
                }
                if (!$found) {
                    $pdo->rollBack();
                    Http::error('Target version ' . $targetVersion . ' not found in deployment history.', 404);
                }
                $previousVersion = $targetVersion;
            } else {
                // Find the entry just before the current version.
                $currentIdx = -1;
                foreach ($history as $idx => $entry) {
                    $ver = is_array($entry) ? (string) ($entry['version'] ?? '') : '';
                    if ($ver === $currentVersion) {
                        $currentIdx = $idx;
                        break;
                    }
                }
                if ($currentIdx > 0 && $currentIdx < count($history)) {
                    $prevEntry = $history[$currentIdx - 1];
                    $previousVersion = is_array($prevEntry) ? (string) ($prevEntry['version'] ?? '') : '';
                }
                if ($previousVersion === '') {
                    $pdo->rollBack();
                    Http::error('No previous deployment version available for rollback.', 404);
                }
            }

            // Update deploy version to the previous version.
            $this->upsertSiteSetting($pdo, 'deploy_version', $previousVersion);

            // Append current version to deployment history before rollback.
            $history[] = ['version' => $currentVersion, 'rolledBackAt' => gmdate('Y-m-d\TH:i:s\Z'), 'reason' => $reason];
            $history = array_slice($history, -50); // keep last 50 entries
            $historyJson = json_encode($history, JSON_UNESCAPED_UNICODE);
            if ($historyJson === false) {
                $pdo->rollBack();
                Http::error('Failed to serialize deployment history.', 500);
            }
            $this->upsertSiteSetting($pdo, 'deploy_version_history', $historyJson);

            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        // Record the rollback in audit log.
        AuditLogger::record($actor, 'deploy.rollback', 'deploy', 'deploy_version', [
            'previousVersion' => $previousVersion,
            'currentVersion' => $currentVersion,
            'targetVersion' => $targetVersion,
            'reason' => $reason,
        ], null, 'rollback executed');

        Http::json([
            'ok' => true,
            'previousVersion' => $previousVersion,
            'targetVersion' => $targetVersion,
            'reason' => $reason,
        ]);
    }



    /**
     * GET /api/v1/deploy/preflight — Migration preflight check.
     * Validates that the target schema migration is safe to run.
     * Returns { ok, safe, warnings, currentVersion, targetVersion }
     */
    public function deployPreflight(): never
    {
        RoleMiddleware::requireCan('settings.read');
        $pdo = Database::pdo();
        $safe = true;
        $warnings = [];

        // Fetch deploy version, builder layout, and migration notes in one prepared query.
        $map = $this->readSiteSettingsMap($pdo, ['deploy_version', 'builder_layout', 'migration_notes']);
        $currentVersion = $map['deploy_version'] ?? '1.0.0';

        // Check builder_layout exists and has version field.
        $layout = $map['builder_layout'] ?? null;
        if ($layout !== null) {
            $layoutData = json_decode($layout, true);
            if (!is_array($layoutData) || !isset($layoutData['version'])) {
                $warnings[] = 'builder_layout missing version field';
                $safe = false;
            }
        }

        // Check site_settings table is accessible.
        try {
            $stmt = $pdo->prepare('SELECT COUNT(*) FROM site_settings');
            $stmt->execute();
            $stmt->fetchColumn();
        } catch (\Throwable) {
            $safe = false;
            $warnings[] = 'site_settings table not accessible';
        }

        // Check for pending migration notes.
        $pendingNotes = [];
        if (isset($map['migration_notes'])) {
            $decodedNotes = json_decode($map['migration_notes'], true);
            $pendingNotes = is_array($decodedNotes) ? $decodedNotes : [];
        }

        Http::json([
            'ok' => $safe,
            'currentVersion' => $currentVersion,
            'targetVersion' => $map['deploy_version'] ?? null,
            'safe' => $safe,
            'warnings' => $warnings,
            'pendingMigrationNotes' => $pendingNotes,
        ]);
    }
}
