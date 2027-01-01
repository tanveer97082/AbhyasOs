-- AbhyasOS MySQL 8.0+ Schema (InnoDB, utf8mb4)
-- Import on Oracle Cloud Ubuntu VM:
--   mysql -u abhyasos -p abhyasos < database/schema.sql
-- For SQLite deployments, Database.php auto-loads database/schema.sqlite.sql.

CREATE TABLE IF NOT EXISTS users (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name            VARCHAR(120) NOT NULL,
  email           VARCHAR(190) NOT NULL UNIQUE,
  password_hash   VARCHAR(255) NOT NULL,
  role            VARCHAR(48) NOT NULL DEFAULT 'student',
  is_banned       TINYINT(1) NOT NULL DEFAULT 0,
  ban_reason      VARCHAR(255) NULL,
  banned_at       DATETIME NULL,
  student_class   VARCHAR(24) NOT NULL DEFAULT 'class12',
  board           VARCHAR(24) NOT NULL DEFAULT 'bseb',
  medium          ENUM('hi', 'en') NOT NULL DEFAULT 'hi',
  reset_token     VARCHAR(255) NULL,
  reset_expires   DATETIME NULL,
  firebase_uid    VARCHAR(128) NULL,
  referral_code   VARCHAR(32) NULL UNIQUE,
  referred_by     BIGINT UNSIGNED NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role (role),
  INDEX idx_users_banned (is_banned),
  INDEX idx_users_firebase_uid (firebase_uid),
  INDEX idx_users_referred_by (referred_by),
  CONSTRAINT fk_users_referred_by FOREIGN KEY (referred_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Phase 0: explicit verified PHP <-> Firebase account links (never inferred from email)
CREATE TABLE IF NOT EXISTS account_links (
  id             BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  php_user_id    BIGINT UNSIGNED NOT NULL UNIQUE,
  firebase_uid   VARCHAR(128) NOT NULL UNIQUE,
  email_at_link  VARCHAR(190) NOT NULL DEFAULT '',
  status         ENUM('verified', 'revoked') NOT NULL DEFAULT 'verified',
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  verified_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_account_links_uid (firebase_uid, status),
  INDEX idx_account_links_user (php_user_id, status),
  CONSTRAINT fk_account_links_user FOREIGN KEY (php_user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_progress (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id         BIGINT UNSIGNED NOT NULL,
  topic_id        VARCHAR(120) NOT NULL,
  subject_id      VARCHAR(64) NOT NULL,
  class_id        VARCHAR(24) NOT NULL DEFAULT 'class12',
  chapter_id      INT UNSIGNED NOT NULL DEFAULT 0,
  mastery_score   TINYINT UNSIGNED NOT NULL DEFAULT 0,
  attempts_count  INT UNSIGNED NOT NULL DEFAULT 0,
  correct_count   INT UNSIGNED NOT NULL DEFAULT 0,
  is_bookmarked   TINYINT(1) NOT NULL DEFAULT 0,
  last_seen_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_topic (user_id, topic_id),
  INDEX idx_progress_user_subject (user_id, subject_id),
  CONSTRAINT fk_progress_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_bookmarks (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id         BIGINT UNSIGNED NOT NULL,
  item_key        VARCHAR(160) NOT NULL,
  class_id        VARCHAR(24) NOT NULL DEFAULT 'class12',
  subject_id      VARCHAR(64) NOT NULL,
  chapter_id      INT UNSIGNED NOT NULL,
  title           VARCHAR(255) NOT NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_bookmark (user_id, item_key),
  CONSTRAINT fk_bookmarks_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS quiz_attempts (
  id              CHAR(36) PRIMARY KEY,
  user_id         BIGINT UNSIGNED NOT NULL,
  team_id         BIGINT UNSIGNED NULL,
  class_id        VARCHAR(24) NOT NULL,
  subject_id      VARCHAR(64) NOT NULL,
  tier            VARCHAR(24) NOT NULL DEFAULT 'board',
  chapter_ids_json JSON NOT NULL,
  topic_ids_json  JSON NOT NULL,
  answer_key_json JSON NOT NULL,
  total_questions SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  correct_count   SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  wrong_count     SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  skipped_count   SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  score           DECIMAL(8,2) NOT NULL DEFAULT 0.00,
  max_score       DECIMAL(8,2) NOT NULL DEFAULT 0.00,
  accuracy_pct    DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  duration_sec    INT UNSIGNED NOT NULL DEFAULT 0,
  status          ENUM('active', 'submitted') NOT NULL DEFAULT 'active',
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  submitted_at    DATETIME NULL,
  INDEX idx_attempts_user (user_id, created_at),
  INDEX idx_attempts_team (team_id, score),
  CONSTRAINT fk_attempts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS quiz_analytics (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  attempt_id      CHAR(36) NOT NULL,
  user_id         BIGINT UNSIGNED NOT NULL,
  subject_id      VARCHAR(64) NOT NULL,
  topic_id        VARCHAR(120) NOT NULL,
  tier            VARCHAR(24) NOT NULL,
  is_correct      TINYINT(1) NOT NULL DEFAULT 0,
  is_skipped      TINYINT(1) NOT NULL DEFAULT 0,
  recorded_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_analytics_user_topic (user_id, topic_id),
  INDEX idx_analytics_attempt (attempt_id),
  CONSTRAINT fk_analytics_attempt FOREIGN KEY (attempt_id) REFERENCES quiz_attempts(id) ON DELETE CASCADE,
  CONSTRAINT fk_analytics_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS teams (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code            VARCHAR(12) NOT NULL UNIQUE,
  name            VARCHAR(120) NOT NULL,
  class_id        VARCHAR(24) NOT NULL DEFAULT 'class12',
  subject_id      VARCHAR(64) NOT NULL DEFAULT 'physics',
  tier            VARCHAR(24) NOT NULL DEFAULT 'board',
  owner_user_id   BIGINT UNSIGNED NOT NULL,
  max_members     SMALLINT UNSIGNED NOT NULL DEFAULT 50,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_teams_owner (owner_user_id),
  CONSTRAINT fk_teams_owner FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS team_members (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  team_id         BIGINT UNSIGNED NOT NULL,
  user_id         BIGINT UNSIGNED NOT NULL,
  role            ENUM('owner', 'member') NOT NULL DEFAULT 'member',
  best_score      DECIMAL(8,2) NOT NULL DEFAULT 0.00,
  tests_taken     INT UNSIGNED NOT NULL DEFAULT 0,
  joined_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_team_user (team_id, user_id),
  CONSTRAINT fk_tm_team FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE,
  CONSTRAINT fk_tm_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_key      CHAR(64) NOT NULL,
  window_start    INT UNSIGNED NOT NULL,
  hits            INT UNSIGNED NOT NULL DEFAULT 1,
  PRIMARY KEY (bucket_key, window_start),
  INDEX idx_rate_window (window_start)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS exams (
  id              CHAR(36) PRIMARY KEY,
  title           VARCHAR(255) NOT NULL,
  title_hi        VARCHAR(255) NOT NULL DEFAULT '',
  date            DATETIME NOT NULL,
  subject         VARCHAR(64) NOT NULL DEFAULT '',
  type            VARCHAR(32) NOT NULL DEFAULT 'board',
  classes         JSON NOT NULL DEFAULT (JSON_ARRAY()),
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_exams_date (date),
  INDEX idx_exams_type (type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS flashcard_mastery (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id         BIGINT UNSIGNED NOT NULL,
  card_key        VARCHAR(180) NOT NULL,
  class_id        VARCHAR(24) NOT NULL DEFAULT 'class12',
  subject_id      VARCHAR(64) NOT NULL,
  chapter_id      INT UNSIGNED NOT NULL DEFAULT 0,
  card_type       ENUM('formula', 'definition', 'fact', 'point') NOT NULL DEFAULT 'point',
  is_mastered     TINYINT(1) NOT NULL DEFAULT 1,
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_card (user_id, card_key),
  INDEX idx_fc_user_subj (user_id, subject_id, chapter_id),
  CONSTRAINT fk_fc_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pinned_topics (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id         BIGINT UNSIGNED NOT NULL,
  topic_id        VARCHAR(120) NOT NULL,
  class_id        VARCHAR(24) NOT NULL DEFAULT 'class12',
  subject_id      VARCHAR(64) NOT NULL,
  chapter_id      INT UNSIGNED NOT NULL DEFAULT 0,
  title           VARCHAR(255) NOT NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_pinned_topic (user_id, topic_id),
  CONSTRAINT fk_pin_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  actor_user_id   BIGINT UNSIGNED NOT NULL,
  actor_role      VARCHAR(32) NOT NULL,
  actor_type      VARCHAR(32) NOT NULL DEFAULT 'php_user',
  source          VARCHAR(32) NOT NULL DEFAULT 'php',
  action          VARCHAR(80) NOT NULL,
  target_type     VARCHAR(48) NOT NULL,
  target_id       VARCHAR(160) NOT NULL,
  details_json    JSON NULL,
  ip_hash         CHAR(64) NOT NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_actor (actor_user_id, created_at),
  INDEX idx_audit_action (action, created_at),
  CONSTRAINT fk_audit_actor FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS content_reports (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  reporter_id     BIGINT UNSIGNED NULL,
  target_type     ENUM('mcq', 'chapter', 'team', 'other') NOT NULL DEFAULT 'mcq',
  subject_id      VARCHAR(64) NOT NULL DEFAULT '',
  chapter_id      INT UNSIGNED NOT NULL DEFAULT 0,
  item_ref        VARCHAR(160) NOT NULL DEFAULT '',
  reason          VARCHAR(80) NOT NULL DEFAULT 'mistake',
  message         TEXT NOT NULL,
  status          ENUM('pending', 'approved', 'rejected', 'resolved') NOT NULL DEFAULT 'pending',
  reviewed_by     BIGINT UNSIGNED NULL,
  resolution_note VARCHAR(500) NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at     DATETIME NULL,
  INDEX idx_reports_status (status, created_at),
  INDEX idx_reports_subject (subject_id, chapter_id),
  CONSTRAINT fk_reports_reporter FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_reports_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS role_permissions (
  role_key          VARCHAR(48) PRIMARY KEY,
  display_name      VARCHAR(80) NOT NULL,
  description       VARCHAR(255) NOT NULL DEFAULT '',
  capabilities_json JSON NOT NULL,
  is_system         TINYINT(1) NOT NULL DEFAULT 0,
  updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS site_settings (
  setting_key       VARCHAR(80) PRIMARY KEY,
  setting_value     TEXT NOT NULL,
  updated_by        BIGINT UNSIGNED NULL,
  updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Student profile extension (avatar, Bihar district, target exam, daily goal, etc.)
-- Phase 9.1 — Staff account protection: active sessions / device list
CREATE TABLE IF NOT EXISTS user_sessions (
  id              CHAR(36) PRIMARY KEY,
  user_id         BIGINT UNSIGNED NOT NULL,
  device_name     VARCHAR(160) NULL,
  user_agent      VARCHAR(255) NULL,
  ip_hash         CHAR(64) NOT NULL,
  is_current      TINYINT(1) NOT NULL DEFAULT 0,
  last_seen_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at      DATETIME NULL,
  revoked_at      DATETIME NULL,
  INDEX idx_user_sessions_user (user_id, revoked_at),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Phase 9.1 — Staff account protection: MFA / second-factor enrollment state
CREATE TABLE IF NOT EXISTS user_mfa (
  user_id         BIGINT UNSIGNED PRIMARY KEY,
  enabled         TINYINT(1) NOT NULL DEFAULT 0,
  method          VARCHAR(32) NOT NULL DEFAULT 'totp',
  secret_enc      VARCHAR(255) NULL,       -- encrypted TOTP secret (at rest)
  recovery_codes_json JSON NULL,           -- single-use recovery codes
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_mfa_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Phase 9.1 — Staff account protection: login alert / new-device login log
CREATE TABLE IF NOT EXISTS login_alerts (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id         BIGINT UNSIGNED NOT NULL,
  event           ENUM('login_success','login_failed','new_device','mfa_enabled','mfa_disabled','session_revoked','reauth') NOT NULL,
  device_name     VARCHAR(160) NULL,
  user_agent      VARCHAR(255) NULL,
  ip_hash         CHAR(64) NOT NULL,
  occurred_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  acknowledged    TINYINT(1) NOT NULL DEFAULT 0,
  INDEX idx_login_alerts_user (user_id, occurred_at),
  CONSTRAINT fk_login_alerts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Phase 9.2 — Access reviews: role grants with temporary expiry
CREATE TABLE IF NOT EXISTS role_grants (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id         BIGINT UNSIGNED NOT NULL,
  role_key        VARCHAR(48) NOT NULL,
  granted_by      BIGINT UNSIGNED NULL,
  granted_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at      DATETIME NULL,
  revoked_at      DATETIME NULL,
  revoked_by      BIGINT UNSIGNED NULL,
  reason          VARCHAR(255) NULL,
  INDEX idx_role_grants_user (user_id, revoked_at),
  CONSTRAINT fk_role_grants_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_role_grants_grantor FOREIGN KEY (granted_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_role_grants_revoker FOREIGN KEY (revoked_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Phase 9.2 — Access reviews: periodic access review cycles
CREATE TABLE IF NOT EXISTS access_reviews (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title           VARCHAR(160) NOT NULL,
  scope           VARCHAR(48) NOT NULL DEFAULT 'all_staff',
  started_by      BIGINT UNSIGNED NOT NULL,
  started_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at    DATETIME NULL,
  decision_deadline DATETIME NULL,
  status          ENUM('open','completed','cancelled') NOT NULL DEFAULT 'open',
  INDEX idx_access_reviews_status (status, started_at),
  CONSTRAINT fk_access_reviews_started_by FOREIGN KEY (started_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Phase 9.2 — Access reviews: per-staff decisions within a review cycle
CREATE TABLE IF NOT EXISTS access_review_decisions (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  review_id       BIGINT UNSIGNED NOT NULL,
  user_id         BIGINT UNSIGNED NOT NULL,
  current_role    VARCHAR(48) NOT NULL,
  decided_role    VARCHAR(48) NULL,
  decision        ENUM('confirm','downgrade','revoke','defer') NOT NULL,
  decided_by      BIGINT UNSIGNED NULL,
  decided_at      DATETIME NULL,
  note            VARCHAR(500) NULL,
  UNIQUE KEY uq_review_user (review_id, user_id),
  CONSTRAINT fk_review_decision_review FOREIGN KEY (review_id) REFERENCES access_reviews(id) ON DELETE CASCADE,
  CONSTRAINT fk_review_decision_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_review_decision_decider FOREIGN KEY (decided_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Phase 9.3 — Privacy operations: data inventory (what data is stored, where, retention)
CREATE TABLE IF NOT EXISTS privacy_data_inventory (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  domain          VARCHAR(64) NOT NULL,        -- users, content, reports, audit, sessions, etc.
  table_name      VARCHAR(120) NOT NULL,
  column_name     VARCHAR(120) NULL,           -- specific column if field-level
  data_category   VARCHAR(64) NOT NULL,        -- identity, contact, academic, behavioral, technical, sensitive
  contains_pii    TINYINT(1) NOT NULL DEFAULT 0,
  retention_days  INT UNSIGNED NULL,           -- NULL = indefinite / follow global default
  lawful_basis    VARCHAR(64) NULL,            -- consent, contract, legal_obligation, vital_interest, public_task, legitimate_interest
  notes           VARCHAR(500) NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_inventory_domain_table (domain, table_name, column_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Phase 9.3 — Privacy operations: export/correction/deletion requests (DSAR)
CREATE TABLE IF NOT EXISTS privacy_requests (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id         BIGINT UNSIGNED NOT NULL,
  request_type    ENUM('export','correct','delete','restrict') NOT NULL,
  status          ENUM('pending','in_progress','completed','rejected','cancelled') NOT NULL DEFAULT 'pending',
  details_json    JSON NULL,                   -- requested corrections, export format, etc.
  resolved_by     BIGINT UNSIGNED NULL,
  resolved_at     DATETIME NULL,
  completed_at    DATETIME NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_privacy_requests_user (user_id, created_at),
  INDEX idx_privacy_requests_status (status, created_at),
  CONSTRAINT fk_privacy_requests_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_privacy_requests_resolver FOREIGN KEY (resolved_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Phase 9.3 — Privacy operations: user consent / preferences
CREATE TABLE IF NOT EXISTS privacy_consent (
  user_id         BIGINT UNSIGNED PRIMARY KEY,
  marketing       TINYINT(1) NOT NULL DEFAULT 0,
  analytics       TINYINT(1) NOT NULL DEFAULT 0,
  profile_sharing TINYINT(1) NOT NULL DEFAULT 0,
  essential       TINYINT(1) NOT NULL DEFAULT 1,
  version         VARCHAR(32) NOT NULL DEFAULT '1.0',
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_privacy_consent_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Phase 9.3 — Privacy operations: sensitive-data access audit
CREATE TABLE IF NOT EXISTS privacy_access_audit (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  actor_user_id   BIGINT UNSIGNED NOT NULL,
  target_user_id  BIGINT UNSIGNED NULL,
  domain          VARCHAR(64) NOT NULL,
  action          VARCHAR(64) NOT NULL,        -- read, export, delete, correct
  record_type     VARCHAR(64) NULL,
  record_id       VARCHAR(160) NULL,
  ip_hash         CHAR(64) NOT NULL,
  request_id      VARCHAR(128) NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_privacy_access_actor (actor_user_id, created_at),
  INDEX idx_privacy_access_target (target_user_id, created_at),
  CONSTRAINT fk_privacy_access_actor FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_privacy_access_target FOREIGN KEY (target_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Phase 9.4 — Secrets and incident readiness: secret rotation registry
CREATE TABLE IF NOT EXISTS secret_rotation (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  secret_name     VARCHAR(128) NOT NULL UNIQUE,
  current_version INT UNSIGNED NOT NULL DEFAULT 1,
  previous_version INT UNSIGNED NULL,
  last_rotated_at DATETIME NULL,
  next_due_at     DATETIME NULL,
  rotated_by      BIGINT UNSIGNED NULL,
  notes           VARCHAR(500) NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_secret_rotation_rotator FOREIGN KEY (rotated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Phase 9.4 — Secrets and incident readiness: secure headers/cookie settings
CREATE TABLE IF NOT EXISTS security_headers_config (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  setting_key     VARCHAR(128) NOT NULL UNIQUE,
  setting_value   TEXT NOT NULL,
  is_enabled      TINYINT(1) NOT NULL DEFAULT 1,
  updated_by      BIGINT UNSIGNED NULL,
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_security_headers_updater FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Phase 9.4 — Secrets and incident readiness: incident records
CREATE TABLE IF NOT EXISTS security_incidents (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title           VARCHAR(200) NOT NULL,
  severity        ENUM('low','medium','high','critical') NOT NULL DEFAULT 'medium',
  status          ENUM('open','investigating','contained','resolved','closed') NOT NULL DEFAULT 'open',
  description     TEXT NULL,
  reported_by     BIGINT UNSIGNED NOT NULL,
  reported_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at     DATETIME NULL,
  resolution_note VARCHAR(1000) NULL,
  INDEX idx_incidents_status (status, reported_at),
  CONSTRAINT fk_incidents_reporter FOREIGN KEY (reported_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Phase 9.4 — Secrets and incident readiness: credential revocation log
CREATE TABLE IF NOT EXISTS credential_revocation (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id         BIGINT UNSIGNED NOT NULL,
  credential_type VARCHAR(64) NOT NULL,        -- password, api_key, session, token, mfa
  revoked_by      BIGINT UNSIGNED NULL,
  revoked_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reason          VARCHAR(255) NULL,
  scope           VARCHAR(64) NULL,            -- all, session_id, key_id, etc.
  INDEX idx_cred_rev_user (user_id, revoked_at),
  CONSTRAINT fk_cred_rev_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_cred_rev_revoker FOREIGN KEY (revoked_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Phase 9.4 — Secrets and incident readiness: evidence-preserving audit retention
CREATE TABLE IF NOT EXISTS audit_retention_policy (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  log_type        VARCHAR(64) NOT NULL UNIQUE,  -- admin_audit, privacy_access, login_alerts, etc.
  retention_days  INT UNSIGNED NOT NULL DEFAULT 90,
  archive_before_delete TINYINT(1) NOT NULL DEFAULT 1,
  last_purged_at  DATETIME NULL,
  updated_by      BIGINT UNSIGNED NULL,
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_audit_retention_updater FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_profiles (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id         BIGINT UNSIGNED NOT NULL UNIQUE,
  avatar          VARCHAR(255) NULL DEFAULT NULL,
  bihar_district  VARCHAR(80) NULL DEFAULT NULL,
  target_exam     VARCHAR(80) NULL DEFAULT NULL,
  daily_goal      INT UNSIGNED NULL DEFAULT NULL,
  phone           VARCHAR(30) NULL DEFAULT NULL,
  city            VARCHAR(80) NULL DEFAULT NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_profiles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Community chat: class-wise groups + anonymous messages
CREATE TABLE IF NOT EXISTS community_groups (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code            VARCHAR(12) NULL UNIQUE,
  class_id        VARCHAR(24) NOT NULL DEFAULT 'class12',
  subject_id      VARCHAR(64) NOT NULL DEFAULT 'physics',
  tier            VARCHAR(24) NOT NULL DEFAULT 'board',
  name            VARCHAR(120) NOT NULL,
  description     VARCHAR(255) NULL,
  owner_user_id   BIGINT UNSIGNED NULL,
  is_active       TINYINT(1) NOT NULL DEFAULT 1,
  is_locked       TINYINT(1) NOT NULL DEFAULT 0,
  max_members     SMALLINT UNSIGNED NOT NULL DEFAULT 50,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_groups_class (class_id, subject_id, is_active),
  INDEX idx_groups_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS community_messages (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  group_id        BIGINT UNSIGNED NOT NULL,
  user_id         BIGINT UNSIGNED NOT NULL,
  parent_message_id BIGINT UNSIGNED NULL,
  content         TEXT NOT NULL,
  image_url       VARCHAR(255) NULL,     -- URL in /uploads/ or R2
  is_deleted      TINYINT(1) NOT NULL DEFAULT 0,
  report_count    INT UNSIGNED NOT NULL DEFAULT 0,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_msgs_group (group_id, parent_message_id, is_deleted),
  INDEX idx_msgs_user (user_id, created_at),
  INDEX idx_msgs_parent (parent_message_id),
  CONSTRAINT fk_msgs_group FOREIGN KEY (group_id) REFERENCES community_groups(id) ON DELETE CASCADE,
  CONSTRAINT fk_msgs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_msgs_parent FOREIGN KEY (parent_message_id) REFERENCES community_messages(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Phase 10.3 — Job visibility and alerts: track cron/backup/publish job runs
CREATE TABLE IF NOT EXISTS job_runs (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  job_name        VARCHAR(64) NOT NULL,
  status          VARCHAR(16) NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'ok', 'failed')),
  started_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  finished_at     DATETIME NULL,
  retries         INT UNSIGNED NOT NULL DEFAULT 0,
  last_error      TEXT NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_job_runs_name (job_name, created_at),
  INDEX idx_job_runs_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Homework System (HomeworkController)
CREATE TABLE IF NOT EXISTS homework (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title           VARCHAR(255) NOT NULL,
  description     TEXT NULL,
  class_id        VARCHAR(24) NOT NULL,
  subject_id      VARCHAR(64) NOT NULL,
  due_date        VARCHAR(40) NOT NULL,
  max_marks       INT UNSIGNED NOT NULL DEFAULT 100,
  created_by      BIGINT UNSIGNED NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_homework_class (class_id, due_date),
  CONSTRAINT fk_homework_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS homework_submissions (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  homework_id     BIGINT UNSIGNED NOT NULL,
  student_id      BIGINT UNSIGNED NOT NULL,
  submission_text TEXT NULL,
  file_url        VARCHAR(500) NULL,
  status          ENUM('submitted', 'graded', 'returned') NOT NULL DEFAULT 'submitted',
  marks_obtained  INT UNSIGNED NULL,
  feedback        TEXT NULL,
  submitted_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  graded_at       DATETIME NULL,
  INDEX idx_submissions_student (student_id),
  INDEX idx_submissions_homework (homework_id),
  CONSTRAINT fk_submissions_homework FOREIGN KEY (homework_id) REFERENCES homework(id) ON DELETE CASCADE,
  CONSTRAINT fk_submissions_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Timetable / Class Schedule System (TimetableController)
CREATE TABLE IF NOT EXISTS timetable (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  class_id        VARCHAR(24) NOT NULL,
  day_of_week     ENUM('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday') NOT NULL,
  period_number   TINYINT UNSIGNED NOT NULL,
  subject_id      VARCHAR(64) NOT NULL,
  teacher_id      BIGINT UNSIGNED NULL,
  start_time      VARCHAR(16) NOT NULL,
  end_time        VARCHAR(16) NOT NULL,
  room_number     VARCHAR(40) NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_timetable_slot (class_id, day_of_week, period_number),
  INDEX idx_timetable_class_day (class_id, day_of_week),
  CONSTRAINT fk_timetable_teacher FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Class Schedule (optional separate table for exam schedules / special events)
CREATE TABLE IF NOT EXISTS class_schedule (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  class_id        VARCHAR(24) NOT NULL,
  title           VARCHAR(255) NOT NULL,
  description     TEXT NULL,
  start_date      VARCHAR(40) NOT NULL,
  end_date        VARCHAR(40) NOT NULL,
  start_time      VARCHAR(16) NULL,
  end_time        VARCHAR(16) NULL,
  event_type      ENUM('class', 'exam', 'event', 'holiday') NOT NULL DEFAULT 'class',
  created_by      BIGINT UNSIGNED NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_class_schedule_class (class_id, start_date),
  CONSTRAINT fk_class_schedule_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

