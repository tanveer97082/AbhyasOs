#!/usr/bin/env bash
set -euo pipefail

# Syncs AbhyasOS JSON datasets into apps/php/data/notes_data/
# Covers subjects_index.json, topic_taxonomy.json, feeds, ebooks, model_papers,
# class6..class12cbse chapter packs, practice_bank, and neet_jee_bank.
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PHP_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
REPO_ROOT="$(cd "$PHP_ROOT/../.." && pwd)"
DEST="$PHP_ROOT/data/notes_data"
WEB_NOTES="$REPO_ROOT/apps/web/public/notes_data"
SOURCE_CHAPTERS="${1:-$REPO_ROOT/tests/fixtures/notes_data}"

mkdir -p "$DEST" "$DEST/model_papers" "$DEST/practice_bank" "$DEST/neet_jee_bank"

# 1. Core top-level indexes, feeds, ebooks & model papers from apps/web/public/notes_data
for core_file in \
  subjects_index.json \
  topic_taxonomy.json \
  bseb_2027_notices.json \
  jee_official_feed.json \
  neet_official_feed.json \
  official_ebooks.json
do
  if [ -f "$WEB_NOTES/$core_file" ]; then
    cp -f "$WEB_NOTES/$core_file" "$DEST/$core_file"
  elif [ -f "$SOURCE_CHAPTERS/$core_file" ]; then
    cp -f "$SOURCE_CHAPTERS/$core_file" "$DEST/$core_file"
  fi
done

if [ -d "$WEB_NOTES/model_papers" ]; then
  cp -rf "$WEB_NOTES/model_papers/." "$DEST/model_papers/"
fi

# 2. Class-wise chapter packs (Class 6-12 BSEB/CBSE + Class 12 root folders) & banks
if [ -d "$SOURCE_CHAPTERS" ]; then
  echo "Syncing class6..class12cbse chapters, practice_bank, and neet_jee_bank from: $SOURCE_CHAPTERS -> $DEST"
  for folder in \
    class6 class7 class8 class9 class10 class11 class12 class12cbse \
    physics chemistry biology mathematics hindi english urdu \
    practice_bank neet_jee_bank model_papers
  do
    if [ -d "$SOURCE_CHAPTERS/$folder" ]; then
      mkdir -p "$DEST/$folder"
      cp -rf "$SOURCE_CHAPTERS/$folder/." "$DEST/$folder/"
    fi
  done
else
  echo "Warning: SOURCE_CHAPTERS directory '$SOURCE_CHAPTERS' not found; skipped chapter pack sync." >&2
fi

CHAPTER_COUNT=$(find "$DEST" -type f -name 'ch*.json' | wc -l | tr -d ' ')
BANK_COUNT=$(find "$DEST/practice_bank" "$DEST/neet_jee_bank" -type f -name '*.json' 2>/dev/null | wc -l | tr -d ' ')

echo "Done. Indexed core files in $DEST:"
ls -lh "$DEST/subjects_index.json" "$DEST/topic_taxonomy.json" "$DEST/bseb_2027_notices.json" "$DEST/official_ebooks.json" "$DEST/model_papers/index.json"
echo "Synced chapter JSONs: $CHAPTER_COUNT | Question bank packs: $BANK_COUNT"
