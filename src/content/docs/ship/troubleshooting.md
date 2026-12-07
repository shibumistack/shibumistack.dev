# Ship troubleshooting

This guide shows how to recover from local Docker and container-engine errors when `bun ship` stops. Follow the `Next:` hint in the error first; Ship always halts before touching production.

## Docker engine

If Ship prints:

```text
Docker cannot reach your container engine.
```

Either your container engine is stopped, or your shell session lacks permission to talk to the Docker socket.

### Restart your container engine

Run the restart command for your engine:

- **Kiri:** `kiri engine restart`
- **Colima:** `colima restart`
- **Podman machine:** `podman machine restart`
- **Docker Desktop:** open Docker Desktop, or restart it from its menu if it already shows running (a running VM can still have a stale socket; restarting recreates it without losing images or volumes).

Verify `docker info` prints both `Client` and `Server` sections, then rerun `bun ship`.

### Fix Docker socket permissions

If you see:

```text
permission denied while trying to connect to the Docker API at unix:///var/run/docker.sock
```

Check whether your user is in the `docker` group:

```sh
getent group docker
```

- **If you are listed:** your shell started before the group change took effect. Log out and back in, or open a `docker`-group shell:

```sh
newgrp docker                          # interactive shell
sg docker -c 'bun scripts/ship.ts'     # one-off / scripts / agents
```

- **If you are not listed:** add your user to the group, then log out and back in:

```sh
sudo usermod -aG docker "$USER"
```

Confirm with `docker info`, then rerun `bun ship`.

### Check active Docker context and env overrides

If `docker info` still fails, inspect the active context and environment overrides:

```sh
docker context ls
docker context inspect
env | grep -E '^DOCKER_(HOST|CONTEXT)='
```

Switch to the working context or unset any stale `DOCKER_HOST` or `DOCKER_CONTEXT` variable, confirm with `docker info`, and rerun `bun ship`.

Current reviewed Ship source: [`ship.ts`](https://shibumistack.dev/ship/latest.ts).
