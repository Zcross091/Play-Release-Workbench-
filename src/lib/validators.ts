import {
  IMAGE_SPECS,
  LOCALE_ALIAS_MAP,
  SUPPORTED_PLAY_LOCALES,
  TEXT_LIMITS,
  type ImageType,
} from './limits';
import type {
  ImageAsset,
  ListingContent,
  PlayReleaseConfig,
  ReleaseStatus,
  TrackRelease,
  ValidationIssue,
} from './types';

export interface LocaleResolution {
  raw: string;
  resolved: string | null;
  status: 'exact' | 'mapped' | 'unsupported';
  message?: string;
}

const SUPPORTED_SET = new Set<string>(SUPPORTED_PLAY_LOCALES);

export function resolveLocale(folderName: string): LocaleResolution {
  const trimmed = folderName.trim();
  if (!trimmed) {
    return {
      raw: folderName,
      resolved: null,
      status: 'unsupported',
      message: 'Locale folder name is empty.',
    };
  }

  if (SUPPORTED_SET.has(trimmed)) {
    return { raw: trimmed, resolved: trimmed, status: 'exact' };
  }

  const normalizedKey = trimmed.toLowerCase().replace(/-/g, '_');
  const hyphenKey = trimmed.toLowerCase();
  const mapped = LOCALE_ALIAS_MAP[normalizedKey] ?? LOCALE_ALIAS_MAP[hyphenKey];

  if (mapped && SUPPORTED_SET.has(mapped)) {
    return {
      raw: trimmed,
      resolved: mapped,
      status: 'mapped',
      message: `Mapped folder '${trimmed}' to Play BCP-47 locale '${mapped}'.`,
    };
  }

  const caseInsensitiveMatch = SUPPORTED_PLAY_LOCALES.find(
    (code) => code.toLowerCase() === hyphenKey.replace(/_/g, '-')
  );

  if (caseInsensitiveMatch) {
    return {
      raw: trimmed,
      resolved: caseInsensitiveMatch,
      status: 'mapped',
      message: `Normalized folder '${trimmed}' to '${caseInsensitiveMatch}'.`,
    };
  }

  return {
    raw: trimmed,
    resolved: null,
    status: 'unsupported',
    message: `Unsupported Play locale '${trimmed}'. Use a valid BCP-47 code such as en-US, pt-BR, or zh-CN.`,
  };
}

export function validateListing(
  listing: ListingContent,
  maxNotesLength: number = TEXT_LIMITS.releaseNotes
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const localeCheck = resolveLocale(listing.locale);

  if (localeCheck.status === 'unsupported') {
    issues.push({
      id: `locale-unsupported-${listing.locale}`,
      scope: 'locale',
      target: listing.locale || '(empty)',
      field: 'locale',
      severity: 'error',
      message: localeCheck.message ?? `Unsupported locale '${listing.locale}'.`,
    });
  } else if (localeCheck.status === 'mapped') {
    issues.push({
      id: `locale-mapped-${listing.locale}`,
      scope: 'locale',
      target: listing.locale,
      field: 'locale',
      severity: 'warning',
      message: localeCheck.message ?? `Mapped '${listing.locale}' to '${localeCheck.resolved}'.`,
    });
  }

  const checks: Array<{
    field: keyof Omit<ListingContent, 'locale'>;
    label: string;
    limit: number;
    required: boolean;
  }> = [
    { field: 'title', label: 'title', limit: TEXT_LIMITS.title, required: true },
    {
      field: 'shortDescription',
      label: 'short_description',
      limit: TEXT_LIMITS.shortDescription,
      required: true,
    },
    {
      field: 'fullDescription',
      label: 'full_description',
      limit: TEXT_LIMITS.fullDescription,
      required: true,
    },
    {
      field: 'releaseNotes',
      label: 'release_notes',
      limit: maxNotesLength,
      required: false,
    },
  ];

  for (const check of checks) {
    const value = listing[check.field];
    const len = value.length;

    if (check.required && value.trim().length === 0) {
      issues.push({
        id: `listing-empty-${listing.locale}-${check.field}`,
        scope: 'listing',
        target: listing.locale,
        field: check.label,
        severity: 'error',
        message: `${check.label} is required for '${listing.locale}'.`,
        actual: len,
        limit: check.limit,
      });
    } else if (len > check.limit) {
      issues.push({
        id: `listing-overflow-${listing.locale}-${check.field}`,
        scope: 'listing',
        target: listing.locale,
        field: check.label,
        severity: 'error',
        message: `${check.label} exceeds the ${check.limit}-character Play limit (${len}/${check.limit}). Silent truncation is disabled.`,
        actual: len,
        limit: check.limit,
      });
    }
  }

  return issues;
}

