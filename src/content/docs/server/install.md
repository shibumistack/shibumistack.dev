# Install shibumi-server

This guide shows how to install `shibumi-server` on a Linux host as the normal user who will own deployments.

## Prerequisites

Make sure the Linux host has:

- A systemd user session
- Git
- Caddy
- Rootless Podman with `podman compose` or `podman-compose`

The installer adds Bun if it is missing. If you are on macOS or Windows, SSH into your Linux server first.

## Install

Run the installer as your deploy user (not root):

```sh
curl -fsSL https://shibumistack.dev/install/server | bash
```

The script checks every prerequisite before writing files, stages a pinned release, and installs two launchers (`shis` is the short alias used across these docs):

```usage
~/.local/bin/shis
~/.local/bin/shibumi-server
```

## Verify the installation

Check that the CLI and systemd user service are active:

```sh
shis --version
systemctl --user status shibumi-server
```

Config (`~/.config/shibumi-server/config.json`) and secrets (`~/.config/shibumi-server/secrets.env`) are created with mode `0600`. Releases live under `~/.local/share/shibumi-server/releases/<version>/` with a `current` symlink, and the systemd unit lives at `~/.config/systemd/user/shibumi-server.service`.

## Update later

To upgrade to the latest stable release without touching config, secrets, checkouts, or running apps:

```sh
shis update
```

Interactive `shis` commands check npm and notify you when a newer stable release is available. `shis serve` skips update checks.

## Next step

From your local project root, follow [Connect project](/docs/server/ship) to register and deploy your first app over SSH. To register an app directly on the server instead, see [Add an app](/docs/server/add-app).
