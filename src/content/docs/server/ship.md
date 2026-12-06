# Connect project to server

`bun ship` builds your committed code locally and deploys it to `shibumi-server` using commit-safe config in `shibumi-server.json`.

## 1. Add Ship (existing projects only)

Projects created with `create-shibumi` already have Ship. Skip to step 2.

For an existing Git project, run this from the repo root:

```sh
curl -fsSL https://shibumistack.dev/install/ship.sh | sh
```

This adds `scripts/ship.ts` and the `ship*` scripts to `package.json`. If you do not have a `Dockerfile` or `compose.yaml`, setup offers to generate them for you to review and commit. Existing files are never overwritten.

## 2. Connect to your server

```sh
bun ship:setup
```

Setup asks for your SSH target (`user@server` or SSH alias) and domain, shows a plan, and runs it on one **Run setup?** confirmation:

```clack
bun ship:setup
渋み  shibumi
info|Plan
answer|Create private repo bitbonsai/quiet-bamboo, push main
answer|Connect to alpha, save target for this project
answer|Install or upgrade shibumi-server (sudo password once)
answer|Register quiet-bamboo.dev
answer|Commit and push deployment files
answer|Deploys run on: bun ship
outro|Run setup?
```

Nothing is written before you confirm. Pass `--interactive` to confirm each step individually, or `--yes` to run without prompting.

What gets saved where:

- **`shibumi-server.json` (committed):** app ID, repo, branch, service, remote port, health path, deploy trigger, and server hostname. No secrets or SSH usernames.
- **`~/.config/shibumi/config.json` (local, mode `0600`):** your SSH targets. Reused across projects.

If your repo has no GitHub remote yet, setup offers to create a private one via `gh` (pass `--public` for a public repo).

By default, deploys run when you run `bun ship` (no GitHub webhook needed). To switch to push-to-deploy later:

```sh
bun ship:webhook        # enable GitHub push-to-deploy
bun ship:webhook --off  # switch back to bun ship
```

## Local build requirements

Images build on your computer, not on the VPS. You need Docker CLI, Docker Compose, and Buildx connected to a running container engine.

**macOS:** Kiri, Colima, OrbStack, or Podman all work. With Kiri:

```sh
kiri setup --use
kiri start
docker info
docker compose version
docker buildx version
```

**Linux:** install [Docker Engine](https://docs.docker.com/engine/install/) with the Compose and Buildx plugins (or Docker Desktop), then verify in the same terminal:

```sh
docker info
docker compose version
docker buildx version
```

`docker info` should print both `Client` and `Server` sections. Hit a socket or permission error? See [Ship troubleshooting](/docs/ship/troubleshooting#docker-engine).

**Windows:** run inside WSL2 with Docker connected.

## 3. Deploy

Commit your changes first. Ship refuses a dirty working tree so uncommitted edits never silently diverge from production.

```sh
bun ship
```

Here is what `bun ship` does:

1. Checks Docker, Git state, tests, and type checks.
2. Archives committed `HEAD` (`git archive`) and builds for the server's Linux platform using Docker layer cache.
3. Labels the image with app ID, repo, commit SHA, Git tree hash, and platform.
4. Uploads the image over SSH, then pushes Git.
5. Tells the server to deploy that commit and follows the status.

Useful flags:

- `bun ship --rebuild` builds with `--no-cache`.
- `bun ship -y` skips routine confirmation prompts (for agents and scripts; clean-tree and test checks still run).
- `bun ship --rollback` restores the previous retained image.

Git submodules are not supported yet because `git archive` cannot verify their nested tree hash.

## Change setup or SSH target

- Rerun `bun ship:setup` to refresh project config (keeps your current deploy trigger).
- Change the SSH target with `git config --local shibumi.server user@server`.

## Updating Ship

Before each deploy, Ship checks mutable latest pointer against immutable reviewed source. If a newer version exists, it offers to run it for that deploy and updates `scripts/ship.ts` only after the deploy succeeds (leaving the change unstaged for you to commit). Network errors keep your current copy, and local edits are never overwritten.

To update manually:

```sh
bun ship:update
```
