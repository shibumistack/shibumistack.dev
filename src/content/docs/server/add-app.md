# Add an app from the server

This guide shows how to register an app directly on your Linux host with `shis add`. If you are working from your local project checkout, run `bun ship:setup` via [Connect project](/docs/server/ship) instead; it calls this same flow over SSH.

## Before setup

- Ensure your repository has a tracked `compose.yaml` with a loopback health endpoint.
- Point your domain's DNS at the server (or proxy it through Cloudflare).
- If the repository is private, give the server's deploy user non-interactive read access first (either a read-only SSH deploy key or GitHub CLI):

```sh
gh auth login
gh auth setup-git
git ls-remote https://github.com/owner/private-repo.git
```

Confirm `git ls-remote` succeeds as the deploy user before continuing.

## Preview before writing

To check DNS, port selection, checkout path, and Caddy without modifying files or calling `sudo`:

```sh
shis add example.com --dry-run
```

## Register interactively

```sh
shis add example.com
```

Setup prompts for the repository and checkout path, picks the first free port above `9000`, and previews the Caddy route.

Two safeguards apply automatically:

- **Existing domains** keep their current Caddy upstream until the first Shibumi deploy passes health checks and you approve cutover.
- **Conflicting checkout folders** (same path, different Git origin) can be moved to `<checkout>.bak` and cloned fresh. To repoint an already-registered app, use [`shis set-repository`](/docs/server/operations#repoint-an-apps-repository).

## Register non-interactively

To script registration:

```sh
shis add example.com \
  --repository github:owner/repository \
  --checkout /home/deploy/shibumi/example-com \
  --port 9100
```

To deploy a specific branch, pass a GitHub tree URL or `--ref`:

```sh
shis add staging.example.com \
  --repository https://github.com/owner/repository/tree/staging \
  --checkout /home/deploy/shibumi/staging-example-com \
  --port 9101
```

For the full list of flags (`--compose-file`, `--compose-command`, `--service`, `--health-path`), see [Server commands](/docs/reference/server-commands).

shibumi-server is a deploy server, not a CI runner: webhook-triggered `build` deploys only build and ship. If you want tests gating a deploy beyond what `bun ship` already does, either set up CI (for example GitHub Actions) or add `RUN bun test` to the Dockerfile's `build` stage (where `devDependencies` are available and production volumes are not mounted). `bun ship` (`prebuilt` mode) runs `bun run test` and `bun run check` locally before uploading the image.

Rerunning `shis add` with identical settings validates the config and restarts the service without touching Caddy or rotating secrets. Conflicting settings are rejected.
