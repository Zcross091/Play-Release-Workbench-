import { useMemo, useState } from 'react';
import { FORBIDDEN_403_GUIDE } from '../lib/data';
import { computeListingDiffs, redactSecrets } from '../lib/diff';
import { CLI_COMMANDS, simulateCliOutput } from '../lib/generators';
import type {
  ImageAsset,
  ListingContent,
  PlayReleaseConfig,
  TrackRelease,
  ValidationIssue,
} from '../lib/types';
import { CopyButton } from './CopyButton';

interface CommandRunnerViewProps {
  config: PlayReleaseConfig;
  listings: ListingContent[];
  remoteListings: Record<string, ListingContent>;
  images: ImageAsset[];
  issues: ValidationIssue[];
  tracks: TrackRelease[];
  generatedNotesText: string;
}

export function CommandRunnerView({
  config,
  listings,
  remoteListings,
  images,
  issues,
  tracks,
  generatedNotesText,
}: CommandRunnerViewProps) {
  const [selectedCmd, setSelectedCmd] = useState('validate');
  const [dryRun, setDryRun] = useState(true);
  const [jsonMode, setJsonMode] = useState(false);
  const [rawLogSample, setRawLogSample] = useState('');

  const cmdDef = CLI_COMMANDS.find((c) => c.id === selectedCmd) ?? CLI_COMMANDS[0];
  const diffs = useMemo(
    () => computeListingDiffs(listings, remoteListings),
    [listings, remoteListings]
  );

  const fullCommand = `${cmdDef.command}${dryRun ? '' : ' --dry-run=false'}${jsonMode ? ' --json' : ''}`;

  const output = useMemo(
    () =>
      simulateCliOutput({
        commandId: selectedCmd,
        dryRun,
        jsonMode,
        config,
        issues,
        diffs,
        images,
        tracks,
        generatedNotesText,
      }),
    [selectedCmd, dryRun, jsonMode, config, issues, diffs, images, tracks, generatedNotesText]
  );

  const redactedPreview = useMemo(() => redactSecrets(rawLogSample), [rawLogSample]);

  return (
    <div className="space-y-8">
      <div className="border-b border-[#E5E7EB] pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-[#111827]">Command Runner</h1>
        <p className="text-sm text-[#4B5563]">
          Preview every command against your current workspace state.{' '}
          <span className="font-mono text-xs">--dry-run</span> is enabled by default in v0.1.
        </p>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Command list */}
        <div className="min-w-0 overflow-hidden rounded-lg border border-[#E5E7EB] bg-white lg:col-span-4">
          <div className="border-b border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2 text-xs font-semibold text-[#111827]">
            Command reference
          </div>
          <div className="divide-y divide-[#E5E7EB] max-h-[460px] overflow-y-auto">
            {CLI_COMMANDS.map((cmd) => {
              const active = cmd.id === selectedCmd;
              return (
                <button
                  key={cmd.id}
                  type="button"
                  onClick={() => setSelectedCmd(cmd.id)}
                  className={`flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors ${
                    active ? 'bg-[#F0FDFA] text-[#0F766E]' : 'text-[#111827] hover:bg-[#F9FAFB]'
                  }`}
                >
                  <span className="font-mono text-xs font-medium">{cmd.label}</span>
                  <span className="text-[11px] text-[#6B7280] whitespace-nowrap">
                    {cmd.networkRequired ? 'Play API' : 'Local only'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Terminal output */}
        <div className="flex min-w-0 flex-col space-y-4 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-white p-4">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-xs font-semibold text-[#111827] break-all">
                $ {fullCommand}
              </p>
              <p className="mt-1 text-xs text-[#4B5563]">{cmdDef.description}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setDryRun((v) => !v)}
                className={`rounded-md border px-2.5 py-1.5 font-mono text-xs font-medium whitespace-nowrap ${
                  dryRun
                    ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                    : 'border-[#E5E7EB] bg-white text-[#374151]'
                }`}
              >
                {dryRun ? '--dry-run' : 'live-sim'}
              </button>
              <button
                type="button"
                onClick={() => setJsonMode((v) => !v)}
                className={`rounded-md border px-2.5 py-1.5 font-mono text-xs font-medium whitespace-nowrap ${
                  jsonMode
                    ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                    : 'border-[#E5E7EB] bg-white text-[#374151]'
                }`}
              >
                --json
              </button>
              <CopyButton text={fullCommand} label="Copy" />
            </div>
          </div>

          <pre className="min-h-[280px] flex-1 overflow-x-auto rounded-lg border border-[#E5E7EB] bg-[#111827] p-4 font-mono text-xs leading-relaxed text-[#E5E7EB]">
            {output}
          </pre>
        </div>
      </div>

      {/* Secret redaction check & 403 guide */}
      <div className="grid grid-cols-1 gap-6 border-t border-[#E5E7EB] pt-6 lg:grid-cols-2">
        <section className="space-y-3 rounded-lg border border-[#E5E7EB] bg-white p-5">
          <div>
            <h2 className="text-sm font-semibold text-[#111827]">Log secret-redaction check</h2>
            <p className="text-xs text-[#4B5563]">
              Service account JSON, private keys, and OAuth tokens are scrubbed before printing.
            </p>
          </div>
          <label className="block space-y-1 text-xs font-medium text-[#374151]">
            <span>Paste a log line to test redaction</span>
            <textarea
              rows={3}
              placeholder='Paste JSON or text with tokens, client_email, or private_key...'
              value={rawLogSample}
              onChange={(e) => setRawLogSample(e.target.value)}
              className="w-full rounded-md border border-[#D1D5DB] p-2.5 font-mono text-xs text-[#111827] placeholder:text-[#9CA3AF]"
            />
          </label>
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#374151]">Redacted output</p>
            <pre className="overflow-x-auto whitespace-pre-wrap rounded-md border border-[#E5E7EB] bg-[#F9FAFB] p-2.5 font-mono text-xs text-[#111827]">
              {rawLogSample ? redactedPreview : '(output appears here)'}
            </pre>
          </div>
        </section>

        <section className="space-y-3 rounded-lg border border-[#E5E7EB] bg-white p-5">
          <div>
            <h2 className="text-sm font-semibold text-[#111827]">403 troubleshooting guide</h2>
            <p className="text-xs text-[#4B5563]">
              Actionable diagnostics returned by <span className="font-mono">auth check</span>.
            </p>
          </div>
          <div className="divide-y divide-[#E5E7EB]">
            {FORBIDDEN_403_GUIDE.map((item) => (
              <div key={item.code} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                <p className="font-mono text-xs font-semibold text-[#111827]">{item.code}</p>
                <p className="text-xs text-[#4B5563]">{item.cause}</p>
                <p className="text-xs font-medium text-[#0F766E]">{item.fix}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
