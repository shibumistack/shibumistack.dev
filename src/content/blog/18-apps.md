---
title: Eighteen apps on one small server
date: 2026-12-06
excerpt: Four months after the prompt purge, one €7/month server is running 18 healthy apps on 1.4 GiB of RAM. Here is what changed in Shibumi and why it became my default way to start anything.
image: /blog/18-apps.jpg
---

# Eighteen apps on one small server

I checked `alpha`, my Hetzner VPS for creative endeavours, this evening before sitting down to write this.

`shis list` printed 18 apps. Every single one came back `healthy (HTTP 200)`. The box costs €7 a month: 2 vCPUs, 3.7 GiB of RAM, and a 38 GB disk. It has been up for 119 days, disk is at 48%, and RAM usage is sitting at 1.4 GiB.

Four months ago, when I wrote [Two questions and a plan](/blog/two-questions-and-a-plan), Shibumi was mostly something I was building for Shibumi. Since August, it quietly turned into the fastest way I have to go from a blank folder to a real app on a domain.

![Isometric diagram of a Shibumi container running Bun, SQLite, Hono, and Zod on a VPS](/blog/18-apps.jpg)

## What is actually running on `alpha`

Four of the 18 are Shibumi's own sites: this site, the server docs, forms, and an end-to-end test target. Four more are template test apps from August.

The other ten are a mix of real projects I built or moved over between August and this week:

- Full-stack apps with SQLite databases, Drizzle migrations, and backups.
- Static sites and Three.js experiments packaged into 4 MB BusyBox containers.
- My personal blog ([mauriciowolff.com](https://mauriciowolff.com)), running on Bun and Hono.
- Production and staging for [mcpvault.org](https://mcpvault.org) sharing the same box.
- Public tools like [vibetoolbox.dev](https://vibetoolbox.dev), side projects with a landing page and web app side by side, and an interactive talk deck.

The retained history logs on `alpha` cap at 50 deployments per app, and six of them have already hit that ceiling. Across the 18 apps, there are 489 logged deploys in that window alone.

> None of those projects needed a platform discussion. I ran `bun create shibumi`, wrote the app, and put it on a domain.

My domains sit on Cloudflare with a wildcard `*` DNS record pointing to the server. When I register a new subdomain, I do not even have to open a DNS dashboard: Caddy picks up the route and provisions the TLS certificate automatically over ACME.

That is the part I did not expect to feel so strongly. When starting a full-stack app with SQLite, migrations, backups, and a live URL takes the same effort as spinning up a throwaway static page, you stop overthinking whether an idea "deserves" a backend. You just build the thing.

## `bun ship` or webhooks, pick per app

In August, I pulled GitHub webhooks out of the default setup path and made `bun ship` the standard way to deploy. Living with 18 apps proved that was the right call, and also showed me where webhooks still win.

Sixteen of the 18 apps on `alpha` use `bun ship`. Fifteen of them build the container image on my machine, push it over SSH, and swap the container on the server. One triggers a server-side build. It is more practical and gives you more control: you decide when to ship, you watch the build and swap happen right in your terminal, and you never wait on a CI runner or wonder if a hook fired. When I am iterating on a layout or an interactive page, `bun ship` feels like hitting save.

Then there is my personal blog.

For a blog, I do not want to think about containers. I want to edit a Markdown file, commit, push to `main`, and walk away. So it runs on `github-push` webhooks (`bun ship:webhook`). Over the last four days, it ran 50 deployments in a row. Fifty succeeded.

Having both modes on the same server, switched with one command per project, turned out to be the sweet spot. Apps I actively hack on use `bun ship`. Content sites I push to from anywhere use webhooks.

## What changed in Shibumi since August

Running real apps on your own stack is a reliable way to find every rough edge you convinced yourself nobody would hit. A handful of fixes landed across `create-shibumi`, `shibumi-server`, and Ship between late August and yesterday's v52 release:

**The blog template moved to Bun and Hono.** Markdown posts, RSS, sitemap, SEO metadata, and `llms.txt` now run on the same stack as everything else, with almost no build overhead. Moving my own blog onto the same shape was the real test.

**Deploys only recreate the app service.** In September, I noticed `podman-compose` was bouncing neighboring services on every deploy. `shibumi-server` now brings the stack up with `--no-recreate` first, then force-recreates only the app container with `--no-deps`.

**Every template gets tested against a real server.** A dedicated end-to-end target on `alpha` exists for one reason: proving that every generated template installs, builds, runs, and deploys cleanly on a real host, not just in a mocked unit test.

**Ship v52 fixed the daily paper cuts.** Running `bun ship` on a dirty tree used to just stop and scold you. Now it can walk you through committing right there. Local preview ports default to `9001` and automatically fall back if another project already grabbed it. Adopted static sites get a proper `httpd.conf`. And `shis logs --runtime --follow --tail` finally lets me tail live app logs without remembering Podman container names.

**Faster local builds with Kiri, one fewer dependency with `bun check`.** Switching local container builds on macOS to Kiri made `bun ship` noticeably faster than my old Colima setup. And moving typechecking to `bun check` cut one more dependency out of the repos. Fewer moving parts, faster loop.

## Where it stands

Four months ago I was counting prompts to get setup out of the way. Today I mostly forget Shibumi is there until I look at `shis list` and realize one small VPS is quietly holding full-stack apps with databases, static sites, a blog, staging environments, and weekend experiments with 2.4 GiB of RAM to spare.

I still expect to break a few more things as more apps pile onto `alpha`. For now, though, if I have an idea on a Friday night, I already know how it is getting online.
