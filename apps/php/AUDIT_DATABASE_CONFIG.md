# AbhyasOS PHP — Database Schema & Config Audit Report

**App:** `apps/php` (AbhyasOS PHP 8.2+ backend)  
**Scope:** `database/schema.sqlite.sql`, `database/schema.sql`, `src/Config/Database.php`, `src/Config/Env.php`, `public/.htaccess`, `.env.example`, `.env`, `data/` directory  
**Date:** 2027-01-01  
**Mandate:** Security & bug audit — report only, no code changes.

---

## 1. Executive summary

The schema files are comprehensive and generally well constrained (NOT NULL, defaults, indexes, foreign keys). `Database.php` configures PDO sensibly (exception error mode, associative fetch, native prepared statements, SQLite WAL + busy_timeout + foreign_keys).

However, several significant issues were found:

1. **`exams` table is referenced by `AdminController` but never created** in either schema file or in `Database::ensureSchema()` — admin exam CRUD routes will fail at runtime.
2. **No `.gitignore` exists anywhere in the repo**, so `database/abhyasos.sqlite`, `database/.jwt_secret`, `database/cache/`, and the tracked `.env` (containing a hardcoded Firebase API key) are all at risk of being committed to git.
3. **No formal migration system** — schema is applied via idempotent `CREATE TABLE IF NOT EXISTS`; MySQL deployments must import `database/schema.sql` manually with no version tracking.
4. **`account_links` table is absent from `schema.sqlite.sql`** (only created inline in `Database.php`); `admin_audit_logs` in `schema.sqlite.sql` is missing `actor_type`/`source` columns that `ensureSchema` adds later.
5. **No validation of required env vars** — `JWT_SECRET`, `DB_USER`, `DB_PASS` all default to empty strings.

Detailed findings follow, with file path, line, severity, and recommended fix.

---

## 2. Files examined

| File | Exists | Notes |
|---|---|---|
| `apps/php/database/schema.sqlite.sql` | Yes | 636 lines, SQLite 3 schema, auto-applied on first boot |
| `apps/php/database/schema.sql` | Yes | 585 lines, MySQL 8.0+ InnoDB schema |
| `apps/php/src/Config/Database.php` | Yes | PDO manager + `ensureSchema()` auto-migration |
| `apps/php/src/Config/Env.php` | Yes | Minimal `.env` parser |
| `apps/php/public/.htaccess` | **No** | Absent (Apache deployments have no .htaccess protection) |
| `apps/php/.env.example` | Yes | Template, no real secrets |
| `apps/php/.env` | Yes | **Tracked**, contains real `FIREBASE_API_KEY` |
| `apps/php/database/` | Yes | Contains `abhyasos.sqlite`, `.jwt_secret`, `cache/` |
| `apps/php/data/` | Yes | `_meta/`, `cache/`, `exam_data/`, `logs/`, `model_papers/`, `notes_data/`, `pyq_data/`, `revision_data/` |
| `apps/php/.gitignore` | **No** | None found anywhere in repo |

---

## 3. Findings

### F-01: Missing `exams` table referenced by code (High)

**File:** `src/Controllers/AdminController.php` (lines 320, 352, 380, 408); `public/index.php` routes `/api/admin/exams` (lines 468–471)  
**Missing from:** `database/schema.sqlite.sql`, `database/schema.sql`, `src/Config/Database.php::ensureSchema()`

`AdminController::adminExams()`, `adminExamCreate()`, `adminExamUpdate()`, `adminExamDelete()` query an `exams` table (`SELECT id, title, title_hi, date, subject, type, classes, created_at, updated_at FROM exams`, `INSERT INTO exams …`, `UPDATE exams …`, `DELETE FROM exams …`). No `CREATE TABLE exams` exists anywhere in the schema files or in the idempotent `ensureSchema()` blocks. On a fresh SQLite boot (or a MySQL import), the admin exam CRUD endpoints will error with "no such table: exams".

