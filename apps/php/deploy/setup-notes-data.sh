#!/usr/bin/env bash
set -euo pipefail

# Syncs AbhyasOS JSON datasets into apps/php/data/notes_data/
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PHP_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
REPO_ROOT="$(cd "$PHP_ROOT/../.." && pwd)"
DEST="$PHP_ROOT/data/notes_data"

mkdir -p "$DEST"

# Always copy top-level index, taxonomy, feeds, ebooks, and model papers index
cp -f "$REPO_ROOT/apps/web/public/notes_data/subjects_index.json" "$DEST/"
cp -f "$REPO_ROOT/apps/web/public/notes_data/topic_taxonomy.json" "$DEST/"
cp -f "$REPO_ROOT/apps/web/public/notes_data/bseb_2027_notices.json" "$DEST/"
cp -f "$REPO_ROOT/apps/web/public/notes_data/jee_official_feed.json" "$DEST/"
cp -f "$REPO_ROOT/apps/web/public/notes_data/neet_official_feed.json" "$DEST/"
cp -f "$REPO_ROOT/apps/web/public/notes_data/official_ebooks.json" "$DEST/"
mkdir -p "$DEST/model_papers"
cp -f "$REPO_ROOT/apps/web/public/notes_data/model_papers/index.json" "$DEST/model_papers/"

# Optionally copy full class-wise chapters & practice_bank if available locally
SOURCE_CHAPTERS="${1:-$REPO_ROOT/tests/fixtures/notes_data}"
if [ -d "$SOURCE_CHAPTERS" ]; then
  echo "Syncing chapter JSONs and practice_bank from $SOURCE_CHAPTERS -> $DEST"
  cp -rn "$SOURCE_CHAPTERS/"* "$DEST/" 2>/dev/null || cp -r "$SOURCE_CHAPTERS/"* "$DEST/"
fi

echo "Done. Indexed files in $DEST:"
ls -lh "$DEST/subjects_index.json" "$DEST/topic_taxonomy.json" "$DEST/bseb_2027_notices.json" "$DEST/official_ebooks.json" "$DEST/model_papers/index.json"
