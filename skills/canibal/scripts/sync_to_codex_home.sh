#!/usr/bin/env zsh

set -euo pipefail

usage() {
  print -u2 "Usage: zsh sync_to_codex_home.sh [--source <skill-dir>] [--target-root <skills-dir>]"
  exit 1
}

SCRIPT_DIR="${0:A:h}"
INSTALLED_SKILL_DIR="${SCRIPT_DIR:h}"
SOURCE_DIR=""
TARGET_ROOT="${CODEX_HOME:-$HOME/.codex}/skills"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --source)
      SOURCE_DIR="$2"
      shift 2
      ;;
    --target-root)
      TARGET_ROOT="$2"
      shift 2
      ;;
    *)
      usage
      ;;
  esac
done

if [[ -z "$SOURCE_DIR" ]]; then
  if GIT_ROOT="$(git -C "$SCRIPT_DIR" rev-parse --show-toplevel 2>/dev/null)"; then
    if [[ -f "$GIT_ROOT/skills/cannibal/SKILL.md" ]]; then
      SOURCE_DIR="$GIT_ROOT/skills/cannibal"
    else
      SOURCE_DIR="$INSTALLED_SKILL_DIR"
    fi
  else
    SOURCE_DIR="$INSTALLED_SKILL_DIR"
  fi
fi

TARGET_DIR="$TARGET_ROOT/cannibal"

[[ -d "$SOURCE_DIR" ]] || { print -u2 "Source skill not found: $SOURCE_DIR"; exit 1; }
command -v rsync >/dev/null 2>&1 || { print -u2 "rsync is required for sync_to_codex_home.sh"; exit 1; }

mkdir -p "$TARGET_ROOT"
if [[ "${SOURCE_DIR:A}" == "${TARGET_DIR:A}" ]]; then
  print "SOURCE=$SOURCE_DIR"
  print "TARGET=$TARGET_DIR"
  print "STATUS=already-synced"
  exit 0
fi

rsync -a --delete "$SOURCE_DIR/" "$TARGET_DIR/"

print "SOURCE=$SOURCE_DIR"
print "TARGET=$TARGET_DIR"
print "STATUS=synced"
