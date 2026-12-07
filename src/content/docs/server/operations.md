# Server operations

This guide covers day-to-day `shis` tasks on the Linux host. For every command and flag, see [Server commands](/docs/reference/server-commands).

## List registered apps

To inspect every app registered on the server:

```run
shis list
渋み  shis (shibumi-server)
info|example.com  (example-com)
answer|Repository  github:owner/example
answer|Upstream    127.0.0.1:9100
answer|Checkout    /home/deploy/shibumi/example-com
answer|Caddy       managed
outro|1 app registered
```

## Check latest deploy status

```run
shis status example-com
渋み  shis (shibumi-server)
success|55a26db5c43a  succeeded
info|Stage shipped
outro|https://example.com
```

For scripts, pass `--commit <full-sha> --json`. To inspect older deploys, see [History and rollback](/docs/server/history-rollback).

## Follow service logs

To stream deploy receiver logs from systemd:

```sh
journalctl --user -u shibumi-server -f
```

Logs record deploy stages and results, never webhook payloads or secrets.

## Update `shibumi-server`

To install the latest stable release while keeping config and secrets intact:

```sh
shis update
```

If you originally installed version 0.10.6 or older, `shis` only lives in `~/.local/bin`, which non-interactive SSH shells can miss. Symlink it once into `/usr/local/bin`:

```sh
ssh -t your-server 'sudo ln -sf ~/.local/bin/shis /usr/local/bin/shis'
```

## Refresh Caddy retry buffering

To add the current 20-second restart retry window to an older managed Caddy route without touching other Caddy config:

```sh
shis caddy-refresh <app-id>
```

## Repoint an app's repository

To move a registered app to a new GitHub repository:

```sh
shis set-repository example.com github:owner/new-repository
```

This moves the old checkout to `<checkout>.bak`, clones the new repo, re-detects `compose.yaml`, and updates the registration without touching Caddy. If detection fails, it restores the original checkout from `.bak`. It refuses to run if `<checkout>.bak` already exists.

## Remove an app

To unregister an app and stop its containers:

```sh
shis remove example.com
```

This deletes Shibumi config, the webhook secret, status and history files, the managed Caddy route, the env store, and app containers. It keeps your Git checkout, persistent volumes, images, and GitHub webhook (and prints those paths). Removing the last app stops the receiver service.

## Uninstall `shibumi-server`

```sh
shis uninstall          # removes service, launchers, and releases; keeps config and apps
shis uninstall --purge  # also removes config and webhook secrets
```

Add `--yes` for non-interactive scripts.
