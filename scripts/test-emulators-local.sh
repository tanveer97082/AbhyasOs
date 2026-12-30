#!/usr/bin/env bash
#
# test-emulators-local.sh — Run Firestore rules tests (and optional Auth+Firestore Playwright E2E)
# against local Firebase Emulators.
#
# Requirements:
#   - JDK 21+ (java on PATH)
#   - firebase-tools CLI (`npm install -g firebase-tools@13`)
#
# Usage:
#   ./scripts/test-emulators-local.sh         # Firestore rules emulator tests
#   ./scripts/test-emulators-local.sh --e2e   # Rules + Playwright E2E with Auth/Firestore emulators

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WITH_E2E=0

for arg in "$@"; do
  case "$arg" in
    --e2e) WITH_E2E=1 ;;
    -h|--help)
      echo "Usage: $0 [--e2e]"
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      exit 1
      ;;
  esac
done

command -v java >/dev/null 2>&1 || {
  echo "Error: java not found. Install JDK 21+ to run Firebase emulators." >&2
  exit 1
}
JAVA_MAJOR="$(java -version 2>&1 | awk -F'"' '/version/ {print $2}' | cut -d. -f1)"
if [ -n "$JAVA_MAJOR" ] && [ "$JAVA_MAJOR" -lt 21 ] 2>/dev/null; then
  echo "Error: JDK $JAVA_MAJOR detected; Firebase Emulator Suite requires JDK 21+." >&2
  exit 1
fi

command -v firebase >/dev/null 2>&1 || {
  echo "Error: firebase CLI not found. Install with: npm install -g firebase-tools@13" >&2
  exit 1
}

cd "$ROOT"

echo "[emulator] Running Firestore security rules tests (demo-abhyasos)..."
firebase emulators:exec \
  --config services/firebase/firebase.json \
  --only firestore \
  --project demo-abhyasos \
  "npm test"

if [ "$WITH_E2E" -eq 1 ]; then
  echo "[emulator] Running Playwright E2E suite against Auth (9099) + Firestore (8080)..."
  VITE_USE_AUTH_EMULATOR=1 firebase emulators:exec \
    --config services/firebase/firebase.json \
    --only auth,firestore \
    --project demo-abhyasos \
    "VITE_USE_AUTH_EMULATOR=1 npm run test:e2e"
fi

echo "[emulator] ALL EMULATOR TESTS PASSED."
