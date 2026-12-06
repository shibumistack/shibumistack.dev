# Extensions

Extensions copy feature code straight into your Shibumi project. You own the routes, migrations, tests, and config, and can edit or remove them anytime.

## Commands

```sh
bun shi list            # show installed and available extensions
bun shi add <name>      # preview changes, then install
bun shi add <name> --dry-run
bun shi remove <name>   # remove installed files and revert edits
```

`bun shi add` previews every new file, edit, env var, migration, and `agents.md` update before writing. If a target file already exists, it stops instead of overwriting. Running it twice will not duplicate code.

`bun shi remove` deletes the installed files and reverses edits, but never drops database tables. `bun shibumi` is an alias for `bun shi`.

## Available extensions

### Auth

Cookie sessions with password and email login-link sign-in. Uses `Bun.password` hashing, sha256-hashed tokens, CSRF checks, rate limiting, and a bot honeypot. Adds `users`, `sessions`, and `login_tokens` tables through your project's migration stream.

Adds API routes, not ready-made login pages. Requires the full-stack database.

### Email

A [Resend](https://resend.com) send helper using plain `fetch`, with env validation, HTML-escaping templates, webhook signature checks, and tests. Adds no database tables.

### Uploads

Authenticated file uploads checked by magic bytes (PNG, JPEG, GIF, WebP, PDF), not filename or `Content-Type`. Files are stored by sha256 hash on the persistent volume, served only to their owner, and forced to download. Size limits, per-user quotas, and rate limits live in `src/config/uploads.yaml` (default 5 MiB per file).

Adds API routes, not upload UI. Requires `auth` and the full-stack database.

### Admin

A server-rendered panel at `/admin` to list and delete users (with session and upload counts). Access is gated by an `ADMIN_EMAILS` env var; `auth` blocks those addresses from self-service sign-up so nobody else can claim them. Adds no database tables. Requires `auth` and the full-stack database.

## Config files

Extensions with tunable limits ship a commented YAML file at `src/config/<name>.yaml`. Your app imports it directly so `bun run build` bundles the values into the image. To change a limit, edit the YAML file and run `bun ship`. The loader validates every value at startup and refuses to boot on a typo.

Keep secrets, admin emails, and sender addresses in server environment variables (`bun ship:env set`), never in committed YAML.

## Agent guides

Each extension drops its guide in `agents/<name>.md` and merges a marked section into your root `agents.md`. Removing the extension cleans up that section if it has not been edited.

## How extensions work under the hood

Bundled extensions ship inside `create-shibumi`, embedded in your project's `scripts/shibumi.ts`. Installing touches no network and runs no lifecycle scripts.

Each extension has a `manifest.json`, optional `migration.sql`, `agents/<name>.md`, and source files under `files/`:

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

If the anchor text is missing, changed, or appears more than once, installation stops without guessing.
