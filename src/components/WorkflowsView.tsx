import { useMemo, useState } from 'react';
import { generateInternalWorkflowYaml, generatePromoteWorkflowYaml } from '../lib/generators';
import type { PlayReleaseConfig } from '../lib/types';
import { CopyButton } from './CopyButton';

interface WorkflowsViewProps {
  config: PlayReleaseConfig;
}

const REPO_LAYOUT = `playrelease/
  src/
    cli/          # commands, argument parsing
    config/       # schema + loader (zod)
    play/         # thin wrapper over androidpublisher v3
    validate/     # pure functions: lengths, dimensions, locales
    notes/        # git log -> release notes
  test/
    unit/         # runs on every PR, zero secrets needed
    fixtures/     # scrubbed recorded Play API responses
    integration/  # manual / main only, throwaway test app
  action/         # GitHub Action wrapper
  docs/`;

const STORE_LAYOUT = `${'{listings_dir}'}/
  en-US/
    title.txt
    short_description.txt
    full_description.txt
    changelogs/default.txt
${'{images_dir}'}/
  en-US/
    icon/icon.png                   # 512x512
    featureGraphic/feature.png      # 1024x500
    phoneScreenshots/01.png         # min 320, max 3840, <= 2:1`;

export function WorkflowsView({ config }: WorkflowsViewProps) {
  const [validateBeforeBuild, setValidateBeforeBuild] = useState(true);

  const internalWorkflow = useMemo(
    () => generateInternalWorkflowYaml(config, validateBeforeBuild),
    [config, validateBeforeBuild]
  );

  const promoteWorkflow = useMemo(() => generatePromoteWorkflowYaml(config), [config]);

  const resolvedStoreLayout = STORE_LAYOUT.replace('{listings_dir}', config.store.listingsDir).replace(
    '{images_dir}',
    config.store.imagesDir
  );

  return (
    <div className="space-y-8">
      <div className="border-b border-[#E5E7EB] pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-[#111827]">
          GitHub Actions &amp; Layout
        </h1>
        <p className="text-sm text-[#4B5563]">
          Two separate workflows: validate early before building Flutter artifacts, and keep
          production promotion behind a required reviewer.
        </p>
      </div>

      {/* Internal Release workflow */}
      <section className="space-y-3">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-[#111827]">
              1. Internal release workflow
            </h2>
            <p className="text-xs text-[#4B5563]">
              Runs on <span className="font-mono">v*</span> tags with{' '}
              <span className="font-mono">fetch-depth: 0</span> for git-history notes.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#111827] whitespace-nowrap shrink-0">
            <input
              type="checkbox"
              checked={validateBeforeBuild}
              onChange={(e) => setValidateBeforeBuild(e.target.checked)}
              className="h-4 w-4 rounded border-[#D1D5DB] accent-[#0F766E]"
            />
            <span>Fail validation before Flutter build</span>
          </label>
        </div>

        <div className="overflow-hidden rounded-lg border border-[#E5E7EB] bg-[#111827]">
          <div className="flex items-center justify-between border-b border-[#1F2937] px-4 py-2.5">
            <span className="font-mono text-xs text-[#D1D5DB]">
              .github/workflows/play-internal.yml
            </span>
            <CopyButton
              text={internalWorkflow}
              label="Copy workflow"
              className="border-[#374151] bg-[#1F2937] text-[#E5E7EB] hover:bg-[#374151] hover:text-white"
            />
          </div>
          <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-[#E5E7EB]">
            {internalWorkflow}
          </pre>
        </div>
      </section>

      {/* Production Promotion workflow */}
      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-[#111827]">
            2. Manual production promotion workflow
          </h2>
          <p className="text-xs text-[#4B5563]">
            Triggered via <span className="font-mono">workflow_dispatch</span> and protected by a
            GitHub Environment with required reviewers.
          </p>
        </div>

        <div className="overflow-hidden rounded-lg border border-[#E5E7EB] bg-[#111827]">
          <div className="flex items-center justify-between border-b border-[#1F2937] px-4 py-2.5">
            <span className="font-mono text-xs text-[#D1D5DB]">
              .github/workflows/play-promote.yml
            </span>
            <CopyButton
              text={promoteWorkflow}
              label="Copy workflow"
              className="border-[#374151] bg-[#1F2937] text-[#E5E7EB] hover:bg-[#374151] hover:text-white"
            />
          </div>
          <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-[#E5E7EB]">
            {promoteWorkflow}
          </pre>
        </div>
      </section>

      {/* Repository & Store layouts */}
      <div className="grid min-w-0 grid-cols-1 gap-6 border-t border-[#E5E7EB] pt-6 lg:grid-cols-2">
        <section className="min-w-0 space-y-2">
          <h2 className="text-sm font-semibold text-[#111827]">
            Recommended CLI repository layout
          </h2>
          <p className="text-xs text-[#4B5563]">
            Keep <span className="font-mono">validate/</span> and <span className="font-mono">notes/</span> free of network calls so PRs pass with zero secrets.
          </p>
          <pre className="overflow-x-auto rounded-lg border border-[#E5E7EB] bg-white p-4 font-mono text-xs leading-relaxed text-[#111827]">
            {REPO_LAYOUT}
          </pre>
        </section>

        <section className="min-w-0 space-y-2">
          <h2 className="text-sm font-semibold text-[#111827]">
            Fastlane-compatible store folder layout
          </h2>
          <p className="text-xs text-[#4B5563]">
            Teams migrating from <span className="font-mono">fastlane supply</span> keep their existing metadata files with no moves.
          </p>
          <pre className="overflow-x-auto rounded-lg border border-[#E5E7EB] bg-white p-4 font-mono text-xs leading-relaxed text-[#111827]">
            {resolvedStoreLayout}
          </pre>
        </section>
      </div>
    </div>
  );
}
