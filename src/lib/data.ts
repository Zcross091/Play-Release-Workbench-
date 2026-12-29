import type {
  BacklogIssue,
  ChecklistItem,
  ImageAsset,
  ListingContent,
  MilestoneItem,
  PlayReleaseConfig,
  TrackRelease,
} from './types';

export const DEFAULT_CONFIG: PlayReleaseConfig = {
  app: {
    packageName: 'com.acme.habitflow',
    defaultLanguage: 'en-US',
  },
  auth: {
    serviceAccountEnv: 'PLAY_SERVICE_ACCOUNT_JSON',
  },
  release: {
    track: 'internal',
    status: 'completed',
    userFraction: null,
    notes: {
      source: 'git',
      sinceTag: 'v1.4.0',
      maxLength: 500,
      allowedTypes: ['feat', 'fix', 'perf'],
    },
  },
  store: {
    listingsDir: 'store/listings',
    imagesDir: 'store/images',
  },
};

export const EMPTY_CONFIG: PlayReleaseConfig = {
  app: {
    packageName: '',
    defaultLanguage: 'en-US',
  },
  auth: {
    serviceAccountEnv: 'PLAY_SERVICE_ACCOUNT_JSON',
  },
  release: {
    track: 'internal',
    status: 'completed',
    userFraction: null,
    notes: {
      source: 'git',
      sinceTag: '',
      maxLength: 500,
      allowedTypes: ['feat', 'fix', 'perf'],
    },
  },
  store: {
    listingsDir: 'store/listings',
    imagesDir: 'store/images',
  },
};

export const INITIAL_LOCAL_LISTINGS: ListingContent[] = [
  {
    locale: 'en-US',
    title: 'HabitFlow Daily Tracker',
    shortDescription: 'Build lasting habits with offline streaks, reminders, and calm analytics.',
    fullDescription:
      'HabitFlow helps you stay consistent without noisy streaks or pop-ups. Create daily or weekly routines, track completion times with one tap, and review clear weekly trends entirely on your device.\n\nHighlights:\n- Fast offline logging built for Flutter\n- Flexible schedules for weekdays, intervals, and weekly goals\n- Quiet local reminders with snooze support\n- Export your history anytime as CSV or JSON',
    releaseNotes:
      '• Added weekly heatmap view to compare consistency across routines\n• Fixed reminder scheduling after timezone changes\n• Improved cold-start load time by 18%',
  },
  {
    locale: 'pt-BR',
    title: 'HabitFlow Hábitos Diários',
    shortDescription: 'Crie rotinas consistentes com lembretes locais e acompanhamento offline.',
    fullDescription:
      'O HabitFlow ajuda você a manter consistência com uma interface limpa e sem distrações. Registre metas diárias ou semanais, acompanhe seu progresso com gráficos claros e mantenha seus dados no aparelho.',
    releaseNotes:
      '• Novo mapa de calor semanal para comparar hábitos\n• Correção nos lembretes após mudança de fuso horário',
  },
  {
    locale: 'en_GB',
    title: 'HabitFlow Habit Tracker',
    shortDescription: 'Track daily routines with quiet reminders and simple offline history.',
    fullDescription:
      'Stay on top of daily routines with fast offline logging, flexible weekday schedules, and clear weekly progress summaries designed for focus.',
    releaseNotes:
      '• Added weekly heatmap view\n• Fixed reminder scheduling after BST/GMT clock changes',
  },
];

