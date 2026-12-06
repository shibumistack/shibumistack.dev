# Install shibumi-server

Install once on your Linux host as the normal user who will own deployments.

## Requirements

- Linux with a systemd user session
- Git
- Caddy
- Rootless Podman with `podman compose` or `podman-compose`

The installer adds Bun if it is missing. On macOS or Windows, SSH into your Linux server first.

## Install

```sh
curl -fsSL https://shibumistack.dev/install/server | bash
```

The script checks every requirement before writing anything, stages a pinned release, and installs two commands (`shis` is the short alias used across these docs):

```usage
~/.local/bin/shis
~/.local/bin/shibumi-server
```

## Verify

```sh
shis --version
systemctl --user status shibumi-server
```

## Where files live

```usage
~/.config/shibumi-server/config.json
~/.config/shibumi-server/secrets.env
~/.config/systemd/user/shibumi-server.service
~/.local/share/shibumi-server/releases/<version>/
~/.local/share/shibumi-server/current
```

Config and secrets use mode `0600`. The systemd service always boots from the pinned local release.

## Next step

From your local project root, follow [Connect project](/docs/server/ship) to register and deploy your first app over SSH. (Server operators can also register apps directly on the host with [`shis add`](/docs/server/add-app).)

## Updating

Interactive `shis` commands check npm for newer stable releases and tell you when one is available:

```sh
shis update
```

Updating keeps your config, secrets, checkouts, and running apps intact. `shis serve` skips update checks.
