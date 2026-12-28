/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import {
  FileCode2,
  FolderGit2,
  GitBranch,
  Layers,
  LayoutDashboard,
  ListChecks,
  Menu,
  ShieldCheck,
  Terminal,
  X,
} from 'lucide-react';
import {
  DEFAULT_CONFIG,
  INITIAL_IMAGES,
  INITIAL_LOCAL_LISTINGS,
  INITIAL_REMOTE_LISTINGS,
  INITIAL_TRACKS,
  SAMPLE_GIT_LOG,
} from './lib/data';
import { computeListingDiffs } from './lib/diff';
import { generateYamlConfig } from './lib/generators';
import { generateReleaseNotes } from './lib/notes';
import {
  validateAllListings,
  validateConfig,
  validateImageAsset,
} from './lib/validators';
import type {
  ImageAsset,
  IssueStatus,
  ListingContent,
  PlayReleaseConfig,
  TrackRelease,
} from './lib/types';
import { BacklogLaunchView } from './components/BacklogLaunchView';
import { CommandRunnerView } from './components/CommandRunnerView';
import { ConfigNotesView } from './components/ConfigNotesView';
import { ImportGitHubView, type SavedGitHubPrefs } from './components/ImportGitHubView';
import { OverviewView, type NavSection } from './components/OverviewView';
import { RolloutsTracksView } from './components/RolloutsTracksView';
import { ValidateDiffView } from './components/ValidateDiffView';
import { WorkflowsView } from './components/WorkflowsView';
import type { ParsedFolderResult } from './lib/localFolder';

const STORAGE_KEY = 'playrelease_workbench_state_v1';

interface PersistedState {
  config: PlayReleaseConfig;
  listings: ListingContent[];
  images: ImageAsset[];
  tracks: TrackRelease[];
  gitLog: string;
  hasPreviousTag: boolean;
  backlogStatuses: Record<number, IssueStatus>;
  checkedItems: Record<string, boolean>;
  githubPrefs: SavedGitHubPrefs;
}

const DEFAULT_GITHUB_PREFS: SavedGitHubPrefs = {
  repoFullName: '',
  branch: 'main',
  lastLocalFolder: '',
};

const DEFAULT_BACKLOG_STATUSES: Record<number, IssueStatus> = {
  5: 'done',
  6: 'done',
  7: 'done',
  8: 'done',
  12: 'done',
  14: 'done',
  19: 'done',
  20: 'done',
  2: 'planned',
  9: 'planned',
  11: 'planned',
  16: 'planned',
};

function loadInitialState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed.config && Array.isArray(parsed.listings) && Array.isArray(parsed.tracks)) {
        return {
          config: parsed.config,
          listings: parsed.listings,
          images: Array.isArray(parsed.images) ? parsed.images : INITIAL_IMAGES,
          tracks: parsed.tracks,
          gitLog: typeof parsed.gitLog === 'string' ? parsed.gitLog : SAMPLE_GIT_LOG,
          hasPreviousTag: parsed.hasPreviousTag ?? true,
          backlogStatuses: parsed.backlogStatuses ?? DEFAULT_BACKLOG_STATUSES,
          checkedItems: parsed.checkedItems ?? { 'sec-2': true, 'launch-2': true },
          githubPrefs: parsed.githubPrefs ?? DEFAULT_GITHUB_PREFS,
        };
      }
    }
  } catch {
    // Ignore storage read errors and fall back to seed data
  }
  return {
    config: DEFAULT_CONFIG,
    listings: INITIAL_LOCAL_LISTINGS,
    images: INITIAL_IMAGES,
    tracks: INITIAL_TRACKS,
    gitLog: SAMPLE_GIT_LOG,
    hasPreviousTag: true,
    backlogStatuses: DEFAULT_BACKLOG_STATUSES,
    checkedItems: { 'sec-2': true, 'launch-2': true },
    githubPrefs: DEFAULT_GITHUB_PREFS,
  };
}

const NAV_GROUPS: Array<{
  title: string;
  items: Array<{ id: NavSection; label: string; icon: typeof LayoutDashboard }>;
}> = [
  {
    title: 'Release',
    items: [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'import', label: 'Folder & GitHub', icon: FolderGit2 },
      { id: 'validate', label: 'Validate & Diff', icon: ShieldCheck },
      { id: 'config', label: 'Config & Notes', icon: FileCode2 },
      { id: 'rollouts', label: 'Rollouts & Tracks', icon: Layers },
    ],
  },
  {
    title: 'CI & Reference',
    items: [
      { id: 'cli', label: 'Command Runner', icon: Terminal },
      { id: 'workflows', label: 'GitHub Actions', icon: GitBranch },
      { id: 'backlog', label: 'Backlog & Launch', icon: ListChecks },
    ],
  },
];

const SECTION_LABELS: Record<NavSection, string> = {
  overview: 'Overview',
  import: 'Folder & GitHub',
  validate: 'Validate & Diff',
  config: 'Config & Notes',
  rollouts: 'Rollouts & Tracks',
  cli: 'Command Runner',
  workflows: 'GitHub Actions',
  backlog: 'Backlog & Launch',
};