export function validateAllListings(
  listings: ListingContent[],
  defaultLanguage: string,
  maxNotesLength: number = TEXT_LIMITS.releaseNotes
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const resolvedLocales = new Set<string>();

  for (const listing of listings) {
    issues.push(...validateListing(listing, maxNotesLength));
    const res = resolveLocale(listing.locale);
    if (res.resolved) {
      if (resolvedLocales.has(res.resolved)) {
        issues.push({
          id: `locale-dup-${listing.locale}`,
          scope: 'locale',
          target: listing.locale,
          field: 'locale',
          severity: 'error',
          message: `Duplicate listing resolves to '${res.resolved}'. Rename or merge the folder.`,
        });
      }
      resolvedLocales.add(res.resolved);
    }
  }

  if (!resolvedLocales.has(defaultLanguage)) {
    issues.push({
      id: `default-lang-missing-${defaultLanguage}`,
      scope: 'locale',
      target: defaultLanguage,
      field: 'default_language',
      severity: 'error',
      message: `Missing required default language '${defaultLanguage}' in store listings.`,
    });
  }

  return issues;
}

export function validateImageAsset(asset: ImageAsset): ValidationIssue[] {
  const spec = IMAGE_SPECS[asset.imageType as ImageType];
  if (!spec) {
    return [
      {
        id: `img-type-${asset.id}`,
        scope: 'image',
        target: `${asset.locale}/${asset.imageType}/${asset.filename}`,
        field: 'imageType',
        severity: 'error',
        message: `Unknown Play imageType '${asset.imageType}'.`,
      },
    ];
  }

  const issues: ValidationIssue[] = [];
  const target = `${asset.locale}/${asset.imageType}/${asset.filename}`;
  const bytes = asset.sizeKb * 1024;

  if (asset.width <= 0 || asset.height <= 0) {
    issues.push({
      id: `img-dim-zero-${asset.id}`,
      scope: 'image',
      target,
      field: 'dimensions',
      severity: 'error',
      message: `Image dimensions must be positive integers (got ${asset.width}×${asset.height}).`,
    });
    return issues;
  }

  if (spec.exactWidth !== undefined && spec.exactHeight !== undefined) {
    if (asset.width !== spec.exactWidth || asset.height !== spec.exactHeight) {
      issues.push({
        id: `img-exact-${asset.id}`,
        scope: 'image',
        target,
        field: 'dimensions',
        severity: 'error',
        message: `${spec.label} must be exactly ${spec.exactWidth}×${spec.exactHeight} px (got ${asset.width}×${asset.height} px).`,
        actual: `${asset.width}×${asset.height}`,
        limit: `${spec.exactWidth}×${spec.exactHeight}`,
      });
    }
  } else {
    const minDim = Math.min(asset.width, asset.height);
    const maxDim = Math.max(asset.width, asset.height);
    const ratio = maxDim / minDim;

    if (spec.minSide !== undefined && minDim < spec.minSide) {
      issues.push({
        id: `img-min-${asset.id}`,
        scope: 'image',
        target,
        field: 'dimensions',
        severity: 'error',
        message: `${spec.label} shortest side is ${minDim} px; minimum is ${spec.minSide} px.`,
        actual: minDim,
        limit: spec.minSide,
      });
    }

    if (spec.maxSide !== undefined && maxDim > spec.maxSide) {
      issues.push({
        id: `img-max-${asset.id}`,
        scope: 'image',
        target,
        field: 'dimensions',
        severity: 'error',
        message: `${spec.label} longest side is ${maxDim} px; maximum is ${spec.maxSide} px.`,
        actual: maxDim,
        limit: spec.maxSide,
      });
    }

    if (spec.maxAspectRatio !== undefined && ratio > spec.maxAspectRatio) {
      issues.push({
        id: `img-ratio-${asset.id}`,
        scope: 'image',
        target,
        field: 'aspectRatio',
        severity: 'error',
        message: `${spec.label} aspect ratio is ${ratio.toFixed(2)}:1; maximum allowed is ${spec.maxAspectRatio}:1.`,
        actual: `${ratio.toFixed(2)}:1`,
        limit: `${spec.maxAspectRatio}:1`,
      });
    }
  }

  if (bytes > spec.maxBytes) {
    const maxMb = (spec.maxBytes / (1024 * 1024)).toFixed(1);
    const actualMb = (bytes / (1024 * 1024)).toFixed(2);
    issues.push({
      id: `img-size-${asset.id}`,
      scope: 'image',
      target,
      field: 'fileSize',
      severity: 'error',
      message: `${spec.label} is ${actualMb} MB; maximum file size is ${maxMb} MB.`,
      actual: `${actualMb} MB`,
      limit: `${maxMb} MB`,
    });
  }

  return issues;
}

