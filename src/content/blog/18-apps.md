---
title: 18 apps on one small server
date: 2026-12-06
excerpt: One €7/month Hetzner VPS is running 18 healthy apps on 1.4 GiB of RAM. What is on it, what broke since August, and what changed in Shibumi.
image: /blog/18-apps.jpg
---

# 18 apps on one small server

I checked `alpha`, my Hetzner VPS for my *creative endeavours*, this evening before sitting down to write this.

`shis list` printed 18 apps. All 18 came back `healthy (HTTP 200)`. The box costs €7 a month: 2 vCPUs, 4 GiB of RAM, and a 40 GB disk. It has been up for 119 days, disk is at 48%, and RAM usage is at 1.4 GiB (`shis` is the [shibumi-server](https://server.shibumistack.dev/) CLI running there).

Four months ago, when I wrote [Two questions and a plan](/blog/two-questions-and-a-plan), I was mostly building Shibumi for Shibumi itself. Since August, it is what I actually reach for when I want a blank folder on a domain.

![Isometric diagram of a Shibumi container running Bun, SQLite, Hono, and Zod on a VPS](/blog/18-apps.jpg)

## What is actually running on `alpha`

Four of the 18 are Shibumi's own sites: this site, the server docs, forms, and an e2e test target. Four more are template test apps, to make sure things work.

The other ten are real projects I built or moved over between August and this week:

- Full-stack apps with SQLite databases, Drizzle migrations, and backups.
- Static sites and Three.js experiments packaged into 4 MB BusyBox containers.
- My personal blog ([mauriciowolff.com](https://mauriciowolff.com)), running on Bun and Hono.
- Production and staging for [mcpvault.org](https://mcpvault.org) sharing the same box. BTW, this used to be a huge Astro site.
- Public tools like [vibetoolbox.dev](https://vibetoolbox.dev), side projects with a [landing page](https://vibelab.mauriciowolff.com) and web app side by side, and talks like [Boiling the ocean](https://boiling.mauriciowolff.com).

I compared the old MCPVault site with its Shibumi replacement on the same Mac:

| Local measurement | Astro | Shibumi |
| --- | --- | --- |
| Development checkout, dependencies included | 528 MiB | About 64 MiB |
| `node_modules`, dev dependencies included | 516 MiB | 62 MiB |
| Public assets | 1.3 MiB | 1.4 MiB |
| Type-check and build | 7.7 seconds | No separate build step |

That is about eight times less local disk space, mostly from removing build tooling. Shibumi renders pages on request and bundles browser JavaScript in memory. These figures exclude package caches and container base images. I reconstructed the old Astro site from Git history; its website dependencies had no committed lockfile, so this is a fresh measurement rather than an exact historical snapshot.

I have deployed them 489 times (probably more, since `alpha` only keeps the last 50 logs per app).

My domains are on Cloudflare with a wildcard `*` DNS record pointing to the server. When I register a new subdomain, I don't need to go there: Caddy picks up the route and provisions the TLS certificate over ACME. Because a full-stack app with SQLite, migrations, and backups takes the same setup as a static page, I stopped avoiding backends for small ideas.

## `bun ship` or webhooks, pick per app

In August, I pulled GitHub webhooks out of the default setup path and made `bun ship` the standard way to deploy. Running 18 apps confirmed that default, and also showed where webhooks still make more sense.

Sixteen of the 18 apps on `alpha` use `bun ship`. Fifteen build the container image on my machine, push it over SSH, and swap the container on the server; one triggers a server-side build. I run it when I want, watch the build and swap in my terminal, and never wait on a CI runner.

My personal blog is the exception. For writing, I do not want to think about containers: I edit a Markdown file, commit, push to `main`, and close the laptop. It runs on `github-push` webhooks (`bun ship:webhook`), and over the last four days it ran a bunch of times, all green. The tradeoff is it builds a container on a small VPS, so it spikes for a few seconds, but I think that's fine.

Switching between ship/webhook takes one command per project. Apps I actively hack on use `bun ship`; content sites I push to from anywhere use webhooks.

## What changed in Shibumi since August

Putting real apps on `alpha` surfaced bugs I had not hit in local tests. Several fixes were made in `create-shibumi`, `shibumi-server`, and `bun:ship` between late August and `v52`:

### Deploys only recreate the app service

If a `compose.yaml` defines more than one container (like a worker or redis cache next to the app), deploying used to restart **all** of them. shibumi-server (shis) now leaves the other containers alone and only recreates the `app` container.

### Every template gets tested against a real server

A dedicated e2e (end-to-end) target on `alpha` installs, builds, runs, and deploys every generated template against a real host instead of relying only on mocked unit tests.

### Ship v52 fixed daily paper cuts

Running `bun ship` on a dirty tree used to fail and make you commit manually; now it walks you through committing in place. 

Local preview ports default to `9001` ([it's over nine thousand!!!](https://youtu.be/SiMHTK15Pik?si=73WTLTCiTX_3bG1O)) and fall back to the next free port if another project already took it. 

Existing static sites you bring in with `bun create shibumi .` (like an Astro or Vite site) now get a proper `httpd.conf` so custom `404.html` pages work.

And `shis logs --runtime --follow --tail` lets me tail live app logs without looking up Podman container names.

### Kiri for local builds, `bun check` for types

Switching macOS container builds from [Colima](https://github.com/abiosoft/colima) to [Kiri](https://runkiri.com) sped up `bun ship`, and moving typechecking to `bun check` dropped another dependency from every repo.

## Where it stands

One €7 VPS is holding full-stack apps with SQLite databases, static sites, a blog, staging environments, and weekend experiments, with more than 2 GiB of RAM still free. I still expect to break a few more things as more apps pile onto `alpha`, which is fine. That is how the last four months of fixes happened.

And of course, real software always have improvement opportunities. The important thing is to keep the simplicity, quiet and understated craft alive.
