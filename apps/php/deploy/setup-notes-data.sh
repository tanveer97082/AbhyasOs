#!/usr/bin/env bash
#
# setup-notes-data.sh — Sync AbhyasOS JSON datasets into apps/php/data/notes_data/
#
# Usage:
#   ./setup-notes-data.sh [path/to/notes_data]
#   ./setup-notes-data.sh --from-local <path/to/notes_data>
#
# Copies class packs, banks, model papers and core indexes from a local tree.
# With no source path, only core indexes from the Android assets are refreshed.
#
# After sync it verifies expected counts:
#   - 79 subjects, 1,110 chapter JSONs (from subjects_index.json)
#   - practice_bank/*.json, neet_jee_bank/*.json, model_papers/*.json

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PHP_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
REPO_ROOT="$(cd "$PHP_ROOT/../.." && pwd)"
DEST="$PHP_ROOT/data/notes_data"
SOURCE_CHAPTERS=""

while [ $# -gt 0 ]; do
  case "$1" in
    --from-local|--local)
      SOURCE_CHAPTERS="${2:-}"
      shift 2 || shift
      ;;
    -h|--help)
      echo "Usage: $0 [path/to/notes_data]"
      echo "       $0 --from-local <path/to/notes_data>"
      exit 0
      ;;
    *) SOURCE_CHAPTERS="${1:-}"; shift ;;
  esac
done

mkdir -p "$DEST" "$DEST/model_papers" "$DEST/practice_bank" "$DEST/neet_jee_bank"

# ===========================================================================
# Local directory copy (+ core indexes from Android assets)
# ===========================================================================
if [ -n "$SOURCE_CHAPTERS" ] && [ -d "$SOURCE_CHAPTERS" ]; then
  echo "==> Local copy mode: $SOURCE_CHAPTERS -> $DEST"
  for folder in \
    class6 class7 class8 class9 class10 class11 class11cbse class12 class12cbse \
    physics chemistry biology mathematics hindi english urdu \
    practice_bank neet_jee_bank model_papers
  do
    if [ -d "$SOURCE_CHAPTERS/$folder" ]; then
      mkdir -p "$DEST/$folder"
      cp -rf "$SOURCE_CHAPTERS/$folder/." "$DEST/$folder/"
    fi
  done
fi

# Core top-level indexes, feeds, ebooks & model papers index
ANDROID_NOTES="$REPO_ROOT/apps/android/app/src/main/assets/notes_data"
for core_file in subjects_index.json topic_taxonomy.json bseb_2027_notices.json jee_official_feed.json neet_official_feed.json official_ebooks.json; do
  copied=0
  if [ -f "$ANDROID_NOTES/$core_file" ]; then cp -f "$ANDROID_NOTES/$core_file" "$DEST/$core_file"; copied=1; fi
  if [ "$copied" -eq 0 ] && [ -n "$SOURCE_CHAPTERS" ] && [ -f "$SOURCE_CHAPTERS/$core_file" ]; then cp -f "$SOURCE_CHAPTERS/$core_file" "$DEST/$core_file"; copied=1; fi
  if [ "$copied" -eq 1 ]; then echo "   copied $core_file"; fi
done
if [ -d "$ANDROID_NOTES/model_papers" ]; then cp -rf "$ANDROID_NOTES/model_papers/." "$DEST/model_papers/"; fi

# ===========================================================================
# Verification
# ===========================================================================
CHAPTER_COUNT=$(find "$DEST" -type f -name 'ch*.json' | wc -l | tr -d ' ')
BANK_COUNT=$(find "$DEST/practice_bank" "$DEST/neet_jee_bank" -type f -name '*.json' 2>/dev/null | wc -l | tr -d ' ')
MP_COUNT=$(find "$DEST/model_papers" -type f -name '*.json' 2>/dev/null | wc -l | tr -d ' ')

SUBJECT_COUNT=0
if [ -f "$DEST/subjects_index.json" ] && command -v python3 >/dev/null 2>&1; then
  SUBJECT_COUNT=$(python3 -c "import json; print(len(json.load(open('$DEST/subjects_index.json'))))" 2>/dev/null || echo 0)
fi

echo
echo "==> Verification in $DEST:"
echo "   subjects_index.json subjects: ${SUBJECT_COUNT:-0} (expected 79)"
echo "   chapter JSONs (ch*.json):     ${CHAPTER_COUNT:-0} (expected 1,110 when fully synced)"
echo "   question bank packs:          ${BANK_COUNT:-0}"
echo "   model_papers JSONs:           ${MP_COUNT:-0}"
ls -lh "$DEST/subjects_index.json" "$DEST/topic_taxonomy.json" "$DEST/model_papers/index.json" 2>/dev/null || true
echo "==> Done."