**Recommendation:** Add a `CREATE TABLE IF NOT EXISTS exams (...)` block to both schema files and to `Database::ensureSchema()`, covering at minimum `id`, `title`, `title_hi`, `date`, `subject`, `type`, `classes`, `created_at`, `updated_at`, matching the column usage in `AdminController`.

---

### F-02: Duplicated table definitions in `schema.sqlite.sql` (Low)

**File:** `database/schema.sqlite.sql`  
**Lines:** 280–293, 297–308, 311–325 (first occurrence) and 328–342, 345–356, 359–373 (duplicate)

`role_grants`, `access_reviews`, and `access_review_decisions` are each defined twice. Since all use `CREATE TABLE IF NOT EXISTS`, this is harmless at runtime, but it is confusing maintenance and risks divergence if one copy is edited and the other is not.

**Recommendation:** Remove the duplicate block (lines 327–373) so each table is declared once.

---

### F-03: `account_links` table absent from `schema.sqlite.sql` (Medium)

**File:** `database/schema.sqlite.sql`  
**Present in:** `database/schema.sql` (MySQL, line 33), `src/Config/Database.php` (inline, lines 157–169)

`account_links` (verified php_user ↔ firebase_uid links, used by `SharedAuth`, `AuthController`, `AdminApiContractTrait`) is **not** declared in the SQLite schema file. It is only created imperatively inside `Database::ensureSchema()`. The SQLite schema file is therefore incomplete as documentation, and a reviewer auditing `schema.sqlite.sql` alone would wrongly conclude the table is missing.

**Recommendation:** Add `account_links` (and its two indexes) to `database/schema.sqlite.sql` so both schema files are complete and consistent.

---

### F-04: `admin_audit_logs` missing columns in `schema.sqlite.sql` (Low)

**File:** `database/schema.sqlite.sql` (lines 165–180)  
**Contrast:** `database/schema.sql` (lines 181–196) includes `actor_type` and `source`

The SQLite `CREATE TABLE admin_audit_logs` does not declare `actor_type` / `source`. `Database::ensureSchema()` adds them via `ALTER TABLE` (lines 147–152) only when missing. Functionally covered at runtime, but the shipped SQLite schema DDL does not match the MySQL DDL nor the columns actually expected by `AuditLogger::record()` (which inserts `actor_type`, `source`, `request_id`).

**Recommendation:** Add `actor_type TEXT NOT NULL DEFAULT 'php_user'`, `source TEXT NOT NULL DEFAULT 'php'`, and `request_id TEXT NULL` to the SQLite `admin_audit_logs` CREATE TABLE so both schema files match.

---

### F-05: No formal migration system / no schema version tracking (Medium)

**File:** `src/Config/Database.php` (`ensureSchema()`, lines 84–402)

Schema evolution is handled entirely by ad-hoc `CREATE TABLE IF NOT EXISTS` / `ALTER TABLE … ADD COLUMN IF missing` blocks inside `ensureSchema()`. There is:
- no `schema_migrations` / `schema_version` table,
- no versioned migration files,
- no record of which migrations have run,
- no downgrade path.

This makes it impossible to reliably determine the schema state of a deployed database, and partial failures mid-`ensureSchema()` can leave a database in an inconsistent state.

**Recommendation:** Add a `schema_version` table and a small migration runner that applies numbered migration files in a transaction and records each applied migration. Until then, document that `ensureSchema()` is the single source of truth for SQLite.

---

### F-06: MySQL schema is not auto-applied; no auto-migration for MySQL (Medium)

**File:** `src/Config/Database.php` (`ensureSchema()`, line 86: `if ($driver !== 'sqlite') { return; }`)

`ensureSchema()` returns early for MySQL. Deployments using `DB_DRIVER=mysql` must manually import `database/schema.sql`, and any future schema changes are not applied automatically on deploy. Code that expects `role_grants`, `user_mfa`, `login_alerts`, `site_settings`, `user_sessions`, etc. will fail if the MySQL database was not imported with the latest schema.

