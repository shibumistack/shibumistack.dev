# Extensions

This guide shows how to add and remove bundled extensions with `bun shi`, followed by a reference for each extension. Extensions copy source files directly into your repository; you own every route, migration, test, and config file.

## Add or remove an extension

```sh
bun shi list                   # list installed and available extensions
bun shi add <name>             # preview changes, then install
bun shi add <name> --dry-run   # preview without writing
bun shi remove <name>          # remove files and revert edits
```

`bun shibumi` is an alias for `bun shi`.

- `bun shi add` previews every new file, hook edit, environment variable, migration, and `agents.md` update before writing. It stops if a target file already exists and never duplicates code on repeat runs.
- `bun shi remove` deletes installed files, reverts untouched hook edits, and removes the unedited `agents.md` section. It never drops database tables.

## Bundled extensions

### `auth`

- **Provides:** cookie sessions with password and email login-link sign-in (`Bun.password` hashing, SHA-256 hashed tokens, CSRF checks, rate limiting, bot honeypot). Adds API routes, not ready-made login pages.
- **Database:** adds `users`, `sessions`, and `login_tokens` tables through your project's migration stream.
- **Requires:** full-stack database.

### `email`

- **Provides:** [Resend](https://resend.com) send helper using `fetch`, env validation, HTML-escaping templates, webhook signature verification, and tests.
- **Database:** none.
- **Requires:** none.

### `uploads`

- **Provides:** authenticated file uploads validated by magic bytes (PNG, JPEG, GIF, WebP, PDF), stored by SHA-256 hash on the persistent volume, served only to their owner with forced download. Adds API routes, not upload UI.
- **Config:** `src/config/uploads.yaml` (size limits, per-user quotas, rate limits; default 5 MiB per file).
- **Database:** adds upload metadata through your project's migration stream.
- **Requires:** `auth` and full-stack database.

### `admin`

- **Provides:** server-rendered panel at `/admin` to list and delete users with session and upload counts. Access is gated by `ADMIN_EMAILS`; `auth` blocks those addresses from self-service sign-up.
- **Database:** none.
- **Requires:** `auth` and full-stack database.

## Config files and agent guides

Extensions with tunable limits ship a commented YAML file at `src/config/<name>.yaml`. Your app imports it directly so `bun run build` bundles the values into the image. To change a limit, edit the YAML file and run `bun ship`; the loader validates every value at startup and refuses to boot on a typo.

Keep secrets, `ADMIN_EMAILS`, and sender addresses in server environment variables (`bun ship:env set`), never in committed YAML.

Each extension also writes `agents/<name>.md` and merges a marked section into your root `agents.md`.

## Manifest and hook format

Bundled extensions live inside `create-shibumi` and are embedded in `scripts/shibumi.ts`. Installation requires no network access and runs no lifecycle scripts.

Each extension contains `manifest.json`, an optional `migration.sql`, `agents/<name>.md`, and source files under `files/`:

```json
{
  "name": "auth",
  "requires": "database",
  "env": ["APP_ORIGIN"],
  "hooks": [
    {
      "file": "src/app.ts",
      "find": "import { Hono } from \"hono\";",
      "insert": "import { authRoutes } from \"./routes/auth\";"
    }
  ],
  "rootSection": "## Auth extension\n..."
}
```

Hooks match exact text (`find`) and either `insert` after it or `replace` it:

```json
{
  "hooks": [
    {
      "file": "src/db/index.ts",
      "find": "export const db = drizzle(sqlite, { schema });",
      "replace": "export const db = drizzle(sqlite, { schema: { ...schema, ...authSchema } });"
    }
  ]
}
```

If the anchor text is missing, modified, or matches more than once, installation stops without guessing.
