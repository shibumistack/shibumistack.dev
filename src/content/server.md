# shibumi-server

`shibumi-server` deploys container images to your own Linux VPS or homelab using rootless Podman, Caddy, and systemd. Instead of building on a small server, you build on your computer with `bun ship` and upload the verified image over SSH.

> **Available now:** Linux VPS and homelab. Other providers (Fly.io, Cloudflare, Vercel) are planned.

## How a deploy works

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

`bun ship` builds committed `HEAD` for the server's Linux platform, uploads the tagged image over SSH, pushes Git, and tells the server to deploy that commit.

Your running container stays online while the server verifies the request, commit, image labels, memory and disk headroom, and Compose config. Only after every check passes does it swap the container and check the health endpoint. Caddy retries the upstream for up to 20 seconds during replacement (slow startups can still drop requests; older managed Caddy routes can add this window with `shis caddy-refresh <app-id>`). One previous image is kept for 12 hours for fast rollbacks; rolling back swaps the image without touching your database.

### Verification before cutover

1. Verifies the SSH deploy request or GitHub HMAC signature, repository, branch, and full commit SHA.
2. Checks free memory (512 MiB default for prebuilt images; 2 GiB for server builds) and disk space.
3. Validates `compose.yaml`.
4. Verifies uploaded image labels and platform.
5. Replaces the container, checks the loopback health endpoint, keeps one rollback image for 12 hours, and prunes old tags.

The server does not run app tests. A webhook `build` deploy only builds and ships; gate it with CI or a `RUN bun test` step in the Dockerfile build stage. `bun ship` runs project tests and type checks locally before uploading a prebuilt image.

For the full pipeline and resource floors, see [Deployments](/docs/server/deployments) and [Security model](/docs/server/security).

## Why images build on your machine

While moving [MCPVault](https://github.com/bitbonsai/mcpvault) (an Astro site) onto a small VPS, the first server-side build ran out of RAM and took the box down before health checks even started. That failure shaped `shibumi-server`: local builds by default, memory and disk preflight checks, build deadlines, and systemd resource limits.

## Getting started

- **Prepare a Linux server:** follow [Install server](/docs/server/install) (or [Homelab hosting](/docs/server/homelab) for hardware at home).
- **Connect a project:** new `create-shibumi` projects already include Ship. For an existing Git repo, install Ship with `curl -fsSL https://shibumistack.dev/install/ship.sh | sh` and run `bun ship:setup`. See [Connect project](/docs/server/ship).
- **Optional push-to-deploy:** enable GitHub webhook deploys anytime with `bun ship:webhook` (and turn it back off with `bun ship:webhook --off`).
- **Day-to-day commands:** see [Server operations](/docs/server/operations) and the [Server command reference](/docs/reference/server-commands). Before each deploy, Ship checks for a newer immutable reviewed source of `scripts/ship.ts` and saves updates only after a successful deploy without overwriting local edits.

Source: <https://github.com/shibumistack/shibumi-server>
