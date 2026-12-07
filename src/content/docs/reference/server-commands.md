# Server command reference

Command and option reference for `shis` (`shibumi-server` is an alias). For task-oriented guides, see [Install server](/docs/server/install), [Add an app](/docs/server/add-app), and [Server operations](/docs/server/operations).

## Setup

```usage
shis                              Guided installation
shis setup                        Guided installation
shis init                         Non-interactive install
shis update                       Install latest stable release
shis uninstall [--purge] [--yes]  Remove service (--purge also removes config and secrets)
```

## Apps

```usage
shis list
shis add <domain> [--dry-run] [--yes]
shis remove <domain|app-id> [--yes]
shis set-repository <domain|app-id> <repository> [--yes]
```

- `list`: prints all registered apps, repositories, loopback upstreams, checkouts, and Caddy status.
- `add`: registers an app. If the checkout folder exists with a different Git origin, offers to move it to `<checkout>.bak` and clone fresh.
- `set-repository`: moves the existing checkout to `<checkout>.bak`, clones the new repository, and re-detects `compose.yaml` without modifying Caddy.
- `remove`: deletes config, webhook secret, status and history files, managed Caddy route, env store, and app containers. Keeps checkout, volumes, images, and GitHub webhook.

Non-interactive `shis add`:

```usage
shis add <domain> \
  --repository <github:owner/repo|GitHub URL> \
  --checkout <absolute-path> \
  --port <port> \
  [--ref <refs/heads/main>] \
  [--compose-file <path>] \
  [--compose-command <podman|podman-compose>] \
  [--service <name>] \
  [--health-path </healthz>] \
  [--dry-run] \
  [-- <test-command...>]
```

## Deployments

```usage
shis status <app-id> [--commit <full-sha>] [--json]
shis history <app-id> [--json]
shis logs <app-id> [--runtime [--follow] [--tail <n>]]
shis rollback <app-id> [--yes]
shis caddy-cutover <app-id>
shis caddy-refresh <app-id>
```

- `status`: prints latest deploy state and stage (or a specific commit with `--commit`).
- `history`: prints up to 100 recent deployment records.
- `logs`: prints the latest deployment log, or container runtime logs with `--runtime` (`--tail` accepts 1–2000, default 100; `--follow` streams).
- `rollback`: restores the previous retained image (kept for 12 hours) without rebuilding and verifies health.
- `caddy-cutover`: switches an existing domain's Caddy upstream to the verified Shibumi app.
- `caddy-refresh`: adds the current 20-second retry budget to an existing managed Caddy route.

## Client handoff

```usage
shis client-config <app-id> [--server-hostname <host>]
shis webhook-secret <app-id>
```

- `client-config`: prints commit-safe JSON for `shibumi-server.json`.
- `webhook-secret`: prints the app's webhook secret as JSON for SSH-to-GitHub handoff.

## Service

```usage
shis check --config <path>
shis serve --config <path>
```

- `check`: validates the server config file.
- `serve`: systemd entrypoint; runs the loopback webhook receiver and skips npm update checks.
