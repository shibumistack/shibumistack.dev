# Server command reference

The installer provides `shis` (`shibumi-server` is an alias).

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

- `add`: if the checkout folder exists with a different Git origin, offers to move it to `<checkout>.bak` and clone fresh.
- `set-repository`: moves the old checkout to `<checkout>.bak`, clones the new repo, and re-detects `compose.yaml` without touching Caddy.
- `remove`: deletes config, webhook secret, status/history, managed Caddy route, env store, and app containers. Keeps checkout, volumes, images, and GitHub webhook.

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

- `rollback`: restores the previous retained image (kept for 12 hours) without rebuilding and verifies health.
- `caddy-refresh`: adds the current 20-second retry budget to an existing managed Caddy route.

## Client handoff

```usage
shis client-config <app-id> [--server-hostname <host>]
shis webhook-secret <app-id>
```

`client-config` prints commit-safe JSON for `shibumi-server.json`. `webhook-secret` prints the secret as JSON for SSH-to-GitHub handoff.

## Service

```usage
shis check --config <path>
shis serve --config <path>
```

`serve` is the systemd entrypoint and skips npm update checks.
