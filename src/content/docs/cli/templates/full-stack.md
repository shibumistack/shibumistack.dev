# Full-stack template

![The scaffolded full-stack app: a counter stored in SQLite and two demo API routes](/docs/templates/full-stack.png)

Bun server app with Hono, Alpine, Zod, Drizzle, and SQLite on a persistent `/data` volume. This is the only template with a database.

```sh
bun create shibumi@latest my-app --template full-stack
```

## Included files

- Hono routes in `src/` with a demo page and two API endpoints
- Drizzle schema, tracked migrations, and a persisted counter to verify state across deploys
- SQLite backup and restore scripts
- App tests, `/healthz` endpoint, `Dockerfile`, `compose.yaml`, `scripts/ship.ts`, and `agents.md`

## Local development

```sh
cd my-app
bun dev
```

Serves on `http://localhost:9001`. Click the counter and reload to verify SQLite persistence.

Checks and build:

```sh
bun test
bun run check
bun run build
```

## Extensions

Install bundled features as source code with [`bun shi add`](/docs/cli/extensions) (`auth`, `email`, `uploads`, `admin`). Auth and uploads add APIs, not ready-made login or upload pages.

When `auth` is installed, set `APP_ORIGIN` to your public HTTPS URL after `bun ship:setup` so CSRF checks accept browser form posts:

```sh
bun ship:env set APP_ORIGIN=https://app.example.com
```

Environment changes take effect on the next deploy.

## Deployment

Commit your files, then run `bun ship:setup` from the project root. Setup reads the Compose service (`app`) and health path (`/healthz`) and registers the app over SSH. (Manual registration with `shis add` requires `--service app --health-path /healthz`.)

Run `bun ship` to deploy to your [VPS](/docs/server/install) or [homelab](/docs/server/homelab). `bun ship --rollback` restores the previous container image while leaving `/data` untouched.

> **Note:** Rollback does not undo database migrations. Keep migrations backward-compatible and use the backup and restore scripts for data recovery.
