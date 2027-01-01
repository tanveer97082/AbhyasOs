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
  firebase_uid    TEXT NULL,
  referral_code   TEXT NULL,
  referred_by     INTEGER NULL,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (referred_by) REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_users_firebase_uid ON users(firebase_uid);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_referral_code ON users(referral_code);
CREATE INDEX IF NOT EXISTS idx_users_referred_by ON users(referred_by);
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

CREATE TABLE IF NOT EXISTS exams (
  id              TEXT PRIMARY KEY,
  title           TEXT NOT NULL,
  title_hi        TEXT NOT NULL DEFAULT '',
  date            TEXT NOT NULL,
  subject         TEXT NOT NULL DEFAULT '',
  type            TEXT NOT NULL DEFAULT 'board',
  classes         TEXT NOT NULL DEFAULT '[]',
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_exams_date ON exams(date);
CREATE INDEX IF NOT EXISTS idx_exams_type ON exams(type);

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

-- Phase 9.1 — Staff account protection: active sessions / device list
CREATE TABLE IF NOT EXISTS user_sessions (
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
);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions(user_id, revoked_at);

-- Phase 9.1 — Staff account protection: MFA / second-factor enrollment state
CREATE TABLE IF NOT EXISTS user_mfa (
  user_id         INTEGER PRIMARY KEY,
  enabled         INTEGER NOT NULL DEFAULT 0,
  method          TEXT NOT NULL DEFAULT 'totp',
  secret_enc      TEXT NULL,       -- encrypted TOTP secret (at rest)
  recovery_codes_json TEXT NULL,   -- single-use recovery codes
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Phase 9.1 — Staff account protection: login alert / new-device login log
CREATE TABLE IF NOT EXISTS login_alerts (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id         INTEGER NOT NULL,
  event           TEXT NOT NULL CHECK (event IN ('login_success','login_failed','new_device','mfa_enabled','mfa_disabled','session_revoked','reauth')),
  device_name     TEXT NULL,
  user_agent      TEXT NULL,
  ip_hash         TEXT NOT NULL,
  occurred_at     TEXT NOT NULL DEFAULT (datetime('now')),
  acknowledged    INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_login_alerts_user ON login_alerts(user_id, occurred_at);

-- Phase 9.2 — Access reviews: role grants with temporary expiry
CREATE TABLE IF NOT EXISTS role_grants (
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
);
CREATE INDEX IF NOT EXISTS idx_role_grants_user ON role_grants(user_id, revoked_at);

-- Phase 9.2 — Access reviews: periodic access review cycles
CREATE TABLE IF NOT EXISTS access_reviews (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  title           TEXT NOT NULL,
  scope           TEXT NOT NULL DEFAULT 'all_staff',
  started_by      INTEGER NOT NULL,
  started_at      TEXT NOT NULL DEFAULT (datetime('now')),
  completed_at    TEXT NULL,
  decision_deadline TEXT NULL,
  status          TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','completed','cancelled')),
  FOREIGN KEY (started_by) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_access_reviews_status ON access_reviews(status, started_at);

-- Phase 9.2 — Access reviews: per-staff decisions within a review cycle
CREATE TABLE IF NOT EXISTS access_review_decisions (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  review_id       INTEGER NOT NULL,
  user_id         INTEGER NOT NULL,
  current_role    TEXT NOT NULL,
  decided_role    TEXT NULL,
  decision        TEXT NOT NULL CHECK (decision IN ('confirm','downgrade','revoke','defer')),
  decided_by      INTEGER NULL,
  decided_at      TEXT NULL,
  note            TEXT NULL,
  UNIQUE (review_id, user_id),
  FOREIGN KEY (review_id) REFERENCES access_reviews(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (decided_by) REFERENCES users(id) ON DELETE SET NULL
);

-- Phase 9.2 — Access reviews: role grants with temporary expiry
CREATE TABLE IF NOT EXISTS role_grants (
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
);
CREATE INDEX IF NOT EXISTS idx_role_grants_user ON role_grants(user_id, revoked_at);

-- Phase 9.2 — Access reviews: periodic access review cycles
CREATE TABLE IF NOT EXISTS access_reviews (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  title           TEXT NOT NULL,
  scope           TEXT NOT NULL DEFAULT 'all_staff',
  started_by      INTEGER NOT NULL,
  started_at      TEXT NOT NULL DEFAULT (datetime('now')),
  completed_at    TEXT NULL,
  decision_deadline TEXT NULL,
  status          TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'completed', 'cancelled')),
  FOREIGN KEY (started_by) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_access_reviews_status ON access_reviews(status, started_at);

-- Phase 9.2 — Access reviews: per-staff decisions within a review cycle
CREATE TABLE IF NOT EXISTS access_review_decisions (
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
);

-- Phase 9.3 — Privacy operations: data inventory (what data is stored, where, retention)
CREATE TABLE IF NOT EXISTS privacy_data_inventory (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  domain          TEXT NOT NULL,
  table_name      TEXT NOT NULL,
  column_name     TEXT NULL,
  data_category   TEXT NOT NULL,
  contains_pii    INTEGER NOT NULL DEFAULT 0,
  retention_days  INTEGER NULL,
  lawful_basis    TEXT NULL,
  notes           TEXT NULL,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (domain, table_name, column_name)
);

-- Phase 9.3 — Privacy operations: export/correction/deletion requests (DSAR)
CREATE TABLE IF NOT EXISTS privacy_requests (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id         INTEGER NOT NULL,
  request_type    TEXT NOT NULL CHECK (request_type IN ('export','correct','delete','restrict')),
  status          TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','in_progress','completed','rejected','cancelled')),
  details_json    TEXT NULL,
  resolved_by     INTEGER NULL,
  resolved_at     TEXT NULL,
  completed_at    TEXT NULL,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (resolved_by) REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_privacy_requests_user ON privacy_requests(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_privacy_requests_status ON privacy_requests(status, created_at);

-- Phase 9.3 — Privacy operations: user consent / preferences
CREATE TABLE IF NOT EXISTS privacy_consent (
  user_id         INTEGER PRIMARY KEY,
  marketing       INTEGER NOT NULL DEFAULT 0,
  analytics       INTEGER NOT NULL DEFAULT 0,
  profile_sharing INTEGER NOT NULL DEFAULT 0,
  essential       INTEGER NOT NULL DEFAULT 1,
  version         TEXT NOT NULL DEFAULT '1.0',
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Phase 9.3 — Privacy operations: sensitive-data access audit
CREATE TABLE IF NOT EXISTS privacy_access_audit (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_user_id   INTEGER NOT NULL,
  target_user_id  INTEGER NULL,
  domain          TEXT NOT NULL,
  action          TEXT NOT NULL,
  record_type     TEXT NULL,
  record_id       TEXT NULL,
  ip_hash         TEXT NOT NULL,
  request_id      TEXT NULL,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (target_user_id) REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_privacy_access_actor ON privacy_access_audit(actor_user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_privacy_access_target ON privacy_access_audit(target_user_id, created_at);

-- Phase 9.4 — Secrets and incident readiness: secret rotation registry
CREATE TABLE IF NOT EXISTS secret_rotation (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  secret_name     TEXT NOT NULL UNIQUE,
  current_version INTEGER NOT NULL DEFAULT 1,
  previous_version INTEGER NULL,
  last_rotated_at TEXT NULL,
  next_due_at     TEXT NULL,
  rotated_by      INTEGER NULL,
  notes           TEXT NULL,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (rotated_by) REFERENCES users(id) ON DELETE SET NULL
);

-- Phase 9.4 — Secrets and incident readiness: secure headers/cookie settings
CREATE TABLE IF NOT EXISTS security_headers_config (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  setting_key     TEXT NOT NULL UNIQUE,
  setting_value   TEXT NOT NULL,
  is_enabled      INTEGER NOT NULL DEFAULT 1,
  updated_by      INTEGER NULL,
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
);

-- Phase 9.4 — Secrets and incident readiness: incident records
CREATE TABLE IF NOT EXISTS security_incidents (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  title           TEXT NOT NULL,
  severity        TEXT NOT NULL DEFAULT 'medium' CHECK (severity IN ('low','medium','high','critical')),
  status          TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','investigating','contained','resolved','closed')),
  description     TEXT NULL,
  reported_by     INTEGER NOT NULL,
  reported_at     TEXT NOT NULL DEFAULT (datetime('now')),
  resolved_at     TEXT NULL,
  resolution_note TEXT NULL,
  FOREIGN KEY (reported_by) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_incidents_status ON security_incidents(status, reported_at);

-- Phase 9.4 — Secrets and incident readiness: credential revocation log
CREATE TABLE IF NOT EXISTS credential_revocation (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id         INTEGER NOT NULL,
  credential_type TEXT NOT NULL,
  revoked_by      INTEGER NULL,
  revoked_at      TEXT NOT NULL DEFAULT (datetime('now')),
  reason          TEXT NULL,
  scope           TEXT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (revoked_by) REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_cred_rev_user ON credential_revocation(user_id, revoked_at);

-- Phase 9.4 — Secrets and incident readiness: evidence-preserving audit retention
CREATE TABLE IF NOT EXISTS audit_retention_policy (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  log_type        TEXT NOT NULL UNIQUE,
  retention_days  INTEGER NOT NULL DEFAULT 90,
  archive_before_delete INTEGER NOT NULL DEFAULT 1,
  last_purged_at  TEXT NULL,
  updated_by      INTEGER NULL,
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
);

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

-- Community chat: class-wise groups + anonymous messages
CREATE TABLE IF NOT EXISTS community_groups (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  code            TEXT NULL UNIQUE,
  class_id        TEXT NOT NULL DEFAULT 'class12',
  subject_id      TEXT NOT NULL DEFAULT 'physics',
  tier            TEXT NOT NULL DEFAULT 'board',
  name            TEXT NOT NULL,
  description     TEXT NULL,
  owner_user_id   INTEGER NULL,
  is_active       INTEGER NOT NULL DEFAULT 1,
  is_locked       INTEGER NOT NULL DEFAULT 0,
  max_members     INTEGER NOT NULL DEFAULT 50,
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_groups_class ON community_groups(class_id, subject_id, is_active);
CREATE INDEX IF NOT EXISTS idx_groups_active ON community_groups(is_active);

CREATE TABLE IF NOT EXISTS community_messages (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id        INTEGER NOT NULL,
  user_id         INTEGER NOT NULL,
  parent_message_id INTEGER NULL,
  content         TEXT NOT NULL,
  image_url       TEXT NULL,
  is_deleted      INTEGER NOT NULL DEFAULT 0,
  report_count    INTEGER NOT NULL DEFAULT 0,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NULL,
  FOREIGN KEY (group_id) REFERENCES community_groups(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (parent_message_id) REFERENCES community_messages(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_msgs_group ON community_messages(group_id, parent_message_id, is_deleted);
CREATE INDEX IF NOT EXISTS idx_msgs_parent ON community_messages(parent_message_id);

-- Phase 10.3 — Job visibility and alerts: track cron/backup/publish job runs
CREATE TABLE IF NOT EXISTS job_runs (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  job_name        TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'ok', 'failed')),
  started_at      TEXT NOT NULL DEFAULT (datetime('now')),
  finished_at     TEXT NULL,
  retries         INTEGER NOT NULL DEFAULT 0,
  last_error      TEXT NULL,
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_job_runs_name ON job_runs(job_name, created_at);
CREATE INDEX IF NOT EXISTS idx_job_runs_status ON job_runs(status);


-- Homework System (HomeworkController)
CREATE TABLE IF NOT EXISTS homework (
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
);
CREATE INDEX IF NOT EXISTS idx_homework_class ON homework(class_id, due_date);

CREATE TABLE IF NOT EXISTS homework_submissions (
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
);
CREATE INDEX IF NOT EXISTS idx_submissions_student ON homework_submissions(student_id);
CREATE INDEX IF NOT EXISTS idx_submissions_homework ON homework_submissions(homework_id);

-- Timetable / Class Schedule System (TimetableController)
CREATE TABLE IF NOT EXISTS timetable (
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
);
CREATE INDEX IF NOT EXISTS idx_timetable_class_day ON timetable(class_id, day_of_week);

-- Class Schedule (optional separate table for exam schedules / special events)
CREATE TABLE IF NOT EXISTS class_schedule (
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
);
CREATE INDEX IF NOT EXISTS idx_class_schedule_class ON class_schedule(class_id, start_date);

