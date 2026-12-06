# Ship troubleshooting

When a local tool or server check fails, Ship stops before touching production. Follow the `Next:` hint in the error first.

## Docker engine

If Ship prints:

```text
Docker cannot reach your container engine.
```

Either your container engine is stopped, or your user lacks permission to talk to the Docker socket.

### Restart your container engine

Pick the command for your setup:

**Kiri:**
```sh
kiri engine restart
```

**Colima:**
```sh
colima restart
```

**Podman machine:**
```sh
podman machine restart
```

**Docker Desktop:** open Docker Desktop, or restart it from its menu if it already says running. (A running VM can still have a stale socket; restarting recreates it without losing images or volumes.)

Then verify `docker info` prints both `Client` and `Server` sections, and retry `bun ship`.

### If the socket refuses your user

If you see:

```text
permission denied while trying to connect to the Docker API at unix:///var/run/docker.sock
```

Your shell session needs the `docker` group. Check if your user is already in it:

```sh
getent group docker
```

- **If you are listed:** your shell started before the group was added. Log out and back in, or run:

```sh
newgrp docker                          # interactive shell
sg docker -c 'bun scripts/ship.ts'     # one-off / scripts / agents
```

- **If you are not listed:** add yourself, then log out and back in:

```sh
sudo usermod -aG docker "$USER"
```

Run `docker info` to confirm, then retry `bun ship`.

### If Docker still cannot connect

Check which Docker context or environment override is active:

```sh
docker context ls
docker context inspect
env | grep -E '^DOCKER_(HOST|CONTEXT)='
```

Fix the selected context or unset the stale `DOCKER_HOST` / `DOCKER_CONTEXT` variable, confirm with `docker info`, and rerun `bun ship`.

Current reviewed Ship source: [`ship.ts`](https://shibumistack.dev/ship/latest.ts).
