import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Eye,
  FileJson,
  Radio,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import {
  computeVisualizerDiagnostics,
  copyTextToClipboard,
  formatVisualizerDebugJson,
  formatVisualizerDebugMarkdown,
  visualizerTelemetryStore,
  VisualizerTelemetryState,
} from '../visualizerTelemetry';

interface VisualizerDevToolsTabProps {
  activeDemo: string;
}

type FrameSource = 'last-hovered' | 'last-drag' | 'latest' | number;

export default function VisualizerDevToolsTab({ activeDemo }: VisualizerDevToolsTabProps) {
  const [telemetry, setTelemetry] = useState<VisualizerTelemetryState>(() =>
    visualizerTelemetryStore.getState()
  );
  const [source, setSource] = useState<FrameSource>('last-hovered');
  const [includeAllZones, setIncludeAllZones] = useState(false);
  const [issueNote, setIssueNote] = useState('');
  const [copiedMode, setCopiedMode] = useState<'md' | 'json' | null>(null);

  useEffect(() => {
    visualizerTelemetryStore.init();
    return visualizerTelemetryStore.subscribe(setTelemetry);
  }, []);

  const selectedFrame = useMemo(() => {
    if (typeof source === 'number') {
      return telemetry.snapshots.find((s) => s.id === source)?.frame ?? null;
    }
    if (source === 'last-hovered') {
      return telemetry.lastHoveredZoneFrame ?? telemetry.lastDragFrame ?? telemetry.latestFrame;
    }
    if (source === 'last-drag') {
      return telemetry.lastDragFrame ?? telemetry.latestFrame;
    }
    return telemetry.latestFrame;
  }, [source, telemetry]);

  const markdownReport = useMemo(() => {
    if (!selectedFrame) return '';
    return formatVisualizerDebugMarkdown(selectedFrame, {
      includeAllZones,
      activeDemo,
      note: issueNote,
    });
  }, [selectedFrame, includeAllZones, activeDemo, issueNote]);

  const diagnostics = useMemo(
    () => (selectedFrame ? computeVisualizerDiagnostics(selectedFrame) : []),
    [selectedFrame]
  );

  const handleCopyMarkdown = async () => {
    if (!markdownReport) return;
    const ok = await copyTextToClipboard(markdownReport);
    if (ok) {
      setCopiedMode('md');
      setTimeout(() => setCopiedMode(null), 1600);
    }
  };

  const handleCopyJson = async () => {
    if (!selectedFrame) return;
    const ok = await copyTextToClipboard(formatVisualizerDebugJson(selectedFrame));
    if (ok) {
      setCopiedMode('json');
      setTimeout(() => setCopiedMode(null), 1600);
    }
  };

  const handleCaptureNow = () => {
    const snap = visualizerTelemetryStore.captureSnapshot();
    if (snap) {
      setSource(snap.id);
    }
  };

  const handleClearAll = () => {
    visualizerTelemetryStore.clearAll();
    setIssueNote('');
    setSource('last-hovered');
    setCopiedMode(null);
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-neutral-900/70 border border-neutral-800 rounded-xl p-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 font-bold text-neutral-100">
            <Radio size={14} className="text-sky-400" />
            <span>Visualizer DevTools & Copy-Paste Inspector</span>
          </div>
          <p className="text-[11px] text-neutral-400">
            Press <kbd className="px-1.5 py-0.5 rounded bg-neutral-950 border border-neutral-700 font-mono text-sky-300">F8</kbd>{' '}
            mid-drag to freeze &amp; copy a snapshot straight to clipboard, or drag any panel and inspect the last hovered zone here.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => visualizerTelemetryStore.setTelemetryEnabled(!telemetry.telemetryEnabled)}
            className={`cursor-pointer flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-medium transition-colors ${
              telemetry.telemetryEnabled
                ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                : 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-neutral-700'
            }`}
            title="Enable/disable continuous drag frame recording (OFF = zero drag overhead; F8 still works on demand)"
          >
            <Radio size={13} />
            <span>Recorder: {telemetry.telemetryEnabled ? 'ON' : 'OFF (0-Cost)'}</span>
          </button>

          <button
            type="button"
            onClick={() => visualizerTelemetryStore.setHudEnabled(!telemetry.hudEnabled)}
            className={`cursor-pointer flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-medium transition-colors ${
              telemetry.hudEnabled
                ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                : 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-neutral-700'
            }`}
          >
            <Eye size={13} />
            <span>Live HUD: {telemetry.hudEnabled ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={handleCaptureNow}
            disabled={!selectedFrame}
            className="cursor-pointer flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-neutral-700 bg-neutral-900 hover:bg-neutral-800 text-neutral-200 disabled:opacity-40"
          >
            <Camera size={13} />
            <span>Freeze</span>
          </button>

          <button
            type="button"
            onClick={handleClearAll}
            disabled={!selectedFrame && telemetry.snapshots.length === 0 && !issueNote}
            className="cursor-pointer flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-neutral-800 bg-neutral-950 hover:border-rose-500/60 hover:text-rose-300 text-neutral-300 disabled:opacity-40 transition-colors"
            title="Clear all captured frames, snapshots, and notes"
          >
            <Trash2 size={13} />
            <span>Clear</span>
          </button>

          <button
            type="button"
            onClick={handleCopyMarkdown}
            disabled={!selectedFrame}
            className="cursor-pointer flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold disabled:opacity-40 shadow-sm"
          >
            {copiedMode === 'md' ? <Check size={13} /> : <Copy size={13} />}
            <span>{copiedMode === 'md' ? 'Copied Markdown!' : 'Copy Markdown'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyJson}
            disabled={!selectedFrame}
            className="cursor-pointer flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-neutral-700 bg-neutral-900 hover:bg-neutral-800 text-neutral-200 disabled:opacity-40"
          >
            {copiedMode === 'json' ? <Check size={13} /> : <FileJson size={13} />}
            <span>{copiedMode === 'json' ? 'Copied JSON!' : 'Copy JSON'}</span>
          </button>
        </div>
      </div>

      {/* Source Selector & Issue Note */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-neutral-300 uppercase tracking-wider text-[10px]">
              Frame Source
            </span>
            {telemetry.snapshots.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  visualizerTelemetryStore.clearSnapshots();
                  setSource('last-hovered');
                }}
                className="cursor-pointer flex items-center gap-1 text-[10px] text-neutral-400 hover:text-rose-400"
              >
                <Trash2 size={11} />
                <span>Clear Snapshots</span>
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'last-hovered', label: 'Last Hovered Zone', hasData: Boolean(telemetry.lastHoveredZoneFrame) },
                { id: 'last-drag', label: 'Last Drag Frame', hasData: Boolean(telemetry.lastDragFrame) },
                { id: 'latest', label: 'Current State', hasData: Boolean(telemetry.latestFrame) },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setSource(btn.id)}
                className={`cursor-pointer px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors ${
                  source === btn.id
                    ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                    : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-neutral-200'
                }`}
              >
                {btn.label}
                {btn.hasData ? ' ●' : ''}
              </button>
            ))}

            {telemetry.snapshots.map((snap) => (
              <button
                key={snap.id}
                type="button"
                onClick={() => setSource(snap.id)}
                className={`cursor-pointer px-2.5 py-1 rounded-md border text-[11px] font-mono transition-colors ${
                  source === snap.id
                    ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                    : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-neutral-200'
                }`}
              >
                {snap.label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-3 space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="awe-viz-note" className="font-semibold text-neutral-300 uppercase tracking-wider text-[10px]">
              Optional Note (Included in Copy)
            </label>
            <label className="flex items-center gap-1.5 text-[11px] text-neutral-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeAllZones}
                onChange={(e) => setIncludeAllZones(e.target.checked)}
                className="accent-sky-500"
              />
              <span>Include all {selectedFrame?.zones.length ?? 0} zones</span>
            </label>
          </div>
          <input
            id="awe-viz-note"
            type="text"
            value={issueNote}
            onChange={(e) => setIssueNote(e.target.value)}
            placeholder="e.g. Helper text overlapped right edge when docking left of Inspector..."
            className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-950 border border-neutral-800 text-neutral-100 placeholder:text-neutral-600 focus:outline-none focus:border-sky-500 text-xs"
          />
        </div>
      </div>

      {/* Diagnostics & Preview */}
      {!selectedFrame ? (
        <div className="bg-neutral-900/40 border border-dashed border-neutral-800 rounded-xl p-8 text-center text-neutral-400 space-y-2">
          <p className="font-semibold text-neutral-200">No visualizer frame captured yet.</p>
          <p className="text-[11px]">
            Drag any panel grip handle to trigger a visualizer. The last hovered zone is automatically retained here, or press{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-neutral-950 border border-neutral-700 font-mono text-sky-300">F8</kbd>{' '}
            mid-drag to capture &amp; copy immediately.
          </p>
        </div>
      ) : (
        <>
          {/* Quick Diagnostics Strip */}
          <div className="bg-neutral-900/60 border border-neutral-800 rounded-xl p-3 space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-amber-300 text-[11px]">
              <AlertTriangle size={13} />
              <span>Auto-Diagnostics</span>
            </div>
            <ul className="list-disc list-inside space-y-0.5 text-[11px] text-neutral-300 font-mono">
              {diagnostics.map((d, idx) => (
                <li key={idx}>{d}</li>
              ))}
            </ul>
          </div>

          {/* Copy-Paste Markdown Preview */}
          <div className="bg-neutral-950 border border-neutral-800 rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 bg-neutral-900/80 border-b border-neutral-800">
              <span className="font-mono text-[11px] text-neutral-400">
                Copy-Paste Markdown Report ({markdownReport.length} chars)
              </span>
              <button
                type="button"
                onClick={handleCopyMarkdown}
                className="cursor-pointer text-[11px] text-sky-400 hover:text-sky-300 font-semibold"
              >
                {copiedMode === 'md' ? 'Copied!' : 'Copy to Clipboard'}
              </button>
            </div>
            <pre className="p-3 text-[11px] font-mono text-neutral-200 overflow-x-auto max-h-[380px] overflow-y-auto whitespace-pre-wrap leading-relaxed select-text">
              {markdownReport}
            </pre>
          </div>
        </>
      )}
    </div>
  );
}
