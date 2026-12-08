# Shibumi Stack

Simple apps, whole stack.

Start a Bun app, blog, or static site as plain source code you own, then deploy it to your Linux VPS or homelab. [Follow the quick start](/docs). Requires Bun 1.4.4+; no VPS needed to try it locally.

Shibumi (渋み) means quiet, understated craft. Here it means fewer layers and code you can read.

## The bet

A small site shouldn't turn into a framework upgrade before you write the first page. Shibumi starts with plain Hono routes, HTML, and SQLite with Drizzle when you need a database. Alpine handles browser interactions; Nanostores handles shared state.

Every project also ships an `agents.md` with the layout, checks, and security rules, so you and your coding agents work from the same source.

## Create

`create-shibumi` offers three starting points:

1. **Bun full-stack app** (recommended): Hono, Alpine, Zod, and SQLite with Drizzle, migrations, backups, and restore.
2. **Blog**: Bun + Hono Markdown posts, RSS, sitemap, SEO meta, and `llms.txt`.
3. **Static site**: plain files from `public/`, or any framework's build folder (`dist`, `_site`, `out`, `build`).

```sh
bun create shibumi@latest my-app
```

Full-stack includes app tests and container files. Blog and static generate container files when you run `bun ship:setup`.

Already have a project? Run `bun create shibumi .` inside it to add deployment without touching your source.

## Extensions

In a full-stack project, install `auth`, `email`, `uploads`, or `admin` as source code:

```sh
bun shi add auth
```

It previews file writes, stops on conflicts, and adds an `agents/<name>.md` guide. Auth and uploads add APIs; you build the UI you want.

## Ship

[shibumi-server](https://server.shibumistack.dev) runs your apps in rootless Podman behind Caddy on a Linux VPS or homelab.

Install once on your Linux server:

```sh
curl -fsSL https://shibumistack.dev/install/server | bash
```

From your project root, run `bun ship:setup` to register the app over SSH, then `bun ship` to build locally with Docker, upload the image, verify it against your Git commit, and swap the container. If health checks fail, it rolls back to the previous image automatically.

## Forms

[Shibumi Forms](/forms.md) works on any static site, Shibumi or not. Point a plain HTML form at one URL, review submissions in the browser, and export CSV with no client JavaScript. Use the hosted pre-alpha at <https://forms.shibumistack.dev> or self-host from <https://github.com/shibumistack/shibumi-forms>.

## Links

- [Documentation](/docs/index.md)
- [Roadmap](/building.md)
- [Brand assets](/brand.md)
- [Contributing](/CONTRIBUTING.md)
- [License](/LICENSE)
