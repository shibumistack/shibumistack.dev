# Shibumi Forms

Shibumi Forms is a standalone form backend for any static site, built with Shibumi or not. Use the free hosted pre-alpha at <https://forms.shibumistack.dev> or self-host the Bun, Hono, and SQLite code from <https://github.com/bitbonsai/shibumi-forms>.

## Connect a page

Register your site URL and email, confirm the login link, and point your HTML form at the endpoint it gives you:

```html
<form action="https://forms.shibumistack.dev/f/your-id" method="post">
  <label>
    Email
    <input type="email" name="email" required>
  </label>
  <button type="submit">Notify me</button>
</form>
```

Any named input becomes a submission field. Plain HTML posts need no JavaScript. The endpoint also accepts multipart text fields and JSON from approved origins.

## Review submissions

Sign in with an email link to view submissions, add private notes, export CSV, pause collection, or delete entries.

Submitted values are rendered as plain text, CSV exports escape spreadsheet formulas, login tokens are hashed, mutations require CSRF tokens, and submitted values never appear in logs.

## Hosted data

On `forms.shibumistack.dev`, your account email, form settings, submissions, and notes live in a single SQLite database on a persistent volume. You can delete individual submissions, a form, or your entire account. Deleted records are removed from the live database right away and expire from encrypted backups within 30 days.

## Self-hosting

Self-hosting stores the same data in `/data/shibumi-forms.sqlite` (WAL mode) inside an unprivileged Bun container. The repo includes Compose files, tracked migrations, backup and restore scripts, and `/healthz` + `/readyz` endpoints.

Pre-alpha covers contact forms, waitlists, and surveys. File uploads, teams, webhooks, analytics, and a visual form builder are not included.

## Links

- Hosted: <https://forms.shibumistack.dev>
- Source: <https://github.com/bitbonsai/shibumi-forms>
