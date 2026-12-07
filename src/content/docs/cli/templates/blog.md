# Blog template

![The scaffolded blog: a post list with dates and summaries](/docs/templates/blog.png)

Markdown blog built with the same Bun + Hono renderer as `shibumistack.dev`. Posts live in `src/content/blog/`; builds output static HTML, RSS, sitemap, and `llms.txt` to `dist/`.

```sh
bun create shibumi@latest my-blog --template blog
```

## Included files

- Bun + Hono renderer (`src/app.ts`) for live development and static builds to `dist/`
- Markdown posts with YAML frontmatter (`title` max 60 chars, `description` 50–160 chars, `date`, optional `draft: true`)
- RSS feed (`/rss.xml`), sitemap (`/sitemap.xml`), OpenGraph/SEO tags, clean URLs, `llms.txt`, and `.md` alternates
- `scripts/ship.ts` and `agents.md` (`bun ship:setup` generates container files)

## Local development

```sh
cd my-blog
bun dev
```

Serves on `http://localhost:9001`. Set `draft: true` in frontmatter to keep a post out of public pages and feeds.

Before publishing, set `url` in `src/site.ts` to your production HTTPS domain; canonical links, OpenGraph URLs, RSS, sitemap, and `llms.txt` read from it.

Checks and production preview (stop `bun dev` first):

```sh
bun run check
bun run build
bun preview
```

`bun preview` serves `dist/` on port 9001.

## Deployment

Commit your files and run `bun ship:setup`. Setup is pre-configured to serve `dist/` as a static site and generates `Dockerfile`, `compose.yaml`, and `.dockerignore`. Interactive setup offers to commit them; non-interactive runs pause so you can commit, push, and rerun setup.

Run `bun ship` to deploy. Production serves static files, not the development Hono process.
