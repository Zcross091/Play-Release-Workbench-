import { useMemo } from 'react';
import { Download } from 'lucide-react';
import { generateYamlConfig } from '../lib/generators';
import { SUPPORTED_PLAY_LOCALES } from '../lib/limits';
import { generateReleaseNotes } from '../lib/notes';
import type { PlayReleaseConfig, ValidationIssue } from '../lib/types';
import { CopyButton } from './CopyButton';

const COMMIT_TYPES = ['feat', 'fix', 'perf', 'refactor', 'docs', 'chore', 'ci'];

interface ConfigNotesViewProps {
  config: PlayReleaseConfig;
  configIssues: ValidationIssue[];
  gitLog: string;
  hasPreviousTag: boolean;
  onUpdateConfig: (next: PlayReleaseConfig) => void;
  onUpdateGitLog: (value: string) => void;
  onTogglePreviousTag: (hasTag: boolean) => void;
  onApplyNotesToDefaultLocale: (text: string) => void;
  onDownloadYaml: () => void;
}

export function ConfigNotesView({
  config,
  configIssues,
  gitLog,
  hasPreviousTag,
  onUpdateConfig,
  onUpdateGitLog,
  onTogglePreviousTag,
  onApplyNotesToDefaultLocale,
  onDownloadYaml,
}: ConfigNotesViewProps) {
  const yamlOutput = useMemo(() => generateYamlConfig(config), [config]);

  const notesResult = useMemo(
    () =>
      generateReleaseNotes(gitLog, {
        allowedTypes: config.release.notes.allowedTypes,
        maxLength: config.release.notes.maxLength,
        hasPreviousTag,
      }),
    [gitLog, config.release.notes.allowedTypes, config.release.notes.maxLength, hasPreviousTag]
  );

  const toggleCommitType = (type: string) => {
    const current = config.release.notes.allowedTypes;
    const next = current.includes(type)
      ? current.filter((t) => t !== type)
      : [...current, type];
    onUpdateConfig({
      ...config,
      release: {
        ...config.release,
        notes: { ...config.release.notes, allowedTypes: next },
      },
    });
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#E5E7EB] pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-[#111827]">
          Config &amp; Release Notes
        </h1>
        <p className="text-sm text-[#4B5563]">
          Edit <span className="font-mono text-xs">playrelease.yaml</span> with live schema
          validation and generate per-locale notes from conventional commits.
        </p>
      </div>

      {/* Config builder split */}
      <div className="grid min-w-0 grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
        <section className="flex min-w-0 flex-col justify-between space-y-4 rounded-lg border border-[#E5E7EB] bg-white p-5">
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-[#111827]">playrelease.yaml settings</h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs font-medium text-[#374151]">
                <span>app.package_name</span>
                <input
                  type="text"
                  placeholder="com.example.app"
                  value={config.app.packageName}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      app: { ...config.app, packageName: e.target.value },
                    })
                  }
                  className="w-full rounded-md border border-[#D1D5DB] px-2.5 py-1.5 font-mono text-xs text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
                />
              </label>

              <label className="space-y-1 text-xs font-medium text-[#374151]">
                <span>app.default_language</span>
                <select
                  value={config.app.defaultLanguage}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      app: { ...config.app, defaultLanguage: e.target.value },
                    })
                  }
                  className="w-full rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1.5 font-mono text-xs text-[#111827] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
                >
                  {SUPPORTED_PLAY_LOCALES.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs font-medium text-[#374151]">
                <span>auth.service_account_env</span>
                <input
                  type="text"
                  value={config.auth.serviceAccountEnv}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      auth: { serviceAccountEnv: e.target.value },
                    })
                  }
                  className="w-full rounded-md border border-[#D1D5DB] px-2.5 py-1.5 font-mono text-xs text-[#111827] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
                />
              </label>

              <label className="space-y-1 text-xs font-medium text-[#374151]">
                <span>release.track</span>
                <input
                  type="text"
                  value={config.release.track}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      release: { ...config.release, track: e.target.value },
                    })
                  }
                  placeholder="internal | beta | production | closed-qa"
                  className="w-full rounded-md border border-[#D1D5DB] px-2.5 py-1.5 font-mono text-xs text-[#111827] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
                />
              </label>

              <label className="space-y-1 text-xs font-medium text-[#374151]">
                <span>release.status</span>
                <select
                  value={config.release.status}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      release: {
                        ...config.release,
                        status: e.target.value as PlayReleaseConfig['release']['status'],
                      },
                    })
                  }
                  className="w-full rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1.5 font-mono text-xs text-[#111827] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
                >
                  <option value="completed">completed</option>
                  <option value="draft">draft</option>
                  <option value="inProgress">inProgress</option>
                </select>
              </label>

              <label className="space-y-1 text-xs font-medium text-[#374151]">
                <span>release.user_fraction</span>
                <input
                  type="number"
                  step="0.05"
                  min="0"
                  max="1"
                  value={config.release.userFraction ?? ''}
                  placeholder="null (required for inProgress)"
                  onChange={(e) => {
                    const val = e.target.value.trim();
                    onUpdateConfig({
                      ...config,
                      release: {
                        ...config.release,
                        userFraction: val === '' ? null : Number(val),
                      },
                    });
                  }}
                  className="w-full rounded-md border border-[#D1D5DB] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#111827] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
                />
              </label>

              <label className="space-y-1 text-xs font-medium text-[#374151]">
                <span>notes.since_tag</span>
                <input
                  type="text"
                  placeholder="e.g. v1.0.0"
                  value={config.release.notes.sinceTag}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      release: {
                        ...config.release,
                        notes: { ...config.release.notes, sinceTag: e.target.value },
                      },
                    })
                  }
                  className="w-full rounded-md border border-[#D1D5DB] px-2.5 py-1.5 font-mono text-xs text-[#111827] placeholder:text-[#9CA3AF]"
                />
              </label>

              <label className="space-y-1 text-xs font-medium text-[#374151]">
                <span>notes.max_length</span>
                <input
                  type="number"
                  value={config.release.notes.maxLength}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      release: {
                        ...config.release,
                        notes: {
                          ...config.release.notes,
                          maxLength: Number.parseInt(e.target.value, 10) || 0,
                        },
                      },
                    })
                  }
                  className="w-full rounded-md border border-[#D1D5DB] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#111827]"
                />
              </label>
            </div>
          </div>

          {configIssues.length > 0 ? (
            <div className="space-y-1 border-t border-[#E5E7EB] pt-3">
              {configIssues.map((issue) => (
                <p
                  key={issue.id}
                  className={`text-xs font-medium ${
                    issue.severity === 'error' ? 'text-[#DC2626]' : 'text-[#92400E]'
                  }`}
                >
                  {issue.severity === 'error' ? 'Error: ' : 'Warning: '}
                  {issue.message}
                </p>
              ))}
            </div>
          ) : (
            <p className="border-t border-[#E5E7EB] pt-3 text-xs font-medium text-[#16A34A]">
              Schema valid · Ready to export playrelease.yaml
            </p>
          )}
        </section>

        <section className="flex min-w-0 flex-col rounded-lg border border-[#E5E7EB] bg-[#111827]">
          <div className="flex items-center justify-between border-b border-[#1F2937] px-4 py-2.5">
            <span className="font-mono text-xs text-[#D1D5DB]">playrelease.yaml</span>
            <div className="flex items-center gap-2">
              <CopyButton
                text={yamlOutput}
                label="Copy YAML"
                className="border-[#374151] bg-[#1F2937] text-[#E5E7EB] hover:bg-[#374151] hover:text-white"
              />
              <button
                type="button"
                onClick={onDownloadYaml}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#374151] bg-[#1F2937] px-2.5 py-1.5 text-xs font-medium text-[#E5E7EB] hover:bg-[#374151] hover:text-white whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download</span>
              </button>
            </div>
          </div>
          <pre className="flex-1 overflow-x-auto p-4 font-mono text-xs leading-relaxed text-[#E5E7EB]">
            {yamlOutput}
          </pre>
        </section>
      </div>

      {/* Git Log -> Release Notes Generator */}
      <section className="space-y-4 border-t border-[#E5E7EB] pt-6">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-base font-semibold text-[#111827]">
              Git history → Release notes generator
            </h2>
            <p className="text-sm text-[#4B5563]">
              Filters user-facing commits and fails loudly if the output exceeds{' '}
              <span className="font-mono tabular-nums">{config.release.notes.maxLength}</span>{' '}
              characters.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#374151] whitespace-nowrap shrink-0">
            <input
              type="checkbox"
              checked={hasPreviousTag}
              onChange={(e) => onTogglePreviousTag(e.target.checked)}
              className="h-4 w-4 rounded border-[#D1D5DB] accent-[#0F766E]"
            />
            <span>
              Previous tag exists
              {config.release.notes.sinceTag ? ` (${config.release.notes.sinceTag})` : ''}
            </span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-medium text-[#6B7280]">Include prefixes:</span>
          {COMMIT_TYPES.map((type) => {
            const active = config.release.notes.allowedTypes.includes(type);
            return (
              <button
                key={type}
                type="button"
                onClick={() => toggleCommitType(type)}
                className={`rounded-md border px-2.5 py-1 font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                    : 'border-[#E5E7EB] bg-white text-[#4B5563] hover:bg-[#F9FAFB]'
                }`}
              >
                {type}:
              </button>
            );
          })}
        </div>

        <div className="grid min-w-0 grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
          <div className="min-w-0 space-y-1.5">
            <label htmlFor="raw-git-log" className="text-xs font-medium text-[#374151]">
              Git log (oneline format)
            </label>
            <textarea
              id="raw-git-log"
              rows={9}
              placeholder={'Paste output from: git log --oneline\ne.g. 8f3a1c2 feat(sync): add offline mode'}
              value={gitLog}
              onChange={(e) => onUpdateGitLog(e.target.value)}
              className="w-full rounded-lg border border-[#D1D5DB] bg-white p-3 font-mono text-xs leading-relaxed text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
            />
          </div>

          <div className="flex min-w-0 flex-col justify-between space-y-3 rounded-lg border border-[#E5E7EB] bg-white p-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#111827]">
                  Generated notes ({notesResult.usedFallback ? 'first-release fallback' : `${notesResult.includedCommits.length} included, ${notesResult.skippedCommits.length} skipped`})
                </span>
                <span
                  className={`font-mono text-xs font-medium tabular-nums ${
                    notesResult.overflow ? 'text-[#DC2626]' : 'text-[#16A34A]'
                  }`}
                >
                  {notesResult.length} / {notesResult.maxLength}
                </span>
              </div>
              <pre className="min-h-[140px] whitespace-pre-wrap rounded-md border border-[#E5E7EB] bg-[#F9FAFB] p-3 font-mono text-xs leading-relaxed text-[#111827]">
                {gitLog.trim() || !hasPreviousTag
                  ? notesResult.text
                  : 'Paste git log lines on the left to generate release notes.'}
              </pre>
              {notesResult.error && (
                <p className="text-xs font-medium text-[#DC2626]">{notesResult.error}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] pt-3">
              <span className="text-[11px] text-[#6B7280]">
                Target: {config.app.defaultLanguage} changelogs/default.txt
              </span>
              <div className="flex items-center gap-2">
                <CopyButton text={notesResult.text} label="Copy notes" />
                <button
                  type="button"
                  onClick={() => onApplyNotesToDefaultLocale(notesResult.text)}
                  disabled={notesResult.overflow}
                  className="rounded-md bg-[#0F766E] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#0D625C] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  Apply to {config.app.defaultLanguage}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
