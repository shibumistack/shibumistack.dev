# Deployments

By default, `bun ship` builds an image on your machine, uploads it over SSH, and asks `shibumi-server` to deploy that commit. If you opted into push-to-deploy (`bun ship:webhook`), a signed GitHub push triggers the same server flow.

## Client pipeline

1. Checks for a clean working tree on the configured branch.
2. Fetches Git and stops if your branch is behind or diverged.
3. Runs your project's tests and type checks.
4. Packs committed `HEAD` with `git archive` and builds for the server's Linux platform (using Docker layer cache; pass `--rebuild` for `--no-cache`).
5. Labels the image with app ID, repository, commit SHA, Git tree hash, and platform.
6. Uploads the image over SSH.
7. Pushes Git (or triggers a redeploy if `HEAD` is already pushed).
8. Follows deployment status over SSH.

The upload happens before the Git push, so a webhook can never race a missing image.

## Server pipeline

Before replacing your running container, the server checks:

1. Request authenticity (HMAC signature, delivery UUID, repo, branch, full commit SHA). Duplicates are ignored; one deploy runs per app with one queued pending commit.
2. Free memory and disk space.
3. Clean managed checkout synced to the exact commit, with the Git tree hash resolved independently.
4. Valid `compose.yaml` and matching image labels/platform.
5. Optional app test command in a temporary container.

Only after all checks pass does the server snapshot the current image, start the replacement with `--no-build`, and hit the loopback health endpoint. After a healthy cutover, it keeps one rollback image for 12 hours and prunes old tags.

## If startup or health check fails

The server retags the previous image, recreates the container without building, and re-checks health. The failed deploy stays recorded in `shis status` and `shis history`.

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

Local builds keep build CPU and RAM off your server. systemd caps the receiver and fallback builds; set per-app container limits in `compose.yaml`.
