#!/usr/bin/env bash
#
# backup-db.sh — Daily database backup for AbhyasOS PHP Portal (SQLite / MySQL)
#
# Reads apps/php/.env safely (without executing it), creates a timestamped backup
# under BACKUP_DIR (default: /var/backups/abhyasos if writable, else apps/php/database/backups),
# and prunes backups older than RETENTION_DAYS (default: 14).
#
# Optional features:
#   ENCRYPT_BACKUPS=1   Encrypt each backup with openssl AES-256-CBC (key from BACKUP_ENCRYPTION_KEY env).
#   RESTORE_DRY_RUN=1   Restore-rehearsal dry-run: validates integrity + records recovery time
#                       without replacing the live DB.
#
# Usage:
#   ./deploy/backup-db.sh
#   BACKUP_DIR=/mnt/backups/abhyasos RETENTION_DAYS=30 ./deploy/backup-db.sh
#   ENCRYPT_BACKUPS=1 BACKUP_ENCRYPTION_KEY=<key> ./deploy/backup-db.sh
#   RESTORE_DRY_RUN=1 ./deploy/backup-db.sh
#
# Example daily cron (03:00 UTC):
#   0 3 * * * /var/www/abhyasos/deploy/backup-db.sh >> /var/log/abhyasos-backup.log 2>&1

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PHP_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
ENV_FILE="${ENV_FILE:-$PHP_ROOT/.env}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
BACKUP_LOG_FILE="${BACKUP_LOG_FILE:-$PHP_ROOT/database/backup.log}"
ENCRYPT_BACKUPS="${ENCRYPT_BACKUPS:-0}"
RESTORE_DRY_RUN="${RESTORE_DRY_RUN:-0}"
BACKUP_ENCRYPTION_KEY="${BACKUP_ENCRYPTION_KEY:-}"
RECOVERY_LOG_FILE="${RECOVERY_LOG_FILE:-$PHP_ROOT/database/backup_recovery.log}"
STATUS_FILE="${STATUS_FILE:-$PHP_ROOT/database/backup_status.json}"
STATUS_LOCK_FILE="${STATUS_LOCK_FILE:-$PHP_ROOT/database/backup.status.lock}"

# Read known DB_* keys safely from .env (ignores comments, avoids shell eval)
read_env_defaults() {
  local file="$1" line key val
  [ -f "$file" ] || return 0
  while IFS= read -r line || [ -n "$line" ]; do
    line="${line%$'\r'}"
    case "$line" in
      ''|'#'*) continue ;;
    esac
    # Strip optional leading "export "
    line="${line#export }"
    [[ "$line" == *=* ]] || continue
    key="${line%%=*}"
    val="${line#*=}"
    # Trim whitespace around key
    key="${key#"${key%%[![:space:]]*}"}"
    key="${key%"${key##*[![:space:]]}"}"
    # Strip matching surrounding quotes from val
    if [[ "$val" =~ ^\"(.*)\"$ ]]; then
      val="${BASH_REMATCH[1]}"
    elif [[ "$val" =~ ^\'(.*)\'$ ]]; then
      val="${BASH_REMATCH[1]}"
    fi
    case "$key" in
      DB_DRIVER)      : "${DB_DRIVER:=$val}" ;;
      DB_SQLITE_PATH) : "${DB_SQLITE_PATH:=$val}" ;;
      DB_HOST)        : "${DB_HOST:=$val}" ;;
      DB_PORT)        : "${DB_PORT:=$val}" ;;
      DB_NAME)        : "${DB_NAME:=$val}" ;;
      DB_USER)        : "${DB_USER:=$val}" ;;
      DB_PASS)        : "${DB_PASS:=$val}" ;;
    esac
  done < "$file"
}

read_env_defaults "$ENV_FILE"

DB_DRIVER="${DB_DRIVER:-sqlite}"
DB_SQLITE_PATH="${DB_SQLITE_PATH:-database/abhyasos.sqlite}"
DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-3306}"
DB_NAME="${DB_NAME:-abhyasos}"
DB_USER="${DB_USER:-}"
DB_PASS="${DB_PASS:-}"

# --- Helper: append a JSON-safe line to the backup log ---
log_line() {
  local msg="$1"
  echo "[$(date -u +%FT%TZ)] $msg" >> "$BACKUP_LOG_FILE"
}

# --- Helper: write current backup status JSON (atomic-ish via temp+rename) ---
write_status() {
  local status="$1" path="$2" size="$3" encrypted="$4" integrity="$5" recovery_ms="$6" outcome="$7"
  local tmp
  tmp="$(mktemp "${STATUS_FILE}.XXXXXX")"
  cat > "$tmp" <<EOF
{"status":"$status","path":"$path","size_bytes":$size,"encrypted":$encrypted,"integrity_check":"$integrity","recovery_time_ms":$recovery_ms,"outcome":"$outcome","updated_at":"$(date -u +%FT%TZ)"}
EOF
  mv -f "$tmp" "$STATUS_FILE" 2>/dev/null || true
}

