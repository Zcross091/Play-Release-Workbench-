<p align="center">
  <img src="docs/assets/banner.jpg" alt="PlayRelease Workbench banner showing a config-as-code mobile release pipeline flowing into a staged rollout dial" width="100%" />
</p>

<h1 align="center">PlayRelease Workbench</h1>

<p align="center">
  <strong>Config-as-code validation, pre-push diffs, local folder scanning, and GitHub Actions setup for Google Play Store releases.</strong>
</p>

<p align="center">
  <a href="#demo">Demo</a> ·
  <a href="#features">Features</a> ·
  <a href="#fastlane-supply-comparison">vs. fastlane supply</a> ·
  <a href="#local-folder--github-sync">Local Folder &amp; GitHub</a> ·
  <a href="#github-actions-template">GitHub Actions</a> ·
  <a href="CONTRIBUTING.md">Contributing</a> ·
  <a href="SECURITY.md">Security</a> ·
  <a href="LICENSE">License (Attribution Required)</a>
</p>

---

## Why PlayRelease?

`fastlane supply` already uploads builds, listings, and screenshots to Google Play. PlayRelease exists for teams that want:

- **Validation first, zero wasted CI minutes:** Every listing length, BCP-47 locale, and image dimension check runs locally *before* the Flutter build or any Play API call.
- **Built for Flutter and GitHub Actions:** Node 20+ and clean YAML workflows from day one—no Ruby/Bundler setup required.
- **A diff before every push:** See exact title, description, release note, and image-set changes before anything mutates Play Console.
- **Loud release-note limits:** Generate release notes from conventional git commits (`feat:`, `fix:`, `perf:`) and fail loudly on overflow instead of silently truncating text.
- **Fastlane-compatible folders:** Supports both `store/listings/` and `metadata/android/` with zero file moves.

> **Verify limits before production:** All Play Store text limits, image sizes, and aspect ratios live in a single file (`src/lib/limits.ts`). Cross-check every number against Google's current Play Console help pages and the `androidpublisher` v3 API reference before shipping a public release.

---

## Demo

<p align="center">
  <img src="docs/assets/validate-demo.gif" alt="Animated terminal demo showing playrelease validate catching a 501-character release note and 2.22:1 screenshot before passing and running diff" width="90%" />
</p>

---

## Visual Overview

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/assets/workflow-preview.jpg" alt="Isometric illustration of local validation gate, side-by-side diff, and stepped rollout track" width="100%" />
      <p align="center"><sub>Validation gate &rarr; pre-push diff &rarr; staged rollout tracks</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/assets/store-assets.jpg" alt="Grid of mobile store listing frames, app icon, feature graphic, and phone screenshots" width="100%" />
      <p align="center"><sub>Exact Play Store enum checks for icons, feature graphics &amp; screenshots</sub></p>
    </td>
  </tr>
</table>

---

## Features

- **Folder &amp; GitHub Sync:** Pick a local project folder directly in your browser (using the File System Access API with automatic `<input webkitdirectory>` fallback) to read `playrelease.yaml`, `store/listings/`, `store/images/`, or fastlane `metadata/android/` and validate real pixel dimensions locally. Or sign in with GitHub OAuth to select an existing repo, import metadata, and commit configs/workflows in one atomic commit.
- **Pre-Push Listing &amp; Image Validator:** Live tabular counters for `title` (30), `short_description` (80), `full_description` (4000), and `release_notes` (500), BCP-47 locale alias mapping (e.g., `en_GB` &rarr; `en-GB`), default-language enforcement, exact image dimensions (`512×512` icon, `1024×500` feature graphic), and safe `--replace` delete-only-after-validation semantics.
- **Config Builder &amp; Release Notes Generator:** Live `playrelease.yaml` editor with schema validation, download/copy actions, conventional commit filtering, and first-release fallback handling when no previous git tag exists.
- **Rollouts &amp; Track Simulator:** Four-track status view (including closed tracks), `versionCode` conflict checker across all tracks, promotion simulator, and rollout state machine (`completed`, `draft`, `inProgress`, `halted`).
- **Command Runner &amp; Issue Backlog:** Interactive `--dry-run` / `--json` CLI output simulator, secret-redaction check, 403 troubleshooting guide, and a filterable 20-item platform quirks backlog.

---

## Honest Comparison with `fastlane supply`

| Area | `playrelease` | `fastlane supply` |
| --- | --- | --- |
| Primary runtime | TypeScript on Node 20+ (`npx playrelease`) | Ruby + Bundler + Gemfile |
| Validation timing | Runs locally before Flutter build or API calls | Many limit/asset errors surface during upload |
| Pre-push diff | Built-in diff for text, notes, and image sets | Not built in by default |
| Git-history release notes | Built-in filter with loud char-limit failure | Manual or separate plugin required |
| Folder layout | Compatible with fastlane `metadata/android` | Native `metadata/android` structure |
| Ecosystem maturity | New tool focused strictly on Google Play | Mature, covers iOS + Android + dozens of plugins |

---

## Local Folder &amp; GitHub OAuth Setup

1. **Install dependencies and run locally:**

   ```bash
   npm install --legacy-peer-deps
   npm run dev
   ```

2. **Run unit tests (no Google account or secrets required):**

   ```bash
   npx --yes tsx --test src/lib/playrelease.test.ts
   ```

3. **Enable live GitHub sign-in (optional):**
   Create a GitHub OAuth App at <https://github.com/settings/developers>, add your callback URL (`<APP_URL>/auth/callback`), and set these environment variables (or configure them in your host's Secrets manager):

   ```env
   GITHUB_CLIENT_ID=""
   GITHUB_CLIENT_SECRET=""
   ```

   Sign-in sessions stay active in the browser via a secure `HttpOnly; Secure; SameSite=None` cookie—raw GitHub access tokens remain strictly on the server and are never stored in `localStorage`.

---

## GitHub Actions Template

Keep **validation before the Flutter build** so bad listings fail fast, and put **production promotion** in a separate manually triggered workflow gated by GitHub Environments required reviewers:

```yaml
name: Release to Play (Internal)

on:
  push:
    tags: ['v*']

jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0 # Needed for git-history release notes
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - name: Validate store metadata
        run: npx playrelease validate
      - uses: subosito/flutter-action@v2
        with:
          channel: stable
      - run: flutter build appbundle --release
      - name: Upload to internal track
        env:
          PLAY_SERVICE_ACCOUNT_JSON: ${{ secrets.PLAY_SERVICE_ACCOUNT_JSON }}
        run: |
          npx playrelease upload \
            --aab build/app/outputs/bundle/release/app-release.aab \
            --track internal \
            --dry-run=false
```

---

## Documentation

- [CONTRIBUTING.md](CONTRIBUTING.md) — How to run tests with zero secrets and contribute to the backlog
- [SECURITY.md](SECURITY.md) — Credential boundaries, minimum permissions, and private reporting
- [LICENSE](LICENSE) — Attribution-Required Software License (forks and derivatives **must credit the original author**)

---

## Credits &amp; Attribution

Created and maintained by **[Zcross091](https://github.com/Zcross091)**.
If you fork, redistribute, or build on this project, please keep the copyright notice and attribution link as required by the [LICENSE](LICENSE).
