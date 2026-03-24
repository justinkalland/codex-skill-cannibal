# Restart And Resume

Use this reference before any relaunch request.

## Goal

Preserve the task across a Codex app relaunch without pretending the same in-memory agent session will survive. The durable state lives in a checkpoint JSON file.

## Checkpoint Schema

Store:

- `task_summary`
- `app_path`
- `asar_path`
- `plist_path`
- `rollback_dir`
- `work_dir`
- `phase`
- `artifacts`
- `resume_prompt`
- `status`

Optional fields such as `id`, `created_at`, `updated_at`, and `completed_at` are managed by `scripts/checkpoint.js`.

## Recommended Flow

1. During `discover`, create or refresh the checkpoint payload in memory.
2. Before asking for relaunch, save the checkpoint and include the current phase plus pending validation steps.
3. Ask the user to relaunch manually. Do not kill the active controlling Codex instance yourself.
4. After relaunch, respond to `$cannibal resume` by loading the latest unfinished checkpoint.
5. Restate the saved task summary, rollback dir, and next validation step.
6. Mark the checkpoint complete after successful verification.

## Example Save

```bash
node scripts/checkpoint.js save --payload-json '{
  "task_summary": "Add a top-right usage reports button to Codex",
  "app_path": "/Applications/Codex.app",
  "asar_path": "/Applications/Codex.app/Contents/Resources/app.asar",
  "plist_path": "/Applications/Codex.app/Contents/Info.plist",
  "rollback_dir": "/tmp/cannibal-backups/20260322-120000",
  "work_dir": "/tmp/cannibal-work-abc123",
  "phase": "relaunch",
  "artifacts": {
    "out_asar": "/tmp/cannibal-work-abc123/out/app.asar",
    "asar_hash": "012345..."
  },
  "resume_prompt": "Resume verification after relaunch and confirm the new toolbar button works.",
  "status": "pending"
}'
```

## Example Resume

```bash
node scripts/checkpoint.js latest
```
