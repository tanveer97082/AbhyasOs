#!/usr/bin/env bash
#
# verify-php-local.sh — Run PHP CLI lint, data parity, asset build, and optional /api/health smoke test.
#
# Usage:
#   ./scripts/verify-php-local.sh
#   ./scripts/verify-php-local.sh --smoke   # also starts temporary php -S and checks /api/health

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DO_SMOKE=0

for arg in "$@"; do
  case "$arg" in
    --smoke) DO_SMOKE=1 ;;
    -h|--help)
      echo "Usage: $0 [--smoke]"
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      exit 1
      ;;
  esac
done

command -v php >/dev/null 2>&1 || {
  echo "Error: php CLI not found. Install PHP 8.2+ (with pdo_sqlite, sqlite3, mbstring, xml)." >&2
  exit 1
}
command -v node >/dev/null 2>&1 || {
  echo "Error: node not found. Install Node.js 20+ (24 recommended)." >&2
  exit 1
}

cd "$ROOT"

echo "[php] PHP version: $(php -r 'echo PHP_VERSION;')"
echo "[php] 1/4 Syntax sweep (php -l) across apps/php..."
find apps/php -name '*.php' -print0 | xargs -0 -n1 php -l

echo "[php] 2/4 Running scripts/verify-php-data.php..."
php scripts/verify-php-data.php

echo "[php] 3/4 Rebuilding minified PHP assets & checking JS syntax..."
node scripts/build-php-assets.mjs
for f in apps/php/public/assets/js/*.js apps/php/public/assets/js/dist/*.js; do
  [ -f "$f" ] && node --check "$f"
done

if [ "$DO_SMOKE" -eq 1 ]; then
  echo "[php] 4/4 Running temporary php -S /api/health smoke test..."
  PORT="${PHP_SMOKE_PORT:-8089}"
  php -S "127.0.0.1:${PORT}" -t apps/php/public apps/php/public/index.php >/tmp/abhyasos-php-smoke.log 2>&1 &
  PHP_PID=$!
  trap 'kill "$PHP_PID" 2>/dev/null || true' EXIT
  sleep 1
  if command -v curl >/dev/null 2>&1; then
    curl -fsS "http://127.0.0.1:${PORT}/api/health"
    echo ""
  else
    node -e "fetch('http://127.0.0.1:${PORT}/api/health').then(async r => { console.log(await r.text()); if (!r.ok) process.exit(1); });"
  fi
else
  echo "[php] 4/4 Smoke test skipped (pass --smoke to check /api/health via php -S)."
fi

echo "[php] ALL PHP CHECKS PASSED."
