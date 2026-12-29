import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, Plus, Trash2, XCircle } from 'lucide-react';
import { computeImageReplacePlan, computeListingDiffs } from '../lib/diff';
import { IMAGE_SPECS, TEXT_LIMITS, type ImageType } from '../lib/limits';
import { resolveLocale, validateImageAsset } from '../lib/validators';
import type { ImageAsset, ListingContent, ValidationIssue } from '../lib/types';
import { CopyButton } from './CopyButton';

interface ValidateDiffViewProps {
  defaultLanguage: string;
  maxNotesLength: number;
  hasUserData: boolean;
  listings: ListingContent[];
  remoteListings: Record<string, ListingContent>;
  images: ImageAsset[];
  issues: ValidationIssue[];
  onUpdateListing: (locale: string, patch: Partial<Omit<ListingContent, 'locale'>>) => void;
  onAddLocale: (locale: string) => void;
  onRemoveLocale: (locale: string) => void;
  onUpdateImage: (id: string, patch: Partial<ImageAsset>) => void;
  onAddImage: (asset: Omit<ImageAsset, 'id'>) => void;
  onRemoveImage: (id: string) => void;
  onClearAll: () => void;
}

type SubTab = 'listings' | 'images' | 'diff';

export function ValidateDiffView({
  defaultLanguage,
  maxNotesLength,
  hasUserData,
  listings,
  remoteListings,
  images,
  issues,
  onUpdateListing,
  onAddLocale,
  onRemoveLocale,
  onUpdateImage,
  onAddImage,
  onRemoveImage,
  onClearAll,
}: ValidateDiffViewProps) {
  const [subTab, setSubTab] = useState<SubTab>('listings');
  const [activeLocale, setActiveLocale] = useState<string>(listings[0]?.locale ?? defaultLanguage);
  const [newLocaleInput, setNewLocaleInput] = useState('');
  const [replaceMode, setReplaceMode] = useState(true);
  const [jsonDiff, setJsonDiff] = useState(false);

  const [newImgType, setNewImgType] = useState<ImageType>('phoneScreenshots');
  const [newImgFile, setNewImgFile] = useState('');
  const [newImgWidth, setNewImgWidth] = useState('1080');
  const [newImgHeight, setNewImgHeight] = useState('1920');

  const selectedListing =
    listings.find((l) => l.locale === activeLocale) ?? listings[0] ?? null;

  const listingDiffs = useMemo(
    () => computeListingDiffs(listings, remoteListings),
    [listings, remoteListings]
  );
  const changedDiffs = listingDiffs.filter((d) => d.changed);

  const listingErrors = useMemo(
    () => issues.filter((i) => (i.scope === 'listing' || i.scope === 'locale') && i.severity === 'error'),
    [issues]
  );
  const imageErrors = useMemo(
    () => issues.filter((i) => i.scope === 'image' && i.severity === 'error'),
    [issues]
  );
  const allErrors = issues.filter((i) => i.severity === 'error');
  const replacePlan = useMemo(
    () => computeImageReplacePlan(images, replaceMode, imageErrors.length === 0),
    [images, replaceMode, imageErrors.length]
  );

  const handleAddLocaleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newLocaleInput.trim();
    if (!trimmed) return;
    if (listings.some((l) => l.locale === trimmed)) {
      setActiveLocale(trimmed);
      setNewLocaleInput('');
      return;
    }
    onAddLocale(trimmed);
    setActiveLocale(trimmed);
    setNewLocaleInput('');
  };

  const handleAddImageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const w = Number.parseInt(newImgWidth, 10) || 0;
    const h = Number.parseInt(newImgHeight, 10) || 0;
    const filename = newImgFile.trim() || 'asset.png';
    onAddImage({
      locale: selectedListing?.locale ?? defaultLanguage,
      imageType: newImgType,
      filename,
      width: w,
      height: h,
      sizeKb: 420,
      localHash: `${filename}-${w}x${h}`,
    });
    setNewImgFile('');
  };

  const renderCharCounter = (actual: number, limit: number) => {
    const over = actual > limit;
    const near = !over && actual / limit >= 0.85;
    return (
      <span
        className={`font-mono text-xs tabular-nums ${
          over ? 'font-semibold text-[#DC2626]' : near ? 'text-[#D97706]' : 'text-[#6B7280]'
        }`}
      >
        {actual} / {limit}
        {over ? ` (+${actual - limit} over)` : ''}
      </span>
    );
  };

  const diffJsonText = JSON.stringify(
    {
      dryRun: true,
      validationBlocked: allErrors.length > 0,
      errorCount: allErrors.length,
      changedFields: changedDiffs,
    },
    null,
    2
  );

  return (
    <div className="space-y-6">
      {/* Header + Segmented tabs */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E5E7EB] pb-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#111827]">
            Validate &amp; Diff
          </h1>
          <p className="text-sm text-[#4B5563]">
            Checks run locally with zero network calls. Failures block push before any API edit opens.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Validation sections"
            className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-[#F3F4F6] p-0.5"
          >
            {(
              [
                {
                  id: 'listings',
                  label:
                    hasUserData && listingErrors.length > 0
                      ? `Listings · ${listingErrors.length} err`
                      : `Listings (${listings.length})`,
                },
                {
                  id: 'images',
                  label:
                    imageErrors.length > 0
                      ? `Images (${images.length}) · ${imageErrors.length} err`
                      : `Images (${images.length})`,
                },
                { id: 'diff', label: `Diff (${changedDiffs.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={subTab === tab.id}
                onClick={() => setSubTab(tab.id)}
                className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]/40 ${
                  subTab === tab.id
                    ? 'bg-white text-[#111827] shadow-xs'
                    : 'text-[#4B5563] hover:text-[#111827]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {(listings.length > 0 || images.length > 0) && (
            <button
              type="button"
              onClick={onClearAll}
              aria-label="Clear listings and images"
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#F9FAFB] whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Live validation summary strip */}
      <div
        className={`rounded-lg border px-4 py-3 text-sm ${
          !hasUserData
            ? 'border-[#E5E7EB] bg-white text-[#374151]'
            : allErrors.length > 0
              ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              : 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
        }`}
      >
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5 sm:items-center">
            {!hasUserData ? (
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#6B7280] sm:mt-0" />
            ) : allErrors.length > 0 ? (
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 sm:mt-0" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 sm:mt-0" />
            )}
            <span className="font-medium">
              {!hasUserData
                ? 'No metadata loaded yet · Add a locale below or pick a local folder to validate'
                : allErrors.length > 0
                  ? `Blocked · ${allErrors.length} error(s) must be fixed before upload or push`
                  : `Passed · ${issues.length === 0 ? '0 errors, 0 warnings' : `${issues.length} warning(s)`} across local metadata`}
            </span>
          </div>
          <span className="font-mono text-xs tabular-nums">Network calls: 0</span>
        </div>

        {hasUserData && allErrors.length > 0 && (
          <ul className="mt-2.5 space-y-1 border-t border-[#FECACA] pt-2 text-xs">
            {allErrors.slice(0, 4).map((err) => {
              const targetTab: SubTab | null =
                err.scope === 'image'
                  ? 'images'
                  : err.scope === 'listing' || err.scope === 'locale'
                    ? 'listings'
                    : null;
              return (
                <li key={err.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <span className="font-mono font-semibold">{err.target}</span>: {err.message}
                  </span>
                  {targetTab && targetTab !== subTab && (
                    <button
                      type="button"
                      onClick={() => {
                        setSubTab(targetTab);
                        if (targetTab === 'listings' && listings.some((l) => l.locale === err.target)) {
                          setActiveLocale(err.target);
                        }
                      }}
                      className="font-medium underline hover:text-[#7F1D1D] whitespace-nowrap shrink-0"
                    >
                      Open {targetTab === 'images' ? 'Images' : 'Listings'}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* SUB-TAB: LISTINGS */}
      {subTab === 'listings' && (
        <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Locale sidebar list */}
          <div className="min-w-0 space-y-3 lg:col-span-3">
            <div className="rounded-lg border border-[#E5E7EB] bg-white">
              <div className="border-b border-[#E5E7EB] px-3.5 py-2.5 text-xs font-semibold text-[#111827]">
                Store locales
              </div>
              <div className="divide-y divide-[#E5E7EB]">
                {listings.length === 0 ? (
                  <p className="px-3.5 py-4 text-xs text-[#6B7280]">No locales added yet.</p>
                ) : (
                  listings.map((item) => {
                  const res = resolveLocale(item.locale);
                  const localeErrors = issues.filter(
                    (i) => i.target === item.locale && i.severity === 'error'
                  ).length;
                  const isActive = item.locale === selectedListing?.locale;
                  return (
                    <div
                      key={item.locale}
                      className={`flex items-center justify-between gap-2 px-3.5 py-2.5 transition-colors ${
                        isActive ? 'bg-[#F0FDFA]' : 'hover:bg-[#F9FAFB]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveLocale(item.locale)}
                        className="flex min-w-0 flex-1 flex-col items-start text-left focus-visible:outline-none"
                      >
                        <span
                          className={`font-mono text-xs font-medium ${
                            isActive ? 'text-[#0F766E]' : 'text-[#111827]'
                          }`}
                        >
                          {item.locale}
                          {item.locale === defaultLanguage ? ' (default)' : ''}
                        </span>
                        <span className="text-[11px] text-[#6B7280] truncate max-w-full">
                          {res.status === 'exact'
                            ? localeErrors > 0
                              ? `${localeErrors} error(s)`
                              : 'Valid BCP-47'
                            : res.status === 'mapped'
                              ? `Maps → ${res.resolved}`
                              : 'Unsupported code'}
                        </span>
                      </button>
                      {listings.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            onRemoveLocale(item.locale);
                            if (activeLocale === item.locale) {
                              const next = listings.find((l) => l.locale !== item.locale);
                              if (next) setActiveLocale(next.locale);
                            }
                          }}
                          aria-label={`Remove locale ${item.locale}`}
                          className="rounded p-1 text-[#6B7280] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })
                )}
              </div>
              <form onSubmit={handleAddLocaleSubmit} className="border-t border-[#E5E7EB] p-3">
                <label htmlFor="add-locale-input" className="sr-only">
                  Add locale folder name
                </label>
                <div className="flex gap-1.5">
                  <input
                    id="add-locale-input"
                    type="text"
                    value={newLocaleInput}
                    onChange={(e) => setNewLocaleInput(e.target.value)}
                    placeholder="e.g. zh-Hans, xx-YY"
                    className="min-w-0 flex-1 rounded-md border border-[#D1D5DB] px-2.5 py-1.5 font-mono text-xs text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
                  />
                  <button
                    type="submit"
                    aria-label="Add locale"
                    className="inline-flex items-center rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#F3F4F6] shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </form>
            </div>

            {hasUserData && issues.some((i) => i.scope === 'locale') && (
              <div className="space-y-1.5 rounded-lg border border-[#E5E7EB] bg-white p-3.5">
                <p className="text-xs font-semibold text-[#111827]">Locale checks</p>
                {issues
                  .filter((i) => i.scope === 'locale')
                  .map((issue) => (
                    <p
                      key={issue.id}
                      className={`text-xs leading-relaxed ${
                        issue.severity === 'error' ? 'text-[#DC2626]' : 'text-[#92400E]'
                      }`}
                    >
                      {issue.severity === 'error' ? 'Error: ' : 'Note: '}
                      {issue.message}
                    </p>
                  ))}
              </div>
            )}
          </div>

          {/* Active locale editor */}
          {selectedListing ? (
            <div className="min-w-0 space-y-5 rounded-lg border border-[#E5E7EB] bg-white p-5 lg:col-span-9">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
                <div>
                  <h2 className="font-mono text-sm font-semibold text-[#111827]">
                    store/listings/{selectedListing.locale}/
                  </h2>
                  <p className="text-xs text-[#6B7280]">
                    Fastlane-compatible text files · Silent truncation disabled
                  </p>
                </div>
              </div>

              {/* Title */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="listing-title" className="text-xs font-medium text-[#374151]">
                    title.txt
                  </label>
                  {renderCharCounter(selectedListing.title.length, TEXT_LIMITS.title)}
                </div>
                <input
                  id="listing-title"
                  type="text"
                  placeholder="App name on Google Play"
                  value={selectedListing.title}
                  onChange={(e) =>
                    onUpdateListing(selectedListing.locale, { title: e.target.value })
                  }
                  className={`w-full rounded-md border px-3 py-2 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 ${
                    selectedListing.title.length > TEXT_LIMITS.title ||
                    !selectedListing.title.trim()
                      ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/20'
                      : 'border-[#D1D5DB] focus:border-[#0F766E] focus:ring-[#0F766E]/20'
                  }`}
                />
              </div>

              {/* Short description */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="listing-short" className="text-xs font-medium text-[#374151]">
                    short_description.txt
                  </label>
                  {renderCharCounter(
                    selectedListing.shortDescription.length,
                    TEXT_LIMITS.shortDescription
                  )}
                </div>
                <input
                  id="listing-short"
                  type="text"
                  value={selectedListing.shortDescription}
                  onChange={(e) =>
                    onUpdateListing(selectedListing.locale, { shortDescription: e.target.value })
                  }
                  className={`w-full rounded-md border px-3 py-2 text-sm text-[#111827] focus:outline-none focus:ring-2 ${
                    selectedListing.shortDescription.length > TEXT_LIMITS.shortDescription ||
                    !selectedListing.shortDescription.trim()
                      ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/20'
                      : 'border-[#D1D5DB] focus:border-[#0F766E] focus:ring-[#0F766E]/20'
                  }`}
                />
              </div>

              {/* Full description */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="listing-full" className="text-xs font-medium text-[#374151]">
                    full_description.txt
                  </label>
                  {renderCharCounter(
                    selectedListing.fullDescription.length,
                    TEXT_LIMITS.fullDescription
                  )}
                </div>
                <textarea
                  id="listing-full"
                  rows={7}
                  value={selectedListing.fullDescription}
                  onChange={(e) =>
                    onUpdateListing(selectedListing.locale, { fullDescription: e.target.value })
                  }
                  className={`w-full rounded-md border px-3 py-2 text-sm leading-relaxed text-[#111827] focus:outline-none focus:ring-2 ${
                    selectedListing.fullDescription.length > TEXT_LIMITS.fullDescription ||
                    !selectedListing.fullDescription.trim()
                      ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/20'
                      : 'border-[#D1D5DB] focus:border-[#0F766E] focus:ring-[#0F766E]/20'
                  }`}
                />
              </div>

              {/* Release notes */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="listing-notes" className="text-xs font-medium text-[#374151]">
                    changelogs/default.txt (release notes)
                  </label>
                  {renderCharCounter(selectedListing.releaseNotes.length, maxNotesLength)}
                </div>
                <textarea
                  id="listing-notes"
                  rows={4}
                  value={selectedListing.releaseNotes}
                  onChange={(e) =>
                    onUpdateListing(selectedListing.locale, { releaseNotes: e.target.value })
                  }
                  className={`w-full rounded-md border px-3 py-2 font-mono text-xs leading-relaxed text-[#111827] focus:outline-none focus:ring-2 ${
                    selectedListing.releaseNotes.length > maxNotesLength
                      ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/20'
                      : 'border-[#D1D5DB] focus:border-[#0F766E] focus:ring-[#0F766E]/20'
                  }`}
                />
                {selectedListing.releaseNotes.length > maxNotesLength && (
                  <p className="text-xs font-medium text-[#DC2626]">
                    Release notes exceed {maxNotesLength} characters (
                    {selectedListing.releaseNotes.length}/{maxNotesLength}). Trim before uploading —
                    playrelease fails loudly instead of silently cutting text.
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center space-y-3 rounded-lg border border-dashed border-[#D1D5DB] bg-white p-10 text-center lg:col-span-9">
              <p className="text-sm font-semibold text-[#111827]">No store listings yet</p>
              <p className="max-w-md text-xs text-[#4B5563]">
                Pick a local project folder from Folder &amp; GitHub to load existing metadata, or
                add your default locale to start validating text lengths right here.
              </p>
              <button
                type="button"
                onClick={() => {
                  onAddLocale(defaultLanguage);
                  setActiveLocale(defaultLanguage);
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#0F766E] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#0D625C]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add {defaultLanguage}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB: IMAGES */}
      {subTab === 'images' && (
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-white p-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-sm font-semibold text-[#111827]">Replace semantics</h2>
              <p className="text-xs text-[#4B5563]">
                Play API uploads append by default. Enabling <span className="font-mono">--replace</span>{' '}
                deletes existing sets only after local validation passes.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#111827] whitespace-nowrap shrink-0">
              <input
                type="checkbox"
                checked={replaceMode}
                onChange={(e) => setReplaceMode(e.target.checked)}
                className="h-4 w-4 rounded border-[#D1D5DB] accent-[#0F766E]"
              />
              <span>Enable --replace</span>
            </label>
          </div>

          <div className="w-full overflow-x-auto rounded-lg border border-[#E5E7EB] bg-white">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-xs font-medium text-[#6B7280]">
                  <th className="px-4 py-2.5">imageType</th>
                  <th className="px-4 py-2.5">File</th>
                  <th className="px-4 py-2.5">Dimensions (px)</th>
                  <th className="px-4 py-2.5">Action</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {images.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-xs text-[#6B7280]">
                      No image assets added yet. Pick a local folder to measure real files or add an
                      asset below.
                    </td>
                  </tr>
                ) : (
                  images.map((asset) => {
                  const assetIssues = validateImageAsset(asset);
                  const entry = replacePlan.entries.find((e) => e.filename === asset.filename);
                  return (
                    <tr key={asset.id} className="hover:bg-[#F9FAFB]">
                      <td className="px-4 py-2.5 font-mono text-xs text-[#111827] whitespace-nowrap">
                        {asset.imageType}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-[#4B5563] whitespace-nowrap">
                        {asset.filename}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            aria-label={`${asset.filename} width`}
                            value={asset.width}
                            onChange={(e) =>
                              onUpdateImage(asset.id, {
                                width: Number.parseInt(e.target.value, 10) || 0,
                              })
                            }
                            className="w-20 rounded border border-[#D1D5DB] px-2 py-1 font-mono text-xs tabular-nums"
                          />
                          <span className="text-xs text-[#6B7280]">×</span>
                          <input
                            type="number"
                            aria-label={`${asset.filename} height`}
                            value={asset.height}
                            onChange={(e) =>
                              onUpdateImage(asset.id, {
                                height: Number.parseInt(e.target.value, 10) || 0,
                              })
                            }
                            className="w-20 rounded border border-[#D1D5DB] px-2 py-1 font-mono text-xs tabular-nums"
                          />
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-[#4B5563] whitespace-nowrap">
                        {entry?.action === 'replace'
                          ? 'Replace set'
                          : entry?.action === 'add'
                            ? 'Upload new'
                            : 'Unchanged'}
                      </td>
                      <td className="px-4 py-2.5 text-xs">
                        {assetIssues.length === 0 ? (
                          <span className="font-medium text-[#16A34A]">Valid</span>
                        ) : (
                          <span className="font-medium text-[#DC2626]">
                            {assetIssues[0].message}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => onRemoveImage(asset.id)}
                          aria-label={`Remove ${asset.filename}`}
                          className="rounded p-1 text-[#6B7280] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
                )}
              </tbody>
            </table>
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
            <form
              onSubmit={handleAddImageSubmit}
              className="min-w-0 space-y-3 rounded-lg border border-[#E5E7EB] bg-white p-4"
            >
              <h3 className="text-sm font-semibold text-[#111827]">Validate an image asset</h3>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-xs text-[#374151]">
                  <span>Play imageType</span>
                  <select
                    value={newImgType}
                    onChange={(e) => setNewImgType(e.target.value as ImageType)}
                    className="w-full rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1.5 font-mono text-xs"
                  >
                    {Object.keys(IMAGE_SPECS).map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs text-[#374151]">
                  <span>Filename</span>
                  <input
                    type="text"
                    value={newImgFile}
                    onChange={(e) => setNewImgFile(e.target.value)}
                    placeholder="03_settings.png"
                    className="w-full rounded-md border border-[#D1D5DB] px-2.5 py-1.5 font-mono text-xs"
                  />
                </label>
                <label className="space-y-1 text-xs text-[#374151]">
                  <span>Width (px)</span>
                  <input
                    type="number"
                    value={newImgWidth}
                    onChange={(e) => setNewImgWidth(e.target.value)}
                    className="w-full rounded-md border border-[#D1D5DB] px-2.5 py-1.5 font-mono text-xs tabular-nums"
                  />
                </label>
                <label className="space-y-1 text-xs text-[#374151]">
                  <span>Height (px)</span>
                  <input
                    type="number"
                    value={newImgHeight}
                    onChange={(e) => setNewImgHeight(e.target.value)}
                    className="w-full rounded-md border border-[#D1D5DB] px-2.5 py-1.5 font-mono text-xs tabular-nums"
                  />
                </label>
              </div>
              <button
                type="submit"
                className="rounded-md bg-[#0F766E] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#0D625C]"
              >
                Add &amp; validate asset
              </button>
            </form>

            <div className="space-y-2.5 rounded-lg border border-[#E5E7EB] bg-white p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#111827]">Execution order preview</h3>
                <span
                  className={`text-xs font-medium ${
                    replacePlan.canExecuteDelete ? 'text-[#16A34A]' : 'text-[#DC2626]'
                  }`}
                >
                  {replacePlan.canExecuteDelete
                    ? 'Delete gated on pass'
                    : imageErrors.length > 0
                      ? 'Delete blocked'
                      : 'Append mode'}
                </span>
              </div>
              <ol className="space-y-1.5 font-mono text-xs leading-relaxed text-[#374151]">
                {replacePlan.steps.map((step) => (
                  <li
                    key={step}
                    className={step.includes('BLOCKED') ? 'font-semibold text-[#DC2626]' : ''}
                  >
                    {step}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB: DIFF */}
      {subTab === 'diff' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-[#4B5563]">
              Showing <span className="font-mono font-medium text-[#111827] tabular-nums">{changedDiffs.length}</span>{' '}
              changed field(s) compared to current Play Console listings.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setJsonDiff((v) => !v)}
                className={`rounded-md border px-3 py-1.5 font-mono text-xs font-medium transition-colors whitespace-nowrap ${
                  jsonDiff
                    ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                    : 'border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F9FAFB]'
                }`}
              >
                {jsonDiff ? '--json: on' : '--json: off'}
              </button>
              <CopyButton text={diffJsonText} label="Copy JSON" />
            </div>
          </div>

          {allErrors.length > 0 && (
            <div className="flex items-center gap-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-4 py-2.5 text-xs text-[#92400E]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                Dry-run diff is available for review, but pushing is blocked until{' '}
                {allErrors.length} validation error(s) are resolved.
              </span>
            </div>
          )}

          {jsonDiff ? (
            <pre className="overflow-x-auto rounded-lg border border-[#E5E7EB] bg-[#111827] p-4 font-mono text-xs leading-relaxed text-[#E5E7EB]">
              {diffJsonText}
            </pre>
          ) : changedDiffs.length === 0 ? (
            <div className="rounded-lg border border-[#E5E7EB] bg-white p-8 text-center text-sm text-[#6B7280]">
              No pending listing diffs. Add or import store metadata in Listings or Folder &amp;
              GitHub to review changes before pushing.
            </div>
          ) : (
            <div className="divide-y divide-[#E5E7EB] rounded-lg border border-[#E5E7EB] bg-white">
              {changedDiffs.map((diff) => (
                <div key={`${diff.locale}-${diff.field}`} className="p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#111827]">
                      {diff.locale} · {diff.field}
                    </span>
                    <span className="font-mono text-xs text-[#6B7280] tabular-nums">
                      {diff.charDelta >= 0 ? `+${diff.charDelta}` : diff.charDelta} chars
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="rounded-md bg-[#FEF2F2] p-3">
                      <p className="mb-1 text-[11px] font-medium text-[#991B1B]">
                        Current on Play
                      </p>
                      <p className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#7F1D1D]">
                        {diff.before || '(empty)'}
                      </p>
                    </div>
                    <div className="rounded-md bg-[#F0FDF4] p-3">
                      <p className="mb-1 text-[11px] font-medium text-[#166534]">Local pending</p>
                      <p className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#14532D]">
                        {diff.after || '(empty)'}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
