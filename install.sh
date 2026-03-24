#!/usr/bin/env zsh

set -euo pipefail

REPO_ROOT="${0:A:h}"
SKILL_DIR="$REPO_ROOT/skills/cannibal"

if [[ ! -f "$SKILL_DIR/SKILL.md" ]]; then
  print -u2 "Skill not found at: $SKILL_DIR"
  exit 1
fi

exec zsh "$SKILL_DIR/scripts/sync_to_codex_home.sh" --source "$SKILL_DIR" "$@"
