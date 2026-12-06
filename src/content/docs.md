# Product and server choices

Why Shibumi is built the way it is, and what is ready today.

## What ships today

- **`create-shibumi`** scaffolds a SQLite full-stack app, a Markdown blog, or a static site. Running `bun create shibumi .` adds deployment to an existing project instead.
- **[`shibumi-server`](/docs/server)** deploys apps to a Linux VPS or homelab using rootless Podman, Caddy, and systemd.
- **[Shibumi Forms](/forms.md)** is a standalone form backend for any static site (hosted pre-alpha or self-hosted).

## The stack

- **Bun** runs packages, tests, builds, and the server.
- **Hono** handles routes and middleware.
- **Zod** validates env vars and request input.
- **Drizzle** defines the SQLite schema, queries, and migrations.
- **SQLite** stores app data in one file, with no separate database server.
- **Alpine** handles small browser interactions inside HTML.
- **Nanostores** is optional shared browser state.

Projects only include what they use. Static sites ship no JS runtime or database.

## Design choices

### Generated source, not a framework runtime

Shibumi writes plain source files, tests, and deploy config into your repo. Your app imports Bun, Hono, and Drizzle directly. There is no Shibumi runtime to upgrade or work around.

### Extensions copy source into your repo

Running `bun shi add auth` (or `email`, `uploads`, `admin`) copies readable routes, migrations, tests, and config directly into your project. Edit or delete any file you want. See [Extensions](/docs/cli/extensions).

### Built-in rules for coding agents

Every generated project includes a root `agents.md`. Each extension adds its own guide under `agents/<name>.md` and links it from the root file so agents follow your project's conventions.

### Security defaults in generated code

Input validation, security headers, CSRF checks, loopback port binding, and secret handling are generated into the app from day one, not left for later.

## Server choices

### Verify before replacing

Caddy terminates HTTPS and forwards webhooks to a loopback-only receiver. The server checks the GitHub HMAC signature, repository, branch, full commit SHA, free memory and disk, Compose config, and image labels before touching the running container. If startup or the health check fails, it restores the previous image.

### Rootless deploys with a narrow sudo helper

A normal Linux user owns the receiver, checkouts, and rootless Podman containers. systemd caps the receiver's memory and CPU. The only root step is a small Caddy helper that accepts validated JSON, writes atomically, validates the full Caddyfile, reloads, and rolls back on error.

### Bounded history and rollback

Each app keeps up to 100 deployment records in a mode-`0600` JSONL file (no secrets, payloads, or headers) and retains one previous image for 12 hours.

### Split config by sensitivity

Commit `shibumi-server.json` and `scripts/ship.ts`. Keep SSH targets in local user config (`~/.config/shibumi/config.json`). Keep machine paths and webhook secrets on the server.

## Deploy targets

| Target | Status | Output |
| --- | --- | --- |
| Linux VPS or homelab | Released | Rootless Podman, Compose, persistent volumes, Caddy, systemd |
| Static site on VPS | Released | Verified build folder in a tiny BusyBox image |
| Fly.io | Planned | Container with persistent volume |
| Cloudflare | Planned | Workers or Pages with D1 |
| Vercel | Planned | Serverless adapter with external database |

The detailed CLI and extension spec lives at [`/dx.md`](/dx.md).
