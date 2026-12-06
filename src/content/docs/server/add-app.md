# Add an app from the server

Use this page if you are registering an app directly on the server. Most people should run `bun ship:setup` from their [local project](/docs/server/ship) instead, which calls this same command over SSH.

## Before setup

- Your repo needs a `compose.yaml` with a loopback health endpoint.
- Point your domain's DNS at the server (or proxy it through Cloudflare).

## Preview first

```sh
shis add example.com --dry-run
```

Checks DNS, port selection, checkout path, and Caddy without writing files or calling `sudo`.

## Register

```sh
shis add example.com
```

Interactive setup asks for the repository and checkout path, picks the first free port above `9000`, and previews the Caddy route.

For **private repositories**, give the server's deploy user non-interactive read access first (either via GitHub CLI or a read-only SSH deploy key):

```sh
gh auth login
gh auth setup-git
git ls-remote https://github.com/owner/private-repo.git
```

Verify `git ls-remote` works as the deploy user before registering.

Two safeguards:

- **Existing domains** keep their current Caddy upstream until your first Shibumi deploy passes health checks and you approve cutover.
- **Conflicting checkout folders** (same path, different Git origin) can be moved to `<checkout>.bak` and cloned fresh. To repoint an already-registered app, use [`shis set-repository`](/docs/server/operations#repoint-an-apps-repository).

## Non-interactive registration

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

To run an app test command inside a temporary container before cutover, append it after `--`:

```sh
shis add example.com \
  --repository github:owner/repository \
  --checkout /home/deploy/shibumi/example-com \
  --port 9100 \
  -- bun test
```

Other flags (`--compose-file`, `--compose-command`, `--service`, `--health-path`) are listed in [Server commands](/docs/reference/server-commands).

Rerunning `shis add` with the same settings validates the config and restarts the service without touching Caddy or rotating secrets. Conflicting settings are rejected.
