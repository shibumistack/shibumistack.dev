# Product and server choices

This page explains why Shibumi is built the way it is, what trade-offs it accepts, and what is ready today.

## What ships today

- **`create-shibumi`** scaffolds a SQLite full-stack app, a Markdown blog, or a static site, or adds deployment to an existing project with `bun create shibumi .`.
- **[`shibumi-server`](/docs/server)** deploys container images to a Linux VPS or homelab using rootless Podman, Caddy, and systemd.
- **[Shibumi Forms](/forms.md)** is a standalone form backend for any static site (hosted pre-alpha or self-hosted).

## Why this stack

Shibumi favors small, inspectable pieces over a unified framework:

- **Bun** replaces Node, npm, tsx, Vitest, and `tsc` with one binary.
- **Hono** handles HTTP routes and middleware without hiding the request/response cycle.
- **Zod** validates environment variables and request input at the boundary.
- **Drizzle** keeps SQLite schemas, queries, and migrations in plain TypeScript.
- **SQLite** stores app data in one file on disk, avoiding a separate database server to patch or back up.
- **Alpine** handles small browser interactions directly in HTML without a client bundler.
- **Nanostores** provides optional shared browser state when components need it.

Projects only include what they use. Static sites ship no JavaScript runtime and no database.

## Design choices

### Generated source instead of a framework runtime

Frameworks make the first day fast and the second year expensive when an upgrade breaks your app. Shibumi writes plain source files, tests, and deploy config straight into your repo. Your app imports Bun, Hono, and Drizzle directly, so there is no Shibumi runtime to upgrade, debug, or work around.

### Extensions copy source into your repo

Packages hide behavior behind abstractions you cannot edit cleanly. Instead, extensions like auth, email, uploads, and admin copy readable routes, migrations, tests, and config into your project. You own every line and can modify or delete anything. See [Extensions](/docs/cli/extensions).

### Built-in rules for coding agents

Coding agents drift when project conventions live only in your head. Every generated project includes a root `agents.md`, and each extension adds its own guide under `agents/<name>.md` linked from the root file. The rules grow with the code actually installed in the repo.

### Security defaults in generated code

Auth and CSRF are easy to postpone and painful to retrofit. Input validation, security headers, CSRF checks, loopback port binding, and secret handling are generated into the app from day one.

## Server choices

### Verify before replacing

A bad deploy should never take down a working app. Caddy terminates HTTPS and forwards webhooks to a loopback-only receiver. Before touching the running container, the server checks the GitHub HMAC signature (or SSH deploy request), repository, branch, full commit SHA, free memory and disk, Compose config, and image labels. If startup or the health check fails, it restores the previous image. See [Deployments](/docs/server/deployments) for the full pipeline.

### Rootless deploys with a narrow sudo helper

Running a root Docker daemon means a container breakout is close to host root. Instead, a normal Linux user owns the receiver, checkouts, and rootless Podman containers, and systemd caps the receiver's memory and CPU. The only root step is a small Caddy helper that accepts validated JSON, writes atomically, validates the full Caddyfile, reloads, and rolls back on error. See [Security model](/docs/server/security).

### Bounded history and rollback

Unbounded logs and old images fill small disks. Each app keeps up to 100 deployment records in a mode-`0600` JSONL file (no secrets, payloads, or headers) and retains one previous image for 12 hours.

### Split config by sensitivity

Mixing public config, local SSH aliases, and server secrets in one file leads to accidental leaks. Shibumi splits them into three places: commit `shibumi-server.json` and `scripts/ship.ts` in Git, keep SSH targets in local user config (`~/.config/shibumi/config.json`), and keep machine paths and webhook secrets on the server.

## Deploy targets

| Target | Status | Output |
| --- | --- | --- |
| Linux VPS or homelab | Released | Rootless Podman, Compose, persistent volumes, Caddy, systemd |
| Static site on VPS | Released | Verified build folder in a tiny BusyBox image |
| Fly.io | Planned | Container with persistent volume |
| Cloudflare | Planned | Workers or Pages with D1 |
| Vercel | Planned | Serverless adapter with external database |

The detailed CLI and extension spec lives at [`/dx.md`](/dx.md).
