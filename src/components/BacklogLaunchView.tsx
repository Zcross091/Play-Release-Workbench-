import { useMemo, useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import { BACKLOG_ISSUES, CHECKLIST_ITEMS } from '../lib/data';
import { IMAGE_SPECS, LIMITS_VERIFICATION, TEXT_LIMITS } from '../lib/limits';
import type { BacklogCategory, IssueStatus } from '../lib/types';

interface BacklogLaunchViewProps {
  backlogStatuses: Record<number, IssueStatus>;
  checkedItems: Record<string, boolean>;
  onUpdateIssueStatus: (id: number, status: IssueStatus) => void;
  onToggleChecklistItem: (id: string) => void;
}

const CATEGORIES: Array<'All' | BacklogCategory> = [
  'All',
  'Edits & API lifecycle',
  'Listings & text',
  'Images',
  'Releases & rollouts',
  'Notes generation',
];

export function BacklogLaunchView({
  backlogStatuses,
  checkedItems,
  onUpdateIssueStatus,
  onToggleChecklistItem,
}: BacklogLaunchViewProps) {
  const [category, setCategory] = useState<'All' | BacklogCategory>('All');
  const [goodFirstOnly, setGoodFirstOnly] = useState(false);
  const [search, setSearch] = useState('');

  const filteredIssues = useMemo(() => {
    const q = search.trim().toLowerCase();
    return BACKLOG_ISSUES.filter((issue) => {
      if (category !== 'All' && issue.category !== category) return false;
      if (goodFirstOnly && !issue.goodFirstIssue) return false;
      if (q) {
        const hay = `${issue.title} ${issue.description} ${issue.acceptance} ${issue.category}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [category, goodFirstOnly, search]);

  const securityItems = CHECKLIST_ITEMS.filter((c) => c.group === 'security');
  const launchItems = CHECKLIST_ITEMS.filter((c) => c.group === 'launch');

  const doneCount = Object.values(backlogStatuses).filter((s) => s === 'done').length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-2 border-b border-[#E5E7EB] pb-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#111827]">
            Backlog, Limits &amp; Launch
          </h1>
          <p className="text-sm text-[#4B5563]">
            All 20 Play Store platform quirks structured with acceptance criteria, single-file
            limit constants, and release checklists.
          </p>
        </div>
        <span className="font-mono text-xs text-[#6B7280] tabular-nums whitespace-nowrap">
          {doneCount} / {BACKLOG_ISSUES.length} done
        </span>
      </div>

      {/* Filters */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative w-full md:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-[#9CA3AF]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search quirks or acceptance..."
              aria-label="Search backlog issues"
              className="w-full rounded-md border border-[#D1D5DB] bg-white py-1.5 pl-8 pr-3 text-xs text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#374151] whitespace-nowrap shrink-0">
            <input
              type="checkbox"
              checked={goodFirstOnly}
              onChange={(e) => setGoodFirstOnly(e.target.checked)}
              className="h-4 w-4 rounded border-[#D1D5DB] accent-[#0F766E]"
            />
            <span>Good first issues only</span>
          </label>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                category === cat
                  ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                  : 'border-[#E5E7EB] bg-white text-[#4B5563] hover:bg-[#F9FAFB]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="w-full overflow-x-auto rounded-lg border border-[#E5E7EB] bg-white">
          <table className="w-full min-w-[600px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-xs font-medium text-[#6B7280]">
                <th className="px-4 py-2.5 w-12">#</th>
                <th className="px-4 py-2.5">Issue &amp; acceptance criteria</th>
                <th className="px-4 py-2.5">Category</th>
                <th className="px-4 py-2.5 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {filteredIssues.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-xs text-[#6B7280]">
                    No backlog items match your current filter.
                  </td>
                </tr>
              ) : (
                filteredIssues.map((issue) => {
                  const status = backlogStatuses[issue.id] ?? 'backlog';
                  return (
                    <tr key={issue.id} className="align-top hover:bg-[#F9FAFB]">
                      <td className="px-4 py-3 font-mono text-xs text-[#6B7280] tabular-nums">
                        {issue.id}
                      </td>
                      <td className="px-4 py-3 space-y-1">
                        <p className="font-medium text-[#111827] text-sm">
                          {issue.title}
                          {issue.goodFirstIssue && (
                            <span className="text-xs font-normal text-[#0F766E]">
                              {' · Good first issue'}
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-[#4B5563]">{issue.description}</p>
                        <p className="text-xs text-[#6B7280]">
                          Acceptance: {issue.acceptance}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#4B5563] whitespace-nowrap">
                        {issue.category}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <select
                          aria-label={`Status for issue ${issue.id}`}
                          value={status}
                          onChange={(e) =>
                            onUpdateIssueStatus(issue.id, e.target.value as IssueStatus)
                          }
                          className={`rounded-md border px-2 py-1 text-xs font-medium bg-white ${
                            status === 'done'
                              ? 'border-[#BBF7D0] text-[#16A34A]'
                              : status === 'planned'
                                ? 'border-[#99F6E4] text-[#0F766E]'
                                : 'border-[#D1D5DB] text-[#374151]'
                          }`}
                        >
                          <option value="backlog">Backlog</option>
                          <option value="planned">Planned</option>
                          <option value="done">Done</option>
                        </select>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Single-file constants reference */}
      <section className="space-y-3 border-t border-[#E5E7EB] pt-6">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-base font-semibold text-[#111827]">
              Limits constants (<span className="font-mono text-sm">src/lib/limits.ts</span>)
            </h2>
            <p className="text-xs text-[#92400E]">
              Drafted from Play Console conventions — verify every number against Google&apos;s live
              docs before v0.1.0.
            </p>
          </div>
          <a
            href={LIMITS_VERIFICATION.sources.androidPublisherV3}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:underline whitespace-nowrap shrink-0"
          >
            <span>androidpublisher v3 ref</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="min-w-0 overflow-x-auto rounded-lg border border-[#E5E7EB] bg-white">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] font-medium text-[#6B7280]">
                  <th className="px-4 py-2">Text field</th>
                  <th className="px-4 py-2 text-right">Max chars</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {Object.entries(TEXT_LIMITS).map(([k, v]) => (
                  <tr key={k}>
                    <td className="px-4 py-2 font-mono text-[#111827]">{k}</td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-[#111827]">
                      {v}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="min-w-0 overflow-x-auto rounded-lg border border-[#E5E7EB] bg-white">
            <table className="w-full min-w-[340px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] font-medium text-[#6B7280]">
                  <th className="px-4 py-2">imageType</th>
                  <th className="px-4 py-2">Dimension rule</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {Object.values(IMAGE_SPECS).map((spec) => (
                  <tr key={spec.type}>
                    <td className="px-4 py-2 font-mono text-[#111827] whitespace-nowrap">
                      {spec.type}
                    </td>
                    <td className="px-4 py-2 font-mono tabular-nums text-[#4B5563]">
                      {spec.exactWidth
                        ? `${spec.exactWidth}×${spec.exactHeight} exact`
                        : `${spec.minSide}–${spec.maxSide} px · <= ${spec.maxAspectRatio}:1`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Checklists */}
      <div className="grid grid-cols-1 gap-6 border-t border-[#E5E7EB] pt-6 lg:grid-cols-2">
        <section className="space-y-3 rounded-lg border border-[#E5E7EB] bg-white p-5">
          <h2 className="text-sm font-semibold text-[#111827]">Security checklist</h2>
          <div className="divide-y divide-[#E5E7EB]">
            {securityItems.map((item) => (
              <label key={item.id} className="flex items-start gap-2.5 py-2.5 first:pt-0 last:pb-0">
                <input
                  type="checkbox"
                  checked={Boolean(checkedItems[item.id])}
                  onChange={() => onToggleChecklistItem(item.id)}
                  className="mt-0.5 h-4 w-4 rounded border-[#D1D5DB] accent-[#0F766E]"
                />
                <span className="space-y-0.5">
                  <span className="block text-xs font-medium text-[#111827]">{item.title}</span>
                  <span className="block text-xs text-[#6B7280]">{item.detail}</span>
                </span>
              </label>
            ))}
          </div>
        </section>

        <section className="space-y-3 rounded-lg border border-[#E5E7EB] bg-white p-5">
          <h2 className="text-sm font-semibold text-[#111827]">Launch checklist</h2>
          <div className="divide-y divide-[#E5E7EB]">
            {launchItems.map((item) => (
              <label key={item.id} className="flex items-start gap-2.5 py-2.5 first:pt-0 last:pb-0">
                <input
                  type="checkbox"
                  checked={Boolean(checkedItems[item.id])}
                  onChange={() => onToggleChecklistItem(item.id)}
                  className="mt-0.5 h-4 w-4 rounded border-[#D1D5DB] accent-[#0F766E]"
                />
                <span className="space-y-0.5">
                  <span className="block text-xs font-medium text-[#111827]">{item.title}</span>
                  <span className="block text-xs text-[#6B7280]">{item.detail}</span>
                </span>
              </label>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