export default function App() {
  const [state, setState] = useState<PersistedState>(() => loadInitialState());
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  const configIssues = useMemo(() => validateConfig(state.config), [state.config]);
  const listingIssues = useMemo(
    () =>
      validateAllListings(
        state.listings,
        state.config.app.defaultLanguage,
        state.config.release.notes.maxLength
      ),
    [state.listings, state.config.app.defaultLanguage, state.config.release.notes.maxLength]
  );
  const imageIssues = useMemo(
    () => state.images.flatMap((asset) => validateImageAsset(asset)),
    [state.images]
  );

  const allIssues = useMemo(
    () => [...configIssues, ...listingIssues, ...imageIssues],
    [configIssues, listingIssues, imageIssues]
  );

  const changedFieldCount = useMemo(
    () =>
      computeListingDiffs(state.listings, INITIAL_REMOTE_LISTINGS).filter((d) => d.changed).length,
    [state.listings]
  );

  const generatedNotesResult = useMemo(
    () =>
      generateReleaseNotes(state.gitLog, {
        allowedTypes: state.config.release.notes.allowedTypes,
        maxLength: state.config.release.notes.maxLength,
        hasPreviousTag: state.hasPreviousTag,
      }),
    [state.gitLog, state.config.release.notes.allowedTypes, state.config.release.notes.maxLength, state.hasPreviousTag]
  );

  const errorCount = allIssues.filter((i) => i.severity === 'error').length;

  const handleDownloadYaml = () => {
    const yaml = generateYamlConfig(state.config);
    const blob = new Blob([yaml], { type: 'text/yaml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'playrelease.yaml';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const navigate = (section: NavSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center justify-between border-b border-[#E5E7EB] px-5">
        <button
          type="button"
          onClick={() => navigate('overview')}
          className="text-base font-semibold tracking-tight text-[#111827] whitespace-nowrap shrink-0"
        >
          playrelease
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="rounded p-1 text-[#4B5563] hover:bg-[#F3F4F6] lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav aria-label="Workspace sections" className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="px-2.5 pb-1 text-xs font-medium text-[#6B7280]">{group.title}</p>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => navigate(item.id)}
                  className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]/40 ${
                    isActive
                      ? 'bg-[#F0FDFA] text-[#0F766E]'
                      : 'text-[#374151] hover:bg-[#F3F4F6] hover:text-[#111827]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="border-t border-[#E5E7EB] px-5 py-3.5 text-xs text-[#6B7280]">
        <p className="font-mono text-[#111827] truncate">{state.config.app.packageName}</p>
        <p className="mt-0.5 tabular-nums">
          {errorCount > 0 ? `${errorCount} validation error(s)` : 'Local checks passing'}
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F6F7F9] text-[#111827]">
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-[#E5E7EB] bg-white lg:fixed lg:inset-y-0 lg:flex lg:flex-col">
        {renderSidebarContent()}
      </aside>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/30"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-64 max-w-[80vw] flex-col bg-white shadow-xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-[#E5E7EB] bg-white/95 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md border border-[#E5E7EB] p-1.5 text-[#374151] hover:bg-[#F3F4F6] lg:hidden shrink-0"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-[#6B7280] sm:inline whitespace-nowrap">
                playrelease
              </span>
              <span className="hidden text-[#9CA3AF] sm:inline">/</span>
              <span className="font-medium text-[#111827] truncate">
                {SECTION_LABELS[activeSection]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadYaml}
              className="rounded-md border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827] whitespace-nowrap shrink-0"
            >
              Export YAML
            </button>
            <button
              type="button"
              onClick={() => navigate('validate')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 ${
                errorCount > 0
                  ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                  : 'bg-[#0F766E] hover:bg-[#0D625C]'
              }`}
            >
              {errorCount > 0 ? `Fix ${errorCount} Error${errorCount === 1 ? '' : 's'}` : 'Validate'}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {activeSection === 'overview' && (
            <OverviewView
              packageName={state.config.app.packageName}
              localeCount={state.listings.length}
              changedFieldCount={changedFieldCount}
              issues={allIssues}
              tracks={state.tracks}
              backlogStatuses={state.backlogStatuses}
              onNavigate={navigate}
            />
          )}

          {activeSection === 'import' && (
            <ImportGitHubView
              config={state.config}
              listings={state.listings}
              savedPrefs={state.githubPrefs}
              onUpdatePrefs={(patch) =>
                setState((prev) => ({
                  ...prev,
                  githubPrefs: { ...prev.githubPrefs, ...patch },
                }))
              }
              onApplyImportedProject={(result: ParsedFolderResult) => {
                setState((prev) => ({
                  ...prev,
                  config: {
                    ...prev.config,
                    app: {
                      ...prev.config.app,
                      packageName: result.configPatch.packageName ?? prev.config.app.packageName,
                      defaultLanguage:
                        result.configPatch.defaultLanguage ?? prev.config.app.defaultLanguage,
                    },
                    release: {
                      ...prev.config.release,
                      track: result.configPatch.track ?? prev.config.release.track,
                      status: result.configPatch.status ?? prev.config.release.status,
                      userFraction:
                        result.configPatch.userFraction !== undefined
                          ? result.configPatch.userFraction
                          : prev.config.release.userFraction,
                      notes: {
                        ...prev.config.release.notes,
                        sinceTag:
                          result.configPatch.sinceTag ?? prev.config.release.notes.sinceTag,
                        maxLength:
                          result.configPatch.maxLength ?? prev.config.release.notes.maxLength,
                      },
                    },
                  },
                  listings: result.listings.length > 0 ? result.listings : prev.listings,
                  images: result.images.length > 0 ? result.images : prev.images,
                }));
              }}
            />
          )}

          {activeSection === 'validate' && (
            <ValidateDiffView
              defaultLanguage={state.config.app.defaultLanguage}
              maxNotesLength={state.config.release.notes.maxLength}
              listings={state.listings}
              remoteListings={INITIAL_REMOTE_LISTINGS}
              images={state.images}
              issues={allIssues}
              onUpdateListing={(locale, patch) =>
                setState((prev) => ({
                  ...prev,
                  listings: prev.listings.map((l) =>
                    l.locale === locale ? { ...l, ...patch } : l
                  ),
                }))
              }
              onAddLocale={(locale) =>
                setState((prev) => ({
                  ...prev,
                  listings: [
                    ...prev.listings,
                    {
                      locale,
                      title: 'HabitFlow',
                      shortDescription: 'Calm daily habit tracking.',
                      fullDescription: 'Offline-first habit tracking built with Flutter.',
                      releaseNotes: '• Initial listing',
                    },
                  ],
                }))
              }
              onRemoveLocale={(locale) =>
                setState((prev) => ({
                  ...prev,
                  listings: prev.listings.filter((l) => l.locale !== locale),
                }))
              }
              onUpdateImage={(id, patch) =>
                setState((prev) => ({
                  ...prev,
                  images: prev.images.map((img) =>
                    img.id === id ? { ...img, ...patch, localHash: `${img.filename}-${patch.width ?? img.width}x${patch.height ?? img.height}` } : img
                  ),
                }))
              }
              onAddImage={(asset) =>
                setState((prev) => ({
                  ...prev,
                  images: [...prev.images, { ...asset, id: `img-${Date.now()}` }],
                }))
              }
              onRemoveImage={(id) =>
                setState((prev) => ({
                  ...prev,
                  images: prev.images.filter((img) => img.id !== id),
                }))
              }
              onResetSample={() =>
                setState((prev) => ({
                  ...prev,
                  listings: INITIAL_LOCAL_LISTINGS,
                  images: INITIAL_IMAGES,
                }))
              }
            />
          )}

          {activeSection === 'config' && (
            <ConfigNotesView
              config={state.config}
              configIssues={configIssues}
              gitLog={state.gitLog}
              hasPreviousTag={state.hasPreviousTag}
              onUpdateConfig={(next) => setState((prev) => ({ ...prev, config: next }))}
              onUpdateGitLog={(gitLog) => setState((prev) => ({ ...prev, gitLog }))}
              onTogglePreviousTag={(hasPreviousTag) =>
                setState((prev) => ({ ...prev, hasPreviousTag }))
              }
              onApplyNotesToDefaultLocale={(text) => {
                setState((prev) => ({
                  ...prev,
                  listings: prev.listings.map((l) =>
                    l.locale === prev.config.app.defaultLanguage
                      ? { ...l, releaseNotes: text }
                      : l
                  ),
                }));
                setActiveSection('validate');
              }}
              onDownloadYaml={handleDownloadYaml}
            />
          )}

          {activeSection === 'rollouts' && (
            <RolloutsTracksView
              tracks={state.tracks}
              onUpdateTrack={(trackName, patch) =>
                setState((prev) => ({
                  ...prev,
                  tracks: prev.tracks.map((t) =>
                    t.track === trackName ? { ...t, ...patch } : t
                  ),
                }))
              }
            />
          )}

          {activeSection === 'cli' && (
            <CommandRunnerView
              config={state.config}
              listings={state.listings}
              remoteListings={INITIAL_REMOTE_LISTINGS}
              images={state.images}
              issues={allIssues}
              tracks={state.tracks}
              generatedNotesText={generatedNotesResult.text}
            />
          )}

          {activeSection === 'workflows' && <WorkflowsView config={state.config} />}

          {activeSection === 'backlog' && (
            <BacklogLaunchView
              backlogStatuses={state.backlogStatuses}
              checkedItems={state.checkedItems}
              onUpdateIssueStatus={(id, status) =>
                setState((prev) => ({
                  ...prev,
                  backlogStatuses: { ...prev.backlogStatuses, [id]: status },
                }))
              }
              onToggleChecklistItem={(id) =>
                setState((prev) => ({
                  ...prev,
                  checkedItems: {
                    ...prev.checkedItems,
                    [id]: !prev.checkedItems[id],
                  },
                }))
              }
            />
          )}
        </main>
      </div>
    </div>
  );
}
