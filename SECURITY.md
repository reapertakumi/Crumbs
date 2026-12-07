# Security

## Supported versions

Only the latest release (and the `:latest` image) gets security fixes.
Update with `docker compose pull && docker compose up -d`.

## Reporting a problem

Please **don't open a public issue** for a security problem.

Report it privately on GitHub instead:
**[Security → Report a vulnerability](https://github.com/reapertakumi/Crumbs/security/advisories/new)**.

Include what you found, how to reproduce it, and the Crumbs version
(the image tag or release you run). You'll get an answer within a week.
Once a fix is released, you're credited in the changelog unless you'd rather not be.

## What Crumbs already does

- The database is encrypted at rest with Adiantum (the whole file, including the write-ahead log; key from `CRUMBS_DB_KEY` or typed in the browser).
- Passwords are salted and hashed with PBKDF2-SHA256 (600,000 rounds).
- Logins and sign-ups are rate limited per IP.
- After the first admin account is created, sign-ups are closed until an admin opens them.
- A strict Content Security Policy, `X-Frame-Options: DENY` and same-origin checks on every change.
- HTTPS on port 9443 by default, with an optional HTTP → HTTPS redirect.

## Out of scope

- Attacks that need the database key, an admin account or access to the server itself.
- The self-signed certificate warning (use your own certificate, see [docs/https.md](docs/https.md)).
