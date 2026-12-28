import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveLocale,
  validateAllListings,
  validateListing,
  validateImageAsset,
  validateConfig,
  validateRolloutTransition,
  checkVersionCodeConflict,
} from './validators';
import { generateReleaseNotes, parseCommits } from './notes';
import { computeImageReplacePlan, computeListingDiffs, redactSecrets } from './diff';
import { DEFAULT_CONFIG, INITIAL_IMAGES, INITIAL_TRACKS, SAMPLE_GIT_LOG } from './data';

test('resolveLocale maps common variants and flags unsupported locales', () => {
  assert.deepEqual(resolveLocale('en-US'), { raw: 'en-US', resolved: 'en-US', status: 'exact' });
  const mapped = resolveLocale('en_GB');
  assert.equal(mapped.status, 'mapped');
  assert.equal(mapped.resolved, 'en-GB');
  const zhMapped = resolveLocale('zh-Hans');
  assert.equal(zhMapped.resolved, 'zh-CN');
  const invalid = resolveLocale('xx-YY');
  assert.equal(invalid.status, 'unsupported');
  assert.equal(invalid.resolved, null);
});

test('validateListing rejects 501-character release notes loudly without truncation', () => {
  const issues = validateListing({
    locale: 'en-US',
    title: 'HabitFlow',
    shortDescription: 'Simple habit tracker',
    fullDescription: 'Full description here.',
    releaseNotes: 'a'.repeat(501),
  });
  const overflow = issues.find((i) => i.field === 'release_notes');
  assert.ok(overflow, 'expected release_notes overflow error');
  assert.equal(overflow.severity, 'error');
  assert.equal(overflow.actual, 501);
  assert.equal(overflow.limit, 500);
});

test('validateAllListings errors when default language is missing', () => {
  const issues = validateAllListings(
    [
      {
        locale: 'pt-BR',
        title: 'App',
        shortDescription: 'Short',
        fullDescription: 'Full',
        releaseNotes: 'Notes',
      },
    ],
    'en-US'
  );
  const missing = issues.find((i) => i.field === 'default_language');
  assert.ok(missing);
  assert.equal(missing.severity, 'error');
  assert.match(missing.message, /en-US/);
});

test('validateImageAsset checks exact icon, feature graphic, and screenshot aspect ratios', () => {
  const badIcon = validateImageAsset({
    id: 'i1',
    locale: 'en-US',
    imageType: 'icon',
    filename: 'icon.png',
    width: 256,
    height: 256,
    sizeKb: 100,
    localHash: 'x',
  });
  assert.equal(badIcon.length, 1);
  assert.match(badIcon[0].message, /512×512/);

  const badFeature = validateImageAsset({
    id: 'f1',
    locale: 'en-US',
    imageType: 'featureGraphic',
    filename: 'feature.png',
    width: 1024,
    height: 512,
    sizeKb: 200,
    localHash: 'y',
  });
  assert.equal(badFeature.length, 1);
  assert.match(badFeature[0].message, /1024×500/);

  const badRatio = validateImageAsset({
    id: 'p1',
    locale: 'en-US',
    imageType: 'phoneScreenshots',
    filename: 'tall.png',
    width: 1080,
    height: 2800,
    sizeKb: 300,
    localHash: 'z',
  });
  assert.ok(badRatio.some((i) => i.field === 'aspectRatio'));
});

test('validateConfig requires userFraction strictly between 0 and 1 for inProgress', () => {
  const bad = validateConfig({
    ...DEFAULT_CONFIG,
    release: {
      ...DEFAULT_CONFIG.release,
      status: 'inProgress',
      userFraction: 1,
    },
  });
  assert.ok(bad.some((i) => i.field === 'user_fraction' && i.severity === 'error'));

  const ok = validateConfig({
    ...DEFAULT_CONFIG,
    release: {
      ...DEFAULT_CONFIG.release,
      status: 'inProgress',
      userFraction: 0.1,
    },
  });
  assert.equal(ok.filter((i) => i.severity === 'error').length, 0);
});

test('validateRolloutTransition enforces valid state changes', () => {
  assert.equal(validateRolloutTransition('completed', 'set-fraction', 0.2).valid, false);
  assert.equal(validateRolloutTransition('inProgress', 'set-fraction', 0).valid, false);
  assert.equal(validateRolloutTransition('inProgress', 'set-fraction', 0.5).valid, true);
  assert.equal(validateRolloutTransition('inProgress', 'halt', 0.5).nextStatus, 'halted');
  assert.equal(validateRolloutTransition('draft', 'halt').valid, false);
  assert.equal(validateRolloutTransition('halted', 'resume', 0.2).nextStatus, 'inProgress');
});

