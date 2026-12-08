# Shibumi Forms

Shibumi Forms is a standalone form backend for any static site, whether built with Shibumi or not. You can use the hosted pre-alpha at <https://forms.shibumistack.dev> or self-host the Bun, Hono, and SQLite app from <https://github.com/shibumistack/shibumi-forms>.

## Connect a page

To collect submissions from a static HTML page:

1. Register your site URL and email at <https://forms.shibumistack.dev> (or your self-hosted instance).
2. Confirm the email login link and copy the form endpoint URL.
3. Point your HTML `<form>` at that endpoint:

```html
<form action="https://forms.shibumistack.dev/f/your-id" method="post">
  <label>
    Email
    <input type="email" name="email" required>
  </label>
  <button type="submit">Notify me</button>
</form>
```

Every named input becomes a submission field. Plain HTML form posts need no JavaScript. The endpoint also accepts multipart text fields and JSON from approved origins.

## Review and manage submissions

To review entries, sign in with an email link. From the dashboard you can:

- Read submissions and add private notes
- Export entries as CSV
- Pause collection on a form
- Delete individual submissions, a form, or your entire account

## Security and data handling

- Submitted values are rendered as plain text and never written to logs.
- CSV exports escape spreadsheet formulas.
- Login tokens are hashed, and state-changing actions require CSRF tokens.
- On `forms.shibumistack.dev`, your account email, form settings, submissions, and notes live in a single SQLite database on a persistent volume. Deleted records are removed from the live database immediately and expire from encrypted backups within 30 days.

## Self-hosting and scope

Self-hosting stores the same data in `/data/shibumi-forms.sqlite` (WAL mode) inside an unprivileged Bun container. The repository includes Compose files, tracked migrations, backup and restore scripts, and `/healthz` and `/readyz` endpoints.

Pre-alpha supports contact forms, waitlists, and surveys. File uploads, teams, webhooks, analytics, and a visual form builder are not included.

## Links

- Hosted: <https://forms.shibumistack.dev>
- Source: <https://github.com/shibumistack/shibumi-forms>
