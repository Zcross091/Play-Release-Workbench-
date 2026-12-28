import type { ImageAsset, ListingContent } from './types';

export interface FieldDiff {
  locale: string;
  field: 'title' | 'short_description' | 'full_description' | 'release_notes';
  before: string;
  after: string;
  changed: boolean;
  charDelta: number;
}

export interface ImageDiffEntry {
  locale: string;
  imageType: string;
  filename: string;
  action: 'add' | 'replace' | 'keep' | 'delete';
  detail: string;
}

export function computeListingDiffs(
  localListings: ListingContent[],
  remoteListings: Record<string, ListingContent>
): FieldDiff[] {
  const diffs: FieldDiff[] = [];
  const fields: Array<{ key: keyof Omit<ListingContent, 'locale'>; label: FieldDiff['field'] }> = [
    { key: 'title', label: 'title' },
    { key: 'shortDescription', label: 'short_description' },
    { key: 'fullDescription', label: 'full_description' },
    { key: 'releaseNotes', label: 'release_notes' },
  ];

  for (const local of localListings) {
    const remote = remoteListings[local.locale] ?? {
      locale: local.locale,
      title: '',
      shortDescription: '',
      fullDescription: '',
      releaseNotes: '',
    };

    for (const f of fields) {
      const before = remote[f.key];
      const after = local[f.key];
      diffs.push({
        locale: local.locale,
        field: f.label,
        before,
        after,
        changed: before !== after,
        charDelta: after.length - before.length,
      });
    }
  }

  return diffs;
}

export function computeImageReplacePlan(
  assets: ImageAsset[],
  replaceMode: boolean,
  allImagesValid: boolean
): {
  canExecuteDelete: boolean;
  steps: string[];
  entries: ImageDiffEntry[];
} {
  const entries: ImageDiffEntry[] = assets.map((asset) => {
    if (!asset.remoteHash) {
      return {
        locale: asset.locale,
        imageType: asset.imageType,
        filename: asset.filename,
        action: 'add',
        detail: `${asset.width}×${asset.height} px · new upload`,
      };
    }
    if (asset.remoteHash !== asset.localHash) {
      return {
        locale: asset.locale,
        imageType: asset.imageType,
        filename: asset.filename,
        action: replaceMode ? 'replace' : 'add',
        detail: replaceMode
          ? `Hash changed · deletes remote set before uploading ${asset.filename}`
          : `Hash changed · without --replace, API appends alongside existing image`,
      };
    }
    return {
      locale: asset.locale,
      imageType: asset.imageType,
      filename: asset.filename,
      action: 'keep',
      detail: 'Matches Play Console asset',
    };
  });

  const canExecuteDelete = replaceMode && allImagesValid;

  const steps: string[] = [
    '1. Run local dimension, aspect-ratio, and file-size validation for all locales.',
    allImagesValid
      ? '2. Validation passed — safe to open Play API edit.'
      : '2. BLOCKED — validation failed; zero API deletes or uploads will execute.',
  ];

  if (replaceMode) {
    steps.push(
      allImagesValid
        ? '3. Delete existing images per modified (locale, imageType) set.'
        : '3. Skipped remote delete because validation failed.'
    );
  }
  steps.push(
    allImagesValid
      ? '4. Upload validated assets in filename sort order and commit edit.'
      : '4. Skipped upload and abandoned edit.'
  );

  return { canExecuteDelete, steps, entries };
}

export function redactSecrets(input: string): string {
  return input
    .replace(/"private_key"\s*:\s*"[^"]*"/gi, '"private_key": "[REDACTED]"')
    .replace(/-----BEGIN [A-Z ]+PRIVATE KEY-----[\s\S]*?-----END [A-Z ]+PRIVATE KEY-----/g, '[REDACTED_PRIVATE_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED_TOKEN]')
    .replace(/"access_token"\s*:\s*"[^"]*"/gi, '"access_token": "[REDACTED]"')
    .replace(/"client_email"\s*:\s*"([^"]+)"/gi, '"client_email": "[REDACTED_SERVICE_ACCOUNT]"');
}
