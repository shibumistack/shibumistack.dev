# create-shibumi CLI

Reference for `create-shibumi`: commands, flags, existing-project adoption rules, templates, and local checks. For a guided first run, follow the [quick start](/docs).

Requires **Bun 1.4.4 or newer** and Git.

## Usage

```sh
bun create shibumi@latest <project-name> [options]
bun create shibumi . [options]
```

Interactive run:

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

Non-interactive example:

```sh
bun create shibumi@latest my-app --template full-stack --yes
```

## Options

| Flag | Description |
| --- | --- |
| `--template <name>` | Select template: `full-stack`, `blog`, or `static`. |
| `--yes` | Accept defaults without prompting. |
| `--no-git` | Skip `git init`. |
| `--no-install` | Skip `bun install`. |
| `--spa` | For adopted static sites, serve `index.html` for unknown routes (default returns 404). |

`create-shibumi` never commits files and never overwrites an existing target directory.

## Add deployment to an existing project

Passing `.` as the target adds Ship to the current directory without modifying application source. It updates `package.json` with `ship*` scripts and `@clack/prompts` as a dev dependency, and writes `scripts/ship.ts`, `Dockerfile`, `compose.yaml`, and `.dockerignore`.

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

### Build directory detection

Framework signals take priority over folders on disk:

| Signal | Output directory |
| --- | --- |
| `astro` or `astro.config.*` | `dist` |
| `@11ty/eleventy` or `eleventy.config.*` | `_site` |
| `next` or `next.config.*` | `out` |
| `vite` or `vite.config.*` | `dist` |
| Existing `dist`, `_site`, `out`, or `build` folder | That folder |
| Existing `public` folder | `public` |

Choose **Somewhere else** if the output directory is not listed.

### Stop conditions

Adoption stops instead of guessing in three cases:

- **Existing `Dockerfile` or `compose.yaml`:** remove or rename them before generating replacements.
- **`start` script in `package.json`:** indicates a server app. Run `bun ship:setup` directly, or `bun ship:setup --static --output-dir <dir>` to deploy a static build from it.
- **`index.html` at the repository root with no build folder:** static images serve one directory, not the whole repository. Move the site into `public/` (`mkdir public && git mv index.html public/`) and rerun `bun create shibumi .`.

When no `build` script exists, commit the output directory so the shipped image matches the verified Git commit.

## Full-stack SQLite

The [full-stack template](/docs/cli/templates/full-stack) includes Bun, Hono, Alpine, Zod, Drizzle, SQLite on `/data` (WAL mode, foreign keys, busy timeout), migrations, backup and restore scripts, app tests, container files, `agents.md`, and `scripts/ship.ts`. Supports [`bun shi` extensions](/docs/cli/extensions):

```sh
bun shi add auth
```

## Blog

The [blog template](/docs/cli/templates/blog) includes the Bun + Hono Markdown renderer, RSS, sitemap, SEO meta tags, `llms.txt`, `agents.md`, and `scripts/ship.ts`. Builds to `dist/` and deploys as a static site.

## Static sites

The [static template](/docs/cli/templates/static) serves plain files from `public/` in a BusyBox image with no build step and no JS runtime. Includes `agents.md` and `scripts/ship.ts`.

## Local checks by template

| Template | Install | Local checks | Build |
| --- | --- | --- | --- |
| Full-stack | `bun install --frozen-lockfile` | `bun test`, `bun run check` | `bun run build` |
| Blog | `bun install --frozen-lockfile` | `bun run check` | `bun run build` |
| Static | `bun install --frozen-lockfile` | None (plain files) | None |

Running `bun test` tests the application locally; it does not deploy to a server.

## Planned

Cloudflare, Vercel, Fly.io, background jobs, payments, and a public extension registry are not shipped yet.

For server-side commands, see [Server commands](/docs/reference/server-commands).
