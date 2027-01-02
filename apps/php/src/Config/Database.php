<?php
declare(strict_types=1);

namespace App\Config;

use PDO;
use PDOException;
use RuntimeException;

/**
 * Strict PDO connection manager supporting SQLite (WAL mode) and MySQL 8.0+ (utf8mb4).
 * Always enforces native prepared statements and associative fetches.
 */
final class Database
{
    private static ?PDO $pdo = null;
    private static string $driver = 'sqlite';

    public static function driver(): string
    {
        if (self::$pdo === null) {
            self::pdo();
        }
        return self::$driver;
    }

    public static function pdo(): PDO
    {
        if (self::$pdo instanceof PDO) {
            return self::$pdo;
        }

        $driver = strtolower(Env::get('DB_DRIVER', 'sqlite'));
        if ($driver !== 'sqlite' && $driver !== 'mysql') {
            throw new RuntimeException('Invalid DB_DRIVER. Allowed: sqlite, mysql.');
        }
        self::$driver = $driver;

        $options = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_STRINGIFY_FETCHES => false,
        ];

        try {
            if (self::$driver === 'mysql') {
                $host = Env::get('DB_HOST', '127.0.0.1');
                $port = Env::get('DB_PORT', '3306');
                $name = Env::get('DB_NAME', 'abhyasos');
                $user = Env::get('DB_USER', '');
                $pass = Env::get('DB_PASS', '');

                if ($user === '') {
                    throw new RuntimeException('DB_USER must be configured when DB_DRIVER=mysql.');
                }

                $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', $host, $port, $name);
                self::$pdo = new PDO($dsn, $user, $pass, $options);
                self::$pdo->exec("SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci");
            } else {
                $sqlitePath = Env::resolvePath(Env::get('DB_SQLITE_PATH', 'database/abhyasos.sqlite'));
                $dir = dirname($sqlitePath);
                if (!is_dir($dir) && !mkdir($dir, 0700, true) && !is_dir($dir)) {
                    throw new RuntimeException('Unable to create SQLite database directory.');
                }

                self::$pdo = new PDO('sqlite:' . $sqlitePath, null, null, $options);
                self::$pdo->exec('PRAGMA foreign_keys = ON;');
                self::$pdo->exec('PRAGMA journal_mode = WAL;');
                self::$pdo->exec('PRAGMA busy_timeout = 5000;');
                self::$pdo->exec('PRAGMA synchronous = NORMAL;');
            }
        } catch (PDOException $e) {
            throw new RuntimeException('Database connection failed.', 0, $e);
        }

        self::ensureSchema(self::$pdo, self::$driver);