export const INITIAL_REMOTE_LISTINGS: Record<string, ListingContent> = {
  'en-US': {
    locale: 'en-US',
    title: 'HabitFlow Habits',
    shortDescription: 'Build lasting habits with offline streaks and calm daily analytics.',
    fullDescription:
      'HabitFlow helps you stay consistent without noisy streaks or pop-ups. Create daily or weekly routines, track completion times with one tap, and review clear weekly trends entirely on your device.\n\nHighlights:\n- Fast offline logging\n- Flexible schedules for weekdays and intervals\n- Quiet local reminders',
    releaseNotes: '• Fixed backup import crash on Android 14\n• Updated dark mode contrast',
  },
  'pt-BR': {
    locale: 'pt-BR',
    title: 'HabitFlow Hábitos Diários',
    shortDescription: 'Crie rotinas consistentes com lembretes locais e acompanhamento offline.',
    fullDescription:
      'O HabitFlow ajuda você a manter consistência com uma interface limpa e sem distrações. Registre metas diárias ou semanais, acompanhe seu progresso com gráficos claros e mantenha seus dados no aparelho.',
    releaseNotes: '• Melhorias de estabilidade no Android 14',
  },
  en_GB: {
    locale: 'en_GB',
    title: 'HabitFlow Habit Tracker',
    shortDescription: 'Track daily routines with quiet reminders and simple offline history.',
    fullDescription:
      'Stay on top of daily routines with fast offline logging, flexible weekday schedules, and clear weekly progress summaries designed for focus.',
    releaseNotes: '• Stability updates and minor polish',
  },
};

export const INITIAL_IMAGES: ImageAsset[] = [
  {
    id: 'img-icon',
    locale: 'en-US',
    imageType: 'icon',
    filename: 'icon.png',
    width: 512,
    height: 512,
    sizeKb: 184,
    remoteHash: 'a1b2c3',
    localHash: 'a1b2c3',
  },
  {
    id: 'img-feature',
    locale: 'en-US',
    imageType: 'featureGraphic',
    filename: 'feature.png',
    width: 1024,
    height: 500,
    sizeKb: 642,
    remoteHash: 'd4e5f6',
    localHash: 'f9e8d7',
  },
  {
    id: 'img-phone-1',
    locale: 'en-US',
    imageType: 'phoneScreenshots',
    filename: '01_home.png',
    width: 1080,
    height: 2400,
    sizeKb: 510,
    remoteHash: '111aaa',
    localHash: '222bbb',
  },
  {
    id: 'img-phone-2',
    locale: 'en-US',
    imageType: 'phoneScreenshots',
    filename: '02_heatmap.png',
    width: 1080,
    height: 1920,
    sizeKb: 465,
    localHash: '333ccc',
  },
  {
    id: 'img-tablet-1',
    locale: 'en-US',
    imageType: 'tenInchScreenshots',
    filename: '01_tablet.png',
    width: 1600,
    height: 2560,
    sizeKb: 820,
    remoteHash: '444ddd',
    localHash: '444ddd',
  },
];

export const INITIAL_TRACKS: TrackRelease[] = [
  {
    track: 'internal',
    kind: 'system',
    versionCode: 142,
    versionName: '1.5.0',
    status: 'completed',
    userFraction: null,
    releaseNotesSummary: 'Weekly heatmap view, timezone reminder fix, faster startup',
    updatedAt: '2026-12-27 16:40 UTC',
    hasMappingFile: true,
    signingMatch: 'matched',
  },
  {
    track: 'closed-qa',
    kind: 'closed',
    versionCode: 141,
    versionName: '1.5.0-rc.2',
    status: 'completed',
    userFraction: null,
    releaseNotesSummary: 'QA verification candidate for heatmap scroll performance',
    updatedAt: '2026-12-25 11:15 UTC',
    hasMappingFile: true,
    signingMatch: 'matched',
  },
  {
    track: 'beta',
    kind: 'system',
    versionCode: 140,
    versionName: '1.4.2',
    status: 'inProgress',
    userFraction: 0.25,
    releaseNotesSummary: 'Backup import fix on Android 14 and dark theme polish',
    updatedAt: '2026-12-22 09:05 UTC',
    hasMappingFile: true,
    signingMatch: 'matched',
  },
  {
    track: 'production',
    kind: 'system',
    versionCode: 138,
    versionName: '1.4.0',
    status: 'completed',
    userFraction: null,
    releaseNotesSummary: 'Routine templates and CSV/JSON local export',
    updatedAt: '2026-12-10 14:20 UTC',
    hasMappingFile: false,
    signingMatch: 'unknown',
  },
];

