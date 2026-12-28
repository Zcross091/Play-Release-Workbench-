import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  FolderOpen,
  GitBranch,
  Github,
  LogOut,
  RefreshCw,
  UploadCloud,
} from 'lucide-react';
import {
  buildGitHubPushFiles,
  parseImportedProject,
  type ImportedImageMeta,
  type ImportedTextFile,
  type ParsedFolderResult,
} from '../lib/localFolder';
import type { ImageAsset, ListingContent, PlayReleaseConfig } from '../lib/types';
import { CopyButton } from './CopyButton';

interface GitHubUser {
  login: string;
  name: string | null;
  avatarUrl: string;
}

interface GitHubRepo {
  id: number;
  fullName: string;
  name: string;
  owner: string;
  defaultBranch: string;
  isPrivate: boolean;
  description: string | null;
  updatedAt: string;
  htmlUrl: string;
}

export interface SavedGitHubPrefs {
  repoFullName: string;
  branch: string;
  lastLocalFolder: string;
}

interface ImportGitHubViewProps {
  config: PlayReleaseConfig;
  listings: ListingContent[];
  savedPrefs: SavedGitHubPrefs;
  onUpdatePrefs: (patch: Partial<SavedGitHubPrefs>) => void;
  onApplyImportedProject: (result: ParsedFolderResult, sourceLabel: string) => void;
}

const TEXT_EXTENSIONS = /\.(txt|ya?ml)$/i;
const IMAGE_EXTENSIONS = /\.(png|jpe?g|webp)$/i;
const SKIP_DIRS = new Set(['.git', 'node_modules', 'build', '.dart_tool', '.gradle', 'dist']);

function measureImageFile(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const dims = { width: img.naturalWidth, height: img.naturalHeight };
      URL.revokeObjectURL(objectUrl);
      resolve(dims);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({ width: 0, height: 0 });
    };
    img.src = objectUrl;
  });
}

async function readDirectoryHandleRecursive(
  handle: FileSystemDirectoryHandle,
  prefix: string,
  outFiles: Array<{ path: string; file: File }>
): Promise<void> {
  const iter = (handle as unknown as {
    entries: () => AsyncIterable<[string, FileSystemHandle]>;
  }).entries();

  for await (const [name, entry] of iter) {
    if (outFiles.length >= 200) return;
    if (entry.kind === 'directory') {
      if (SKIP_DIRS.has(name)) continue;
      await readDirectoryHandleRecursive(
        entry as FileSystemDirectoryHandle,
        prefix ? `${prefix}/${name}` : name,
        outFiles
      );
    } else if (entry.kind === 'file') {
      const relPath = prefix ? `${prefix}/${name}` : name;
      if (TEXT_EXTENSIONS.test(name) || IMAGE_EXTENSIONS.test(name)) {
        const file = await (entry as FileSystemFileHandle).getFile();
        outFiles.push({ path: relPath, file });
      }
    }
  }
}

