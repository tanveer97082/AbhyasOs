#!/usr/bin/env bash
#
# verify-android-local.sh — Run Android Gradle unit tests & lint locally.
#
# Usage:
#   ./scripts/verify-android-local.sh              # testDebugUnitTest + lintDebug
#   ./scripts/verify-android-local.sh --with-web   # rebuild web/portal assets first
#   ./scripts/verify-android-local.sh --release    # also run lintRelease + assembleRelease (needs keystore env)

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ANDROID_DIR="$ROOT/apps/android"
WITH_WEB=0
DO_RELEASE=0

for arg in "$@"; do
  case "$arg" in
    --with-web) WITH_WEB=1 ;;
    --release)  DO_RELEASE=1 ;;
    -h|--help)
      echo "Usage: $0 [--with-web] [--release]"
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      exit 1
      ;;
  esac
done

command -v java >/dev/null 2>&1 || {
  echo "Error: java not found. Install JDK 17 (Temurin recommended)." >&2
  exit 1
}

SDK_DIR="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
if [ -z "$SDK_DIR" ] || [ ! -d "$SDK_DIR" ]; then
  echo "Error: ANDROID_HOME / ANDROID_SDK_ROOT is not set to a valid Android SDK directory." >&2
  echo "Tip: install Android SDK Platform 35 & Build-Tools 35.0.0 and export ANDROID_HOME." >&2
  exit 1
fi

if [ "$WITH_WEB" -eq 1 ]; then
  echo "[android] Rebuilding web & portal assets..."
  (cd "$ROOT" && npm run build)
fi

cd "$ANDROID_DIR"
if [ ! -x ./gradlew ]; then
  if command -v gradle >/dev/null 2>&1; then
    echo "[android] Generating Gradle wrapper (8.13)..."
    gradle wrapper --gradle-version 8.13 --distribution-type bin --validate-url --no-daemon
    chmod +x ./gradlew
  else
    echo "Error: ./gradlew missing/not executable and system gradle not found." >&2
    exit 1
  fi
fi

echo "[android] Running unit tests and debug lint..."
./gradlew testDebugUnitTest lintDebug --no-daemon --stacktrace

if [ "$DO_RELEASE" -eq 1 ]; then
  echo "[android] Running release lint & assembleRelease..."
  ./gradlew lintRelease assembleRelease --no-daemon --stacktrace
fi

echo "[android] Done."
echo "  Unit test report : $ANDROID_DIR/app/build/reports/tests/testDebugUnitTest/index.html"
echo "  Debug lint report: $ANDROID_DIR/app/build/reports/lint-results-debug.html"
