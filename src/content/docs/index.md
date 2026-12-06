# Shibumi docs

Shibumi generates Bun apps, blogs, and static sites as plain source code you own, then deploys them to your own Linux VPS or homelab. Get it running locally first; deploying is a separate step.

## Quick start: run your first app

You need [Bun](https://bun.com/docs/installation) **1.4.4 or newer** and Git. Run `bun --version` to check, or `bun upgrade` to update.

No Docker, domain or VPS is needed to run locally.

```sh
bun create shibumi@latest my-app --template full-stack
cd my-app
bun dev
```

Pick **Later** when asked about deployment.

Open **http://localhost:9001**. Click **Count** and reload the page. The number stays because it is saved in SQLite. Press Ctrl+C to stop the dev server.

Edit the page in `src/app.ts` and reload to see your changes. Browser JS lives in `public/app.js`, styles in `public/style.css`.

Before you deploy, stop `bun dev` and run the checks:

```sh
bun test
bun run check
bun run build
```

`bun run check` uses Bun's built-in TypeScript checker, so you do not need `tsc` installed.

## Pick a template

**[Full-stack template](/docs/cli/templates/full-stack)** — Bun app with SQLite:

```sh
bun create shibumi@latest my-app --template full-stack
```

**[Blog template](/docs/cli/templates/blog)** — Markdown blog:

```sh
bun create shibumi@latest my-blog --template blog
```

**[Static template](/docs/cli/templates/static)** — plain HTML and CSS site:

```sh
bun create shibumi@latest my-site --template static
```

All three start with `cd <name>` and `bun dev` on port 9001. For a blog, set your real domain in `src/site.ts` before publishing.

Already have a project, like an Astro or Vite site, a Bun server, or anything with a `Dockerfile`? [Add Ship to an existing project](/ship) instead of starting from scratch.

## Put it online when you are ready

To deploy, you need:

- **On your computer:** Bun 1.4.4+, Git, SSH, and Docker (CLI, Compose, and Buildx) connected to a running container engine. [Local build setup](/docs/server/ship#local-build-requirements)
- **On your Linux server:** Git, rootless Podman with Compose, Caddy, and a systemd user session. [Server install](/docs/server/install) or [homelab guide](/docs/server/homelab)
- **Access:** SSH login (`user@server`), sudo on the server for initial setup, and repo read access for the deploy user. [Repository access](/docs/server/add-app#register)
- **Domain:** DNS pointed at the server with HTTP/HTTPS reachable. [Domain setup](/docs/server/add-app#before-setup)

Commit your files, then run setup and ship from the project root:

```sh
git add .
git commit -m "Initial commit"
bun ship:setup
bun ship
```

Setup asks for your SSH target and domain, shows a plan, and runs on your confirmation. If you do not have a GitHub remote yet, it can create a private repo with `gh`.

For blog and static projects, setup generates container files (`Dockerfile`, `compose.yaml`, `.dockerignore`) and asks to commit them. Non-interactive runs pause there so you can review, commit, push, and rerun `bun ship:setup`.

When `bun ship` finishes, open the HTTPS URL it prints. Useful follow-up commands:

- `bun ship:status` to check the latest deploy
- `bun ship:logs` to read deploy or app logs
- `bun ship --rollback` to restore the previous image (leaves your SQLite database untouched)

Hit a Docker or SSH error? Check [Ship troubleshooting](/docs/ship/troubleshooting).

## Where to go next

- [create-shibumi CLI](/docs/cli): flags, templates, and adopting an existing project.
- [Extensions](/docs/cli/extensions): add auth, email, uploads, or admin as source code.
- [shibumi-server](/docs/server): how deploys, rollbacks, and rootless containers work.
- [Shibumi Forms](/docs/forms): collect HTML form submissions on static sites.
- [FAQ](/docs/faq): answers to common deploy and config questions.
- [Product and server choices](/docs/decisions): why the stack is built this way.

Every docs page also has a raw Markdown link next to its title, and [`llms.txt`](/llms.txt) indexes all of them for coding agents.
