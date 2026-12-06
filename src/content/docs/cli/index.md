# create-shibumi CLI

`create-shibumi` scaffolds a Bun project that runs locally and deploys to a Linux VPS with `shibumi-server`. Start with the [quick start](/docs) if you just want to run an app; use this page for flags, templates, and adopting existing projects.

Requires **Bun 1.4.4 or newer** and Git. Run `bun upgrade` if you are on an older version.

## Create a project

Three questions, then your project is ready:

```clack
bun create shibumi@latest my-app
渋み  shibumi
success|Project name?
answer|quiet-bamboo
success|What are you shipping?
answer|Bun full-stack app (recommended)
success|Deploy to a VPS now?
answer|Later
result|Created quiet-bamboo
success|Template copied
success|Git initialized; nothing committed, the first commit is yours
success|Dependencies installed
success|Deploy script added (scripts/ship.ts)
info|Next: cd quiet-bamboo, bun dev, and bun ship:setup when you're ready
outro|Docs: https://shibumistack.dev/docs
```

Pick **Yes** on the deploy question to run `bun ship:setup` right away, or **Later** to work locally first.

To skip the prompts:

```sh
bun create shibumi@latest my-app --template full-stack --yes
```

Flags:

- `--template full-stack | blog | static`
- `--yes` to accept defaults
- `--no-git` to skip `git init`
- `--no-install` to skip `bun install`

## Add deployment to an existing project

Pass `.` instead of a project name to add Ship to an existing directory. Your files stay untouched except `package.json`, which gets the `ship*` scripts and `@clack/prompts` as a dev dependency.

```clack
bun create shibumi .
渋み  shibumi
info|Existing project found (Astro detected)
success|Add deploy tooling to this project?
answer|Yes
success|Built site directory?
answer|dist/ (detected)
success|Wrote scripts/ship.ts, package.json, Dockerfile, compose.yaml, .dockerignore
success|Added scripts: ship, ship:setup, ship:update, ship:status, ship:logs, ship:webhook
result|Installed @clack/prompts
success|Deploy to a VPS now?
answer|Later
info|Deployments serve dist/. Review the generated Dockerfile and compose.yaml.
outro|Docs: https://shibumistack.dev/docs
```

Shibumi detects the build output folder from your dependencies and config files (framework signals take priority over folders on disk):

| Signal | Output directory |
| --- | --- |
| `astro` or `astro.config.*` | `dist` |
| `@11ty/eleventy` or `eleventy.config.*` | `_site` |
| `next` or `next.config.*` | `out` |
| `vite` or `vite.config.*` | `dist` |
| Existing `dist`, `_site`, `out`, or `build` folder | That folder |
| Existing `public` folder | `public` |

Choose **Somewhere else** if your output folder is not in that table. Pass `--spa` if unknown routes should fall back to `index.html`; by default they return 404.

Adopting stops in three cases instead of guessing:

- **You already have a `Dockerfile` or `compose.yaml`.** Remove or rename them if you want Shibumi to generate new ones.
- **Your `package.json` has a `start` script.** That means it is a server app. Run `bun ship:setup` instead, or `bun ship:setup --static --output-dir <dir>` to deploy a static build from it.
- **`index.html` is at the repo root with no build folder.** Static images serve one folder, not the whole repo. Move your site into `public/` (`mkdir public && git mv index.html public/`) and run `bun create shibumi .` again.

If your project has no `build` script, commit the output folder so the shipped image matches the Git commit the server verifies.

## What every template includes

Generated projects use their libraries directly with no Shibumi runtime. Each one includes:

- `agents.md` with project rules for coding agents
- `scripts/ship.ts` and package scripts for dev, setup, status, logs, and deploys
- Loopback-only Compose config with resource limits and a health check (included in full-stack, generated on setup for blog and static)

`create-shibumi` never commits your files or overwrites an existing folder.

## Full-stack SQLite

The [full-stack template](/docs/cli/templates/full-stack) ships Bun, Hono, Alpine, Zod, Drizzle, and SQLite stored on a persistent `/data` volume (WAL mode, foreign keys, busy timeout). It includes tracked migrations, pre-migration backups, backup/restore scripts, app tests, and TypeScript checks.

> **Note:** `bun ship --rollback` swaps the container image, not the database. Keep schema changes backward-compatible and use the backup/restore scripts for data recovery.

Auth and uploads extensions add APIs, not login or upload pages.

## Blog

The [blog template](/docs/cli/templates/blog) uses the same Bun + Hono Markdown renderer as this site. It includes Markdown posts, RSS, a sitemap, SEO meta tags, and `llms.txt`. It builds to `dist/` and deploys as a static site.

## Static sites

The [static template](/docs/cli/templates/static) serves plain files from `public/` in a tiny BusyBox image. No build step, no JS runtime.

For any static project, the build folder must stay inside the repo and contain `index.html`. Normal `404.html` handling is the default; SPA fallback is opt-in with `--spa`.

## Extensions

Full-stack projects include `bun shi` to copy bundled feature source into your repo:

```sh
bun shi add auth
```

It previews every file and edit before writing, stops on conflicts, and adds a guide under `agents/`. Auth and uploads require the full-stack database; uploads also requires auth. See [Extensions](/docs/cli/extensions).

## Checks per template

| Template | Install | Local checks | Build |
| --- | --- | --- | --- |
| Full-stack | `bun install --frozen-lockfile` | `bun test`, `bun run check` | `bun run build` |
| Blog | `bun install --frozen-lockfile` | `bun run check` | `bun run build` |
| Static | `bun install --frozen-lockfile` | None (plain files) | None |

Running `bun test` in a project tests the app locally; it does not deploy to a server.

## Planned

Cloudflare, Vercel, Fly.io, background jobs, payments, and a public extension registry are planned but not shipped yet.

For server-side commands, see [Server commands](/docs/reference/server-commands).