export function validateConfig(config: PlayReleaseConfig): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const pkgPattern = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/;

  if (!pkgPattern.test(config.app.packageName.trim())) {
    issues.push({
      id: 'cfg-package-name',
      scope: 'config',
      target: 'app.package_name',
      field: 'package_name',
      severity: 'error',
      message: `Invalid Android package name '${config.app.packageName}'. Expected reverse-DNS format like com.example.app.`,
    });
  }

  const defaultLocale = resolveLocale(config.app.defaultLanguage);
  if (defaultLocale.status !== 'exact') {
    issues.push({
      id: 'cfg-default-lang',
      scope: 'config',
      target: 'app.default_language',
      field: 'default_language',
      severity: defaultLocale.status === 'unsupported' ? 'error' : 'warning',
      message:
        defaultLocale.message ??
        `Default language '${config.app.defaultLanguage}' is not an exact Play BCP-47 locale.`,
    });
  }

  if (!/^[A-Z0-9_]+$/.test(config.auth.serviceAccountEnv.trim())) {
    issues.push({
      id: 'cfg-auth-env',
      scope: 'config',
      target: 'auth.service_account_env',
      field: 'service_account_env',
      severity: 'error',
      message: `Environment variable name '${config.auth.serviceAccountEnv}' must contain only uppercase letters, digits, and underscores.`,
    });
  }

  if (!config.release.track.trim()) {
    issues.push({
      id: 'cfg-track',
      scope: 'config',
      target: 'release.track',
      field: 'track',
      severity: 'error',
      message: 'release.track is required (internal, alpha, beta, production, or a closed track name).',
    });
  }

  if (config.release.status === 'inProgress') {
    const f = config.release.userFraction;
    if (f === null || Number.isNaN(f) || f <= 0 || f >= 1) {
      issues.push({
        id: 'cfg-fraction-required',
        scope: 'config',
        target: 'release.user_fraction',
        field: 'user_fraction',
        severity: 'error',
        message: 'user_fraction is required and must be strictly between 0 and 1 (e.g. 0.1) when status is inProgress.',
      });
    }
  } else if (config.release.userFraction !== null) {
    issues.push({
      id: 'cfg-fraction-ignored',
      scope: 'config',
      target: 'release.user_fraction',
      field: 'user_fraction',
      severity: 'warning',
      message: `user_fraction only applies when status is inProgress; it is ignored for '${config.release.status}'.`,
    });
  }

  if (
    config.release.notes.maxLength <= 0 ||
    config.release.notes.maxLength > TEXT_LIMITS.releaseNotes
  ) {
    issues.push({
      id: 'cfg-notes-max',
      scope: 'config',
      target: 'release.notes.max_length',
      field: 'max_length',
      severity: config.release.notes.maxLength <= 0 ? 'error' : 'warning',
      message:
        config.release.notes.maxLength <= 0
          ? 'notes.max_length must be greater than 0.'
          : `notes.max_length (${config.release.notes.maxLength}) exceeds Play's drafted ${TEXT_LIMITS.releaseNotes}-character ceiling.`,
    });
  }

  return issues;
}

