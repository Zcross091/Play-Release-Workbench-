import { ArrowRight } from 'lucide-react';
import { FASTLANE_COMPARISON, MILESTONES } from '../lib/data';
import { LIMITS_VERIFICATION } from '../lib/limits';
import type { IssueStatus, TrackRelease, ValidationIssue } from '../lib/types';

export type NavSection =
  | 'overview'
  | 'import'
  | 'validate'
  | 'config'
  | 'rollouts'
  | 'cli'
  | 'workflows'
  | 'backlog';

interface OverviewViewProps {
  packageName: string;
  hasUserData: boolean;
  localeCount: number;
  changedFieldCount: number;
  issues: ValidationIssue[];
  tracks: TrackRelease[];
  backlogStatuses: Record<number, IssueStatus>;
  onNavigate: (section: NavSection) => void;
}

export function OverviewView({
  packageName,
  hasUserData,
  localeCount,
  changedFieldCount,
  issues,
  tracks,
  backlogStatuses,
  onNavigate,
}: OverviewViewProps) {
  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const highestVersion = tracks.reduce((max, t) => Math.max(max, t.versionCode), 0);
  const doneBacklogCount = Object.values(backlogStatuses).filter((s) => s === 'done').length;
  const pkgDisplay = packageName.trim();

  return (
    <div className="min-w-0 space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E5E7EB] pb-6 md:flex-row md:items-end">
        <div className="min-w-0 max-w-2xl space-y-2">
          <p className="text-xs font-medium text-[#6B7280] break-words">
            {pkgDisplay ? `${pkgDisplay} · ` : ''}Config-as-code release studio · Zero network validation
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-[#111827] md:text-3xl text-balance">
            Validate every Play Store release before a single byte uploads
          </h1>
          <p className="text-sm leading-relaxed text-[#4B5563]">
            Built for Flutter and GitHub Actions with fastlane-compatible folders, pre-push diffs,
            git-history release notes, and explicit staged rollout guards.
          </p>
        </div>
        <div className="flex flex-wrap shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('import')}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-3.5 py-2 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F3F4F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]/40 whitespace-nowrap shrink-0"
          >
            <span>Folder &amp; GitHub</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('validate')}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#0F766E] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0D625C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]/40 whitespace-nowrap shrink-0"
          >
            <span>Open Validator</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 4-column summary row with hairline dividers */}
      <div className="grid min-w-0 grid-cols-1 divide-y divide-[#E5E7EB] rounded-lg border border-[#E5E7EB] bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        <button
          type="button"
          onClick={() => onNavigate('validate')}
          className="flex min-w-0 flex-col items-start gap-1 p-5 text-left transition-colors hover:bg-[#F9FAFB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0F766E]/40"
        >
          <span className="text-xs font-medium text-[#6B7280]">Local validation gate</span>
          <span
            className={`font-mono text-2xl font-semibold tabular-nums ${
              !hasUserData
                ? 'text-[#111827]'
                : errorCount > 0
                  ? 'text-[#DC2626]'
                  : warningCount > 0
                    ? 'text-[#D97706]'
                    : 'text-[#16A34A]'
            }`}
          >
            {!hasUserData
              ? 'Not started'
              : errorCount > 0
                ? `${errorCount} blocked`
                : warningCount > 0
                  ? `${warningCount} warn`
                  : 'Ready'}
          </span>
          <span className="text-xs text-[#6B7280] tabular-nums">
            {!hasUserData
              ? 'Import folder or add locales'
              : `${localeCount} locale${localeCount === 1 ? '' : 's'} · ${changedFieldCount} pending diff${changedFieldCount === 1 ? '' : 's'}`}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('rollouts')}
          className="flex min-w-0 flex-col items-start gap-1 p-5 text-left transition-colors hover:bg-[#F9FAFB] sm:border-l sm:border-[#E5E7EB] lg:border-l-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0F766E]/40"
        >
          <span className="text-xs font-medium text-[#6B7280]">Highest versionCode</span>
          <span className="font-mono text-2xl font-semibold text-[#111827] tabular-nums">
            {tracks.length > 0 ? `v${highestVersion}` : '—'}
          </span>
          <span className="text-xs text-[#6B7280] tabular-nums">
            {tracks.length > 0
              ? `Across ${tracks.length} track${tracks.length === 1 ? '' : 's'} · Next safe: v${highestVersion + 1}`
              : 'No tracks added yet'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('backlog')}
          className="flex min-w-0 flex-col items-start gap-1 border-[#E5E7EB] p-5 text-left transition-colors hover:bg-[#F9FAFB] sm:border-t lg:border-t-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0F766E]/40"
        >
          <span className="text-xs font-medium text-[#6B7280]">Limits verification</span>
          <span className="font-mono text-2xl font-semibold text-[#D97706]">
            {LIMITS_VERIFICATION.verifiedAgainstLiveDocs ? 'Verified' : 'Unverified'}
          </span>
          <span className="text-xs text-[#6B7280]">
            {LIMITS_VERIFICATION.verifiedAgainstLiveDocs
              ? 'Verified against live docs'
              : 'Verify against androidpublisher v3'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('backlog')}
          className="flex min-w-0 flex-col items-start gap-1 border-[#E5E7EB] p-5 text-left transition-colors hover:bg-[#F9FAFB] sm:border-l sm:border-t lg:border-l-0 lg:border-t-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0F766E]/40"
        >
          <span className="text-xs font-medium text-[#6B7280]">Issue backlog progress</span>
          <span className="font-mono text-2xl font-semibold text-[#111827] tabular-nums">
            {doneBacklogCount} / 20
          </span>
          <span className="text-xs text-[#6B7280]">Platform quirks tracked</span>
        </button>
      </div>

      {/* Honest fastlane comparison table */}
      <section className="min-w-0 space-y-3">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[#111827]">
              Honest comparison with fastlane supply
            </h2>
            <p className="text-sm text-[#4B5563]">
              Where playrelease saves time for Flutter teams — and where fastlane remains stronger.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('workflows')}
            className="text-xs font-medium text-[#0F766E] hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            View GitHub Action templates
          </button>
        </div>

        <div className="w-full overflow-x-auto rounded-lg border border-[#E5E7EB] bg-white">
          <table className="w-full min-w-[540px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-xs font-medium text-[#6B7280]">
                <th className="px-4 py-2.5">Area</th>
                <th className="px-4 py-2.5">playrelease</th>
                <th className="px-4 py-2.5">fastlane supply</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {FASTLANE_COMPARISON.map((row) => (
                <tr key={row.dimension} className="transition-colors hover:bg-[#F9FAFB]">
                  <td className="px-4 py-3 font-medium text-[#111827] whitespace-nowrap">
                    {row.dimension}
                  </td>
                  <td className="px-4 py-3 text-[#111827]">{row.playrelease}</td>
                  <td className="px-4 py-3 text-[#4B5563]">{row.fastlane}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Milestones & Scope */}
      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="min-w-0 lg:col-span-2 space-y-3">
          <h2 className="text-base font-semibold text-[#111827]">Release roadmap</h2>
          <div className="w-full overflow-x-auto rounded-lg border border-[#E5E7EB] bg-white">
            <table className="w-full min-w-[440px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-xs font-medium text-[#6B7280]">
                  <th className="px-4 py-2.5">Timeline</th>
                  <th className="px-4 py-2.5">Phase</th>
                  <th className="px-4 py-2.5">Deliverable</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {MILESTONES.map((m) => (
                  <tr key={m.week} className="hover:bg-[#F9FAFB]">
                    <td className="px-4 py-2.5 font-mono text-xs text-[#4B5563] tabular-nums whitespace-nowrap">
                      {m.week}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-[#111827] whitespace-nowrap">
                      {m.phase}
                    </td>
                    <td className="px-4 py-2.5 text-[#4B5563]">{m.output}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="min-w-0 space-y-3">
          <h2 className="text-base font-semibold text-[#111827]">v1 scope boundary</h2>
          <div className="rounded-lg border border-[#E5E7EB] bg-white p-5 space-y-4">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#111827]">In scope (v0.1 – v1.0)</p>
              <p className="text-xs leading-relaxed text-[#4B5563]">
                auth check · validate · upload .aab · listing push/pull · images push/pull · notes
                generate · diff · promote · rollout set/halt · status · GitHub Action · multi-app
                support
              </p>
            </div>
            <div className="border-t border-[#E5E7EB] pt-4 space-y-1.5">
              <p className="text-xs font-semibold text-[#111827]">Out of scope for v1</p>
              <p className="text-xs leading-relaxed text-[#4B5563]">
                Play Console analytics · reviews · pricing · in-app products · app creation. Each
                belongs in a separate focused tool.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
