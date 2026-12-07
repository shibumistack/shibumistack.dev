# Security model

This page explains the trust boundaries in `shibumi-server` and how it limits what a compromised webhook, image, or container can reach.

Caddy is the only public listener. The deploy receiver listens on loopback only, and a non-root Linux user runs deployments and containers.

## Webhook verification

For push-to-deploy requests, the receiver validates event and delivery headers, caps payload size, verifies `X-Hub-Signature-256`, and matches the registered repository, branch, and exact commit SHA. Active and succeeded delivery UUIDs are tracked in a 24-hour replay cache; failed deliveries can be retried.

HMAC proves authenticity, not DDoS protection. Rate-limit the webhook path in Caddy, your firewall, or Cloudflare.

## Secrets

Each app gets a unique 32-byte random webhook secret stored in a mode-`0600` file on the server. It never enters `shibumi-server.json` or Git. (`shis webhook-secret` outputs JSON over SSH only for `bun ship:webhook` to hand the secret to GitHub.)

Never commit secrets, API keys, repository credentials, TLS keys, SQLite files, or backups.

## Narrow Caddy privileges

`shibumi-server` never runs as root. The only privileged piece is a small root-owned Caddy helper invoked through `sudo`. It reads validated JSON over stdin, computes safe paths and loopback upstreams, backs up the Caddyfile, writes atomically, validates the full config, reloads Caddy, and rolls back on error. It never accepts raw Caddy text, arbitrary paths, or shell commands.

## Image verification

`bun ship` builds from committed `HEAD` and stamps the image with app ID, repository, full commit SHA, Git tree hash, and platform. Before starting the container with `--no-build`, the server fetches the commit from GitHub, resolves the tree hash independently, and rejects any mismatch.

## Resource isolation

- Memory and disk preflight floors run before every deploy.
- Local builds keep build CPU and RAM off production; fallback server builds have a 10-minute deadline.
- systemd caps memory, swap, CPU, and tasks for the receiver.
- Rootless Podman isolates app containers; set per-app limits and loopback ports in `compose.yaml`.

## Known limits

- The replay cache lives in memory and resets on service restart.
- Only one pending deploy is queued per app (newer verified pushes replace the pending one).
- External container registries and GitHub commit statuses are not supported yet.