**Recommendation:** Either run `ensureSchema()` DDL for MySQL as well (guarded by idempotent checks), or document a required `mysql < database/schema.sql` deployment step and add a health-check endpoint that verifies required tables exist.

---

### F-07: No `.gitignore` anywhere; database artifacts not excluded from git (High)

**File:** `apps/php/.gitignore` — **does not exist** (no `.gitignore` found anywhere in the repository)

`database/` contains:
- `abhyasos.sqlite` — the SQLite database (potentially with user data)
- `.jwt_secret` — auto-generated JWT signing secret (created by `TokenService::secret()`, lines 258–272)
- `cache/` — application cache directory

The tracked `.env` (see F-08) contains a real Firebase API key. With no `.gitignore`, all of these can be committed accidentally.

**Recommendation:** Create `apps/php/.gitignore` (and a `database/.gitignore` if desired) excluding at minimum:
```
.env
database/*.sqlite
database/*.sqlite-wal
database/*.sqlite-shm
database/.jwt_secret
database/cache/
data/notes_data/
data/logs/
```
Also verify `.env` and `database/` are not already tracked; if they are, remove them from git (`git rm --cached`) without deleting local files.

---

### F-08: Hardcoded Firebase API key in tracked `.env` (Medium)

**File:** `apps/php/.env` (line 28)

`FIREBASE_API_KEY=AIzaSyClZdQO7JXfIDbznGgt_p7W5kh0Mh8sZs0` is a real, committed Firebase Web API key. `.env` is not in `.gitignore` (F-07), so this key is effectively published with the repository. While Firebase Web API keys are not designed to be secret, embedding a live key in a tracked config file is poor practice and mixes it with genuine secrets (`JWT_SECRET`, future DB passwords).

**Recommendation:** Remove the real value from `.env` (leave it empty like `.env.example` line 47), add `.env` to `.gitignore`, and inject the Firebase key through the deployment environment instead of the repo.

---

### F-09: No validation of required env vars; insecure defaults (Medium)

**File:** `src/Config/Env.php` (entire file, lines 1–87); `database/schema.sql`-related defaults in `Database.php` lines 48–49

`Env::get()` returns `''` for any missing key. `Database.php` uses `Env::get('DB_USER', '')` and `Env::get('DB_PASS', '')` (lines 48–49); for MySQL only `DB_USER` is validated (line 51–53), while a blank `DB_PASS` is silently accepted. `JWT_SECRET` defaults to `''` (`.env` line 21 empty, `.env.example` line 21 empty); `TokenService::secret()` throws in production (line 254–255) but auto-generates `database/.jwt_secret` in non-production — meaning local/dev JWT secrets live on disk outside `.env` with no rotation mechanism. There is no required-variable validation at bootstrap.

**Recommendation:** Add a `Env::require()` / bootstrap check that fails fast for `JWT_SECRET` (min 32 chars), `DB_USER`/`DB_PASS` when `DB_DRIVER=mysql`, and other production-critical vars. Do not auto-write secrets to `database/.jwt_secret` without logging a warning.

---

### F-10: `.env` loading only in `public/index.php`; CLI scripts may run without it (Low)

**File:** `public/index.php` (line 63: `Env::load(dirname(__DIR__) . '/.env')`)

`Env::load()` is invoked only from the web front-controller. CLI entry points such as `bin/cron-sync-exams.php` and any `scripts/*.php` do not call `Env::load()`, so they run with `DB_DRIVER=sqlite` default and no `.env`-overridden values (e.g. `JWT_SECRET`, `NOTES_DATA_DIR`, `APP_ENV`). If a CLI script ever connects to MySQL or relies on `JWT_SECRET`, it will use defaults.

