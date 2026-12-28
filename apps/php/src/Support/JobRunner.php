<?php
declare(strict_types=1);

namespace App\Support;

use App\Config\Database;
use App\Config\Env;

/**
 * Phase 10.3 — Job visibility and alerts.
 *
 * Tracks cron/backup/publish job runs with last status, retries, and error.
 * Uses a file lock per job so the same job cannot run concurrently.
 *
 * Usage:
 *   $runner = new JobRunner('cron_sync_exams');
 *   $runner->start();
 *   try {
 *       // do work
 *       $runner->finish('ok');
 *   } catch (\Throwable $e) {
 *       $runner->finish('failed', $e->getMessage(), $retries + 1);
 *   }
 */
final class JobRunner
{
    private const JOBS = [
        'cron_sync_exams',
        'backup_db',
        'content_publish',
        'feed_refresh',
        'bundle_job',
    ];

    private string $jobName;
    private ?string $lockFile = null;
    private $lockFp = null; // lock file resource

    public function __construct(string $jobName)
    {
        if (!in_array($jobName, self::JOBS, true)) {
            throw new \InvalidArgumentException('Unknown job: ' . $jobName);
        }
        $this->jobName = $jobName;
    }

    /**
     * Mark a job as started. Returns false if another run is already in progress
     * (concurrency guard via flock).
     */
    public function start(): bool
    {
        $lockDir = Env::resolvePath('database/jobs');
        if (!is_dir($lockDir) && !@mkdir($lockDir, 0750, true) && !is_dir($lockDir)) {
            return false;
        }
        $this->lockFile = $lockDir . DIRECTORY_SEPARATOR . $this->jobName . '.lock';
        $this->lockFp = @fopen($this->lockFile, 'c+');
        if ($this->lockFp === false) {
            return false;
        }
        $locked = @flock($this->lockFp, LOCK_EX | LOCK_NB);
        if (!$locked) {
            @fclose($this->lockFp);
            $this->lockFp = null;
            return false;
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            'INSERT INTO job_runs (job_name, status, started_at, retries, last_error)
             VALUES (:jn, :st, :sa, :rt, NULL)'
        );
        $now = (new \DateTime('now', new \DateTimeZone('UTC')))->format('Y-m-d H:i:s');
        $stmt->execute([
            ':jn' => $this->jobName,
            ':st' => 'running',
            ':sa' => $now,
            ':rt' => 0,
        ]);
        return true;
    }

    /**
     * Mark a job as finished. status: 'ok' or 'failed'.
     */
    public function finish(string $status, ?string $lastError = null, int $retries = 0): void
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            "UPDATE job_runs
             SET status = :st, finished_at = :fa, retries = :rt, last_error = :le
             WHERE job_name = :jn AND status = 'running'
             ORDER BY id DESC LIMIT 1"
        );
        $now = (new \DateTime('now', new \DateTimeZone('UTC')))->format('Y-m-d H:i:s');
        $stmt->execute([
            ':st' => $status,
            ':fa' => $now,
            ':rt' => $retries,
            ':le' => $lastError,
            ':jn' => $this->jobName,
        ]);

        if ($this->lockFp !== null) {
            @flock($this->lockFp, LOCK_UN);
            @fclose($this->lockFp);
            $this->lockFp = null;
        }
    }

    /**
     * Get latest status for all tracked jobs with alert info.
     *
     * @return array<int, array<string, mixed>>
     */
    public static function allJobsStatus(): array
    {
        $pdo = Database::pdo();
        $out = [];
        $now = new \DateTime('now', new \DateTimeZone('UTC'));
        foreach (self::JOBS as $jobName) {
            $stmt = $pdo->prepare(
                'SELECT status, started_at, finished_at, retries, last_error
                 FROM job_runs WHERE job_name = :jn
                 ORDER BY id DESC LIMIT 1'
            );
            $stmt->execute([':jn' => $jobName]);
            $row = $stmt->fetch();
            $entry = [
                'name' => $jobName,
                'status' => $row ? (string) $row['status'] : 'never_run',
                'lastRun' => $row ? (string) $row['started_at'] : null,
                'lastFinished' => $row ? (string) ($row['finished_at'] ?? null) : null,
                'retries' => $row ? (int) ($row['retries'] ?? 0) : 0,
                'lastError' => $row ? (string) ($row['last_error'] ?? '') : null,
                'nextRun' => null,
                'alert' => null,
            ];

            // Actionable alerts
            if ($row && (string) $row['status'] === 'failed') {
                $entry['alert'] = 'failed';
            } elseif ($row === false || $row === null) {
                $entry['alert'] = 'never_run';
            } else {
                $started = $row ? \DateTime::createFromFormat('Y-m-d H:i:s', (string) $row['started_at']) : null;
                if ($started !== false && $started !== null) {
                    $interval = $now->diff($started);
                    if ($interval->days >= 1) {
                        $entry['alert'] = 'stale';
                    }
                }
            }
            $out[] = $entry;
        }
        return $out;
    }

    public function __destruct()
    {
        if ($this->lockFp !== null) {
            @flock($this->lockFp, LOCK_UN);
            @fclose($this->lockFp);
        }
    }
}
