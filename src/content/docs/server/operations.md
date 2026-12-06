# Server operations

Day-to-day `shis` commands on the Linux host.

## List registered apps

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

## Check latest status

```run
shis status example-com
渋み  shis (shibumi-server)
success|55a26db5c43a  succeeded
info|Stage shipped
outro|https://example.com
```

For scripts: `shis status example-com --commit <full-sha> --json`. For older deploys, see [History and rollback](/docs/server/history-rollback).

## Follow service logs

```sh
journalctl --user -u shibumi-server -f
```

Logs record deploy stages and results, never webhook payloads or secrets.

## Update shibumi-server

```sh
shis update
```

Installs the latest stable release, keeps config and secrets intact, and reloads the systemd service.

If you first installed version 0.10.6 or older, `shis` only lives in `~/.local/bin`, which non-interactive SSH commands can miss. Symlink it once into `/usr/local/bin`:

```sh
ssh -t your-server 'sudo ln -sf ~/.local/bin/shis /usr/local/bin/shis'
```

## Refresh Caddy retry buffering

```sh
shis caddy-refresh <app-id>
```

Adds the current 20-second restart retry window to an older managed Caddy route without touching your other Caddy settings.

## Repoint an app's repository

```sh
shis set-repository example.com github:owner/new-repository
```

Moves the old checkout to `<checkout>.bak`, clones the new repo, re-detects `compose.yaml`, and updates the registration without touching Caddy. If detection fails, it restores the original checkout from `.bak`. (Refuses to run if `<checkout>.bak` already exists.)

## Remove an app

```sh
shis remove example.com
```

Deletes Shibumi config, webhook secret, status/history, managed Caddy route, env store, and app containers. Keeps your Git checkout, volumes, images, and GitHub webhook (and lists them in the output). Removing the last app stops the service.

## Uninstall

```sh
shis uninstall          # removes service, launchers, and releases; keeps config and apps
shis uninstall --purge  # also removes config and webhook secrets
```

Add `--yes` for non-interactive scripts.
