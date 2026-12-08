<div align="center">
  <img src="public/og.png" width="128" alt="Shibumi Stack">
  <h1>shibumistack.dev</h1>
</div>

> Website, documentation, and Ship client distribution point for Shibumi Stack.

## Run locally

Requires **Bun 1.4.4 or newer** and Git. Docker is only required for `bun ship`, not local development.

```sh
bun install
bun dev
```

Open the URL printed by `bun dev` (configured as port `9002` in `shibumi-server.json`).

## Commands

| Command | Action |
| --- | --- |
| `bun dev` | Run the hot-reloading development server on the configured port |
| `bun start` | Run the dynamic server without hot reload |
| `bun run build` | Render all static routes and copy assets to `dist/` |
| `bun run test` | Run route and static artifact tests |
| `bun run check` | Run Bun's built-in TypeScript checker |
| `bun ship` | Build static image, upload over SSH, push Git, and deploy |
| `bun ship -y` | Non-interactive deploy for scripts and agents |
| `bun ship:setup` | Refresh deployment config |
| `bun ship:update` | Update `scripts/ship.ts` to the latest reviewed source |

## Project layout

- `src/layout.html`: document shell.
- `src/pages/`: page templates plus optional page CSS and JS.
- `src/parts/`: shared fragments (nav, footer, metadata, install dialog).
- `src/icons/`: SVG icons inlined with `{{icon(name)}}`.
- `src/content/`: Markdown sources for docs, blog posts, and Markdown alternates.
- `public/`: static assets, shared CSS/JS (`shibumi.css`, `shared.css`, `main.js`), and versioned Ship client assets (`public/ship/`).

## Routing

- `/` renders the homepage (`src/pages/index.html` and `src/content/index.md`).
- Single-segment routes (`/brand`, `/forms`, `/server`, `/ship`, `/building`, `/getnotified`) are discovered from `src/pages/{page}.html` and optional `src/content/{page}.md`.
- `/docs` and `/docs/*` render Markdown from `src/content/docs/` inside the shared docs shell.
- `/blog` and `/blog/*` render posts from `src/content/blog/`.
- Markdown-only routes such as `/dx` serve Markdown directly.
- Development supports `Accept: text/markdown`; production exposes direct `.md` paths (for example `/docs/index.md`, `/README.md`) inline as `text/plain`.

## Deployment

Production runs a `scratch` container with a static BusyBox binary and the generated `dist/` folder. Host Caddy handles HTTPS, compression, headers, and routing.

Local builds require Docker CLI, Compose, and Buildx connected to a running container engine (Kiri, Colima, OrbStack, or Podman on macOS; Docker Engine on Linux; WSL2 on Windows). See [Connect project](https://shibumistack.dev/docs/server/ship#local-build-requirements) and [Ship troubleshooting](https://shibumistack.dev/docs/ship/troubleshooting#docker-engine).

## Related repositories

- [`create-shibumi`](https://github.com/shibumistack/create-shibumi): project generator and bundled source extensions (`auth`, `email`, `uploads`, `admin`).
- [`shibumi-server`](https://github.com/shibumistack/shibumi-server): rootless Podman + Caddy deployment receiver for Linux VPS and homelab hosts.
- [`shibumi-forms`](https://github.com/shibumistack/shibumi-forms): standalone HTML form backend for static sites.

Live site and docs: <https://shibumistack.dev>
