#!/usr/bin/env bash
#
# publish-r2-local.sh — Safe wrapper for the AbhyasOS Cloudflare R2 content publish pipeline.
#
# Default mode is --dry-run (safe; never uploads or modifies source files).
#
# Usage:
#   PUBLISH_SOURCE_DIR="$TMPDIR/notes-publish" ./scripts/publish-r2-local.sh --dry-run
#   PUBLISH_SOURCE_DIR="$TMPDIR/notes-publish" FIREBASE_ID_TOKEN="<admin-jwt>" ./scripts/publish-r2-local.sh --apply

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MODE="dry-run"
SRC_DIR="${PUBLISH_SOURCE_DIR:-}"

for arg in "$@"; do
  case "$arg" in
    --dry-run) MODE="dry-run" ;;
    --apply)   MODE="apply" ;;
    -h|--help)
      echo "Usage: PUBLISH_SOURCE_DIR=<dir> [FIREBASE_ID_TOKEN=<jwt>] $0 [--dry-run|--apply]"
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      exit 1
      ;;
  esac
done

if [ -z "$SRC_DIR" ] || [ ! -d "$SRC_DIR" ]; then
  echo "Error: PUBLISH_SOURCE_DIR must point to your full restored notes_data directory." >&2
  echo "Example: PUBLISH_SOURCE_DIR=\"\$TMPDIR/notes-publish\" $0 --dry-run" >&2
  exit 1
fi

cd "$ROOT"

echo "[r2] Source directory: $SRC_DIR (mode: $MODE)"
echo "[r2] 1/5 Checking topic tags..."
if [ "$MODE" = "apply" ]; then
  node scripts/retag-question-topics.mjs --dir "$SRC_DIR" --report /tmp/retag-r2.json
  echo "[r2] 2/5 Normalizing content schema..."
  node scripts/normalize-content-schema.mjs --dir "$SRC_DIR"
else
  node scripts/retag-question-topics.mjs --dir "$SRC_DIR" --dry-run --report /tmp/retag-r2.json
  echo "[r2] 2/5 Skipping schema normalize in --dry-run mode."
fi

echo "[r2] 3/5 Auditing content quality..."
node scripts/audit-content-quality.mjs --dir "$SRC_DIR" --out /tmp/audit-r2.json

echo "[r2] 4/5 Building bundle index..."
BUNDLE_SOURCE_DIR="$SRC_DIR" node scripts/build-bundle-index.mjs

if [ "$MODE" = "apply" ]; then
  if [ -z "${FIREBASE_ID_TOKEN:-}" ]; then
    echo "Error: FIREBASE_ID_TOKEN (admin Firebase ID token) is required for --apply." >&2
    exit 1
  fi
  echo "[r2] 5/5 Publishing full bundle to Cloudflare R2 & verifying live..."
  PUBLISH_SOURCE_DIR="$SRC_DIR" node scripts/publish-r2.mjs --full
  npm run verify:content -- --live
else
  echo "[r2] 5/5 Dry-run listing (no upload)..."
  PUBLISH_SOURCE_DIR="$SRC_DIR" node scripts/publish-r2.mjs --dry-run
fi

echo "[r2] DONE ($MODE)."
