#!/usr/bin/env bash
#
# setup-notes-data.sh — Sync AbhyasOS JSON datasets into apps/php/data/notes_data/
#
# Modes:
#   1. R2 / CDN download (sha256-verified):
#        R2_BASE_URL=https://abhyasos.dpdns.org/api/content ./setup-notes-data.sh --from-r2
#      Downloads bundles/index.json, then every listed file, verifying sha256 + bytes per file.
#   2. Local directory copy fallback:
#        ./setup-notes-data.sh /path/to/full/notes_data
#      Copies class packs, banks, model papers and core indexes from a local tree.
#
# After sync it verifies expected counts:
#   - 79 subjects, 1,110 chapter JSONs (from subjects_index.json)
#   - practice_bank/*.json, neet_jee_bank/*.json, model_papers/*.json

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PHP_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
REPO_ROOT="$(cd "$PHP_ROOT/../.." && pwd)"
DEST="$PHP_ROOT/data/notes_data"

MODE="local"
SOURCE_CHAPTERS=""

while [ $# -gt 0 ]; do
  case "$1" in
    --from-r2) MODE="r2"; shift ;;
    --from-local|--local) MODE="local"; SOURCE_CHAPTERS="${2:-}"; shift 2 ;;
    -h|--help)
      echo "Usage: $0 [--from-r2] [--from-local <path>|<path>]"
      echo "  R2_BASE_URL env overrides the CDN origin (default https://abhyasos.dpdns.org/api/content)"
      exit 0 ;;
    *) SOURCE_CHAPTERS="$1"; shift ;;
  esac
done

R2_BASE_URL="${R2_BASE_URL:-https://abhyasos.dpdns.org/api/content}"
R2_BASE_URL="${R2_BASE_URL%/}"

mkdir -p "$DEST" "$DEST/model_papers" "$DEST/practice_bank" "$DEST/neet_jee_bank"

have_cmd() { command -v "$1" >/dev/null 2>&1; }

http_get() {
  # http_get <url> <outfile>
  local url="$1" out="$2"
  mkdir -p "$(dirname "$out")"
  if have_cmd curl; then
    curl -fsSL --connect-timeout 25 --max-time 180 --retry 2 --retry-delay 2 -o "$out.part" "$url" && mv "$out.part" "$out"
  elif have_cmd wget; then
    wget -q --connect-timeout=25 --timeout=180 -O "$out.part" "$url" && mv "$out.part" "$out"
  else
    echo "Error: neither curl nor wget is available (required for R2 mode)." >&2
    return 1
  fi
}

sha256_of() {
  local f="$1"
  if have_cmd sha256sum; then sha256sum "$f" | awk '{print $1}'
  elif have_cmd shasum; then shasum -a 256 "$f" | awk '{print $1}'
  else echo ""; fi
}

verify_sha256() {
  local f="$1" expected="$2" actual
  actual="$(sha256_of "$f")"
  if [ -z "$actual" ]; then
    echo "  (skip) sha256 tool unavailable, cannot verify $f" >&2
    return 0
  fi
  if [ "$actual" != "$expected" ]; then
    echo "SHA-256 MISMATCH: $f (expected $expected, got $actual)" >&2
    return 1
  fi
  return 0
}

file_size() {
  local f="$1"
  stat -c '%s' "$f" 2>/dev/null || stat -f '%z' "$f" 2>/dev/null || echo 0
}

# ===========================================================================
# Mode 1: R2 / CDN download (sha256-verified against bundles/index.json)
# ===========================================================================
if [ "$MODE" = "r2" ]; then
  echo "==> R2/CDN mode: base=$R2_BASE_URL"
  INDEX_URL="$R2_BASE_URL/bundles/index.json"
  INDEX_LOCAL="$DEST/.bundles-index.json"
  echo "   Downloading bundle index: $INDEX_URL"
  if ! http_get "$INDEX_URL" "$INDEX_LOCAL"; then
    echo "   ERROR: could not download bundles/index.json from $INDEX_URL" >&2
    exit 1
  fi

  if ! have_cmd python3; then
    echo "ERROR: python3 is required to parse bundles/index.json in R2 mode." >&2
    exit 1
  fi

  # Flatten every bundle's files into: path<TAB>sha256<TAB>bytes
  TSV_FILE="$DEST/.bundles-files.tsv"
  python3 -c "
