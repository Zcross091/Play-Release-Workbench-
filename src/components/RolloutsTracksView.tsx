import { useState } from 'react';
import { checkVersionCodeConflict, validateRolloutTransition } from '../lib/validators';
import type { TrackRelease } from '../lib/types';

interface RolloutsTracksViewProps {
  tracks: TrackRelease[];
  onUpdateTrack: (trackName: string, patch: Partial<TrackRelease>) => void;
}

export function RolloutsTracksView({ tracks, onUpdateTrack }: RolloutsTracksViewProps) {
  const [fromTrack, setFromTrack] = useState('internal');
  const [toTrack, setToTrack] = useState('production');
  const [promoteFraction, setPromoteFraction] = useState('0.1');
  const [selectedTrack, setSelectedTrack] = useState('beta');
  const [targetFraction, setTargetFraction] = useState('0.25');
  const [candidateCode, setCandidateCode] = useState('141');
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const codeCheck = checkVersionCodeConflict(Number.parseInt(candidateCode, 10) || 0, tracks);
  const currentTrackObj = tracks.find((t) => t.track === selectedTrack) ?? tracks[0];

  const handlePromote = (e: React.FormEvent) => {
    e.preventDefault();
    const source = tracks.find((t) => t.track === fromTrack);
    const dest = tracks.find((t) => t.track === toTrack);
    const fraction = Number.parseFloat(promoteFraction);
    if (!source || !dest) {
      setFeedback({ ok: false, message: 'Select valid source and target tracks.' });
      return;
    }
    if (source.track === dest.track) {
      setFeedback({ ok: false, message: 'Source and target tracks must differ.' });
      return;
    }
    if (Number.isNaN(fraction) || fraction <= 0 || fraction > 1) {
      setFeedback({
        ok: false,
        message: 'Promotion fraction must be > 0 and <= 1 (use 1 for completed 100% rollout).',
      });
      return;
    }
    const isComplete = fraction === 1;
    onUpdateTrack(dest.track, {
      versionCode: source.versionCode,
      versionName: source.versionName,
      status: isComplete ? 'completed' : 'inProgress',
      userFraction: isComplete ? null : Number(fraction.toFixed(4)),
      releaseNotesSummary: source.releaseNotesSummary,
      hasMappingFile: source.hasMappingFile,
      signingMatch: source.signingMatch,
      updatedAt: 'Just now (simulated)',
    });
    setFeedback({
      ok: true,
      message: `Promoted v${source.versionCode} (${source.versionName}) from ${source.track} to ${dest.track} · ${isComplete ? 'completed (100%)' : `inProgress (${Math.round(fraction * 100)}%)`}. Release notes carried over.`,
    });
  };

  const applyRolloutAction = (action: 'set-fraction' | 'halt' | 'resume' | 'complete') => {
    const frac = action === 'set-fraction' || action === 'resume' ? Number.parseFloat(targetFraction) : null;
    const result = validateRolloutTransition(currentTrackObj.status, action, frac);
    if (!result.valid) {
      setFeedback({ ok: false, message: `${currentTrackObj.track}: ${result.reason}` });
      return;
    }
    onUpdateTrack(currentTrackObj.track, {
      status: result.nextStatus ?? currentTrackObj.status,
      userFraction: result.nextFraction !== undefined ? result.nextFraction : currentTrackObj.userFraction,
      updatedAt: 'Just now (simulated)',
    });
    setFeedback({ ok: true, message: `${currentTrackObj.track}: ${result.reason}` });
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5E7EB] pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-[#111827]">
          Rollouts &amp; Tracks
        </h1>
        <p className="text-sm text-[#4B5563]">
          Inspect all system and closed tracks, check versionCode conflicts before uploading, and
          simulate staged rollout transitions.
        </p>
      </div>

      {/* Multi-track status table */}
      <div className="overflow-x-auto rounded-lg border border-[#E5E7EB] bg-white">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-xs font-medium text-[#6B7280]">
              <th className="px-4 py-2.5">Track</th>
              <th className="px-4 py-2.5">Version</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5 text-right">Rollout</th>
              <th className="px-4 py-2.5">Symbols</th>
              <th className="px-4 py-2.5">Signing</th>
              <th className="px-4 py-2.5">Release notes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E7EB]">
            {tracks.map((track) => (
              <tr key={track.track} className="hover:bg-[#F9FAFB]">
                <td className="px-4 py-3 font-mono text-xs font-semibold text-[#111827] whitespace-nowrap">
                  {track.track}
                  {track.kind === 'closed' && (
                    <span className="font-sans font-normal text-[#6B7280]"> · closed</span>
                  )}
                </td>
                <td className="px-4 py-3 font-mono text-xs text-[#111827] tabular-nums whitespace-nowrap">
                  v{track.versionCode} · {track.versionName}
                </td>
                <td
                  className={`px-4 py-3 text-xs font-medium whitespace-nowrap ${
                    track.status === 'completed'
                      ? 'text-[#16A34A]'
                      : track.status === 'inProgress'
                        ? 'text-[#0F766E]'
                        : track.status === 'halted'
                          ? 'text-[#DC2626]'
                          : 'text-[#6B7280]'
                  }`}
                >
                  {track.status}
                </td>
                <td className="px-4 py-3 text-right font-mono text-xs text-[#111827] tabular-nums whitespace-nowrap">
                  {track.userFraction !== null ? `${Math.round(track.userFraction * 100)}%` : '100%'}
                </td>
                <td className="px-4 py-3 text-xs text-[#4B5563] whitespace-nowrap">
                  {track.hasMappingFile ? 'mapping.txt' : 'Missing'}
                </td>
                <td
                  className={`px-4 py-3 text-xs whitespace-nowrap ${
                    track.signingMatch === 'matched' ? 'text-[#4B5563]' : 'text-[#D97706]'
                  }`}
                >
                  {track.signingMatch === 'matched'
                    ? 'Upload key OK'
                    : track.signingMatch === 'mismatch'
                      ? 'Key mismatch'
                      : 'Verify upload key'}
                </td>
                <td className="px-4 py-3 text-xs text-[#4B5563] max-w-xs truncate">
                  {track.releaseNotesSummary}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {feedback && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs font-medium ${
            feedback.ok
              ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
              : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
          }`}
        >
          {feedback.message}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Promote form */}
        <form
          onSubmit={handlePromote}
          className="space-y-4 rounded-lg border border-[#E5E7EB] bg-white p-5"
        >
          <div>
            <h2 className="text-sm font-semibold text-[#111827]">Promote track</h2>
            <p className="text-xs text-[#6B7280]">
              Mirrors <span className="font-mono">playrelease promote --from --to --fraction</span>
            </p>
          </div>
          <div className="space-y-3">
            <label className="block space-y-1 text-xs font-medium text-[#374151]">
              <span>From track</span>
              <select
                value={fromTrack}
                onChange={(e) => setFromTrack(e.target.value)}
                className="w-full rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1.5 font-mono text-xs"
              >
                {tracks.map((t) => (
                  <option key={t.track} value={t.track}>
                    {t.track} (v{t.versionCode})
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-xs font-medium text-[#374151]">
              <span>To track</span>
              <select
                value={toTrack}
                onChange={(e) => setToTrack(e.target.value)}
                className="w-full rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1.5 font-mono text-xs"
              >
                {tracks.map((t) => (
                  <option key={t.track} value={t.track}>
                    {t.track} (v{t.versionCode})
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-xs font-medium text-[#374151]">
              <span>User fraction (0.01 – 1.0)</span>
              <input
                type="number"
                step="0.05"
                value={promoteFraction}
                onChange={(e) => setPromoteFraction(e.target.value)}
                className="w-full rounded-md border border-[#D1D5DB] px-2.5 py-1.5 font-mono text-xs tabular-nums"
              />
            </label>
          </div>
          <button
            type="submit"
            className="w-full rounded-md bg-[#0F766E] px-3 py-2 text-xs font-medium text-white hover:bg-[#0D625C]"
          >
            Simulate promote
          </button>
        </form>

        {/* Rollout state machine */}
        <div className="space-y-4 rounded-lg border border-[#E5E7EB] bg-white p-5">
          <div>
            <h2 className="text-sm font-semibold text-[#111827]">Rollout state machine</h2>
            <p className="text-xs text-[#6B7280]">
              Tests <span className="font-mono">rollout set</span>, <span className="font-mono">halt</span>, resume, and complete rules.
            </p>
          </div>
          <div className="space-y-3">
            <label className="block space-y-1 text-xs font-medium text-[#374151]">
              <span>Track</span>
              <select
                value={selectedTrack}
                onChange={(e) => setSelectedTrack(e.target.value)}
                className="w-full rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1.5 font-mono text-xs"
              >
                {tracks.map((t) => (
                  <option key={t.track} value={t.track}>
                    {t.track} ({t.status})
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-xs font-medium text-[#374151]">
              <span>Target fraction (0 &lt; x &lt; 1)</span>
              <input
                type="number"
                step="0.05"
                value={targetFraction}
                onChange={(e) => setTargetFraction(e.target.value)}
                className="w-full rounded-md border border-[#D1D5DB] px-2.5 py-1.5 font-mono text-xs tabular-nums"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => applyRolloutAction('set-fraction')}
              className="rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#F3F4F6]"
            >
              Set fraction
            </button>
            <button
              type="button"
              onClick={() => applyRolloutAction('halt')}
              className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEE2E2]"
            >
              Halt rollout
            </button>
            <button
              type="button"
              onClick={() => applyRolloutAction('resume')}
              className="rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#F3F4F6]"
            >
              Resume
            </button>
            <button
              type="button"
              onClick={() => applyRolloutAction('complete')}
              className="rounded-md border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-1.5 text-xs font-medium text-[#166534] hover:bg-[#DCFCE7]"
            >
              Complete 100%
            </button>
          </div>
        </div>

        {/* Version code conflict check */}
        <div className="space-y-4 rounded-lg border border-[#E5E7EB] bg-white p-5">
          <div>
            <h2 className="text-sm font-semibold text-[#111827]">Version code conflict check</h2>
            <p className="text-xs text-[#6B7280]">
              Reads the highest versionCode across all tracks before uploading an .aab.
            </p>
          </div>
          <label className="block space-y-1 text-xs font-medium text-[#374151]">
            <span>Candidate versionCode</span>
            <input
              type="number"
              value={candidateCode}
              onChange={(e) => setCandidateCode(e.target.value)}
              className="w-full rounded-md border border-[#D1D5DB] px-2.5 py-1.5 font-mono text-xs tabular-nums"
            />
          </label>
          <p
            className={`rounded-md border p-3 text-xs leading-relaxed ${
              codeCheck.conflict
                ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                : 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
            }`}
          >
            {codeCheck.message}
          </p>
        </div>
      </div>
    </div>
  );
}
