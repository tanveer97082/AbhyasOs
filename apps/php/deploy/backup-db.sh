#!/usr/bin/env bash
#
# backup-db.sh — Daily database backup for AbhyasOS PHP Portal (SQLite / MySQL)
#
# Reads apps/php/.env safely (without executing it), creates a timestamped backup
# under BACKUP_DIR (default: /var/backups/abhyasos if writable, else apps/php/database/backups),
# and prunes backups older than 14 days.
#
# Usage:
#   ./deploy/backup-db.sh
#   BACKUP_DIR=/mnt/backups/abhyasos ./deploy/backup-db.sh
#
# Example daily cron (03:00 UTC):
#   0 3 * * * /var/www/abhyasos/deploy/backup-db.sh >> /var/log/abhyasos-backup.log 2>&1

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PHP_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
ENV_FILE="${ENV_FILE:-$PHP_ROOT/.env}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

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

# Prune backups older than RETENTION_DAYS (default: 14)
PRUNED_COUNT="$(find "$BACKUP_DIR" -maxdepth 1 -type f \( -name 'abhyasos-sqlite-*.sqlite*' -o -name 'abhyasos-mysql-*.sql.gz' \) -mtime +"$RETENTION_DAYS" -print -delete | wc -l | tr -d ' ')"
echo "   Pruned $PRUNED_COUNT backup(s) older than $RETENTION_DAYS days."
echo "==> Backup complete."
