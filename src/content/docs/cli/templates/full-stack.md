# Full-stack template

![The scaffolded full-stack app: a counter stored in SQLite and two demo API routes](/docs/templates/full-stack.png)

The recommended starting point and the only template with a database. Your SQLite file sits on a volume outside the container image, so deploys and rollbacks swap code without touching your data.

```sh
bun create shibumi@latest my-app --template full-stack
```

## What you get

- Hono routes in `src/` with a demo page and two API endpoints
- Drizzle schema, migrations, and a persisted counter so you can verify data survives deploys
- SQLite backup and restore scripts
- App tests, `/healthz` endpoint, `Dockerfile`, `compose.yaml`, `scripts/ship.ts`, and `agents.md`

## Run it locally

```sh
cd my-app
bun dev
```

Open `http://localhost:9001`, click the counter, and reload. The count stays because it is saved in SQLite. Before deploying, run:

```sh
bun test
bun run check
bun run build
```

## Add extensions

Install bundled features as source code with [`bun shi add`](/docs/cli/extensions) (`auth`, `email`, `uploads`, `admin`). Auth and uploads add APIs, not ready-made login or upload pages.

If you add `auth`, set `APP_ORIGIN` to your public HTTPS URL after `bun ship:setup` so CSRF checks accept browser form posts:

```sh
bun ship:env set APP_ORIGIN=https://app.example.com
```

Env var changes take effect on the next deploy.

## Deploy

Commit your files and run `bun ship:setup` from the project root. It reads the Compose service (`app`) and health path (`/healthz`) and registers the app over SSH. (If you register manually with `shis add`, pass `--service app --health-path /healthz`.)

Run `bun ship` to deploy to your [VPS](/docs/server/install) or [homelab](/docs/server/homelab). Increment the counter, redeploy, and reload to confirm the value survived. `bun ship --rollback` restores the previous image while leaving `/data` alone.

> **Note:** Rollback does not undo database migrations. Keep migrations backward-compatible and use the backup/restore scripts for data recovery.