export const SAMPLE_GIT_LOG = `8f3a1c2 feat(heatmap): add weekly consistency heatmap view
4b9d2e0 fix(reminders): reschedule alarms after timezone changes
7e1c4a8 perf(startup): defer chart cache hydration until first frame
2d5a9f1 chore(deps): bump flutter_lints to 5.0.0
9a0e3b4 docs(readme): document GitHub Environments reviewer setup
1c8f7d2 refactor(storage): extract CSV serializer into pure helper
5e2b6a9 fix(backup): avoid null crash when importing empty archive
3f4d8c1 ci(actions): run playrelease validate before flutter build`;

export const FASTLANE_COMPARISON = [
  {
    dimension: 'Primary runtime',
    playrelease: 'TypeScript on Node 20+ (npx playrelease)',
    fastlane: 'Ruby + Bundler + Gemfile',
  },
  {
    dimension: 'Validation timing',
    playrelease: 'Runs locally before Flutter build or API calls',
    fastlane: 'Many limit/asset errors surface during upload',
  },
  {
    dimension: 'Pre-push diff',
    playrelease: 'Built-in diff for text, notes, and image sets',
    fastlane: 'Not built in by default',
  },
  {
    dimension: 'Git-history release notes',
    playrelease: 'Built-in filter with loud char-limit failure',
    fastlane: 'Manual or separate plugin required',
  },
  {
    dimension: 'Folder layout',
    playrelease: 'Compatible with fastlane metadata/android',
    fastlane: 'Native metadata/android structure',
  },
  {
    dimension: 'Ecosystem maturity',
    playrelease: 'New CLI focused strictly on Google Play',
    fastlane: 'Mature, covers iOS + Android + dozens of plugins',
  },
];

export const MILESTONES: MilestoneItem[] = [
  {
    week: 'Week 1',
    phase: 'Foundation',
    output: 'Config schema, validate, init, unit tests',
    status: 'done',
  },
  {
    week: 'Week 2',
    phase: 'First upload',
    output: 'auth check, upload to internal track, fixture tests',
    status: 'in_progress',
  },
  {
    week: 'Week 3',
    phase: 'Listings & diff',
    output: 'listing push/pull, diff, README with fastlane comparison table',
    status: 'planned',
  },
  {
    week: 'Week 4',
    phase: 'Assets & CI',
    output: 'Images, notes generation, first GitHub Action',
    status: 'planned',
  },
  {
    week: 'Week 5',
    phase: 'v0.1.0 launch',
    output: 'Rollouts and promotion, status, first public release',
    status: 'planned',
  },
  {
    week: 'Week 6+',
    phase: 'Community',
    output: 'Good-first-issue wave from backlog, Discussions setup',
    status: 'planned',
  },
];