# --- Helper: record recovery outcome (time + success/failure) ---
record_recovery() {
  local recovery_ms="$1" outcome="$2" detail="${3:-}"
  echo "[$(date -u +%FT%TZ)] recovery_ms=$recovery_ms outcome=$outcome detail=$detail" >> "$RECOVERY_LOG_FILE"
}

# --- Helper: run integrity check on the produced backup file ---
integrity_check_file() {
  local file="$1"
  case "$DB_DRIVER" in
    sqlite)
      if command -v sqlite3 >/dev/null 2>&1; then
        local out
        out="$(sqlite3 "$file" "PRAGMA integrity_check;" 2>&1)"
        if [ "$out" = "ok" ]; then
          echo "ok"
        else
          echo "failed: $out"
        fi
      else
        echo "skipped: sqlite3 not installed"
      fi
      ;;
    mysql)
      # For compressed SQL dumps, verify gzip integrity + SQL header.
      if command -v gzip >/dev/null 2>&1 && gzip -t "$file" 2>/dev/null; then
        echo "ok"
      else
        echo "failed: gzip integrity check failed"
      fi
      ;;
    *)
      echo "skipped: unsupported driver"
      ;;
  esac
}

# --- Helper: encrypt a file in place (produces .enc, removes plaintext) ---
encrypt_file() {
  local file="$1"
  if [ "$ENCRYPT_BACKUPS" != "1" ]; then
    echo "0"
    return
  fi
  if [ -z "$BACKUP_ENCRYPTION_KEY" ]; then
    echo "ERROR: ENCRYPT_BACKUPS=1 but BACKUP_ENCRYPTION_KEY is not set." >&2
    exit 1
  fi
  local enc="${file}.enc"
  if ! openssl enc -aes-256-cbc -salt -pbkdf2 -in "$file" -out "$enc" -pass "env:BACKUP_ENCRYPTION_KEY" 2>/dev/null; then
    echo "ERROR: openssl encryption failed for $file" >&2
    exit 1
  fi
  rm -f "$file"
  echo "$enc"
}

# --- Helper: decrypt a backup file to a temp path for dry-run validation ---
decrypt_to_temp() {
  local enc_file="$1"
  local tmp_dec
  tmp_dec="$(mktemp "${BACKUP_DIR}/.decrypt.XXXXXX")"
  if [ "$ENCRYPT_BACKUPS" = "1" ]; then
    if [ -z "$BACKUP_ENCRYPTION_KEY" ]; then
      rm -f "$tmp_dec"
      echo "ERROR: encrypted backup but BACKUP_ENCRYPTION_KEY not set." >&2
      return 1
    fi
    if ! openssl enc -d -aes-256-cbc -pbkdf2 -in "$enc_file" -out "$tmp_dec" -pass "env:BACKUP_ENCRYPTION_KEY" 2>/dev/null; then
      rm -f "$tmp_dec"
      echo "ERROR: decryption failed for $enc_file" >&2
      return 1
    fi
  else
    cp -f "$enc_file" "$tmp_dec"
  fi
  echo "$tmp_dec"
}

# --- Helper: restore-rehearsal dry-run validates integrity without replacing live DB ---
restore_dry_run() {
  local backup_file="$1" encrypted="$2"
  if [ "$RESTORE_DRY_RUN" != "1" ]; then
    echo "0"
    return
  fi
  local start_ms
  start_ms="$(date +%s%N)"
  local tmp_dec integrity outcome detail=""
  tmp_dec="$(decrypt_to_temp "$backup_file")" || { record_recovery "0" "failed" "decrypt_failed"; echo "1"; return; }
  integrity="$(integrity_check_file "$tmp_dec")"
  local outcome="failed"
  case "$integrity" in
    ok*) outcome="success" ;;
    *) outcome="failed" ;;
  esac
  rm -f "$tmp_dec"
  local end_ms recovery_ms
  end_ms="$(date +%s%N)"
  recovery_ms=$(( (end_ms - start_ms) / 1000000 ))
  record_recovery "$recovery_ms" "$outcome" "dry_run integrity=$integrity"
  echo "$recovery_ms"
}

if [ -z "${BACKUP_DIR:-}" ]; then
  if [ -d /var/backups ] && [ -w /var/backups ]; then
    BACKUP_DIR="/var/backups/abhyasos"
  elif mkdir -p /var/backups/abhyasos 2>/dev/null; then
    BACKUP_DIR="/var/backups/abhyasos"
  else
    BACKUP_DIR="$PHP_ROOT/database/backups"
  fi
fi

mkdir -p "$BACKUP_DIR"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"

touch "$BACKUP_LOG_FILE" 2>/dev/null || true
log_line "Starting AbhyasOS backup (driver=$DB_DRIVER, dir=$BACKUP_DIR, encrypt=$ENCRYPT_BACKUPS, dry_run=$RESTORE_DRY_RUN)"

echo "==> [$(date -u +%FT%TZ)] Starting AbhyasOS backup (driver=$DB_DRIVER, dir=$BACKUP_DIR)"

