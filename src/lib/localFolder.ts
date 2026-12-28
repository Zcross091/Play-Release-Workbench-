import { IMAGE_SPECS, type ImageType } from './limits';
import {
  generateInternalWorkflowYaml,
  generatePromoteWorkflowYaml,
  generateYamlConfig,
} from './generators';
import type { ImageAsset, ListingContent, PlayReleaseConfig } from './types';

export interface ImportedTextFile {
  path: string;
  content: string;
}

export interface ImportedImageMeta {
  path: string;
  width: number;
  height: number;
  sizeKb: number;
}

export interface ParsedFolderResult {
  layoutDetected: 'playrelease' | 'fastlane' | 'direct-locale' | 'none';
  listings: ListingContent[];
  images: ImageAsset[];
  configPatch: Partial<{
    packageName: string;
    defaultLanguage: string;
    track: string;
    status: PlayReleaseConfig['release']['status'];
    userFraction: number | null;
    sinceTag: string;
    maxLength: number;
  }>;
  detectedFilesCount: number;
  warnings: string[];
}

const IMAGE_TYPE_SET = new Set<string>(Object.keys(IMAGE_SPECS));

function normalizePath(raw: string): string {
  return raw.replace(/\\/g, '/').replace(/^\/+/, '').trim();
}

function parseSimpleYamlConfig(content: string): ParsedFolderResult['configPatch'] {
  const patch: ParsedFolderResult['configPatch'] = {};
  const pkgMatch = content.match(/^\s*package_name:\s*["']?([^"'\r\n#]+)["']?/m);
  if (pkgMatch?.[1]) patch.packageName = pkgMatch[1].trim();

  const langMatch = content.match(/^\s*default_language:\s*["']?([^"'\r\n#]+)["']?/m);
  if (langMatch?.[1]) patch.defaultLanguage = langMatch[1].trim();

  const trackMatch = content.match(/^\s*track:\s*["']?([^"'\r\n#]+)["']?/m);
  if (trackMatch?.[1]) patch.track = trackMatch[1].trim();

  const statusMatch = content.match(/^\s*status:\s*["']?(completed|draft|inProgress)["']?/m);
  if (statusMatch?.[1]) {
    patch.status = statusMatch[1] as PlayReleaseConfig['release']['status'];
  }

  const fracMatch = content.match(/^\s*user_fraction:\s*([0-9.]+|null)/m);
  if (fracMatch?.[1]) {
    patch.userFraction = fracMatch[1] === 'null' ? null : Number.parseFloat(fracMatch[1]);
  }

  const sinceMatch = content.match(/^\s*since_tag:\s*["']?([^"'\r\n#]+)["']?/m);
  if (sinceMatch?.[1]) patch.sinceTag = sinceMatch[1].trim();

  const maxLenMatch = content.match(/^\s*max_length:\s*(\d+)/m);
  if (maxLenMatch?.[1]) {
    patch.maxLength = Number.parseInt(maxLenMatch[1], 10);
  }

  return patch;
}

function mapListingField(
  relPath: string
): 'title' | 'shortDescription' | 'fullDescription' | 'releaseNotes' | null {
  const lower = relPath.toLowerCase();
  if (lower === 'title.txt') return 'title';
  if (lower === 'short_description.txt') return 'shortDescription';
  if (lower === 'full_description.txt') return 'fullDescription';
  if (
    lower === 'release_notes.txt' ||
    lower === 'changelogs/default.txt' ||
    /^changelogs\/\d+\.txt$/.test(lower)
  ) {
    return 'releaseNotes';
  }
  return null;
}

function extractListingInfo(
  normPath: string
): { layout: 'playrelease' | 'fastlane' | 'direct-locale'; locale: string; fileRel: string } | null {
  const playMatch = normPath.match(/(?:^|\/)store\/listings\/([^/]+)\/(.+)$/i);
  if (playMatch) {
    return { layout: 'playrelease', locale: playMatch[1], fileRel: playMatch[2] };
  }

  const fastlaneMatch = normPath.match(/(?:^|\/)metadata\/android\/([^/]+)\/(.+)$/i);
  if (fastlaneMatch) {
    return { layout: 'fastlane', locale: fastlaneMatch[1], fileRel: fastlaneMatch[2] };
  }

  const directMatch = normPath.match(/^([^/]+)\/((?:changelogs\/)?[^/]+\.txt)$/i);
  if (directMatch && mapListingField(directMatch[2])) {
    return { layout: 'direct-locale', locale: directMatch[1], fileRel: directMatch[2] };
  }

  const nestedDirect = normPath.match(/^[^/]+\/([^/]+)\/((?:changelogs\/)?[^/]+\.txt)$/i);
  if (nestedDirect && mapListingField(nestedDirect[2])) {
    return { layout: 'direct-locale', locale: nestedDirect[1], fileRel: nestedDirect[2] };
  }

  return null;
}

function extractImageInfo(
  normPath: string
): { locale: string; imageType: ImageType; filename: string } | null {
  const playMatch = normPath.match(/(?:^|\/)store\/images\/([^/]+)\/([^/]+)\/([^/]+)$/i);
  if (playMatch && IMAGE_TYPE_SET.has(playMatch[2])) {
    return {
      locale: playMatch[1],
      imageType: playMatch[2] as ImageType,
      filename: playMatch[3],
    };
  }

  const fastlaneMatch = normPath.match(/(?:^|\/)metadata\/android\/([^/]+)\/images\/([^/]+)\/([^/]+)$/i);
  if (fastlaneMatch && IMAGE_TYPE_SET.has(fastlaneMatch[2])) {
    return {
      locale: fastlaneMatch[1],
      imageType: fastlaneMatch[2] as ImageType,
      filename: fastlaneMatch[3],
    };
  }

  const fastlaneSingleMatch = normPath.match(/(?:^|\/)metadata\/android\/([^/]+)\/images\/(icon|featureGraphic|promoGraphic)\.(png|jpe?g|webp)$/i);
  if (fastlaneSingleMatch && IMAGE_TYPE_SET.has(fastlaneSingleMatch[2])) {
    return {
      locale: fastlaneSingleMatch[1],
      imageType: fastlaneSingleMatch[2] as ImageType,
      filename: `${fastlaneSingleMatch[2]}.${fastlaneSingleMatch[3]}`,
    };
  }

  return null;
}

export function parseImportedProject(
  textFiles: ImportedTextFile[],
  imageFiles: ImportedImageMeta[] = []
): ParsedFolderResult {
  const listingsByLocale = new Map<string, ListingContent>();
  const images: ImageAsset[] = [];
  const warnings: string[] = [];
  let configPatch: ParsedFolderResult['configPatch'] = {};
  let layoutDetected: ParsedFolderResult['layoutDetected'] = 'none';
  let detectedFilesCount = 0;

  for (const file of textFiles) {
    const norm = normalizePath(file.path);

    if (/(?:^|\/)playrelease\.ya?ml$/i.test(norm)) {
      configPatch = { ...configPatch, ...parseSimpleYamlConfig(file.content) };
      detectedFilesCount += 1;
      if (layoutDetected === 'none') layoutDetected = 'playrelease';
      continue;
    }

    if (!norm.toLowerCase().endsWith('.txt')) continue;

    const info = extractListingInfo(norm);
    if (!info) continue;
    const field = mapListingField(info.fileRel);
    if (!field) continue;

    if (layoutDetected === 'none' || info.layout === 'playrelease' || info.layout === 'fastlane') {
      layoutDetected = info.layout;
    }

    const existing = listingsByLocale.get(info.locale) ?? {
      locale: info.locale,
      title: '',
      shortDescription: '',
      fullDescription: '',
      releaseNotes: '',
    };
    existing[field] = file.content.replace(/\r\n/g, '\n').trimEnd();
    listingsByLocale.set(info.locale, existing);
    detectedFilesCount += 1;
  }

  for (let i = 0; i < imageFiles.length; i += 1) {
    const img = imageFiles[i];
    const norm = normalizePath(img.path);
    const info = extractImageInfo(norm);
    if (!info) {
      warnings.push(`Skipped unrecognized image path '${norm}'.`);
      continue;
    }
    images.push({
      id: `imported-${i}-${info.filename}`,
      locale: info.locale,
      imageType: info.imageType,
      filename: info.filename,
      width: img.width,
      height: img.height,
      sizeKb: img.sizeKb,
      localHash: `${info.filename}-${img.width}x${img.height}-${img.sizeKb}`,
    });
    detectedFilesCount += 1;
  }

  if (listingsByLocale.size === 0 && images.length === 0 && Object.keys(configPatch).length === 0) {
    warnings.push(
      'No playrelease.yaml, store/listings/, or fastlane metadata/android/ files were recognized in the selected source.'
    );
  }

  return {
    layoutDetected,
    listings: Array.from(listingsByLocale.values()),
    images,
    configPatch,
    detectedFilesCount,
    warnings,
  };
}

export function buildGitHubPushFiles(params: {
  config: PlayReleaseConfig;
  listings: ListingContent[];
  includeConfig: boolean;
  includeInternalWorkflow: boolean;
  includePromoteWorkflow: boolean;
  includeListings: boolean;
  validateBeforeBuild?: boolean;
}): Array<{ path: string; content: string }> {
  const files: Array<{ path: string; content: string }> = [];
  const {
    config,
    listings,
    includeConfig,
    includeInternalWorkflow,
    includePromoteWorkflow,
    includeListings,
    validateBeforeBuild = true,
  } = params;

  if (includeConfig) {
    files.push({
      path: 'playrelease.yaml',
      content: generateYamlConfig(config),
    });
  }

  if (includeInternalWorkflow) {
    files.push({
      path: '.github/workflows/play-internal.yml',
      content: generateInternalWorkflowYaml(config, validateBeforeBuild),
    });
  }

  if (includePromoteWorkflow) {
    files.push({
      path: '.github/workflows/play-promote.yml',
      content: generatePromoteWorkflowYaml(config),
    });
  }

  if (includeListings) {
    const dir = config.store.listingsDir.replace(/^\/+|\/+$/g, '') || 'store/listings';
    for (const listing of listings) {
      files.push({
        path: `${dir}/${listing.locale}/title.txt`,
        content: listing.title,
      });
      files.push({
        path: `${dir}/${listing.locale}/short_description.txt`,
        content: listing.shortDescription,
      });
      files.push({
        path: `${dir}/${listing.locale}/full_description.txt`,
        content: listing.fullDescription,
      });
      if (listing.releaseNotes.trim().length > 0) {
        files.push({
          path: `${dir}/${listing.locale}/changelogs/default.txt`,
          content: listing.releaseNotes,
        });
      }
    }
  }

  return files;
}