export const BACKLOG_ISSUES: BacklogIssue[] = [
  {
    id: 1,
    title: 'Edit lifecycle & stale edit cleanup',
    category: 'Edits & API lifecycle',
    description:
      'Every change happens inside an edit that must be committed. Detect and clean up expired or abandoned edits before starting.',
    acceptance: 'A test that interrupts mid-run and confirms the next run recovers.',
    goodFirstIssue: false,
  },
  {
    id: 2,
    title: 'Version code conflicts across tracks',
    category: 'Edits & API lifecycle',
    description:
      'Upload fails if the versionCode was already used on any track. Read the highest code across all tracks first and report conflicts clearly.',
    acceptance: 'A fixture where upload fails and the error message names the conflicting track.',
    goodFirstIssue: true,
  },
  {
    id: 3,
    title: 'Service account propagation delays (403)',
    category: 'Edits & API lifecycle',
    description:
      'Permissions granted in Play Console take time to propagate. Detect 403 variants and print actionable troubleshooting guidance.',
    acceptance: 'A documented troubleshooting message for each 403 variant.',
    goodFirstIssue: true,
  },
  {
    id: 4,
    title: 'Rate limits and exponential backoff retries',
    category: 'Edits & API lifecycle',
    description: 'Retry 429 and 5xx responses with bounded exponential backoff and jitter.',
    acceptance: 'A test with mocked responses that counts retry attempts.',
    goodFirstIssue: true,
  },
  {
    id: 5,
    title: 'Single constants file for listing character limits',
    category: 'Listings & text',
    description:
      'Keep title, short description, and full description limits in one constants file with source links for easy updates.',
    acceptance: 'A test that rejects an over-limit value before any API call.',
    goodFirstIssue: true,
  },
  {
    id: 6,
    title: 'Fail loudly on release notes limit overflow',
    category: 'Listings & text',
    description: 'Per-locale release notes have a tighter maximum. Never silently truncate text.',
    acceptance: 'A test with a 501-character note that fails validation.',
    goodFirstIssue: true,
  },
  {
    id: 7,
    title: 'BCP-47 locale mapping table',
    category: 'Listings & text',
    description:
      'Map common repo folder variants (e.g. en_GB, zh-Hans) to Play BCP-47 codes and flag unsupported folders.',
    acceptance: 'A mapping table with unit tests.',
    goodFirstIssue: true,
  },
  {
    id: 8,
    title: 'Missing default language check',
    category: 'Listings & text',
    description: 'Reject listings missing the configured default_language before any API call.',
    acceptance: 'A validation error that names the missing locale.',
    goodFirstIssue: true,
  },
  {
    id: 9,
    title: 'Exact Play imageType enum names',
    category: 'Images',
    description:
      'Enforce API enum names (phoneScreenshots, sevenInchScreenshots, tenInchScreenshots, featureGraphic, promoGraphic, icon).',
    acceptance: 'A table-driven test for each image type.',
    goodFirstIssue: true,
  },
  {
    id: 10,
    title: 'Screenshot dimensions and aspect ratio validation',
    category: 'Images',
    description: 'Check minimum/maximum pixel sizes and max aspect ratio against verified Play docs.',
    acceptance: 'A fixture PNG for each failure case.',
    goodFirstIssue: false,
  },
  {
    id: 11,
    title: 'Safe --replace image semantics',
    category: 'Images',
    description:
      'Replacing an image set deletes existing images first. Always show a diff and confirm validation passed before deleting.',
    acceptance: 'A test confirming delete happens only after validation passes.',
    goodFirstIssue: false,
  },
  {
    id: 12,
    title: 'Exact icon and feature graphic dimensions',
    category: 'Images',
    description: 'Enforce 512×512 icon and fixed 1024×500 feature graphic constraints.',
    acceptance: 'A validation test for each graphic type.',
    goodFirstIssue: true,
  },
  {
    id: 13,
    title: 'Optional screenshot padding/resizing tool',
    category: 'Images',
    description:
      'Future separate issue: pad or resize device screenshots to accepted Play sizes.',
    acceptance: 'Scoped RFC and CLI flag proposal.',
    goodFirstIssue: false,
  },
  {
    id: 14,
    title: 'Staged rollout fractions state machine',
    category: 'Releases & rollouts',
    description:
      'userFraction applies only when status is inProgress. Reject out-of-range values and explain what halt does.',
    acceptance: 'A state-machine test for each status change.',
    goodFirstIssue: true,
  },
  {
    id: 15,
    title: 'Promotion payload verification',
    category: 'Releases & rollouts',
    description: 'Confirm versionCode and per-locale release notes carry over cleanly when promoting tracks.',
    acceptance: 'A fixture-based test of the copied payload.',
    goodFirstIssue: false,
  },
  {
    id: 16,
    title: 'Multi-track status including closed tracks',
    category: 'Releases & rollouts',
    description: 'Display every system and closed-test track with versionCode and rollout fraction.',
    acceptance: 'A fixture with four tracks including a closed test track.',
    goodFirstIssue: true,
  },
  {
    id: 17,
    title: 'Deobfuscation mapping.txt and native debug symbols',
    category: 'Releases & rollouts',
    description: 'Attach R8 mapping.txt or native debug symbols to the matching versionCode.',
    acceptance: 'An upload attached to the correct versionCode.',
    goodFirstIssue: false,
  },
  {
    id: 18,
    title: 'Play App Signing upload key mismatch check',
    category: 'Releases & rollouts',
    description: 'Detect whether a build uses the upload key vs. app signing key and warn on mismatch.',
    acceptance: 'Documentation plus a validation warning message.',
    goodFirstIssue: false,
  },
  {
    id: 19,
    title: 'First release without previous git tag',
    category: 'Notes generation',
    description: 'Handle repositories with zero tags gracefully during notes generate.',
    acceptance: 'A repo with no tags produces a sensible fallback note.',
    goodFirstIssue: true,
  },
  {
    id: 20,
    title: 'Configurable conventional commit filtering',
    category: 'Notes generation',
    description: 'Include only user-facing commits (such as feat: and fix:) with configurable prefixes.',
    acceptance: 'A fixture repo with mixed commit types.',
    goodFirstIssue: true,
  },
];

