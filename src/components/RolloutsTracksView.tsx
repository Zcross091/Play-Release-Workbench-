import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { checkVersionCodeConflict, validateRolloutTransition } from '../lib/validators';
import type { ReleaseStatus, TrackRelease } from '../lib/types';

interface RolloutsTracksViewProps {
  tracks: TrackRelease[];
  onAddTrack: (track: TrackRelease) => void;
  onRemoveTrack: (trackName: string) => void;
  onUpdateTrack: (trackName: string, patch: Partial<TrackRelease>) => void;
}

export function RolloutsTracksView({
  tracks,
  onAddTrack,
  onRemoveTrack,
  onUpdateTrack,
}: RolloutsTracksViewProps) {
  const [fromTrack, setFromTrack] = useState(tracks[0]?.track ?? '');
  const [toTrack, setToTrack] = useState(tracks[1]?.track ?? tracks[0]?.track ?? '');
  const [promoteFraction, setPromoteFraction] = useState('0.1');
  const [selectedTrack, setSelectedTrack] = useState(tracks[0]?.track ?? '');
  const [targetFraction, setTargetFraction] = useState('0.25');
  const [candidateCode, setCandidateCode] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const [newTrackName, setNewTrackName] = useState('');
  const [newTrackKind, setNewTrackKind] = useState<'system' | 'closed'>('system');
  const [newVersionCode, setNewVersionCode] = useState('');
  const [newVersionName, setNewVersionName] = useState('');
  const [newStatus, setNewStatus] = useState<ReleaseStatus>('completed');
  const [newFraction, setNewFraction] = useState('');

  const parsedCandidate = Number.parseInt(candidateCode, 10);
  const codeCheck =
    tracks.length > 0 && !Number.isNaN(parsedCandidate) && parsedCandidate > 0
      ? checkVersionCodeConflict(parsedCandidate, tracks)
      : null;

  const activeFrom = tracks.find((t) => t.track === fromTrack)?.track ?? tracks[0]?.track ?? '';
  const activeTo =
    tracks.find((t) => t.track === toTrack)?.track ?? tracks[1]?.track ?? tracks[0]?.track ?? '';
  const currentTrackObj = tracks.find((t) => t.track === selectedTrack) ?? tracks[0] ?? null;

  const handleAddTrack = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newTrackName.trim();
    const versionCode = Number.parseInt(newVersionCode, 10);
    if (!name) {
      setFeedback({ ok: false, message: 'Enter a track name (e.g. internal, beta, production).' });
      return;
    }
    if (tracks.some((t) => t.track === name)) {
      setFeedback({ ok: false, message: `Track '${name}' already exists.` });
      return;
    }
    if (Number.isNaN(versionCode) || versionCode <= 0) {
      setFeedback({ ok: false, message: 'Enter a positive integer versionCode.' });
      return;
    }
    const parsedFrac = newFraction.trim() ? Number.parseFloat(newFraction) : null;
    if (
      newStatus === 'inProgress' &&
      (parsedFrac === null || Number.isNaN(parsedFrac) || parsedFrac <= 0 || parsedFrac >= 1)
    ) {
      setFeedback({
        ok: false,
        message: 'Provide a rollout fraction strictly between 0 and 1 for an inProgress track.',
      });
      return;
    }

    onAddTrack({
      track: name,
      kind: newTrackKind,
      versionCode,
      versionName: newVersionName.trim() || `${versionCode}`,
      status: newStatus,
      userFraction: newStatus === 'inProgress' ? parsedFrac : null,
      releaseNotesSummary: '',
      updatedAt: 'Added manually',
      hasMappingFile: false,
      signingMatch: 'unknown',
    });

    if (!fromTrack) setFromTrack(name);
    if (!selectedTrack) setSelectedTrack(name);
    setNewTrackName('');
    setNewVersionCode('');
    setNewVersionName('');
    setNewFraction('');
    setFeedback({ ok: true, message: `Added track '${name}' at versionCode v${versionCode}.` });
  };

  const handlePromote = (e: React.FormEvent) => {
    e.preventDefault();
    const source = tracks.find((t) => t.track === activeFrom);
    const dest = tracks.find((t) => t.track === activeTo);
    const fraction = Number.parseFloat(promoteFraction);
    if (!source || !dest) {
      setFeedback({ ok: false, message: 'Add at least two tracks to simulate a promotion.' });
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
      message: `Promoted v${source.versionCode} (${source.versionName}) from ${source.track} to ${dest.track} · ${isComplete ? 'completed (100%)' : `inProgress (${Math.round(fraction * 100)}%)`}.`,
    });
  };

  const applyRolloutAction = (action: 'set-fraction' | 'halt' | 'resume' | 'complete') => {
    if (!currentTrackObj) return;
    const frac =
      action === 'set-fraction' || action === 'resume' ? Number.parseFloat(targetFraction) : null;
    const result = validateRolloutTransition(currentTrackObj.status, action, frac);
    if (!result.valid) {
      setFeedback({ ok: false, message: `${currentTrackObj.track}: ${result.reason}` });
      return;
    }
    onUpdateTrack(currentTrackObj.track, {
      status: result.nextStatus ?? currentTrackObj.status,
      userFraction:
        result.nextFraction !== undefined ? result.nextFraction : currentTrackObj.userFraction,
      updatedAt: 'Just now (simulated)',
    });
    setFeedback({ ok: true, message: `${currentTrackObj.track}: ${result.reason}` });
  };

  return (
    <div className="min-w-0 space-y-6">
      <div className="border-b border-[#E5E7EB] pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-[#111827]">
          Rollouts &amp; Tracks
        </h1>
        <p className="text-sm text-[#4B5563]">
          Add your real Play Console tracks to check versionCode conflicts before uploading and
          simulate staged rollout transitions.
        </p>
      </div>

      {/* Add track form */}
      <form
        onSubmit={handleAddTrack}
        className="space-y-3 rounded-lg border border-[#E5E7EB] bg-white p-5"
      >
        <h2 className="text-sm font-semibold text-[#111827]">Add track</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <label className="space-y-1 text-xs font-medium text-[#374151]">
            <span>Track name</span>
            <input
              type="text"
              value={newTrackName}
              onChange={(e) => setNewTrackName(e.target.value)}
              placeholder="internal"
              className="w-full rounded-md border border-[#D1D5DB] px-2.5 py-1.5 font-mono text-xs text-[#111827]"
            />
          </label>
          <label className="space-y-1 text-xs font-medium text-[#374151]">
            <span>Kind</span>
            <select
              value={newTrackKind}
              onChange={(e) => setNewTrackKind(e.target.value as 'system' | 'closed')}
              className="w-full rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs text-[#111827]"
            >
              <option value="system">system</option>
              <option value="closed">closed</option>
            </select>
          </label>
          <label className="space-y-1 text-xs font-medium text-[#374151]">
            <span>versionCode</span>
            <input
              type="number"
              min="1"
              value={newVersionCode}
              onChange={(e) => setNewVersionCode(e.target.value)}
              placeholder="1"
              className="w-full rounded-md border border-[#D1D5DB] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#111827]"
            />
          </label>
          <label className="space-y-1 text-xs font-medium text-[#374151]">
            <span>versionName</span>
            <input
              type="text"
              value={newVersionName}
              onChange={(e) => setNewVersionName(e.target.value)}
              placeholder="1.0.0"
              className="w-full rounded-md border border-[#D1D5DB] px-2.5 py-1.5 font-mono text-xs text-[#111827]"
            />
          </label>
          <label className="space-y-1 text-xs font-medium text-[#374151]">
            <span>Status</span>
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value as ReleaseStatus)}
              className="w-full rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1.5 font-mono text-xs text-[#111827]"
            >
              <option value="completed">completed</option>
              <option value="inProgress">inProgress</option>
              <option value="draft">draft</option>
              <option value="halted">halted</option>
            </select>
          </label>
          <label className="space-y-1 text-xs font-medium text-[#374151]">
            <span>Fraction (0–1)</span>
            <input
              type="number"
              step="0.05"
              value={newFraction}
              onChange={(e) => setNewFraction(e.target.value)}
              placeholder={newStatus === 'inProgress' ? '0.1' : 'optional'}
              disabled={newStatus !== 'inProgress'}
              className="w-full rounded-md border border-[#D1D5DB] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#111827] disabled:bg-[#F3F4F6]"
            />
          </label>
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-md bg-[#0F766E] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#0D625C]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add track</span>
        </button>
      </form>

      {/* Multi-track status table */}
      <div className="w-full overflow-x-auto rounded-lg border border-[#E5E7EB] bg-white">
        <table className="w-full min-w-[640px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-xs font-medium text-[#6B7280]">
              <th className="px-4 py-2.5">Track</th>
              <th className="px-4 py-2.5">Version</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5 text-right">Rollout</th>
              <th className="px-4 py-2.5">Symbols</th>
              <th className="px-4 py-2.5">Signing</th>
              <th className="px-4 py-2.5 text-right">Remove</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E7EB]">
            {tracks.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-xs text-[#6B7280]">
                  No tracks added yet. Enter your current Play Console tracks above to check
                  versionCode conflicts and test rollouts.
                </td>
              </tr>
            ) : (
              tracks.map((track) => (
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
                    {track.userFraction !== null
                      ? `${Math.round(track.userFraction * 100)}%`
                      : '100%'}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#4B5563] whitespace-nowrap">
                    {track.hasMappingFile ? 'mapping.txt' : 'Not attached'}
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
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onRemoveTrack(track.track)}
                      aria-label={`Remove track ${track.track}`}
                      className="rounded p-1 text-[#6B7280] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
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

      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Promote form */}
        <form
          onSubmit={handlePromote}
          className="min-w-0 space-y-4 rounded-lg border border-[#E5E7EB] bg-white p-5"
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
                value={activeFrom}
                disabled={tracks.length === 0}
                onChange={(e) => setFromTrack(e.target.value)}
                className="w-full rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1.5 font-mono text-xs disabled:bg-[#F3F4F6]"
              >
                {tracks.length === 0 ? (
                  <option value="">No tracks</option>
                ) : (
                  tracks.map((t) => (
                    <option key={t.track} value={t.track}>
                      {t.track} (v{t.versionCode})
                    </option>
                  ))
                )}
              </select>
            </label>
            <label className="block space-y-1 text-xs font-medium text-[#374151]">
              <span>To track</span>
              <select
                value={activeTo}
                disabled={tracks.length === 0}
                onChange={(e) => setToTrack(e.target.value)}
                className="w-full rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1.5 font-mono text-xs disabled:bg-[#F3F4F6]"
              >
                {tracks.length === 0 ? (
                  <option value="">No tracks</option>
                ) : (
                  tracks.map((t) => (
                    <option key={t.track} value={t.track}>
                      {t.track} (v{t.versionCode})
                    </option>
                  ))
                )}
              </select>
            </label>
            <label className="block space-y-1 text-xs font-medium text-[#374151]">
              <span>User fraction (0.01 – 1.0)</span>
              <input
                type="number"
                step="0.05"
                value={promoteFraction}
                disabled={tracks.length === 0}
                onChange={(e) => setPromoteFraction(e.target.value)}
                className="w-full rounded-md border border-[#D1D5DB] px-2.5 py-1.5 font-mono text-xs tabular-nums disabled:bg-[#F3F4F6]"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={tracks.length < 2}
            className="w-full rounded-md bg-[#0F766E] px-3 py-2 text-xs font-medium text-white hover:bg-[#0D625C] disabled:opacity-50"
          >
            Simulate promote
          </button>
        </form>

        {/* Rollout state machine */}
        <div className="min-w-0 space-y-4 rounded-lg border border-[#E5E7EB] bg-white p-5">
          <div>
            <h2 className="text-sm font-semibold text-[#111827]">Rollout state machine</h2>
            <p className="text-xs text-[#6B7280]">
              Tests <span className="font-mono">rollout set</span>,{' '}
              <span className="font-mono">halt</span>, resume, and complete rules.
            </p>
          </div>
          <div className="space-y-3">
            <label className="block space-y-1 text-xs font-medium text-[#374151]">
              <span>Track</span>
              <select
                value={currentTrackObj?.track ?? ''}
                disabled={!currentTrackObj}
                onChange={(e) => setSelectedTrack(e.target.value)}
                className="w-full rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1.5 font-mono text-xs disabled:bg-[#F3F4F6]"
              >
                {!currentTrackObj ? (
                  <option value="">No tracks</option>
                ) : (
                  tracks.map((t) => (
                    <option key={t.track} value={t.track}>
                      {t.track} ({t.status})
                    </option>
                  ))
                )}
              </select>
            </label>
            <label className="block space-y-1 text-xs font-medium text-[#374151]">
              <span>Target fraction (0 &lt; x &lt; 1)</span>
              <input
                type="number"
                step="0.05"
                value={targetFraction}
                disabled={!currentTrackObj}
                onChange={(e) => setTargetFraction(e.target.value)}
                className="w-full rounded-md border border-[#D1D5DB] px-2.5 py-1.5 font-mono text-xs tabular-nums disabled:bg-[#F3F4F6]"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!currentTrackObj}
              onClick={() => applyRolloutAction('set-fraction')}
              className="rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#F3F4F6] disabled:opacity-50"
            >
              Set fraction
            </button>
            <button
              type="button"
              disabled={!currentTrackObj}
              onClick={() => applyRolloutAction('halt')}
              className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEE2E2] disabled:opacity-50"
            >
              Halt rollout
            </button>
            <button
              type="button"
              disabled={!currentTrackObj}
              onClick={() => applyRolloutAction('resume')}
              className="rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#F3F4F6] disabled:opacity-50"
            >
              Resume
            </button>
            <button
              type="button"
              disabled={!currentTrackObj}
              onClick={() => applyRolloutAction('complete')}
              className="rounded-md border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-1.5 text-xs font-medium text-[#166534] hover:bg-[#DCFCE7] disabled:opacity-50"
            >
              Complete 100%
            </button>
          </div>
        </div>

        {/* Version code conflict check */}
        <div className="min-w-0 space-y-4 rounded-lg border border-[#E5E7EB] bg-white p-5">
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
              min="1"
              value={candidateCode}
              onChange={(e) => setCandidateCode(e.target.value)}
              placeholder="e.g. 2"
              className="w-full rounded-md border border-[#D1D5DB] px-2.5 py-1.5 font-mono text-xs tabular-nums"
            />
          </label>
          <p
            className={`rounded-md border p-3 text-xs leading-relaxed ${
              !codeCheck
                ? 'border-[#E5E7EB] bg-[#F9FAFB] text-[#4B5563]'
                : codeCheck.conflict
                  ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                  : 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
            }`}
          >
            {codeCheck
              ? codeCheck.message
              : tracks.length === 0
                ? 'Add your current tracks above first, then enter a candidate versionCode to check for conflicts.'
                : 'Enter a positive integer versionCode to check against your tracks.'}
          </p>
        </div>
      </div>
    </div>
  );
}
