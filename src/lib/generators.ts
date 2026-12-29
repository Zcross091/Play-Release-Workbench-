import type { FieldDiff } from './diff';
import type { ImageAsset, PlayReleaseConfig, TrackRelease, ValidationIssue } from './types';

export function generateYamlConfig(config: PlayReleaseConfig): string {
  const fractionLine =
    config.release.userFraction === null ? 'null' : String(config.release.userFraction);

  return `# playrelease.yaml
app:
  package_name: ${config.app.packageName}
  default_language: ${config.app.defaultLanguage}

auth:
  # Env var holding the service account JSON. Never commit the key file.
  service_account_env: ${config.auth.serviceAccountEnv}

release:
  track: ${config.release.track}
  status: ${config.release.status}
  user_fraction: ${fractionLine}
  notes:
    source: ${config.release.notes.source}
    since_tag: ${config.release.notes.sinceTag}
    max_length: ${config.release.notes.maxLength}
    include_types: [${config.release.notes.allowedTypes.join(', ')}]

store:
  listings_dir: ${config.store.listingsDir}
  images_dir: ${config.store.imagesDir}
  # Compatible with fastlane's metadata/android folder layout.
`;
}

export function generateInternalWorkflowYaml(
  config: PlayReleaseConfig,
  validateBeforeBuild: boolean
): string {
  const validateSteps = `      - uses: actions/setup-node@v4
        with:
          node-version: 20

      - name: Validate store metadata
        run: npx playrelease validate`;

  const flutterSteps = `      - uses: subosito/flutter-action@v2
        with:
          channel: stable

      - name: Build Android App Bundle
        run: flutter build appbundle --release`;

  const ordered = validateBeforeBuild
    ? `${validateSteps}\n\n${flutterSteps}`
    : `${flutterSteps}\n\n${validateSteps}`;

  return `name: Release to Play (Internal)

on:
  push:
    tags: ['v*']

jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0 # Required for git-history release notes

${ordered}

      - name: Upload to ${config.release.track} track
        env:
          ${config.auth.serviceAccountEnv}: \${{ secrets.${config.auth.serviceAccountEnv} }}
        run: |
          npx playrelease upload \\
            --aab build/app/outputs/bundle/release/app-release.aab \\
            --track ${config.release.track} \\
            --dry-run=false
`;
}

export function generatePromoteWorkflowYaml(config: PlayReleaseConfig): string {
  return `name: Promote to Production

on:
  workflow_dispatch:
    inputs:
      fraction:
        description: 'Staged rollout fraction (0.01 - 0.99)'
        required: true
        default: '0.1'

jobs:
  promote:
    runs-on: ubuntu-latest
    environment:
      name: play-production # Configure required reviewers in GitHub Environments
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 20

      - name: Check current tracks and diff
        env:
          ${config.auth.serviceAccountEnv}: \${{ secrets.${config.auth.serviceAccountEnv} }}
        run: npx playrelease status --json

      - name: Promote internal -> production
        env:
          ${config.auth.serviceAccountEnv}: \${{ secrets.${config.auth.serviceAccountEnv} }}
        run: |
          npx playrelease promote \\
            --from internal \\
            --to production \\
            --fraction \${{ inputs.fraction }} \\
            --dry-run=false
`;
}

export interface CliCommandDef {
  id: string;
  label: string;
  command: string;
  description: string;
  networkRequired: boolean;
}

