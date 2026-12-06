# shibumi-server

`shibumi-server` deploys container images to your own Linux VPS or homelab using rootless Podman, Caddy, and systemd. You build on your laptop with `bun ship` and upload the image over SSH, keeping build load off the server.

> **Available now:** Linux VPS and homelab. Other providers (Fly.io, Cloudflare, Vercel) are planned.

## What a deploy looks like

```clack
bun ship
1 commit ready to push
test passed
check passed
Built and uploaded a1b2c3d (45 MiB, 7818747847bb)
Deployment complete
Shipped in 15 seconds
https://example.com
```

`bun ship` builds committed `HEAD` for the server's Linux platform, uploads the tagged image over SSH, pushes Git, and tells the server to deploy that exact commit.

Your running app stays online while the server verifies the commit, image labels, memory/disk headroom, and Compose config. Only after those checks pass does it swap the container and check the health endpoint. Caddy retries the upstream for up to 20 seconds during replacement (slow startups can still drop requests). The previous image is kept for 12 hours for fast rollbacks; rolling back swaps the image without touching your database.

### What the server checks before cutover

1. Verifies the webhook signature (or SSH deploy request), repo, branch, and full commit SHA.
2. Checks free memory (512 MiB default for prebuilt images; 2 GiB for server builds) and disk space.
3. Validates `compose.yaml`.
4. Verifies the uploaded image labels and runs your app's optional test command in a temporary container.
5. Replaces the container, checks the loopback health endpoint, keeps one rollback image for 12 hours, and prunes old tags.

## Why images build on your machine

While moving [MCPVault](https://github.com/bitbonsai/mcpvault) (an Astro site) onto a small VPS, the first server-side build ran out of RAM and took the box down before health checks even started. That failure shaped `shibumi-server`: local builds by default, memory and disk preflight checks, build deadlines, and systemd resource limits.

## Set up your server

On a Linux VPS or homelab with Git, rootless Podman, Compose (`podman compose` or `podman-compose`), Caddy, and systemd, run:

```sh
curl -fsSL https://shibumistack.dev/install/server | bash
```

The installer checks prerequisites, installs Bun if missing, and puts `shis` (and `shibumi-server`) in `~/.local/bin`. Run `shis update` to upgrade later, or `shis uninstall` (with `--purge` to also delete config and secrets) to remove it.

See [Install server](/docs/server/install) or [Homelab hosting](/docs/server/homelab) for full setup steps.

## Connect a project

New `create-shibumi` projects already include Ship. For an existing Git project, run this from the repo root:

```sh
curl -fsSL https://shibumistack.dev/install/ship.sh | sh
```

Then run `bun ship:setup` to link the repo to your server. Setup asks for your SSH target and domain, shows a plan, registers the app over SSH, and writes commit-safe `shibumi-server.json`. If your repo has no `Dockerfile` or `compose.yaml`, setup can generate them for you to review and commit.

Want push-to-deploy via GitHub webhooks instead of `bun ship`? Turn it on anytime with `bun ship:webhook` (and back off with `bun ship:webhook --off`).

Server operators can also register or manage apps directly on the host:

- `shis add example.com` (add `--dry-run` to preview without changing anything)
- `shis set-repository example.com github:owner/new-repo` to repoint an existing app
- `shis remove example.com` to tear down config, Caddy route, and containers while keeping volumes and checkouts
- `shis caddy-refresh <app-id>` to add the 20-second retry budget to an older managed Caddy route

## Day-to-day deploys

```sh
bun ship            # build with Docker cache, upload, deploy
bun ship --rebuild  # build with --no-cache
bun ship:status     # latest deploy status
bun ship:logs       # deploy or app logs
bun ship --rollback # restore the previous image
```

Before each deploy, Ship checks for a newer immutable reviewed source of `scripts/ship.ts` and offers to run it, saving the update only after a successful deploy. Local edits are never overwritten.

For full details, see [Connect project](/docs/server/ship), [Deployments](/docs/server/deployments), and [Server commands](/docs/reference/server-commands).

Source: <https://github.com/shibumistack/shibumi-server>