**Recommendation:** Call `Env::load()` in a shared bootstrap (e.g. `autoload.php` or a CLI bootstrap) so web and CLI runtimes share the same env.

---

### F-11: `public/.htaccess` missing (Info / Low)

**File:** `public/.htaccess` — does not exist.

The project ships an Nginx config (`deploy/nginx-abhyasos.conf`) but no `.htaccess`. If the app is ever deployed under Apache, `public/` would have no `.htaccess` to deny direct access to PHP files, dotfiles, or to enforce the front-controller. Nginx config already blocks `/\.` dotfiles and non-`index.php` PHP (lines 114–119), so under Nginx this is not a live issue.

**Recommendation:** Add a `public/.htaccess` mirroring the Nginx restrictions (deny `/.` dotfiles, deny direct `.php` access except `index.php`, front-controller rewrite) for Apache compatibility.

---

### F-12: `Database.php` PDO configuration is sound (Positive observation)

**File:** `src/Config/Database.php`

- Error mode: `PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION` (line 37) ✓
- Fetch mode: `PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC` (line 38) ✓
- Native prepared statements: `PDO::ATTR_EMULATE_PREPARES => false` (line 39) ✓
- `PDO::ATTR_STRINGIFY_FETCHES => false` (line 40) ✓
- MySQL charset: `SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci` (line 57) ✓
- Connection failure: `PDOException` caught and rethrown as `RuntimeException` (lines 71–73) ✓
- SQLite: `PRAGMA foreign_keys = ON` (line 66), `PRAGMA journal_mode = WAL` (line 67), `PRAGMA busy_timeout = 5000` (line 68), `PRAGMA synchronous = NORMAL` (line 69) ✓ — WAL mode, journal mode, and busy timeout are all configured.

**Recommendation:** No change needed. Keep these settings.

---

## 4. Schema vs code expectations — table coverage

Tables **referenced by code** (controllers/support) vs **tables created by schema**:

| Table | Code uses it? | `schema.sqlite.sql` | `schema.sql` (MySQL) | `Database::ensureSchema()` | Status |
|---|---|---|---|---|---|
| `users` | Yes (many) | ✓ | ✓ | — (core, assumed) | OK |
| `user_progress` | Yes | ✓ | ✓ | — | OK |
| `user_bookmarks` | Yes | ✓ | ✓ | — | OK |
| `quiz_attempts` | Yes | ✓ | ✓ | — | OK |
| `quiz_analytics` | Yes | ✓ | ✓ | — | OK |
| `teams` | Yes | ✓ | ✓ | — | OK |
| `team_members` | Yes | ✓ | ✓ | — | OK |
| `rate_limits` | Yes | ✓ | ✓ | — | OK |
| `flashcard_mastery` | Yes | ✓ | ✓ | — | OK |
| `pinned_topics` | Yes | ✓ | ✓ | — | OK |
| `admin_audit_logs` | Yes | ✓ (missing `actor_type`/`source` in DDL; added via ALTER) | ✓ | ✓ ALTER for `request_id`/`actor_type`/`source` | OK w/ note |
| `content_reports` | Yes | ✓ | ✓ | — | OK |
| `role_permissions` | Yes | ✓ | ✓ | — | OK |
| `site_settings` | Yes | ✓ | ✓ | — | OK |
| `account_links` | Yes | ✗ (only inline in `Database.php`) | ✓ | ✓ inline | Missing from SQLite schema file |
| `imports` | Yes | ✓ | ✓ | ✓ inline | OK |
| `user_sessions` | Yes | ✓ | ✓ | ✓ inline | OK |
| `user_mfa` | Yes | ✓ | ✓ | ✓ inline | OK |
| `login_alerts` | Yes | ✓ | ✓ | ✓ inline | OK |
| `role_grants` | Yes | ✓ (duplicated) | ✓ | ✓ inline | OK (dedupe needed) |
| `access_reviews` | Yes | ✓ (duplicated) | ✓ | ✓ inline | OK (dedupe needed) |
| `access_review_decisions` | Yes | ✓ (duplicated) | ✓ | ✓ inline | OK (dedupe needed) |
| `privacy_data_inventory` | Yes | ✓ | ✓ | — | OK |
| `privacy_requests` | Yes | ✓ | ✓ | — | OK |
| `privacy_consent` | Yes | ✓ | ✓ | — | OK |
| `privacy_access_audit` | Yes | ✓ | ✓ | — | OK |
| `secret_rotation` | Yes | ✓ | ✓ | — | OK |
| `security_headers_config` | Yes | ✓ | ✓ | — | OK |
| `security_incidents` | Yes | ✓ | ✓ | — | OK |
| `credential_revocation` | Yes | ✓ | ✓ | — | OK |
| `audit_retention_policy` | Yes | ✓ | ✓ | — | OK |
| `user_profiles` | Yes | ✓ | ✓ | ✓ inline | OK |
| `community_groups` | Yes | ✓ | ✓ | — | OK |
| `community_messages` | Yes | ✓ | ✓ | — | OK |
| `job_runs` | Yes | ✓ | ✓ | ✓ inline | OK |
| `homework` | Yes | ✓ | ✓ | ✓ inline | OK |
| `homework_submissions` | Yes | ✓ | ✓ | ✓ inline | OK |
| `timetable` | Yes | ✓ | ✓ | ✓ inline | OK |
| `class_schedule` | Yes | ✓ | ✓ | ✓ inline | OK |
| **`exams`** | **Yes (`AdminController`)** | **✗ MISSING** | **✗ MISSING** | **✗ MISSING** | **GAP — see F-01** |

