import React, { useEffect, useState } from 'react';
import {
  visualizerTelemetryStore,
  VisualizerTelemetryState,
} from './visualizerTelemetry';

/**
 * VisualizerDebugHud
 * Renders:
 * 1. Optional live top-left mini telemetry badge during drags (when enabled in Visualizer DevTools).
 * 2. Transient copy/snapshot confirmation toast when pressing F8 mid-drag.
 * Strictly isolated in /src/dev/ (Tier 10 Diagnostics z-9995, pointer-events-none).
 */
export const VisualizerDebugHud: React.FC = () => {
  const [state, setState] = useState<VisualizerTelemetryState>(() =>
    visualizerTelemetryStore.getState()
  );

  useEffect(() => {
    visualizerTelemetryStore.init();
    return visualizerTelemetryStore.subscribe(setState);
  }, []);

  const frame = state.latestFrame;
  const az = frame?.activeZone ?? null;

  return (
    <>
      {state.hudEnabled && (
        <div
          data-awe-viz-hud="true"
          className="fixed top-10 left-3 z-[9995] pointer-events-none select-none bg-neutral-950/92 border border-sky-500/40 rounded-lg px-3 py-2 shadow-2xl text-[11px] font-mono text-neutral-200 space-y-1 max-w-[440px] backdrop-blur-md"
        >
          <div className="flex items-center justify-between gap-3 border-b border-neutral-800 pb-1">
            <span className="text-sky-400 font-bold tracking-wide">
              VIZ HUD · {frame ? (frame.isDragging ? 'DRAGGING' : 'READY') : 'WAITING'}
            </span>
            <span className="text-[10px] text-neutral-400">F8: Copy Snapshot</span>
          </div>
          {frame ? (
            <>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px]">
                <span>
                  <span className="text-neutral-500">eng:</span> {frame.engineId}
                </span>
                <span>
                  <span className="text-neutral-500">prof:</span> {frame.activeProfileId}
                </span>
                <span>
                  <span className="text-neutral-500">zones:</span> {frame.zones.length}
                </span>
                {frame.pointerPos && (
                  <span>
                    <span className="text-neutral-500">ptr:</span>{' '}
                    {Math.round(frame.pointerPos.x)},{Math.round(frame.pointerPos.y)}
                  </span>
                )}
              </div>
              {az ? (
                <div className="text-[10px] text-emerald-300 break-words">
                  ★ {az.spanCount}P·{az.side.toUpperCase()} ({az.spanKind}
                  {az.flagged ? ' ⚠LOW-H' : ''}) · ghost{' '}
                  {Math.round(az.ghostRect.width)}x{Math.round(az.ghostRect.height)} ·{' '}
                  {az.cellNames.join(' + ')}
                </div>
              ) : (
                <div className="text-[10px] text-neutral-500">
                  {frame.hoveredPanelTarget
                    ? `hover panel: ${frame.hoveredPanelTarget.panelId}`
                    : frame.isDragging
                      ? 'activeZone: null'
                      : 'Drag a panel grip to inspect live zones'}
                </div>
              )}
            </>
          ) : (
            <div className="text-[10px] text-neutral-400">
              Drag any panel grip to stream live visualizer telemetry.
            </div>
          )}
        </div>
      )}

      {state.toastMessage && (
        <div
          data-awe-viz-toast="true"
          className="fixed bottom-16 left-1/2 -translate-x-1/2 z-[9995] pointer-events-none select-none bg-emerald-950/95 border border-emerald-400/70 text-emerald-100 px-3.5 py-1.5 rounded-full text-xs font-mono font-semibold shadow-2xl"
        >
          {state.toastMessage}
        </div>
      )}
    </>
  );
};

export default VisualizerDebugHud;
