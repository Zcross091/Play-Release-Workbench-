# Contributing to PlayRelease Workbench

Thank you for helping improve PlayRelease! Every pull request can be validated locally **without** a Google Play account, service account JSON, or GitHub OAuth credentials.

## Local Setup

```bash
npm install --legacy-peer-deps
npm run dev
```

The app starts on `http://localhost:3000` with Express serving both the frontend and OAuth proxy endpoints.

## Running Tests (No Secrets Required)

Pure validation, locale mapping, git-note generation, diff planning, secret redaction, and local folder/fastlane parsing live in `src/lib/` with zero network calls:

```bash
npx --yes tsx --test src/lib/playrelease.test.ts
npm run lint
npm run build
```

All PR checks must pass with zero secrets configured.

## Repository Layout

- `src/lib/` — Pure TypeScript logic (limits, validators, release notes, diff engine, folder parser, generators, seed data) and `node:test` unit tests
- `src/components/` — Modular React UI screens (Overview, Folder & GitHub, Validate & Diff, Config & Notes, Rollouts & Tracks, Command Runner, GitHub Actions, Backlog & Launch)
- `server/` & `server.ts` — Express server handling GitHub OAuth popup exchange and authenticated repository import/push proxy routes
- `docs/assets/` — README banner, workflow illustrations, and animated validation demo GIF

## Good First Issues

Check the **Backlog & Launch** screen inside the app for 20 Play Store platform quirks. Items marked **Good first issue** are scoped to be completed with unit tests or recorded fixtures alone.

When submitting a fix or feature for a platform quirk:

1. Include a unit test or minimal reproduction fixture in `src/lib/playrelease.test.ts`.
2. Keep Play Console constants in `src/lib/limits.ts` with a source link when updating limits.
3. Never commit service account keys, OAuth secrets, or un-scrubbed API responses.
4. Keep attribution intact in forks and derivatives per [LICENSE](LICENSE).