export interface RolloutTransitionResult {
  valid: boolean;
  reason: string;
  nextStatus?: ReleaseStatus;
  nextFraction?: number | null;
}

export function validateRolloutTransition(
  currentStatus: ReleaseStatus,
  action: 'set-fraction' | 'halt' | 'resume' | 'complete',
  fraction?: number | null
): RolloutTransitionResult {
  if (action === 'set-fraction') {
    if (fraction === undefined || fraction === null || Number.isNaN(fraction)) {
      return { valid: false, reason: 'Provide a user fraction between 0 and 1 (exclusive).' };
    }
    if (fraction <= 0 || fraction >= 1) {
      return {
        valid: false,
        reason: `Fraction ${fraction} is out of bounds. Use a value strictly between 0 and 1, or complete the rollout to reach 100%.`,
      };
    }
    if (currentStatus === 'completed') {
      return {
        valid: false,
        reason: 'Cannot change userFraction on a completed release. Promote a new versionCode first.',
      };
    }
    if (currentStatus === 'draft') {
      return {
        valid: false,
        reason: 'Draft releases are not live. Start a staged rollout via promote before adjusting userFraction.',
      };
    }
    return {
      valid: true,
      reason: `Updates staged rollout to ${Math.round(fraction * 100)}% of users (status remains inProgress).`,
      nextStatus: 'inProgress',
      nextFraction: Number(fraction.toFixed(4)),
    };
  }

  if (action === 'halt') {
    if (currentStatus !== 'inProgress') {
      return {
        valid: false,
        reason: `Only an inProgress staged rollout can be halted (current status: ${currentStatus}).`,
      };
    }
    return {
      valid: true,
      reason: 'Halts delivery to new users while keeping users who already received the update on this version.',
      nextStatus: 'halted',
      nextFraction: fraction ?? null,
    };
  }

  if (action === 'resume') {
    if (currentStatus !== 'halted') {
      return {
        valid: false,
        reason: `Only a halted rollout can be resumed (current status: ${currentStatus}).`,
      };
    }
    const nextFrac = fraction && fraction > 0 && fraction < 1 ? fraction : 0.1;
    return {
      valid: true,
      reason: `Resumes delivery at ${Math.round(nextFrac * 100)}%.`,
      nextStatus: 'inProgress',
      nextFraction: nextFrac,
    };
  }

  if (currentStatus === 'completed') {
    return { valid: false, reason: 'Release is already completed at 100%.' };
  }
  return {
    valid: true,
    reason: 'Completes the rollout to 100% of users on this track.',
    nextStatus: 'completed',
    nextFraction: null,
  };
}

export function checkVersionCodeConflict(
  candidateVersionCode: number,
  tracks: TrackRelease[]
): { conflict: boolean; highestCode: number; conflictingTrack?: string; message: string } {
  const highest = tracks.reduce((max, t) => Math.max(max, t.versionCode), 0);
  const matching = tracks.find((t) => t.versionCode === candidateVersionCode);

  if (matching) {
    return {
      conflict: true,
      highestCode: highest,
      conflictingTrack: matching.track,
      message: `Version code ${candidateVersionCode} is already used on track '${matching.track}'. Highest across all tracks is ${highest}; bump to ${highest + 1} or higher.`,
    };
  }

  if (candidateVersionCode < highest) {
    return {
      conflict: true,
      highestCode: highest,
      message: `Version code ${candidateVersionCode} is lower than the highest existing code (${highest}). Upload will be rejected; use ${highest + 1}+.`,
    };
  }

  return {
    conflict: false,
    highestCode: highest,
    message: `Version code ${candidateVersionCode} is available (highest existing code across ${tracks.length} tracks is ${highest}).`,
  };
}
