# Security Policy

## Reporting a Vulnerability or Leaked Credential

Please **do not** open a public GitHub issue for security vulnerabilities, OAuth flaws, or leaked credentials.

Instead, report privately using **GitHub Private Vulnerability Reporting** (`Security` tab &rarr; `Report a vulnerability`) or contact the maintainer privately at **robinw091+playreleaseworkbench@gmail.com**.

We aim to acknowledge reports within 72 hours and coordinate a fix before public disclosure.

## Minimum Google Play Permissions

When connecting a service account for `playrelease` in CI/CD, grant only the minimum Play Console permissions required for your workflow:

- Release to testing tracks (internal / closed / open) for `upload` and `status`
- Manage store presence for `listing push/pull` and `images push/pull`
- Production release permission only inside a separate, protected GitHub Environment with required human reviewers

## Credential &amp; Session Boundaries

- **Never paste Play service account keys into a website.** Store `PLAY_SERVICE_ACCOUNT_JSON` solely in your repository's GitHub Secrets.
- **OAuth secrets stay strictly server-side.** `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` live only in server environment variables (`process.env`), never in client bundles or `VITE_*` variables.
- **No raw tokens in `localStorage`.** GitHub sign-in sessions are stored server-side and referenced via an `HttpOnly; Secure; SameSite=None` cookie. Only non-secret preferences (selected repo name, branch, and last local folder label) are saved in `localStorage`.
- **CSRF protection:** OAuth `state` is single-use and bound to a SHA-256-hashed `oauth_state_nonce` cookie. Cookie-authenticated `POST` routes enforce an exact `Origin` header match against `APP_URL`.
- **Path confinement:** GitHub import/push routes validate owner, repository, branch names, and relative file paths to reject traversal segments (`..`), absolute paths, and oversized payloads.
- **Log redaction:** `redactSecrets()` scrubs `private_key`, `access_token`, `client_email`, and `Bearer` headers before display. Never log full service account JSON or raw token responses.
