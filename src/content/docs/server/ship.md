# Connect project to server

This guide shows how to connect a local Git project to `shibumi-server` and deploy it with `bun ship`.

## Local build requirements

Images build on your computer, not on the VPS. Before connecting, verify you have Docker CLI, Docker Compose, and Buildx connected to a running container engine:

**macOS** (Kiri, Colima, OrbStack, or Podman — shown with Kiri):

```sh
kiri setup --use
kiri start
docker info
docker compose version
docker buildx version
```

**Linux:** install [Docker Engine](https://docs.docker.com/engine/install/) with the Compose and Buildx plugins (or Docker Desktop), then run:

```sh
docker info
docker compose version
docker buildx version
```

`docker info` must print both `Client` and `Server` sections. If you hit a socket or permission error, see [Ship troubleshooting](/docs/ship/troubleshooting#docker-engine).

**Windows:** run inside WSL2 with Docker connected.

## 1. Add Ship (existing projects only)

Projects created with `create-shibumi` already include Ship; skip to step 2.

For an existing Git project, run from the repository root:

```sh
curl -fsSL https://shibumistack.dev/install/ship.sh | sh
```

This adds `scripts/ship.ts` and the `ship*` scripts to `package.json`. If you have no `Dockerfile` or `compose.yaml`, setup offers to generate them for you to review and commit. Existing files are never overwritten.

## 2. Connect to your server

```sh
bun ship:setup
```

Setup prompts for your SSH target (`user@server` or SSH alias) and domain, prints a plan, and executes it on one **Run setup?** confirmation:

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

Nothing is written before you confirm. Pass `--interactive` to confirm each step separately, or `--yes` to accept without prompting. If the repo has no GitHub remote yet, setup can create a private repo via `gh` (pass `--public` for a public repo).

Config is split by sensitivity:

- **`shibumi-server.json` (committed):** app ID, repo, branch, service, remote port, health path, deploy trigger, and server hostname. No secrets or SSH usernames.
- **`~/.config/shibumi/config.json` (local, mode `0600`):** your SSH targets, reused across projects.

By default, deploys run when you execute `bun ship` (no GitHub webhook required). To switch to push-to-deploy later:

```sh
bun ship:webhook        # enable GitHub push-to-deploy
bun ship:webhook --off  # switch back to bun ship
```

Push-to-deploy builds on the server. It does not run tests; gate the build with CI or add `RUN bun test` to the Dockerfile's `build` stage.

## 3. Deploy

Commit your changes first (Ship refuses a dirty tree in non-interactive runs, and offers to commit in interactive terminals), then run:

```sh
bun ship
```

`bun ship` checks Docker, Git state, tests, and type checks, archives committed `HEAD`, builds and labels the image for the server's Linux platform, uploads it over SSH, pushes Git, and follows server status until healthy. Git submodules are not supported because `git archive` cannot verify their nested tree hash.

Common flags:

- `bun ship --rebuild` builds with `--no-cache`.
- `bun ship -y` accepts routine prompts (for agents and scripts; clean-tree and test checks still run).
- `bun ship --rollback` restores the previous retained image.

For what happens on the server during a deploy, see [Deployments](/docs/server/deployments).

## Change setup or SSH target

- To refresh project config while keeping your current deploy trigger, rerun `bun ship:setup`.
- To override the SSH target for one repo, run `git config --local shibumi.server user@server`.

## Update Ship

Before each deploy, Ship checks mutable latest pointer against immutable reviewed source. If a newer version exists, it offers to run it for that deploy and updates `scripts/ship.ts` only after the deploy succeeds (leaving the edit unstaged for you to commit). Network errors keep your current copy, and local edits are never overwritten.

To update manually:

```sh
bun ship:update
```
