# Roadmap

This page separates shipped software from planned work.

## Available now

- [Shibumi Forms](/forms.md): hosted pre-alpha and self-hosted source.
- [`shibumi-server`](https://server.shibumistack.dev): Linux VPS and homelab deployment.
- [Ship](/ship.md): project-owned client for setup, status, logs, deployment, and rollback.
- [`create-shibumi`](/docs/cli.md): SQLite full-stack, blog, and static site templates, plus `bun create shibumi .` for existing projects.
- [Extensions](/docs/cli/extensions.md): bundled `auth`, `email`, `uploads`, and `admin` source.

## Release checks

Packed-package tests scaffold every template in a temporary directory. Generated projects must install, test, typecheck, build, and run with no paths back into the CLI repository.

Static output must contain `index.html` and stay inside the project root. Bun apps must bind to the assigned loopback port and pass their health check. SQLite data must survive container replacement, and backup and restore must pass before migrations run in deployment tests.

## Planned work

- Additional deploy targets (Fly.io, Cloudflare, Vercel) once generated projects pass the same artifact and deployment tests.
- Payments, background jobs, and a public extension registry as copied source once their installers pass conflict, migration, removal, and fixture tests.

## Stack rules

### Data

Full-stack projects use Drizzle with SQLite under persistent `/data`. WAL mode, foreign keys, migrations, backup, and restore live in the generated project.

### Browser state

Alpine handles behavior inside a component. Add Nanostores when separate components need shared state.

### Security

Validate at request and environment boundaries. Form mutations require CSRF protection. Generated deployment config binds app ports to loopback.

### Extensions

Extensions copy files into your project. Any feature that adds tables or routes also brings migrations, tests, and a named `agents/*.md` guide.

### Server

[`shibumi-server`](https://server.shibumistack.dev) accepts commit-tagged images over SSH, verifies signed GitHub pushes, checks host capacity, validates Compose and image identity, swaps the container, and checks health. It retains one rollback image for 12 hours. Public source stays in Git; server secrets and machine paths stay off Git.
