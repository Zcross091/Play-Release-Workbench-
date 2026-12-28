import type { ImageType } from './limits';

export type ReleaseStatus = 'completed' | 'draft' | 'inProgress' | 'halted';

export interface ListingContent {
  locale: string;
  title: string;
  shortDescription: string;
  fullDescription: string;
  releaseNotes: string;
}

export interface ImageAsset {
  id: string;
  locale: string;
  imageType: ImageType;
  filename: string;
  width: number;
  height: number;
  sizeKb: number;
  remoteHash?: string;
  localHash: string;
}

export interface TrackRelease {
  track: string;
  kind: 'system' | 'closed';
  versionCode: number;
  versionName: string;
  status: ReleaseStatus;
  userFraction: number | null;
  releaseNotesSummary: string;
  updatedAt: string;
  hasMappingFile: boolean;
  signingMatch: 'matched' | 'mismatch' | 'unknown';
}

export interface PlayReleaseConfig {
  app: {
    packageName: string;
    defaultLanguage: string;
  };
  auth: {
    serviceAccountEnv: string;
  };
  release: {
    track: string;
    status: Exclude<ReleaseStatus, 'halted'>;
    userFraction: number | null;
    notes: {
      source: 'git' | 'file';
      sinceTag: string;
      maxLength: number;
      allowedTypes: string[];
    };
  };
  store: {
    listingsDir: string;
    imagesDir: string;
  };
}

export type ValidationSeverity = 'error' | 'warning';

export interface ValidationIssue {
  id: string;
  scope: 'config' | 'listing' | 'locale' | 'image' | 'rollout' | 'version';
  target: string;
  field: string;
  severity: ValidationSeverity;
  message: string;
  actual?: string | number;
  limit?: string | number;
}

export type BacklogCategory =
  | 'Edits & API lifecycle'
  | 'Listings & text'
  | 'Images'
  | 'Releases & rollouts'
  | 'Notes generation';

export type IssueStatus = 'backlog' | 'planned' | 'done';

export interface BacklogIssue {
  id: number;
  title: string;
  category: BacklogCategory;
  description: string;
  acceptance: string;
  goodFirstIssue: boolean;
}

export interface MilestoneItem {
  week: string;
  phase: string;
  output: string;
  status: 'planned' | 'in_progress' | 'done';
}

export interface ChecklistItem {
  id: string;
  title: string;
  detail: string;
  group: 'security' | 'launch';
}
