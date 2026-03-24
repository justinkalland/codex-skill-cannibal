#!/usr/bin/env zsh

set -euo pipefail

usage() {
  print -u2 "Usage: zsh install_patched_codex.sh --app <Codex.app> --asar <rebuilt.asar> --hash <sha256> [--entitlements <plist>] [--rollback-root <dir>]"
  exit 1
}

APP="/Applications/Codex.app"
NEW_ASAR=""
ASAR_HASH=""
ROLLBACK_ROOT="/tmp/cannibal-backups"
SCRIPT_DIR="${0:A:h}"
ENTITLEMENTS="$SCRIPT_DIR/codex_demo.entitlements.plist"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --app)
      APP="$2"
      shift 2
      ;;
    --asar)
      NEW_ASAR="$2"
      shift 2
      ;;
    --hash)
      ASAR_HASH="$2"
      shift 2
      ;;
    --entitlements)
      ENTITLEMENTS="$2"
      shift 2
      ;;
    --rollback-root)
      ROLLBACK_ROOT="$2"
      shift 2
      ;;
    *)
      usage
      ;;
  esac
done

[[ -n "$NEW_ASAR" && -n "$ASAR_HASH" ]] || usage
[[ "$(uname -s)" == "Darwin" ]] || { print -u2 "This script only supports macOS."; exit 1; }
[[ -d "$APP" ]] || { print -u2 "App bundle not found: $APP"; exit 1; }
[[ -f "$NEW_ASAR" ]] || { print -u2 "Rebuilt app.asar not found: $NEW_ASAR"; exit 1; }
[[ -f "$ENTITLEMENTS" ]] || { print -u2 "Entitlements file not found: $ENTITLEMENTS"; exit 1; }
[[ "$ASAR_HASH" =~ '^[0-9a-f]{64}$' ]] || { print -u2 "Invalid SHA-256 hash: $ASAR_HASH"; exit 1; }

ASAR_PATH="$APP/Contents/Resources/app.asar"
PLIST_PATH="$APP/Contents/Info.plist"
[[ -f "$ASAR_PATH" ]] || { print -u2 "Installed app.asar not found: $ASAR_PATH"; exit 1; }
[[ -f "$PLIST_PATH" ]] || { print -u2 "Info.plist not found: $PLIST_PATH"; exit 1; }

STAMP="$(date +%Y%m%d-%H%M%S)"
ROLLBACK_DIR="$ROLLBACK_ROOT/$STAMP"
mkdir -p "$ROLLBACK_DIR"

cp "$ASAR_PATH" "$ROLLBACK_DIR/app.asar.before"
cp "$PLIST_PATH" "$ROLLBACK_DIR/Info.plist.before"
cp "$NEW_ASAR" "$ASAR_PATH"

/usr/libexec/PlistBuddy -c "Set :ElectronAsarIntegrity:Resources/app.asar:hash $ASAR_HASH" "$PLIST_PATH"

codesign --force --sign - --options runtime --entitlements "$ENTITLEMENTS" "$APP"
codesign --verify --deep --strict --verbose=2 "$APP"

print "APP=$APP"
print "ASAR_PATH=$ASAR_PATH"
print "PLIST_PATH=$PLIST_PATH"
print "ROLLBACK_DIR=$ROLLBACK_DIR"
print "ASAR_HASH=$ASAR_HASH"
