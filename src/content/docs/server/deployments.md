# Deployments

This page explains how a deployment moves from your local checkout to a running container on `shibumi-server`, and why each verification step exists.

By default, `bun ship` builds an image on your machine, uploads it over SSH, and asks `shibumi-server` to deploy that commit. If you opted into push-to-deploy (`bun ship:webhook`), a signed GitHub push triggers the same server verification flow and builds on the server instead.

## Client pipeline

1. Checks for a clean working tree on the configured branch (in interactive terminals, offers to commit non-env changes).
2. Fetches Git and stops if your branch is behind or diverged.
3. Runs your project's tests and type checks.
4. Archives committed `HEAD` with `git archive` and builds for the server's Linux platform (using Docker layer cache; pass `--rebuild` for `--no-cache`).
5. Labels the image with app ID, repository, commit SHA, Git tree hash, and platform.
6. Uploads the image over SSH.
7. Pushes Git (or triggers a redeploy if `HEAD` is already pushed).
8. Follows deployment status over SSH.

The upload happens before the Git push, so a webhook can never race a missing image.

## Server pipeline

Before replacing your running container, the server verifies:

1. Request authenticity (HMAC signature or SSH trigger, delivery UUID, repository, branch, and full commit SHA). Duplicate deliveries are ignored; one deploy runs per app with at most one queued pending commit.
2. Free memory and disk space against the preflight floors.
3. Clean managed checkout synced to the exact commit, with the Git tree hash resolved independently.
4. Valid `compose.yaml` and matching image labels and platform.

Only after every check passes does the server snapshot the current image, start the replacement with `--no-build`, and hit the loopback health endpoint. After a healthy cutover, it retains one rollback image for 12 hours and prunes old tags.

The server does not run your tests. A webhook `build` deploy only builds and ships; to gate it on tests, use CI or add `RUN bun test` to the Dockerfile's `build` stage. `bun ship` runs project tests and type checks locally before it uploads a prebuilt image.

## Failure recovery

If container startup or the health check fails, the server retags the previous image, recreates the container without building, and re-checks health. The failed deploy stays recorded in `shis status` and `shis history` so you can inspect the failed stage.

## Runtime environment variables

Every started container automatically receives:

- `SHIBUMI_COMMIT`: full commit SHA of the running image (updated on rollback).
- `SHIBUMI_DEPLOYED_AT`: ISO 8601 deployment timestamp.

## Default resource floors

- Prebuilt available memory: 512 MiB
- Fallback server-build available memory: 2 GiB
- Free disk: 4 GiB
- Fallback build deadline: 10 minutes
- Rollback retention: 1 previous image for 12 hours

Local builds keep build CPU and RAM off production. systemd caps the receiver and fallback builds; set per-app container limits in `compose.yaml`.