        return self::$pdo;
    }

    /**
     * Auto-initializes tables on first boot for SQLite so the VM runs immediately.
     * MySQL deployments should import database/schema.sql directly.
     */
    private static function ensureSchema(PDO $pdo, string $driver): void
    {
        if ($driver !== 'sqlite') {
            return;
        }

        $exists = $pdo->query(
            "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name IN ('users', 'flashcard_mastery', 'pinned_topics', 'admin_audit_logs', 'content_reports', 'role_permissions', 'site_settings')"
        )->fetchColumn();

        if ((int) $exists < 7) {
            $schemaFile = Env::resolvePath('database/schema.sqlite.sql');
            if (is_file($schemaFile)) {
                $sql = file_get_contents($schemaFile);
                if ($sql !== false) {
                    $pdo->exec($sql);
                }
            }
        }

        // Seamless upgrade for pre-existing SQLite DBs missing ban columns on `users`
        $cols = $pdo->query('PRAGMA table_info(users)')->fetchAll();
        $colNames = array_column($cols, 'name');
        if (!in_array('is_banned', $colNames, true)) {
            $pdo->exec('ALTER TABLE users ADD COLUMN is_banned INTEGER NOT NULL DEFAULT 0');
        }
        if (!in_array('ban_reason', $colNames, true)) {
            $pdo->exec('ALTER TABLE users ADD COLUMN ban_reason TEXT NULL');
        }
        if (!in_array('banned_at', $colNames, true)) {
            $pdo->exec('ALTER TABLE users ADD COLUMN banned_at TEXT NULL');
        }
        if (!in_array('reset_token', $colNames, true)) {
            $pdo->exec('ALTER TABLE users ADD COLUMN reset_token TEXT NULL');
        }
        if (!in_array('reset_expires', $colNames, true)) {
            $pdo->exec('ALTER TABLE users ADD COLUMN reset_expires TEXT NULL');
        }

        // Seamless upgrade for pre-existing SQLite DBs missing request_id on `admin_audit_logs`
        $auditCols = $pdo->query('PRAGMA table_info(admin_audit_logs)')->fetchAll();
        $auditColNames = array_column($auditCols, 'name');
        if (!in_array('request_id', $auditColNames, true)) {
            $pdo->exec('ALTER TABLE admin_audit_logs ADD COLUMN request_id TEXT NULL');
        }

        // Phase 0 (Shared Foundation) — additive only, preserves all existing rows:
        //  - users.firebase_uid: last VERIFIED Firebase UID seen at login (observability
        //    only; never identity proof — authority is account_links).
        //  - admin_audit_logs.actor_type/source: shared audit envelope columns (0.5).
        //  - account_links: explicit verified php_user <-> firebase_uid links (0.4).
        if (!in_array('firebase_uid', $colNames, true)) {
            $pdo->exec('ALTER TABLE users ADD COLUMN firebase_uid TEXT NULL');
        }
        $pdo->exec('CREATE INDEX IF NOT EXISTS idx_users_firebase_uid ON users(firebase_uid)');
        if (!in_array('referral_code', $colNames, true)) {
            $pdo->exec('ALTER TABLE users ADD COLUMN referral_code TEXT NULL');
        }
        $pdo->exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_referral_code ON users(referral_code)');
        if (!in_array('referred_by', $colNames, true)) {
            $pdo->exec('ALTER TABLE users ADD COLUMN referred_by INTEGER NULL');
        }
        $pdo->exec('CREATE INDEX IF NOT EXISTS idx_users_referred_by ON users(referred_by)');
        if (!in_array('actor_type', $auditColNames, true)) {
            $pdo->exec("ALTER TABLE admin_audit_logs ADD COLUMN actor_type TEXT NOT NULL DEFAULT 'php_user'");
        }
        if (!in_array('source', $auditColNames, true)) {
            $pdo->exec("ALTER TABLE admin_audit_logs ADD COLUMN source TEXT NOT NULL DEFAULT 'php'");
        }
        $linkExists = (int) $pdo->query(
            "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = 'account_links'"
        )->fetchColumn();
        if ((int) $linkExists === 0) {
            $pdo->exec('CREATE TABLE IF NOT EXISTS account_links (
              id             INTEGER PRIMARY KEY AUTOINCREMENT,
              php_user_id    INTEGER NOT NULL UNIQUE,
              firebase_uid   TEXT NOT NULL UNIQUE,
              email_at_link  TEXT NOT NULL DEFAULT \'\',
              status         TEXT NOT NULL DEFAULT \'verified\' CHECK (status IN (\'verified\', \'revoked\')),
              created_at     TEXT NOT NULL DEFAULT (datetime(\'now\')),
              verified_at    TEXT NOT NULL DEFAULT (datetime(\'now\')),
              FOREIGN KEY (php_user_id) REFERENCES users(id) ON DELETE CASCADE
            )');
            $pdo->exec('CREATE INDEX IF NOT EXISTS idx_account_links_uid ON account_links(firebase_uid, status)');
            $pdo->exec('CREATE INDEX IF NOT EXISTS idx_account_links_user ON account_links(php_user_id, status)');
        }

        // Phase 7.5: Ensure imports table exists (idempotent upgrade for pre-existing DBs)
        $importsExists = (int) $pdo->query(
            "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = 'imports'"
        )->fetchColumn();
        if ((int) $importsExists === 0) {
            $pdo->exec('CREATE TABLE IF NOT EXISTS imports (
              id              INTEGER PRIMARY KEY AUTOINCREMENT,
              target          TEXT NOT NULL CHECK (target IN (\'chapters\', \'mcqs\', \'notices\')),
              source          TEXT NOT NULL CHECK (source IN (\'csv\', \'json\')),
              citation        TEXT NULL,
              syllabus_version TEXT NULL,
              last_verified   TEXT NULL,
              imported_at     TEXT NOT NULL DEFAULT (datetime(\'now\')),
              imported_by     INTEGER NOT NULL,
              snapshot_id     TEXT NOT NULL,
              row_count       INTEGER NOT NULL DEFAULT 0,
              error_count     INTEGER NOT NULL DEFAULT 0,
              details_json    TEXT NULL,
              FOREIGN KEY (imported_by) REFERENCES users(id) ON DELETE SET NULL
            )');
            $pdo->exec('CREATE INDEX IF NOT EXISTS idx_imports_target ON imports(target, imported_at)');
            $pdo->exec('CREATE INDEX IF NOT EXISTS idx_imports_snapshot ON imports(snapshot_id)');
        }

        // Phase 9.2 — Access reviews: role grants with temporary expiry
        $rgExists = (int) $pdo->query(
            "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = 'role_grants'"
        )->fetchColumn();
        if ((int) $rgExists === 0) {
            $pdo->exec("CREATE TABLE IF NOT EXISTS role_grants (
              id              INTEGER PRIMARY KEY AUTOINCREMENT,
              user_id         INTEGER NOT NULL,
              role_key        TEXT NOT NULL,
              granted_by      INTEGER NULL,
              granted_at      TEXT NOT NULL DEFAULT (datetime('now')),
              expires_at      TEXT NULL,
              revoked_at      TEXT NULL,
              revoked_by      INTEGER NULL,
              reason          TEXT NULL,
              FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
              FOREIGN KEY (granted_by) REFERENCES users(id) ON DELETE SET NULL,
              FOREIGN KEY (revoked_by) REFERENCES users(id) ON DELETE SET NULL
            )");
            $pdo->exec("CREATE INDEX IF NOT EXISTS idx_role_grants_user ON role_grants(user_id, revoked_at)");
        }

        // Phase 9.2 — Access reviews: periodic access review cycles
        $arExists = (int) $pdo->query(
            "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = 'access_reviews'"
        )->fetchColumn();
        if ((int) $arExists === 0) {
            $pdo->exec("CREATE TABLE IF NOT EXISTS access_reviews (
              id              INTEGER PRIMARY KEY AUTOINCREMENT,
              title           TEXT NOT NULL,
              scope           TEXT NOT NULL DEFAULT 'all_staff',
              started_by      INTEGER NOT NULL,
              started_at      TEXT NOT NULL DEFAULT (datetime('now')),
              completed_at    TEXT NULL,
              decision_deadline TEXT NULL,
              status          TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'completed', 'cancelled')),
              FOREIGN KEY (started_by) REFERENCES users(id)
            )");
            $pdo->exec("CREATE INDEX IF NOT EXISTS idx_access_reviews_status ON access_reviews(status, started_at)");
        }

        // Phase 10.3 — Job visibility: track cron/backup/publish job runs
        $jrExists = (int) $pdo->query(
            "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = 'job_runs'"
        )->fetchColumn();
        if ((int) $jrExists === 0) {
            $pdo->exec("CREATE TABLE IF NOT EXISTS job_runs (
              id              INTEGER PRIMARY KEY AUTOINCREMENT,
              job_name        TEXT NOT NULL,
              status          TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'ok', 'failed')),
              started_at      TEXT NOT NULL DEFAULT (datetime('now')),
              finished_at     TEXT NULL,
              retries         INTEGER NOT NULL DEFAULT 0,
              last_error      TEXT NULL,
              created_at      TEXT NOT NULL DEFAULT (datetime('now'))
            )");
            $pdo->exec("CREATE INDEX IF NOT EXISTS idx_job_runs_name ON job_runs(job_name, created_at)");
            $pdo->exec("CREATE INDEX IF NOT EXISTS idx_job_runs_status ON job_runs(status)");
        }

        // Phase 9.2 — Access reviews: per-staff decisions within a review cycle
        $ardExists = (int) $pdo->query(
            "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = 'access_review_decisions'"
        )->fetchColumn();
        if ((int) $ardExists === 0) {
            $pdo->exec("CREATE TABLE IF NOT EXISTS access_review_decisions (
              id              INTEGER PRIMARY KEY AUTOINCREMENT,
              review_id       INTEGER NOT NULL,
              user_id         INTEGER NOT NULL,
              current_role    TEXT NOT NULL,
              decided_role    TEXT NULL,
              decision        TEXT NOT NULL CHECK (decision IN ('confirm', 'downgrade', 'revoke', 'defer')),
              decided_by      INTEGER NULL,
              decided_at      TEXT NULL,
              note            TEXT NULL,
              UNIQUE (review_id, user_id),
              FOREIGN KEY (review_id) REFERENCES access_reviews(id) ON DELETE CASCADE,
              FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
              FOREIGN KEY (decided_by) REFERENCES users(id) ON DELETE SET NULL
            )");
        }

        // Ensure user_profiles table exists (idempotent)
        $profileExists = (int) $pdo->query(
            "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = 'user_profiles'"
        )->fetchColumn();
        if ((int) $profileExists === 0) {
            $pdo->exec('CREATE TABLE IF NOT EXISTS user_profiles (
              id              INTEGER PRIMARY KEY AUTOINCREMENT,
              user_id         INTEGER NOT NULL UNIQUE,
              avatar          TEXT NULL DEFAULT NULL,
              bihar_district  TEXT NULL DEFAULT NULL,
              target_exam     TEXT NULL DEFAULT NULL,
              daily_goal      INTEGER NULL DEFAULT NULL,
              phone           TEXT NULL DEFAULT NULL,
              city            TEXT NULL DEFAULT NULL,
              created_at      TEXT NOT NULL DEFAULT (datetime(\'now\')),
              updated_at      TEXT NOT NULL DEFAULT (datetime(\'now\')),
              FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )');
        }

        // Ensure homework / timetable tables exist (idempotent upgrade for pre-existing DBs)
        $pdo->exec("CREATE TABLE IF NOT EXISTS homework (
          id              INTEGER PRIMARY KEY AUTOINCREMENT,
          title           TEXT NOT NULL,
          description     TEXT NULL,
          class_id        TEXT NOT NULL,
          subject_id      TEXT NOT NULL,
          due_date        TEXT NOT NULL,
          max_marks       INTEGER NOT NULL DEFAULT 100,
          created_by      INTEGER NULL,
          created_at      TEXT NOT NULL DEFAULT (datetime('now')),
          FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
        )");
        $pdo->exec('CREATE INDEX IF NOT EXISTS idx_homework_class ON homework(class_id, due_date)');
        $pdo->exec("CREATE TABLE IF NOT EXISTS homework_submissions (
          id              INTEGER PRIMARY KEY AUTOINCREMENT,
          homework_id     INTEGER NOT NULL,
          student_id      INTEGER NOT NULL,
          submission_text TEXT NULL,
          file_url        TEXT NULL,
          status          TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'graded', 'returned')),
          marks_obtained  INTEGER NULL,
          feedback        TEXT NULL,
          submitted_at    TEXT NOT NULL DEFAULT (datetime('now')),
          graded_at       TEXT NULL,
          FOREIGN KEY (homework_id) REFERENCES homework(id) ON DELETE CASCADE,
          FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
        )");
        $pdo->exec('CREATE INDEX IF NOT EXISTS idx_submissions_student ON homework_submissions(student_id)');
        $pdo->exec('CREATE INDEX IF NOT EXISTS idx_submissions_homework ON homework_submissions(homework_id)');
        $pdo->exec("CREATE TABLE IF NOT EXISTS timetable (
          id            INTEGER PRIMARY KEY AUTOINCREMENT,
          class_id      TEXT NOT NULL,
          day_of_week   TEXT NOT NULL CHECK (day_of_week IN ('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday')),
          period_number INTEGER NOT NULL CHECK (period_number BETWEEN 1 AND 10),
          subject_id    TEXT NOT NULL,
          teacher_id    INTEGER NULL,
          start_time    TEXT NOT NULL,
          end_time      TEXT NOT NULL,
          room_number   TEXT NULL,
          created_at    TEXT NOT NULL DEFAULT (datetime('now')),
          UNIQUE(class_id, day_of_week, period_number),
          FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE SET NULL
        )");
        $pdo->exec('CREATE INDEX IF NOT EXISTS idx_timetable_class_day ON timetable(class_id, day_of_week)');
        $pdo->exec("CREATE TABLE IF NOT EXISTS class_schedule (
          id            INTEGER PRIMARY KEY AUTOINCREMENT,
          class_id      TEXT NOT NULL,
          title         TEXT NOT NULL,
          description   TEXT NULL,
          start_date    TEXT NOT NULL,
          end_date      TEXT NOT NULL,
          start_time    TEXT NULL,
          end_time      TEXT NULL,
          event_type    TEXT NOT NULL DEFAULT 'class' CHECK (event_type IN ('class', 'exam', 'event', 'holiday')),
          created_by    INTEGER NULL,
          created_at    TEXT NOT NULL DEFAULT (datetime('now')),
          FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
        )");
        $pdo->exec('CREATE INDEX IF NOT EXISTS idx_class_schedule_class ON class_schedule(class_id, start_date)');

        // Ensure rate_limits table exists (idempotent upgrade for pre-existing DBs)
        $pdo->exec("CREATE TABLE IF NOT EXISTS rate_limits (
          bucket_key   TEXT NOT NULL,
          window_start INTEGER NOT NULL,
          hits         INTEGER NOT NULL DEFAULT 1,
          PRIMARY KEY (bucket_key, window_start)
        )");
        $pdo->exec('CREATE INDEX IF NOT EXISTS idx_rate_window ON rate_limits(window_start)');

        // Ensure exams table exists (idempotent upgrade for pre-existing DBs)
        $pdo->exec("CREATE TABLE IF NOT EXISTS exams (
          id              TEXT PRIMARY KEY,
          title           TEXT NOT NULL,
          title_hi        TEXT NOT NULL DEFAULT '',
          date            TEXT NOT NULL,
          subject         TEXT NOT NULL DEFAULT '',
          type            TEXT NOT NULL DEFAULT 'board',
          classes         TEXT NOT NULL DEFAULT '[]',
          created_at      TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
        )");
        $pdo->exec('CREATE INDEX IF NOT EXISTS idx_exams_date ON exams(date)');
        $pdo->exec('CREATE INDEX IF NOT EXISTS idx_exams_type ON exams(type)');

        // Phase 9.1 — Staff account protection: ensure login_alerts, user_sessions and user_mfa
        // tables exist on pre-existing databases created before Phase 9.1. These tables live only
        // in schema.sqlite.sql, which is skipped when all 7 core tables already exist, so they are
        // added here as an idempotent upgrade (CREATE TABLE IF NOT EXISTS + indexes).
        $pdo->exec("CREATE TABLE IF NOT EXISTS user_sessions (
          id              TEXT PRIMARY KEY,
          user_id         INTEGER NOT NULL,
          device_name     TEXT NULL,
          user_agent      TEXT NULL,
          ip_hash         TEXT NOT NULL,
          is_current      INTEGER NOT NULL DEFAULT 0,
          last_seen_at    TEXT NOT NULL DEFAULT (datetime('now')),
          created_at      TEXT NOT NULL DEFAULT (datetime('now')),
          expires_at      TEXT NULL,
          revoked_at      TEXT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )");
        $pdo->exec('CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions(user_id, revoked_at)');

        $pdo->exec("CREATE TABLE IF NOT EXISTS user_mfa (
          user_id             INTEGER PRIMARY KEY,
          enabled             INTEGER NOT NULL DEFAULT 0,
          method              TEXT NOT NULL DEFAULT 'totp',
          secret_enc          TEXT NULL,
          recovery_codes_json TEXT NULL,
          created_at          TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at          TEXT NOT NULL DEFAULT (datetime('now')),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )");

        $pdo->exec("CREATE TABLE IF NOT EXISTS login_alerts (
          id              INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id         INTEGER NOT NULL,
          event           TEXT NOT NULL CHECK (event IN ('login_success','login_failed','new_device','mfa_enabled','mfa_disabled','session_revoked','reauth')),
          device_name     TEXT NULL,
          user_agent      TEXT NULL,
          ip_hash         TEXT NOT NULL,
          occurred_at     TEXT NOT NULL DEFAULT (datetime('now')),
          acknowledged    INTEGER NOT NULL DEFAULT 0,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )");
        $pdo->exec('CREATE INDEX IF NOT EXISTS idx_login_alerts_user ON login_alerts(user_id, occurred_at)');

        self::seedDefaults($pdo, $driver);
    }

    /**
     * Idempotently seeds the 8 default WordPress-style roles and default site flags.
     */
    private static function seedDefaults(PDO $pdo, string $driver): void
    {
        $roleCount = (int) $pdo->query('SELECT COUNT(*) FROM role_permissions')->fetchColumn();
        if ($roleCount === 0) {
            $defaults = \App\Middleware\RoleMiddleware::defaultRoles();
            $sql = $driver === 'mysql'
                ? 'INSERT IGNORE INTO role_permissions (role_key, display_name, description, capabilities_json, is_system) VALUES (:k, :n, :d, :c, 1)'
                : 'INSERT OR IGNORE INTO role_permissions (role_key, display_name, description, capabilities_json, is_system) VALUES (:k, :n, :d, :c, 1)';
            $stmt = $pdo->prepare($sql);
            foreach ($defaults as $key => $meta) {
                $stmt->execute([
                    ':k' => $key,
                    ':n' => $meta['display_name'],
                    ':d' => $meta['description'],
                    ':c' => json_encode($meta['capabilities'], JSON_UNESCAPED_SLASHES),
                ]);
            }
        }

        $settingCount = (int) $pdo->query('SELECT COUNT(*) FROM site_settings')->fetchColumn();
        if ($settingCount === 0) {
            $settings = [
                'site_title' => 'AbhyasOS',
                'maintenance_mode' => '0',
                'countdown_banner_enabled' => '1',
                'countdown_banner_text' => 'BSEB 2027 Annual Exam begins Feb 2, 2027',
                'guest_access_enabled' => '1',
                'default_cbt_tier' => 'board',
                'default_cbt_count' => '15',
                'invite_base_url' => Env::get('APP_URL', ''),
                'admin_idle_timeout_minutes' => '30',
                // Phase 10.5: feature flags (default off / fail closed).
                'ff_health_endpoint' => '0',
                'ff_backup_endpoint' => '0',
                'ff_deploy_version' => '1',
            ];
            $sql = $driver === 'mysql'
                ? 'INSERT IGNORE INTO site_settings (setting_key, setting_value) VALUES (:k, :v)'
                : 'INSERT OR IGNORE INTO site_settings (setting_key, setting_value) VALUES (:k, :v)';
            $stmt = $pdo->prepare($sql);
            foreach ($settings as $k => $v) {
                $stmt->execute([':k' => $k, ':v' => $v]);
            }
        }
    }

    /**
     * Phase 10.2 — Hash a query so it can be logged without exposing raw SQL
     * (which may contain PII/parameters). Returns sha256 of the query.
     *
     * @param string $query Raw SQL (parameters may be bound; hash only the text).
     * @return string sha256 hex digest
     */
    public static function hashQuery(string $query): string
    {
        return hash('sha256', $query);
    }

    /**
     * Phase 10.2 — Report a slow query via the structured request logger.
     * Only the query hash is logged, never raw SQL.
     *
     * @param string $queryHash sha256 of the normalized query
     * @param float $latencyMs Query latency in milliseconds
     * @param string|null $route Current route (from RequestLogger)
     * @param string|null $requestId Current request ID (from RequestLogger)
     */
    public static function logSlowQuery(string $queryHash, float $latencyMs, ?string $route = null, ?string $requestId = null): void
    {
        if ($route !== null && RequestLogger::route() !== $route) {
            RequestLogger::setRoute($route);
        }
        if ($requestId !== null) {
            RequestLogger::setRequestId($requestId);
        }
        \App\Support\RequestLogger::logSlowQuery($queryHash, $latencyMs);
    }
}