import json,sys
d=json.load(open('$INDEX_LOCAL'))
for b in d.get('bundles',[]):
    for f in b.get('files',[]):
        print(f\"{f.get('path','')}\t{f.get('sha256','')}\t{f.get('bytes','')}\")
" > "$TSV_FILE"

  TOTAL=0; OK=0; FAIL=0; SKIP=0
  while IFS=$'\t' read -r path sha byt; do
    [ -z "$path" ] && continue
    TOTAL=$((TOTAL+1))
    rel="${path#notes_data/}"
    dest="$DEST/$rel"
    url="$R2_BASE_URL/$path"

    # Skip re-download if already present and sha256-verified
    if [ -f "$dest" ] && [ -n "$sha" ] && verify_sha256 "$dest" "$sha" >/dev/null 2>&1; then
      OK=$((OK+1)); SKIP=$((SKIP+1)); continue
    fi

    echo "   Downloading: $path"
    if ! http_get "$url" "$dest"; then
      echo "   WARN: download failed for $path" >&2
      FAIL=$((FAIL+1)); continue
    fi
    if [ -n "$sha" ] && ! verify_sha256 "$dest" "$sha"; then
      FAIL=$((FAIL+1)); continue
    fi
    if [ -n "$byt" ] && [ -f "$dest" ]; then
      actual_bytes="$(file_size "$dest")"
      if [ "$actual_bytes" != "$byt" ]; then
        echo "   WARN: byte count mismatch $path ($actual_bytes vs $byt)" >&2
      fi
    fi
    OK=$((OK+1))
  done < "$TSV_FILE"
  rm -f "$TSV_FILE" "$INDEX_LOCAL"

  echo "==> R2 sync complete: $OK verified / $TOTAL total ($SKIP already-present, $FAIL failed)"
  if [ "$FAIL" -gt 0 ]; then exit 1; fi
fi

# ===========================================================================
# Mode 2: Local directory copy fallback (+ core indexes from apps/web)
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
WEB_NOTES="$REPO_ROOT/apps/web/public/notes_data"
for core_file in subjects_index.json topic_taxonomy.json bseb_2027_notices.json jee_official_feed.json neet_official_feed.json official_ebooks.json; do
  copied=0
  if [ -f "$WEB_NOTES/$core_file" ]; then cp -f "$WEB_NOTES/$core_file" "$DEST/$core_file"; copied=1; fi
  if [ "$copied" -eq 0 ] && [ -n "$SOURCE_CHAPTERS" ] && [ -f "$SOURCE_CHAPTERS/$core_file" ]; then cp -f "$SOURCE_CHAPTERS/$core_file" "$DEST/$core_file"; copied=1; fi
  if [ "$copied" -eq 1 ]; then echo "   copied $core_file"; fi
done
if [ -d "$WEB_NOTES/model_papers" ]; then cp -rf "$WEB_NOTES/model_papers/." "$DEST/model_papers/"; fi

# ===========================================================================
# Verification
# ===========================================================================
CHAPTER_COUNT=$(find "$DEST" -type f -name 'ch*.json' | wc -l | tr -d ' ')
BANK_COUNT=$(find "$DEST/practice_bank" "$DEST/neet_jee_bank" -type f -name '*.json' 2>/dev/null | wc -l | tr -d ' ')
MP_COUNT=$(find "$DEST/model_papers" -type f -name '*.json' 2>/dev/null | wc -l | tr -d ' ')

SUBJECT_COUNT=0
if [ -f "$DEST/subjects_index.json" ] && have_cmd python3; then
  SUBJECT_COUNT=$(python3 -c "import json; print(len(json.load(open('$DEST/subjects_index.json'))))" 2>/dev/null || echo 0)
fi

echo
echo "==> Verification in $DEST:"
echo "   subjects_index.json subjects: ${SUBJECT_COUNT:-0} (expected 79)"
echo "   chapter JSONs (ch*.json):     ${CHAPTER_COUNT:-0} (expected 1,110 when fully synced from R2)"
echo "   question bank packs:          ${BANK_COUNT:-0}"
echo "   model_papers JSONs:           ${MP_COUNT:-0}"
ls -lh "$DEST/subjects_index.json" "$DEST/topic_taxonomy.json" "$DEST/model_papers/index.json" 2>/dev/null || true
echo "==> Done."