export function ImportGitHubView({
  config,
  listings,
  savedPrefs,
  onUpdatePrefs,
  onApplyImportedProject,
}: ImportGitHubViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const [localLoading, setLocalLoading] = useState(false);
  const [localResult, setLocalResult] = useState<{
    source: string;
    parsed: ParsedFolderResult;
  } | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const [authLoading, setAuthLoading] = useState(true);
  const [backendAvailable, setBackendAvailable] = useState(true);
  const [oauthConfigured, setOauthConfigured] = useState(false);
  const [connected, setConnected] = useState(false);
  const [ghUser, setGhUser] = useState<GitHubUser | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [reposLoading, setReposLoading] = useState(false);
  const [repoSearch, setRepoSearch] = useState('');
  const [actionBusy, setActionBusy] = useState<'import' | 'push' | null>(null);
  const [actionMessage, setActionMessage] = useState<{
    ok: boolean;
    text: string;
    linkUrl?: string;
    linkLabel?: string;
  } | null>(null);

  const [includeConfig, setIncludeConfig] = useState(true);
  const [includeInternalWorkflow, setIncludeInternalWorkflow] = useState(true);
  const [includePromoteWorkflow, setIncludePromoteWorkflow] = useState(true);
  const [includeListings, setIncludeListings] = useState(true);
  const [commitMessage, setCommitMessage] = useState(
    'chore: add playrelease config, workflows, and store metadata'
  );

  const callbackUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : '/auth/callback';

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const loadRepos = async () => {
    setReposLoading(true);
    try {
      const resp = await fetch('/api/github/repos', { credentials: 'include' });
      if (!resp.ok) {
        const body = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Could not load repositories');
      }
      const data = (await resp.json()) as { repos: GitHubRepo[] };
      setRepos(data.repos);
      if (!savedPrefs.repoFullName && data.repos.length > 0) {
        onUpdatePrefs({
          repoFullName: data.repos[0].fullName,
          branch: data.repos[0].defaultBranch,
        });
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed to load repositories');
    } finally {
      setReposLoading(false);
    }
  };

  const refreshAuthStatus = async () => {
    setAuthLoading(true);
    try {
      const resp = await fetch('/api/auth/status', { credentials: 'include' });
      const contentType = resp.headers.get('content-type') || '';
      if (!resp.ok || !contentType.includes('application/json')) {
        setBackendAvailable(false);
        return;
      }
      setBackendAvailable(true);
      const data = (await resp.json()) as {
        configured: boolean;
        connected: boolean;
        user: GitHubUser | null;
      };
      setOauthConfigured(data.configured);
      setConnected(data.connected);
      setGhUser(data.user);
      if (data.connected) {
        void loadRepos();
      }
    } catch {
      setBackendAvailable(false);
    } finally {
      setAuthLoading(false);
    }
  };

  useEffect(() => {
    void refreshAuthStatus();
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setAuthError(null);
        void refreshAuthStatus();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setAuthError(event.data.error || 'GitHub sign-in failed');
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const processFileEntries = async (
    entries: Array<{ path: string; file: File }>,
    folderLabel: string
  ) => {
    setLocalLoading(true);
    setLocalError(null);
    try {
      const textFiles: ImportedTextFile[] = [];
      const imageFiles: ImportedImageMeta[] = [];

      for (const entry of entries) {
        if (TEXT_EXTENSIONS.test(entry.path) && entry.file.size <= 256 * 1024) {
          const content = await entry.file.text();
          textFiles.push({ path: entry.path, content });
        } else if (IMAGE_EXTENSIONS.test(entry.path) && entry.file.size <= 20 * 1024 * 1024) {
          const dims = await measureImageFile(entry.file);
          imageFiles.push({
            path: entry.path,
            width: dims.width,
            height: dims.height,
            sizeKb: Math.max(1, Math.round(entry.file.size / 1024)),
          });
        }
      }

      const parsed = parseImportedProject(textFiles, imageFiles);
      setLocalResult({ source: folderLabel, parsed });
      onUpdatePrefs({ lastLocalFolder: folderLabel });

      if (
        parsed.listings.length > 0 ||
        parsed.images.length > 0 ||
        Object.keys(parsed.configPatch).length > 0
      ) {
        onApplyImportedProject(parsed, folderLabel);
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not read folder.');
    } finally {
      setLocalLoading(false);
    }
  };

  const handleOpenFolderPicker = async () => {
    setLocalError(null);
    const win = window as unknown as {
      showDirectoryPicker?: () => Promise<FileSystemDirectoryHandle>;
    };

    if (typeof win.showDirectoryPicker === 'function') {
      try {
        const dirHandle = await win.showDirectoryPicker();
        const collected: Array<{ path: string; file: File }> = [];
        await readDirectoryHandleRecursive(dirHandle, dirHandle.name, collected);
        await processFileEntries(collected, dirHandle.name);
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        // Fallback to standard directory input if browser blocks showDirectoryPicker in iframe
      }
    }

    fileInputRef.current?.click();
  };

  const handleInputDirectoryChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const entries: Array<{ path: string; file: File }> = [];
    let folderName = 'selected-folder';

    for (const file of Array.from(fileList)) {
      if (entries.length >= 200) break;
      const relPath =
        (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
      if (relPath.includes('/')) {
        folderName = relPath.split('/')[0];
      }
      if (relPath.split('/').some((seg) => SKIP_DIRS.has(seg))) continue;
      if (TEXT_EXTENSIONS.test(relPath) || IMAGE_EXTENSIONS.test(relPath)) {
        entries.push({ path: relPath, file });
      }
    }

    await processFileEntries(entries, folderName);
    e.target.value = '';
  };

  const handleConnectGitHub = async () => {
    setAuthError(null);
    setConnecting(true);
    try {
      const resp = await fetch('/api/auth/url', { credentials: 'include' });
      const data = (await resp.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!resp.ok || !data.url) {
        throw new Error(data.error || 'Could not start GitHub sign-in.');
      }

      const popup = window.open(data.url, 'github_oauth_popup', 'width=600,height=700');
      if (!popup) {
        setConnecting(false);
        setAuthError('Pop-up blocked. Allow pop-ups for this site and try again.');
        return;
      }
      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(() => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        void refreshAuthStatus();
      }, 500);
    } catch (err) {
      setConnecting(false);
      setAuthError(err instanceof Error ? err.message : 'GitHub sign-in failed.');
    }
  };

  const handleDisconnectGitHub = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } catch {
      // Ignore transient network errors
    }
    setConnected(false);
    setGhUser(null);
    setRepos([]);
    setActionMessage(null);
  };

  const filteredRepos = useMemo(() => {
    const q = repoSearch.trim().toLowerCase();
    if (!q) return repos;
    return repos.filter(
      (r) =>
        r.fullName.toLowerCase().includes(q) ||
        (r.description ?? '').toLowerCase().includes(q)
    );
  }, [repos, repoSearch]);

  const selectedRepo = repos.find((r) => r.fullName === savedPrefs.repoFullName) ?? null;

  const pushFilesPreview = useMemo(
    () =>
      buildGitHubPushFiles({
        config,
        listings,
        includeConfig,
        includeInternalWorkflow,
        includePromoteWorkflow,
        includeListings,
      }),
    [config, listings, includeConfig, includeInternalWorkflow, includePromoteWorkflow, includeListings]
  );

  const handleImportFromGitHub = async () => {
    if (!selectedRepo) return;
    setActionBusy('import');
    setActionMessage(null);
    try {
      const resp = await fetch('/api/github/import', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          owner: selectedRepo.owner,
          repo: selectedRepo.name,
          branch: savedPrefs.branch || selectedRepo.defaultBranch,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        files?: ImportedTextFile[];
        imagePaths?: Array<{ path: string; sizeBytes: number }>;
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || 'Import failed.');

      const imageMeta: ImportedImageMeta[] = (data.imagePaths ?? []).map((img) => ({
        path: img.path,
        width: 0,
        height: 0,
        sizeKb: Math.max(1, Math.round(img.sizeBytes / 1024)),
      }));

      const parsed = parseImportedProject(data.files ?? [], imageMeta);
      // Avoid overwriting real local image dims with 0x0 placeholders when repo only has metadata
      const cleanedParsed: ParsedFolderResult = {
        ...parsed,
        images: parsed.images.filter((img: ImageAsset) => img.width > 0 && img.height > 0),
      };

      onApplyImportedProject(cleanedParsed, selectedRepo.fullName);
      setActionMessage({
        ok: true,
        text: `Imported ${cleanedParsed.listings.length} locale(s) and ${Object.keys(cleanedParsed.configPatch).length > 0 ? 'playrelease.yaml' : 'metadata'} from ${selectedRepo.fullName}. (${imageMeta.length} remote image file(s) detected; pick your local folder to validate exact pixel dimensions.)`,
      });
    } catch (err) {
      setActionMessage({
        ok: false,
        text: err instanceof Error ? err.message : 'GitHub import failed.',
      });
    } finally {
      setActionBusy(null);
    }
  };

  const handlePushToGitHub = async () => {
    if (!selectedRepo || pushFilesPreview.length === 0) return;
    setActionBusy('push');
    setActionMessage(null);
    try {
      const resp = await fetch('/api/github/push', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          owner: selectedRepo.owner,
          repo: selectedRepo.name,
          branch: savedPrefs.branch || selectedRepo.defaultBranch,
          message: commitMessage,
          files: pushFilesPreview,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        commitSha?: string;
        commitUrl?: string;
        fileCount?: number;
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || 'Push failed.');

      setActionMessage({
        ok: true,
        text: `Committed ${data.fileCount ?? pushFilesPreview.length} file(s) to ${selectedRepo.fullName}@${savedPrefs.branch || selectedRepo.defaultBranch} (${data.commitSha ?? 'done'}).`,
        linkUrl: data.commitUrl,
        linkLabel: 'View commit on GitHub',
      });
    } catch (err) {
      setActionMessage({
        ok: false,
        text: err instanceof Error ? err.message : 'GitHub push failed.',
      });
    } finally {
      setActionBusy(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#E5E7EB] pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-[#111827]">
          Local Folder &amp; GitHub Sync
        </h1>
        <p className="text-sm text-[#4B5563]">
          Validate a folder directly on your own computer, or sign into GitHub to import and push
          configs, workflows, and store metadata for an existing repo.
        </p>
      </div>

      {/* Section 1: Local Folder Picking */}
      <section className="rounded-lg border border-[#E5E7EB] bg-white p-6 space-y-4">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="space-y-1 max-w-2xl">
            <h2 className="text-base font-semibold text-[#111827]">
              1. Pick a local project folder
            </h2>
            <p className="text-sm text-[#4B5563]">
              Reads <span className="font-mono text-xs">playrelease.yaml</span>,{' '}
              <span className="font-mono text-xs">store/listings/</span>,{' '}
              <span className="font-mono text-xs">store/images/</span>, or fastlane{' '}
              <span className="font-mono text-xs">metadata/android/</span> entirely inside your
              browser. Files never leave your machine.
            </p>
          </div>
          <div className="shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              webkitdirectory=""
              className="hidden"
              onChange={handleInputDirectoryChange}
            />
            <button
              type="button"
              onClick={handleOpenFolderPicker}
              disabled={localLoading}
              className="inline-flex items-center gap-2 rounded-md bg-[#0F766E] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0D625C] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <FolderOpen className="h-4 w-4" />
              <span>{localLoading ? 'Reading folder...' : 'Choose Local Folder'}</span>
            </button>
          </div>
        </div>

        {savedPrefs.lastLocalFolder && !localResult && (
          <p className="text-xs text-[#6B7280]">
            Last local folder imported:{' '}
            <span className="font-mono text-[#111827]">{savedPrefs.lastLocalFolder}</span>
          </p>
        )}

        {localError && (
          <p className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2 text-xs font-medium text-[#991B1B]">
            {localError}
          </p>
        )}

        {localResult && (
          <div className="rounded-md border border-[#E5E7EB] bg-[#F9FAFB] p-4 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#111827]">
                <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
                Loaded from {localResult.source}
              </span>
              <span className="font-mono text-[#6B7280] tabular-nums">
                Layout: {localResult.parsed.layoutDetected} · {localResult.parsed.detectedFilesCount} file(s)
              </span>
            </div>
            <p className="text-[#4B5563]">
              Found <span className="font-mono font-medium text-[#111827]">{localResult.parsed.listings.length}</span>{' '}
              locale listing(s) and{' '}
              <span className="font-mono font-medium text-[#111827]">{localResult.parsed.images.length}</span>{' '}
              measured image asset(s) (with real pixel dimensions checked on your device).
            </p>
            {localResult.parsed.warnings.map((w) => (
              <p key={w} className="text-[#92400E]">
                {w}
              </p>
            ))}
          </div>
        )}
      </section>

      {/* Section 2: GitHub OAuth & Repo Sync */}
      <section className="rounded-lg border border-[#E5E7EB] bg-white p-6 space-y-5">
        <div className="flex flex-col justify-between gap-4 border-b border-[#E5E7EB] pb-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[#111827]">
              2. Connect GitHub repository
            </h2>
            <p className="text-sm text-[#4B5563]">
              Sign into GitHub to import existing store metadata or commit config and GitHub
              Actions workflows directly to your repo.
            </p>
          </div>

          {connected && ghUser ? (
            <div className="flex items-center gap-3 shrink-0">
              <div className="flex items-center gap-2 text-xs">
                <img
                  src={ghUser.avatarUrl}
                  alt={ghUser.login}
                  referrerPolicy="no-referrer"
                  className="h-7 w-7 rounded-full border border-[#E5E7EB]"
                />
                <span className="font-mono font-medium text-[#111827]">{ghUser.login}</span>
              </div>
              <button
                type="button"
                onClick={handleDisconnectGitHub}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6] whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleConnectGitHub}
              disabled={connecting || authLoading}
              className="inline-flex items-center gap-2 rounded-md bg-[#111827] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1F2937] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Github className="h-4 w-4" />
              <span>{connecting ? 'Waiting for GitHub...' : 'Sign in with GitHub'}</span>
            </button>
          )}
        </div>

        <p className="text-xs leading-relaxed text-[#6B7280]">
          Privacy &amp; storage: Your GitHub sign-in stays active across reloads via a secure
          HTTP-only cookie—raw access tokens are never stored in browser{' '}
          <span className="font-mono">localStorage</span>. Your selected repository, branch, and
          last folder name are saved locally in your browser.
        </p>

        {authError && (
          <p
            role="alert"
            className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2 text-xs font-medium text-[#991B1B]"
          >
            {authError}
          </p>
        )}

        {!authLoading && !backendAvailable && !connected && (
          <div className="rounded-md border border-[#E5E7EB] bg-[#F9FAFB] p-4 space-y-1 text-xs text-[#374151]">
            <p className="font-semibold text-[#111827]">Static hosting mode (e.g. GitHub Pages)</p>
            <p>
              Local folder picking, validation, diffs, config generation, release notes, and
              workflow exports all run directly in your browser. Live GitHub OAuth sign-in needs
              the included Node/Express backend (<span className="font-mono">server.ts</span>) hosted
              on a Node platform such as Cloud Run, Render, or Railway.
            </p>
          </div>
        )}

        {!authLoading && backendAvailable && !oauthConfigured && !connected && (
          <div className="rounded-md border border-[#FDE68A] bg-[#FFFBEB] p-4 space-y-2 text-xs text-[#92400E]">
            <p className="font-semibold">GitHub OAuth setup required for live sign-in</p>
            <p>
              Add <span className="font-mono">GITHUB_CLIENT_ID</span> and{' '}
              <span className="font-mono">GITHUB_CLIENT_SECRET</span> in AI Studio{' '}
              <strong>Settings &gt; Secrets</strong>, and register this callback URL in your
              GitHub OAuth App settings:
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <code className="rounded border border-[#FCD34D] bg-white px-2.5 py-1 font-mono text-[11px] text-[#111827] break-all">
                {callbackUrl}
              </code>
              <CopyButton text={callbackUrl} label="Copy URL" />
            </div>
          </div>
        )}

        {connected && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Repo & Branch picker */}
            <div className="space-y-4 lg:col-span-6">
              <div className="flex items-center justify-between">
                <label htmlFor="repo-search" className="text-xs font-semibold text-[#111827]">
                  Select repository
                </label>
                <button
                  type="button"
                  onClick={loadRepos}
                  disabled={reposLoading}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:underline whitespace-nowrap"
                >
                  <RefreshCw className={`h-3 w-3 ${reposLoading ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>

              <input
                id="repo-search"
                type="search"
                value={repoSearch}
                onChange={(e) => setRepoSearch(e.target.value)}
                placeholder="Filter repositories..."
                className="w-full rounded-md border border-[#D1D5DB] px-3 py-1.5 text-xs text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
              />

              <div className="max-h-60 divide-y divide-[#E5E7EB] overflow-y-auto rounded-md border border-[#E5E7EB]">
                {filteredRepos.length === 0 ? (
                  <p className="p-4 text-center text-xs text-[#6B7280]">
                    {reposLoading ? 'Loading repositories...' : 'No matching repositories found.'}
                  </p>
                ) : (
                  filteredRepos.map((repo) => {
                    const active = repo.fullName === savedPrefs.repoFullName;
                    return (
                      <button
                        key={repo.id}
                        type="button"
                        onClick={() =>
                          onUpdatePrefs({
                            repoFullName: repo.fullName,
                            branch: repo.defaultBranch,
                          })
                        }
                        className={`flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors ${
                          active ? 'bg-[#F0FDFA]' : 'hover:bg-[#F9FAFB]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p
                            className={`font-mono text-xs font-medium truncate ${
                              active ? 'text-[#0F766E]' : 'text-[#111827]'
                            }`}
                          >
                            {repo.fullName}
                          </p>
                          <p className="text-[11px] text-[#6B7280] truncate">
                            {repo.isPrivate ? 'Private' : 'Public'} · default: {repo.defaultBranch}
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              <label className="block space-y-1 text-xs font-medium text-[#374151]">
                <span className="inline-flex items-center gap-1">
                  <GitBranch className="h-3.5 w-3.5" />
                  <span>Target branch</span>
                </span>
                <input
                  type="text"
                  value={savedPrefs.branch}
                  onChange={(e) => onUpdatePrefs({ branch: e.target.value })}
                  placeholder="main"
                  className="w-full rounded-md border border-[#D1D5DB] px-2.5 py-1.5 font-mono text-xs text-[#111827]"
                />
              </label>

              <button
                type="button"
                onClick={handleImportFromGitHub}
                disabled={!selectedRepo || actionBusy !== null}
                className="w-full rounded-md border border-[#D1D5DB] bg-white px-3.5 py-2 text-xs font-medium text-[#111827] hover:bg-[#F3F4F6] disabled:opacity-50"
              >
                {actionBusy === 'import'
                  ? 'Importing metadata...'
                  : 'Import playrelease.yaml & listings from repo'}
              </button>
            </div>

            {/* Push panel */}
            <div className="space-y-4 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] p-4 lg:col-span-6">
              <div>
                <h3 className="text-sm font-semibold text-[#111827]">
                  Push config &amp; workflows
                </h3>
                <p className="text-xs text-[#4B5563]">
                  Creates a single atomic commit on{' '}
                  <span className="font-mono text-[#111827]">
                    {selectedRepo ? `${selectedRepo.fullName}@${savedPrefs.branch || selectedRepo.defaultBranch}` : 'selected repo'}
                  </span>
                  .
                </p>
              </div>

              <div className="space-y-2 text-xs text-[#111827]">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={includeConfig}
                    onChange={(e) => setIncludeConfig(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#0F766E]"
                  />
                  <span className="font-mono">playrelease.yaml</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={includeInternalWorkflow}
                    onChange={(e) => setIncludeInternalWorkflow(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#0F766E]"
                  />
                  <span className="font-mono">.github/workflows/play-internal.yml</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={includePromoteWorkflow}
                    onChange={(e) => setIncludePromoteWorkflow(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#0F766E]"
                  />
                  <span className="font-mono">.github/workflows/play-promote.yml</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={includeListings}
                    onChange={(e) => setIncludeListings(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#0F766E]"
                  />
                  <span className="font-mono">
                    {config.store.listingsDir}/* ({listings.length} locale(s))
                  </span>
                </label>
              </div>

              <label className="block space-y-1 text-xs font-medium text-[#374151]">
                <span>Commit message</span>
                <input
                  type="text"
                  value={commitMessage}
                  onChange={(e) => setCommitMessage(e.target.value)}
                  className="w-full rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1.5 font-mono text-xs text-[#111827]"
                />
              </label>

              <button
                type="button"
                onClick={handlePushToGitHub}
                disabled={!selectedRepo || pushFilesPreview.length === 0 || actionBusy !== null}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#0F766E] px-4 py-2 text-xs font-medium text-white hover:bg-[#0D625C] disabled:opacity-50"
              >
                <UploadCloud className="h-4 w-4" />
                <span>
                  {actionBusy === 'push'
                    ? 'Committing...'
                    : `Push ${pushFilesPreview.length} file(s) to GitHub`}
                </span>
              </button>
            </div>
          </div>
        )}

        {actionMessage && (
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-md border px-3.5 py-2.5 text-xs font-medium ${
              actionMessage.ok
                ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
            }`}
          >
            <span>{actionMessage.text}</span>
            {actionMessage.linkUrl && (
              <a
                href={actionMessage.linkUrl}
                target="_blank"
                rel="noreferrer"
                className="underline whitespace-nowrap shrink-0"
              >
                {actionMessage.linkLabel || 'Open link'}
              </a>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