export const CHECKLIST_ITEMS: ChecklistItem[] = [
  {
    id: 'sec-1',
    group: 'security',
    title: 'Document minimum Play Console permissions',
    detail: 'Grant only track release and store listing permissions needed for the CLI commands used.',
  },
  {
    id: 'sec-2',
    group: 'security',
    title: 'Redact credentials and response bodies in logs',
    detail: 'Never print service account JSON, access tokens, or full error response bodies. Add a regression test.',
  },
  {
    id: 'sec-3',
    group: 'security',
    title: 'Require GitHub Environments reviewers for production',
    detail: 'Keep production promotion in a separate workflow_dispatch job gated by human approval.',
  },
  {
    id: 'sec-4',
    group: 'security',
    title: 'Publish SECURITY.md with private reporting',
    detail: 'Provide a private vulnerability disclosure path for leaked-credential reports.',
  },
  {
    id: 'launch-1',
    group: 'launch',
    title: 'Verify every limit constant against live Play docs',
    detail: 'Cross-check text lengths, image sizes, and aspect ratios against androidpublisher v3 before v0.1.0.',
  },
  {
    id: 'launch-2',
    group: 'launch',
    title: 'Honest fastlane comparison table in README',
    detail: 'State where fastlane supply still wins (maturity, iOS + Android plugins) alongside playrelease strengths.',
  },
  {
    id: 'launch-3',
    group: 'launch',
    title: '60-second demo GIF showing validation catching an error',
    detail: 'Record playrelease validate rejecting an over-limit listing before starting a Flutter build.',
  },
  {
    id: 'launch-4',
    group: 'launch',
    title: 'CONTRIBUTING.md for secret-free local testing',
    detail: 'Explain how PRs run unit and fixture tests with zero Google Play credentials.',
  },
  {
    id: 'launch-5',
    group: 'launch',
    title: 'Seed good-first-issues with fixtures',
    detail: 'Attach minimal fixtures or reproductions to each backlog item before sharing on r/FlutterDev and r/androiddev.',
  },
];

export const FORBIDDEN_403_GUIDE = [
  {
    code: '403 · permission_denied',
    cause: 'Service account added to Play Console recently or missing app-level release permissions.',
    fix: 'Wait 15–60 minutes for permission propagation, or grant Release manager / Manage store presence under Users & permissions for this specific package.',
  },
  {
    code: '403 · api_not_enabled',
    cause: 'Google Play Android Developer API is disabled in the linked Google Cloud project.',
    fix: 'Enable androidpublisher.googleapis.com in the service account GCP project and re-run auth check.',
  },
  {
    code: '403 · app_not_found_or_unowned',
    cause: 'Package name does not exist yet or first APK/AAB has never been uploaded manually.',
    fix: 'Create the app in Play Console and upload the initial bundle manually once before automating with the API.',
  },
];