export const CLI_COMMANDS: CliCommandDef[] = [
  {
    id: 'init',
    label: 'init',
    command: 'playrelease init',
    description: 'Scaffolds playrelease.yaml and fastlane-compatible store/ folders.',
    networkRequired: false,
  },
  {
    id: 'validate',
    label: 'validate',
    command: 'playrelease validate',
    description: 'Runs every local text, locale, image, and config check with zero network calls.',
    networkRequired: false,
  },
  {
    id: 'auth-check',
    label: 'auth check',
    command: 'playrelease auth check',
    description: 'Confirms the service account can reach the package and explains 403 variants.',
    networkRequired: true,
  },
  {
    id: 'diff',
    label: 'diff',
    command: 'playrelease diff',
    description: 'Shows listing and image changes compared to current Play Console state.',
    networkRequired: true,
  },
  {
    id: 'upload',
    label: 'upload',
    command: 'playrelease upload --aab build/app-release.aab --track internal',
    description: 'Checks highest versionCode across tracks, uploads .aab, and assigns track.',
    networkRequired: true,
  },
  {
    id: 'listing-push',
    label: 'listing push',
    command: 'playrelease listing push',
    description: 'Validates and pushes title, short description, and full description.',
    networkRequired: true,
  },
  {
    id: 'listing-pull',
    label: 'listing pull',
    command: 'playrelease listing pull',
    description: 'Pulls live Play Console listings into local fastlane-compatible folders.',
    networkRequired: true,
  },
  {
    id: 'images-push',
    label: 'images push',
    command: 'playrelease images push --replace',
    description: 'Validates dimensions first, shows replace diff, then deletes and uploads.',
    networkRequired: true,
  },
  {
    id: 'notes-generate',
    label: 'notes generate',
    command: 'playrelease notes generate --out store/listings',
    description: 'Builds per-locale release notes from conventional git commits.',
    networkRequired: false,
  },
  {
    id: 'promote',
    label: 'promote',
    command: 'playrelease promote --from internal --to production --fraction 0.1',
    description: 'Copies release versionCode and release notes to target track.',
    networkRequired: true,
  },
  {
    id: 'rollout-set',
    label: 'rollout set',
    command: 'playrelease rollout set --fraction 0.25',
    description: 'Updates staged rollout fraction for an inProgress track.',
    networkRequired: true,
  },
  {
    id: 'rollout-halt',
    label: 'rollout halt',
    command: 'playrelease rollout halt',
    description: 'Stops delivery to new users while keeping updated users on this version.',
    networkRequired: true,
  },
  {
    id: 'status',
    label: 'status',
    command: 'playrelease status',
    description: 'Prints every track (including closed tracks), versionCode, and rollout fraction.',
    networkRequired: true,
  },
];

