-- AbhyasOS SQLite 3 Schema (auto-applied on first boot by src/Config/Database.php)

CREATE TABLE IF NOT EXISTS users (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  name            TEXT NOT NULL,
  email           TEXT NOT NULL UNIQUE,
  password_hash   TEXT NOT NULL,
  role            TEXT NOT NULL DEFAULT 'student',
  is_banned       INTEGER NOT NULL DEFAULT 0,
  ban_reason      TEXT NULL,
  banned_at       TEXT NULL,
  student_class   TEXT NOT NULL DEFAULT 'class12',
  board           TEXT NOT NULL DEFAULT 'bseb',
  medium          TEXT NOT NULL DEFAULT 'hi' CHECK (medium IN ('hi', 'en')),
  reset_token     TEXT NULL,
  reset_expires   TEXT NULL,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_banned ON users(is_banned);

CREATE TABLE IF NOT EXISTS user_progress (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id         INTEGER NOT NULL,
  topic_id        TEXT NOT NULL,
  subject_id      TEXT NOT NULL,
  class_id        TEXT NOT NULL DEFAULT 'class12',
  chapter_id      INTEGER NOT NULL DEFAULT 0,
  mastery_score   INTEGER NOT NULL DEFAULT 0,
  attempts_count  INTEGER NOT NULL DEFAULT 0,
  correct_count   INTEGER NOT NULL DEFAULT 0,
  is_bookmarked   INTEGER NOT NULL DEFAULT 0,
  last_seen_at    TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, topic_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_progress_user_subject ON user_progress(user_id, subject_id);

CREATE TABLE IF NOT EXISTS user_bookmarks (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id         INTEGER NOT NULL,
  item_key        TEXT NOT NULL,
  class_id        TEXT NOT NULL DEFAULT 'class12',
  subject_id      TEXT NOT NULL,
  chapter_id      INTEGER NOT NULL,
  title           TEXT NOT NULL,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, item_key),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS quiz_attempts (
  id               TEXT PRIMARY KEY,
  user_id          INTEGER NOT NULL,
  team_id          INTEGER NULL,
  class_id         TEXT NOT NULL,
  subject_id       TEXT NOT NULL,
  tier             TEXT NOT NULL DEFAULT 'board',
  chapter_ids_json TEXT NOT NULL,
  topic_ids_json   TEXT NOT NULL,
  answer_key_json  TEXT NOT NULL,
  total_questions  INTEGER NOT NULL DEFAULT 0,
  correct_count    INTEGER NOT NULL DEFAULT 0,
  wrong_count      INTEGER NOT NULL DEFAULT 0,
  skipped_count    INTEGER NOT NULL DEFAULT 0,
  score            REAL NOT NULL DEFAULT 0,
  max_score        REAL NOT NULL DEFAULT 0,
  accuracy_pct     REAL NOT NULL DEFAULT 0,
  duration_sec     INTEGER NOT NULL DEFAULT 0,
  status           TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'submitted')),
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  submitted_at     TEXT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_attempts_user ON quiz_attempts(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_attempts_team ON quiz_attempts(team_id, score);

CREATE TABLE IF NOT EXISTS quiz_analytics (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  attempt_id      TEXT NOT NULL,
  user_id         INTEGER NOT NULL,
  subject_id      TEXT NOT NULL,
  topic_id        TEXT NOT NULL,
  tier            TEXT NOT NULL,
  is_correct      INTEGER NOT NULL DEFAULT 0,
  is_skipped      INTEGER NOT NULL DEFAULT 0,
  recorded_at     TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (attempt_id) REFERENCES quiz_attempts(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_analytics_user_topic ON quiz_analytics(user_id, topic_id);
CREATE INDEX IF NOT EXISTS idx_analytics_attempt ON quiz_analytics(attempt_id);

CREATE TABLE IF NOT EXISTS teams (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  code            TEXT NOT NULL UNIQUE,
  name            TEXT NOT NULL,
  class_id        TEXT NOT NULL DEFAULT 'class12',
  subject_id      TEXT NOT NULL DEFAULT 'physics',
  tier            TEXT NOT NULL DEFAULT 'board',
  owner_user_id   INTEGER NOT NULL,
  max_members     INTEGER NOT NULL DEFAULT 50,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_teams_owner ON teams(owner_user_id);

CREATE TABLE IF NOT EXISTS team_members (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  team_id         INTEGER NOT NULL,
  user_id         INTEGER NOT NULL,
  role            TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
  best_score      REAL NOT NULL DEFAULT 0,
  tests_taken     INTEGER NOT NULL DEFAULT 0,
  joined_at       TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (team_id, user_id),
  FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_key      TEXT NOT NULL,
  window_start    INTEGER NOT NULL,
  hits            INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (bucket_key, window_start)
);
CREATE INDEX IF NOT EXISTS idx_rate_window ON rate_limits(window_start);

CREATE TABLE IF NOT EXISTS flashcard_mastery (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id         INTEGER NOT NULL,
  card_key        TEXT NOT NULL,
  class_id        TEXT NOT NULL DEFAULT 'class12',
  subject_id      TEXT NOT NULL,
  chapter_id      INTEGER NOT NULL DEFAULT 0,
  card_type       TEXT NOT NULL DEFAULT 'point' CHECK (card_type IN ('formula', 'definition', 'fact', 'point')),
  is_mastered     INTEGER NOT NULL DEFAULT 1,
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, card_key),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_fc_user_subj ON flashcard_mastery(user_id, subject_id, chapter_id);

CREATE TABLE IF NOT EXISTS pinned_topics (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id         INTEGER NOT NULL,
  topic_id        TEXT NOT NULL,
  class_id        TEXT NOT NULL DEFAULT 'class12',
  subject_id      TEXT NOT NULL,
  chapter_id      INTEGER NOT NULL DEFAULT 0,
  title           TEXT NOT NULL,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, topic_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_user_id   INTEGER NOT NULL,
  actor_role      TEXT NOT NULL,
  action          TEXT NOT NULL,
  target_type     TEXT NOT NULL,
  target_id       TEXT NOT NULL,
  details_json    TEXT NULL,
  ip_hash         TEXT NOT NULL,
  request_id      TEXT NULL,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_audit_actor ON admin_audit_logs(actor_user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_action ON admin_audit_logs(action, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_request ON admin_audit_logs(request_id);

CREATE TABLE IF NOT EXISTS content_reports (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  reporter_id     INTEGER NULL,
  target_type     TEXT NOT NULL DEFAULT 'mcq' CHECK (target_type IN ('mcq', 'chapter', 'team', 'other')),
  subject_id      TEXT NOT NULL DEFAULT '',
  chapter_id      INTEGER NOT NULL DEFAULT 0,
  item_ref        TEXT NOT NULL DEFAULT '',
  reason          TEXT NOT NULL DEFAULT 'mistake',
  message         TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'resolved')),
  reviewed_by     INTEGER NULL,
  resolution_note TEXT NULL,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  resolved_at     TEXT NULL,
  FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_reports_status ON content_reports(status, created_at);
CREATE INDEX IF NOT EXISTS idx_reports_subject ON content_reports(subject_id, chapter_id);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_key          TEXT PRIMARY KEY,
  display_name      TEXT NOT NULL,
  description       TEXT NOT NULL DEFAULT '',
  capabilities_json TEXT NOT NULL,
  is_system         INTEGER NOT NULL DEFAULT 0,
  updated_at        TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS site_settings (
  setting_key       TEXT PRIMARY KEY,
  setting_value     TEXT NOT NULL,
  updated_by        INTEGER NULL,
  updated_at        TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Phase 7.5: Import batches & provenance tracking (source, citation, syllabus version, last-verified, rollback snapshot)
CREATE TABLE IF NOT EXISTS imports (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  target          TEXT NOT NULL CHECK (target IN ('chapters', 'mcqs', 'notices')),
  source          TEXT NOT NULL CHECK (source IN ('csv', 'json')),
  citation        TEXT NULL,
  syllabus_version TEXT NULL,
  last_verified   TEXT NULL,
  imported_at     TEXT NOT NULL DEFAULT (datetime('now')),
  imported_by     INTEGER NOT NULL,
  snapshot_id     TEXT NOT NULL,
  row_count       INTEGER NOT NULL DEFAULT 0,
  error_count     INTEGER NOT NULL DEFAULT 0,
  details_json    TEXT NULL,
  FOREIGN KEY (imported_by) REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_imports_target ON imports(target, imported_at);
CREATE INDEX IF NOT EXISTS idx_imports_snapshot ON imports(snapshot_id);

-- Student profile extension (avatar, Bihar district, target exam, daily goal, etc.)
CREATE TABLE IF NOT EXISTS user_profiles (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id         INTEGER NOT NULL UNIQUE,
  avatar          TEXT NULL DEFAULT NULL,
  bihar_district  TEXT NULL DEFAULT NULL,
  target_exam     TEXT NULL DEFAULT NULL,
  daily_goal      INTEGER NULL DEFAULT NULL,
  phone           TEXT NULL DEFAULT NULL,
  city            TEXT NULL DEFAULT NULL,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
