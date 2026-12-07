# Shibumi docs

Shibumi generates Bun apps, blogs, and static sites as plain source code you own, then deploys them to your own Linux VPS or homelab. Start by running an app locally; deploying is a separate step.

## Quick start: run your first app

In this quick start, we will create a full-stack app, run it locally, and confirm that SQLite persists state across reloads. No Docker, domain or VPS is needed.

First, check that you have [Bun](https://bun.com/docs/installation) **1.4.4 or newer** and Git installed:

```sh
bun --version
```

If Bun is older than 1.4.4, run `bun upgrade`.

Now let's scaffold a project and start the dev server:

```sh
bun create shibumi@latest my-app --template full-stack
cd my-app
bun dev
```

When prompted about deployment, choose **Later**.

Open **http://localhost:9001** in your browser. You should see the starter page with a counter button. Click **Count**, then reload the page. Notice that the number stays: the server wrote it to a local SQLite database file.

Press `Ctrl+C` to stop the dev server.

To see where the code lives, open `src/app.ts` for routes and HTML, `public/app.js` for browser JS, and `public/style.css` for styles.

Finally, let's run the local checks that `bun ship` will run later:

```sh
bun test
bun run check
bun run build
```

All three commands should pass. `bun run check` uses Bun's built-in TypeScript checker, so you do not need `tsc` installed. You now have a working app ready to edit or deploy.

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

To deploy to your own Linux server, make sure you have:

- **On your computer:** Bun 1.4.4+, Git, SSH, and Docker (CLI, Compose, and Buildx) connected to a running container engine. See [Connect project](/docs/server/ship#local-build-requirements).
- **On your Linux server:** Git, rootless Podman with Compose, Caddy, and a systemd user session. See [Install server](/docs/server/install) or [Host from your homelab](/docs/server/homelab).
- **Access:** SSH login (`user@server`), sudo on the server for initial setup, and repo read access for the deploy user. See [Add an app](/docs/server/add-app#register).
- **Domain:** DNS pointed at the server with HTTP/HTTPS reachable. See [Add an app](/docs/server/add-app#before-setup).

Commit your files, then run setup and ship from the project root:

```sh
git add .
git commit -m "Initial commit"
bun ship:setup
bun ship
```

Setup asks for your SSH target and domain, shows a plan, and runs on confirmation. If you do not have a GitHub remote yet, it can create a private repo with `gh`. For blog and static projects, setup generates container files (`Dockerfile`, `compose.yaml`, `.dockerignore`) for you to commit.

When `bun ship` finishes, open the HTTPS URL it prints. To check status, read logs, or roll back, use `bun ship:status`, `bun ship:logs`, and `bun ship --rollback`. If Docker or SSH fails, see [Ship troubleshooting](/docs/ship/troubleshooting).

## Where to go next

- **How-to guides:** [Install server](/docs/server/install), [Connect project](/docs/server/ship), [Host from your homelab](/docs/server/homelab), [Add extensions](/docs/cli/extensions), [Ship troubleshooting](/docs/ship/troubleshooting).
- **Reference:** [create-shibumi CLI](/docs/cli), [Server commands](/docs/reference/server-commands), [Forms overview](/docs/forms).
- **Explanation:** [Product and server choices](/docs/decisions), [How deployments work](/docs/server/deployments), [Security model](/docs/server/security), [FAQ](/docs/faq).

Every docs page also has a raw Markdown link next to its title, and [`llms.txt`](/llms.txt) indexes all of them for coding agents.