test('checkVersionCodeConflict names conflicting track', () => {
  const conflict = checkVersionCodeConflict(141, INITIAL_TRACKS);
  assert.equal(conflict.conflict, true);
  assert.equal(conflict.conflictingTrack, 'closed-qa');
  assert.match(conflict.message, /closed-qa/);

  const ok = checkVersionCodeConflict(143, INITIAL_TRACKS);
  assert.equal(ok.conflict, false);
});

test('parseCommits and generateReleaseNotes filter commit types and handle no-tag fallback', () => {
  const parsed = parseCommits(SAMPLE_GIT_LOG);
  assert.equal(parsed.length, 8);

  const notes = generateReleaseNotes(SAMPLE_GIT_LOG, {
    allowedTypes: ['feat', 'fix'],
    hasPreviousTag: true,
    maxLength: 500,
  });
  assert.equal(notes.includedCommits.length, 3);
  assert.equal(notes.overflow, false);
  assert.equal(notes.usedFallback, false);

  const noTag = generateReleaseNotes(SAMPLE_GIT_LOG, {
    allowedTypes: ['feat', 'fix'],
    hasPreviousTag: false,
    maxLength: 500,
  });
  assert.equal(noTag.usedFallback, true);
  assert.ok(noTag.text.length > 0);
});

test('computeImageReplacePlan blocks deletes when image validation fails', () => {
  const blocked = computeImageReplacePlan(INITIAL_IMAGES, true, false);
  assert.equal(blocked.canExecuteDelete, false);
  assert.ok(blocked.steps.some((s) => s.includes('BLOCKED')));

  const allowed = computeImageReplacePlan(INITIAL_IMAGES, true, true);
  assert.equal(allowed.canExecuteDelete, true);
});

test('computeListingDiffs detects exact changes and redactSecrets scrubs tokens', () => {
  const diffs = computeListingDiffs(
    [
      {
        locale: 'en-US',
        title: 'New Title',
        shortDescription: 'Same',
        fullDescription: 'Same',
        releaseNotes: 'Same',
      },
    ],
    {
      'en-US': {
        locale: 'en-US',
        title: 'Old Title',
        shortDescription: 'Same',
        fullDescription: 'Same',
        releaseNotes: 'Same',
      },
    }
  );
  assert.equal(diffs.filter((d) => d.changed).length, 1);

  const redacted = redactSecrets(
    '{"client_email":"bot@proj.iam.gserviceaccount.com","private_key":"secret-key","access_token":"ya29.abc"} Authorization: Bearer ya29.xyz'
  );
  assert.doesNotMatch(redacted, /secret-key/);
  assert.doesNotMatch(redacted, /ya29\.abc/);
  assert.doesNotMatch(redacted, /ya29\.xyz/);
  assert.doesNotMatch(redacted, /bot@proj\.iam\.gserviceaccount\.com/);
});

test('parseImportedProject supports fastlane metadata/android, playrelease.yaml, and images', async () => {
  const { parseImportedProject, buildGitHubPushFiles } = await import('./localFolder');
  const parsed = parseImportedProject(
    [
      {
        path: 'my-app/playrelease.yaml',
        content: 'app:\n  package_name: com.demo.flutter\n  default_language: en-US\nrelease:\n  track: beta\n  status: inProgress\n  user_fraction: 0.2\n',
      },
      {
        path: 'my-app/metadata/android/en-US/title.txt',
        content: 'Demo App\n',
      },
      {
        path: 'my-app/metadata/android/en-US/short_description.txt',
        content: 'Short summary',
      },
      {
        path: 'my-app/metadata/android/en-US/changelogs/default.txt',
        content: '• Added offline sync',
      },
    ],
    [
      {
        path: 'my-app/metadata/android/en-US/images/icon.png',
        width: 512,
        height: 512,
        sizeKb: 120,
      },
    ]
  );

  assert.equal(parsed.layoutDetected, 'fastlane');
  assert.equal(parsed.configPatch.packageName, 'com.demo.flutter');
  assert.equal(parsed.configPatch.track, 'beta');
  assert.equal(parsed.configPatch.userFraction, 0.2);
  assert.equal(parsed.listings.length, 1);
  assert.equal(parsed.listings[0].title, 'Demo App');
  assert.equal(parsed.images.length, 1);
  assert.equal(parsed.images[0].imageType, 'icon');

  const pushFiles = buildGitHubPushFiles({
    config: DEFAULT_CONFIG,
    listings: parsed.listings,
    includeConfig: true,
    includeInternalWorkflow: true,
    includePromoteWorkflow: true,
    includeListings: true,
  });
  assert.ok(pushFiles.some((f) => f.path === 'playrelease.yaml'));
  assert.ok(pushFiles.some((f) => f.path === '.github/workflows/play-internal.yml'));
  assert.ok(pushFiles.some((f) => f.path === '.github/workflows/play-promote.yml'));
  assert.ok(pushFiles.some((f) => f.path === 'store/listings/en-US/title.txt'));
});

