# Static template

![The scaffolded static site: plain files served from public/](/docs/templates/static.png)

Plain HTML, CSS, and assets in `public/`, served in production by BusyBox `httpd` on `scratch` with no JavaScript runtime.

```sh
bun create shibumi@latest my-site --template static
```

## What you get

- `public/` with `index.html`, `style.css`, and `404.html`
- A local preview server (`bun dev`)
- `scripts/ship.ts` (`bun ship:setup` generates the container files)

There is no build step, TypeScript check, or app test suite in this template.

## Preview and deploy

```sh
cd my-site
bun dev
```

Preview runs on port 9001. Edit `public/index.html` and `public/style.css`, or add nested pages like `public/guide/index.html`. Unknown URLs serve `404.html`.

Commit your files and run `bun ship:setup`. It is pre-configured for `public/` with normal 404 handling (not SPA fallback) and generates `Dockerfile`, `compose.yaml`, and `.dockerignore`. Interactive setup offers to commit them; non-interactive runs pause so you can commit, push, and rerun setup.

Run `bun ship` to deploy, and `bun ship --rollback` to restore the previous image.

## Already using Astro, Eleventy, or Vite?

You do not need this template. Run [`bun create shibumi .`](/docs/cli) inside your existing project and Ship will deploy its build folder directly.
