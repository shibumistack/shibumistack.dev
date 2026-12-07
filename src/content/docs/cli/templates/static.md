# Static template

![The scaffolded static site: plain files served from public/](/docs/templates/static.png)

Plain HTML, CSS, and static assets in `public/`, served in production by BusyBox `httpd` on `scratch` with no JavaScript runtime.

```sh
bun create shibumi@latest my-site --template static
```

## Included files

- `public/` with `index.html`, `style.css`, and `404.html`
- Local preview server (`bun dev`)
- `scripts/ship.ts` and `agents.md` (`bun ship:setup` generates container files)

There is no build step, TypeScript check, or app test suite in this template.

## Local development

```sh
cd my-site
bun dev
```

Serves `public/` on `http://localhost:9001`. Unknown URLs serve `404.html`.

## Deployment

Commit your files and run `bun ship:setup`. Setup is pre-configured for `public/` with normal 404 handling (not SPA fallback) and generates `Dockerfile`, `compose.yaml`, and `.dockerignore`. Interactive setup offers to commit them; non-interactive runs pause so you can commit, push, and rerun setup.

Run `bun ship` to deploy, and `bun ship --rollback` to restore the previous image.

## Existing static-site frameworks

If you already use Astro, Eleventy, Vite, or Next.js static export, run [`bun create shibumi .`](/docs/cli#add-deployment-to-an-existing-project) inside your repository instead of using this template.