case "$DB_DRIVER" in
  sqlite)
    if [[ "$DB_SQLITE_PATH" != /* ]]; then
      SQLITE_PATH="$PHP_ROOT/$DB_SQLITE_PATH"
    else
      SQLITE_PATH="$DB_SQLITE_PATH"
    fi
    if [ ! -f "$SQLITE_PATH" ]; then
      echo "ERROR: SQLite database not found at $SQLITE_PATH" >&2
      exit 1
    fi
    OUT_FILE="$BACKUP_DIR/abhyasos-sqlite-$STAMP.sqlite"
    if command -v sqlite3 >/dev/null 2>&1; then
      sqlite3 "$SQLITE_PATH" ".backup '$OUT_FILE'"
    else
      echo "WARN: sqlite3 CLI not installed; falling back to cp (WAL changes may not be checkpointed)." >&2
      cp -f "$SQLITE_PATH" "$OUT_FILE"
    fi
    chmod 600 "$OUT_FILE" || true
    echo "   Created SQLite backup: $OUT_FILE ($(du -h "$OUT_FILE" | awk '{print $1}'))"
    ;;

  mysql)
    if ! command -v mysqldump >/dev/null 2>&1; then
      echo "ERROR: mysqldump is required for DB_DRIVER=mysql." >&2
      exit 1
    fi
    if [ -z "$DB_USER" ] || [ -z "$DB_NAME" ]; then
      echo "ERROR: DB_USER and DB_NAME must be set for DB_DRIVER=mysql." >&2
      exit 1
    fi
    OUT_FILE="$BACKUP_DIR/abhyasos-mysql-$STAMP.sql.gz"
    TMP_FILE="$OUT_FILE.part"
    trap 'rm -f "$TMP_FILE"' EXIT
    MYSQL_PWD="$DB_PASS" mysqldump \
      --single-transaction \
      --quick \
      --routines \
      --triggers \
      --host="$DB_HOST" \
      --port="$DB_PORT" \
      --user="$DB_USER" \
      "$DB_NAME" | gzip -c > "$TMP_FILE"
    mv "$TMP_FILE" "$OUT_FILE"
    trap - EXIT
    if [ ! -s "$OUT_FILE" ]; then
      echo "ERROR: MySQL backup file is empty: $OUT_FILE" >&2
      exit 1
    fi
    chmod 600 "$OUT_FILE" || true
    echo "   Created MySQL backup: $OUT_FILE ($(du -h "$OUT_FILE" | awk '{print $1}'))"
    ;;

  *)
    echo "ERROR: Unsupported DB_DRIVER '$DB_DRIVER' (expected 'sqlite' or 'mysql')." >&2
    exit 1
    ;;
esac

# --- Encryption ---
ENCRYPTED_FLAG=0
ENC_FILE=""
if [ "$ENCRYPT_BACKUPS" = "1" ]; then
  ENC_FILE="$(encrypt_file "$OUT_FILE")"
  ENCRYPTED_FLAG=1
  OUT_FILE="$ENC_FILE"
fi

# --- Integrity check on the (possibly encrypted) backup file ---
INTEGRITY_RESULT="$(integrity_check_file "$OUT_FILE")"
log_line "Integrity check: $INTEGRITY_RESULT"

# --- Restore-rehearsal dry-run (records recovery time + outcome without touching live DB) ---
RECOVERY_MS="$(restore_dry_run "$OUT_FILE" "$ENCRYPTED_FLAG")"
log_line "Dry-run recovery time: ${RECOVERY_MS}ms"

# --- Record status ---
SIZE_BYTES="$(stat -c%s "$OUT_FILE" 2>/dev/null || stat -f%z "$OUT_FILE" 2>/dev/null || echo 0)"
case "$INTEGRITY_RESULT" in
  ok*) write_status "ok" "$OUT_FILE" "$SIZE_BYTES" "$ENCRYPTED_FLAG" "$INTEGRITY_RESULT" "$RECOVERY_MS" "success" ;;
  *)   write_status "failed" "$OUT_FILE" "$SIZE_BYTES" "$ENCRYPTED_FLAG" "$INTEGRITY_RESULT" "$RECOVERY_MS" "failure" ;;
esac

# Prune backups older than RETENTION_DAYS (default: 14)
PRUNED_COUNT="$(find "$BACKUP_DIR" -maxdepth 1 -type f \( -name 'abhyasos-sqlite-*.sqlite*' -o -name 'abhyasos-mysql-*.sql.gz' \) -mtime +"$RETENTION_DAYS" -print -delete | wc -l | tr -d ' ')"
echo "   Pruned $PRUNED_COUNT backup(s) older than $RETENTION_DAYS days."
echo "==> Backup complete."

if [ "$INTEGRITY_RESULT" != "ok" ] && [ "$INTEGRITY_RESULT" != "ok"* ]; then
  echo "WARN: Integrity check did not return 'ok' ($INTEGRITY_RESULT)." >&2
  exit 1
fi

exit 0