export function simulateCliOutput(params: {
  commandId: string;
  dryRun: boolean;
  jsonMode: boolean;
  config: PlayReleaseConfig;
  issues: ValidationIssue[];
  diffs: FieldDiff[];
  images: ImageAsset[];
  tracks: TrackRelease[];
  generatedNotesText: string;
}): string {
  const { commandId, dryRun, jsonMode, config, issues, diffs, images, tracks, generatedNotesText } =
    params;
  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');
  const changedDiffs = diffs.filter((d) => d.changed);
  const highestCode = tracks.reduce((m, t) => Math.max(m, t.versionCode), 0);
  const pkgLabel = config.app.packageName.trim() || '(package not set)';

  const payload = {
    command: commandId,
    packageName: config.app.packageName || null,
    dryRun,
    ok: errors.length === 0 || ['status', 'init', 'listing-pull'].includes(commandId),
    errors: errors.length,
    warnings: warnings.length,
    details:
      commandId === 'validate'
        ? { issues }
        : commandId === 'diff'
          ? { changedFields: changedDiffs.length, diffs: changedDiffs }
          : commandId === 'status'
            ? { tracks }
            : commandId === 'images-push'
              ? { assetCount: images.length, deleteBeforeUploadAfterValidation: errors.length === 0 }
              : commandId === 'notes-generate'
                ? { length: generatedNotesText.length, maxLength: config.release.notes.maxLength, text: generatedNotesText }
                : commandId === 'upload'
                  ? {
                      track: config.release.track,
                      highestExistingVersionCode: tracks.length > 0 ? highestCode : null,
                      nextRecommendedCode: tracks.length > 0 ? highestCode + 1 : null,
                    }
                  : commandId === 'auth-check'
                    ? { envVar: config.auth.serviceAccountEnv, credentialsLogged: false, status: 'simulated_access_verified' }
                    : { note: dryRun ? 'No API mutations executed (--dry-run is default).' : 'Simulated live call completed.' },
  };

  if (jsonMode) {
    return JSON.stringify(payload, null, 2);
  }

  const modeTag = dryRun ? '[dry-run]' : '[live-sim]';
  switch (commandId) {
    case 'init':
      return `${modeTag} Would scaffold:\n  • playrelease.yaml\n  • ${config.store.listingsDir}/${config.app.defaultLanguage}/title.txt\n  • ${config.store.listingsDir}/${config.app.defaultLanguage}/short_description.txt\n  • ${config.store.listingsDir}/${config.app.defaultLanguage}/full_description.txt\n  • ${config.store.imagesDir}/${config.app.defaultLanguage}/phoneScreenshots/`;
    case 'validate':
      if (errors.length === 0 && warnings.length === 0) {
        return `${modeTag} PASS — ${pkgLabel}\n  0 errors, 0 warnings across config, listings, locales, and images.\n  Network calls made: 0`;
      }
      return [
        `${modeTag} ${errors.length > 0 ? 'FAIL' : 'PASS WITH WARNINGS'} — ${pkgLabel}`,
        `  ${errors.length} error(s), ${warnings.length} warning(s) · Network calls made: 0`,
        ...issues.slice(0, 8).map((i) => `  [${i.severity.toUpperCase()}] ${i.target} (${i.field}): ${i.message}`),
      ].join('\n');
    case 'auth-check':
      return `${modeTag} Reading service account from $${config.auth.serviceAccountEnv} (value redacted)\n  Package: ${pkgLabel}\n  Edit probe: OK (stale edit check ready)\n  Permissions: release track read/write, store listing read/write\n  Secret leak guard: private_key and access_token stripped from logs.`;
    case 'diff':
      if (changedDiffs.length === 0) {
        return `${modeTag} No listing changes pending. Add or import store metadata to preview diffs.`;
      }
      return [
        `${modeTag} ${changedDiffs.length} field change(s) pending push:`,
        ...changedDiffs.map(
          (d) => `  ~ ${d.locale} ${d.field} (${d.charDelta >= 0 ? '+' : ''}${d.charDelta} chars)`
        ),
        errors.length > 0 ? `\n  BLOCKED: Fix ${errors.length} validation error(s) before pushing.` : '\n  Run with --dry-run=false to apply.',
      ].join('\n');
    case 'upload':
      return tracks.length === 0
        ? `${modeTag} No tracks loaded yet. Add tracks in Rollouts & Tracks or run against the Play API.\n  Target track: ${config.release.track}\n  Status: ${config.release.status}${config.release.userFraction !== null ? ` (${Math.round(config.release.userFraction * 100)}%)` : ''}\n  ${errors.length > 0 ? `BLOCKED: ${errors.length} local validation error(s) must be fixed before upload.` : 'Ready to upload app-release.aab once a versionCode is selected.'}`
        : `${modeTag} Checking highest versionCode across ${tracks.length} tracks...\n  Highest existing versionCode: ${highestCode}\n  Next safe versionCode: ${highestCode + 1}\n  Target track: ${config.release.track}\n  Status: ${config.release.status}${config.release.userFraction !== null ? ` (${Math.round(config.release.userFraction * 100)}%)` : ''}\n  ${errors.length > 0 ? `BLOCKED: ${errors.length} local validation error(s) must be fixed before upload.` : 'Ready to upload app-release.aab and commit edit.'}`;
    case 'images-push':
      return `${modeTag} Images push plan (${images.length} local assets, --replace enabled):\n  Validation gate: ${errors.filter((e) => e.scope === 'image').length === 0 ? 'PASS' : 'BLOCKED'}\n  Order: validate -> diff -> delete modified sets -> upload -> commit`;
    case 'notes-generate':
      return generatedNotesText.trim()
        ? `${modeTag} Generated release notes (${generatedNotesText.length}/${config.release.notes.maxLength} chars):\n${generatedNotesText}`
        : `${modeTag} No release notes generated yet. Paste git log output in Config & Notes.`;
    case 'status':
      if (tracks.length === 0) {
        return `${modeTag} Track status for ${pkgLabel}:\n  No tracks loaded yet. Add your tracks in Rollouts & Tracks.`;
      }
      return [
        `${modeTag} Track status for ${pkgLabel}:`,
        ...tracks.map(
          (t) =>
            `  ${t.track.padEnd(14)} v${String(t.versionCode).padEnd(5)} ${t.status.padEnd(11)} ${t.userFraction !== null ? `${Math.round(t.userFraction * 100)}%` : '100%'}`
        ),
      ].join('\n');
    default:
      return `${modeTag} Prepared '${commandId}' for ${pkgLabel}.\n  Validation gate: ${errors.length === 0 ? 'PASS' : `${errors.length} error(s)`}\n  No API mutations were sent (default --dry-run).`;
  }
}
