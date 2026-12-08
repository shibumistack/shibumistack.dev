# FAQ

Straight answers to the obvious objections first, then questions that came up during real deploys.

## Stack and design choices

### Is this another framework I will get locked into?

No. `create-shibumi` generates plain TypeScript, HTML, CSS, and container files into your repo, then gets out of the way. Your app imports Bun, Hono, Drizzle, Zod, and Alpine directly. There is no `shibumi` package in `dependencies` and no runtime to upgrade. If Shibumi disappeared tomorrow, your project would still build, pass tests, and deploy as a normal Bun app.

### Why Bun instead of Node?

One binary replaces Node, npm, tsx, Vitest, and `tsc`. Every generated project runs `bun install`, `bun test`, `bun check`, `bun build`, and `bun:sqlite` with no extra config or toolchain glue. If you already have a Node, Go, or Python app, Ship still deploys it as long as the repo has a `Dockerfile` and `compose.yaml`.

### SQLite in production? What about Postgres?

A single SQLite file in WAL mode handles far more traffic than most small and medium apps ever see, with no separate database server to patch, monitor, or pay for. It lives on a persistent `/data` volume, saves a backup before each migration, and includes backup and restore scripts.

The tradeoff is real: SQLite is single-node and single-writer. If you need multi-region writes or heavy concurrent write load, swap the Drizzle driver to Postgres. Your schema and queries are plain Drizzle.

### Why Alpine instead of React?

Hono renders HTML on the server and Alpine handles small interactions (forms, toggles, modals) inline. There is no client bundler, no hydration mismatch, and no 300-package `node_modules` tree to maintain.

If you are building a heavy client-side app like a canvas editor or spreadsheet, use React or whatever fits. You can still deploy a Vite, Astro, Eleventy, or Next.js static export with [Ship](/ship).

### Why a VPS instead of Vercel or Cloudflare?

Predictable flat pricing ($5 a month runs several apps), no cold starts, no surprise bandwidth bills, and a real local disk for SQLite. You keep SSH access to your machine and your data.

The tradeoff is that you own OS updates, backups, and uptime, and a single VPS will not auto-scale across 30 regions.

### Why `shibumi-server` instead of Coolify or Kamal?

Different scope. Coolify gives you a full web dashboard, its own database, and a root Docker daemon. Kamal is built for multi-server fleets and zero-downtime rolling deploys.

`shibumi-server` is one small binary running rootless Podman behind Caddy, with no web UI and no root daemon. Every deploy is verified against GitHub: the server checks the image's commit SHA and Git tree hash before starting the container. Pick Coolify if you want a browser panel; pick Kamal if you manage a fleet.

### Why does Ship need Docker on my computer?

Building on your computer keeps the VPS small. A 1 GB or 2 GB server does not choke or run out of memory during dependency installs and image builds, and production runs the exact image you built and checked locally.

If you prefer server-side builds, enable push-to-deploy with `bun ship:webhook`. In that mode, the server builds from GitHub on push. It does not run tests, so gate the build with CI or `RUN bun test` in the Dockerfile build stage.

### Why rootless Podman instead of Docker on the server?

There is no root Docker daemon listening on the host. A normal Linux user owns the receiver, checkouts, and containers, and systemd caps the receiver's memory and CPU. The only root step is a small `sudo` helper that accepts validated JSON, writes the Caddyfile atomically, validates it, and reloads Caddy.

### Why `curl | sh`? Isn't that unsafe?

Fair concern. The shell wrapper at `/install/ship.sh` downloads a versioned TypeScript installer (`/install/ship`), which checks the SHA-256 hash of the reviewed Ship client before writing anything. You can read both files before running them, or skip `curl` and run `bun create shibumi .` from npm instead.

## Deploys and day-to-day

### Why do I need to push if Ship uploads the image?

The server refuses to run an image it cannot verify. Ship labels every image with its commit SHA and Git tree hash. Before starting the container, the server fetches that commit from GitHub, resolves the tree itself, and checks both labels. If they do not match, the deploy stops.

You do not push manually. `bun ship` builds from `HEAD`, uploads the image, pushes to GitHub, and tells the server to deploy. The only manual push is the first one if you create the remote yourself.

### Why did Ship stop with "working tree has uncommitted changes"?

Ship builds from committed `HEAD` using `git archive`. Uncommitted edits would be left out of the image, so production would not match your editor.

In an interactive terminal, Ship offers to commit your changes (skipping `.env*` files) and continue. With `--yes`, in CI, or in an agent session, it stops instead so nothing gets committed without review.

### Why didn't setup create a GitHub webhook?

By default, `bun ship` uploads the image over SSH and triggers the deploy directly. A GitHub webhook would do nothing on that path, and setting one up requires a browser login and `admin:repo_hook` permissions.

If you want push-to-deploy, turn it on with one command:

```sh
bun ship:webhook
```

That creates the hook and updates `shibumi-server.json`. Turn it back off with `bun ship:webhook --off`.

Note: in push-to-deploy mode, the server builds the image itself. If you want to deploy the exact image built on your machine, stick with `bun ship`.

### Does `bun dev` work before I set up a server?

Yes. Before setup, `bun dev` runs on port 9001. After setup, it uses the port the server assigned, so local and production ports match.

If that port is already in use, `bun dev` finds the next free port and lets you either switch to it or stop the process holding the original port. In non-interactive terminals, it switches to the next free port automatically.

### Where does my data live, and does rollback touch it?

SQLite lives on a persistent volume at `/data`, outside the container image. Deploys and rollbacks swap images without touching `/data`. Each migration also saves a backup before it runs.

### Where do secrets and config go?

Secrets live on the server. Run `bun ship:env set KEY=value`, import a file with `bun ship:env import .env`, or pipe via stdin (`printf 'KEY=value\n' | bun ship:env set`) to keep values out of shell history. Secrets are injected on the next deploy, survive rollbacks, and never enter Git. `bun ship:env list` prints names without values.

Non-secret tunables (upload limits, rate windows) go in committed `src/config/*.yaml` files. See [Environment and secrets](https://server.shibumistack.dev/docs/app-env).

### How do I read live app logs, not just deploy logs?

`bun ship:logs` prints the latest deployment log. Pass `--runtime` for container stdout and stderr:

```sh
bun ship:logs --runtime
bun ship:logs --runtime --tail 200 -f
```

`--tail` accepts 1 to 2000 lines (default 100), and `-f` / `--follow` streams live output.

### Why do form POSTs return 403 in production?

The CSRF check compares the browser's `Origin` header against `APP_ORIGIN`. If `APP_ORIGIN` is missing or wrong, form POSTs return 403 while JSON API calls still work.

Fix it and redeploy:

```sh
bun ship:env set APP_ORIGIN=https://your-domain
bun ship
```

### Why can't I register the admin email?

Emails listed in `ADMIN_EMAILS` are blocked from self-service sign-up so nobody else can claim your admin account first. Sign in with a login link or seed the account directly; `agents/admin.md` in your project shows both.

### Can I add a write endpoint to the starter app?

The starter ships one unauthenticated write endpoint on purpose: the demo counter (one shared row, clamped in SQLite, rate-limited per IP). For anything that touches user data, add auth first (`bun shi add auth`) and put `requireAuth` on the route. The route-guard test will fail if you forget.
