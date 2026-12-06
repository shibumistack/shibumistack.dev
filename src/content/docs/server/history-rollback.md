# History and rollback

## Inspect deployment history

```run
shis history example-com
渋み  shis (shibumi-server)
success|2026-08-12T09:03:07Z  webhook  succeeded  55a26db5c43a  42182ms
success|2026-08-12T08:44:19Z  rollback  succeeded  4e5f3223b71d  38914ms
warn|2026-08-12T08:31:02Z  webhook  failed  a15c9e2d773f  health  27546ms
outro|3 recent records
```

Add `--json` for machine-readable output. Each app keeps its last 100 records in a mode-`0600` JSONL file (timestamp, commit, result, failed stage, duration). Payloads, signatures, secrets, and headers are never logged.

## Roll back to the previous image

From the server:

```sh
shis rollback example-com
```

Or from your local project:

```sh
bun ship --rollback
```

Pass `--yes` on the server to skip confirmation in scripts.

`shibumi-server` retains the last successful image for 12 hours. Rollback pauses the webhook receiver, retags that image, recreates the container without building, and verifies health. If the rollback itself fails health, it restores the current image.

## What rollback does not undo

Rollback only swaps the container image. It does not revert SQLite data or uploaded files on persistent volumes. Keep database migrations backward-compatible and use your backup/restore commands for data recovery.

Recreating the container can briefly interrupt requests if startup takes longer than Caddy's 20-second retry window.