Notes:
- `notes`/`feeds`/`exams` public datasets are **file-backed** under `data/` (`NOTES_DATA_DIR`), not database tables — that is by design and not a gap.
- `firebase_uid` is a **column** on `users`, present in both schemas — OK (code reads it via `account_links` for identity authority, and writes `users.firebase_uid` as observability only).

---

## 5. `data/` directory structure

`apps/php/data/` contains: `_meta/`, `cache/`, `exam_data/`, `logs/`, `model_papers/`, `notes_data/`, `pyq_data/`, `revision_data/`.

- `NOTES_DATA_DIR=data/notes_data` (`.env` line 44 / `.env.example` line 44) — file-based chapter/notes storage (`NotesRepository`), not a DB table.
- None of these directories are covered by `.gitignore` (none exists) — see F-07.
- `data/logs/` may contain request logs (`RequestLogger` writes to a log path) — check for PII before committing.

---

## 6. Recommended fix summary (priority order)

1. **Add `.gitignore`** excluding `.env`, `database/*.sqlite*`, `database/.jwt_secret`, `database/cache/`, `data/logs/`, `data/notes_data/` (F-07). Untrack any already-committed secrets.
2. **Remove hardcoded `FIREBASE_API_KEY` from `.env`** (F-08).
3. **Create the missing `exams` table** in both schema files and `Database::ensureSchema()` (F-01).
4. **Add required-env validation at bootstrap** (`JWT_SECRET`, DB creds) (F-09).
5. **Add `account_links` to `schema.sqlite.sql`** and **`actor_type`/`source`/`request_id` to SQLite `admin_audit_logs`** so DDL matches runtime (F-03, F-04).
6. **Remove duplicated `role_grants`/`access_reviews`/`access_review_decisions` blocks** in `schema.sqlite.sql` (F-02).
7. **Add a schema-version/migration mechanism** and/or document the manual MySQL import step (F-05, F-06).
8. **Call `Env::load()` from a shared CLI bootstrap** (F-10) and add `public/.htaccess` for Apache (F-11).

No changes were made to the codebase during this audit. The report is saved at `apps/php/AUDIT_DATABASE_CONFIG.md`.