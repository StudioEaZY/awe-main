import React from 'react';
import { VisualizerRenderProps } from '../../../toolkit/VisualizerOverlayHost';
import { SeamSpanKind } from '../../../toolkit/engine/types';
import { globalVisualizerRegistry } from '../../../toolkit/engine/visualizerRegistry';
import { ContextualTabOverlay } from '../../visualizers/ContextualTabOverlay';

export const SEAM_EDGE_LINE_VISUALIZER_ID = 'awe.viz.edge-line-exp';

const LINE_COLORS: Record<SeamSpanKind, string> = {
  full: '#38bdf8',
  multi: '#10b981',
  single: '#a855f7',
  flagged: '#f59e0b',
};

/**
 * SeamEdgeLineVisualizer (@experimental — incubated in Labs)
 * Silent in open space (`activeZone === null`). When hovering a 1P / 2P / 3P+ / FULL seam,
 * renders a single edge line whose length smoothly expands or shrinks to match the active span.
 */
export const SeamEdgeLineVisualizer: React.FC<VisualizerRenderProps> = ({
  activeZone,
  contextualTabTarget,
  dropPolicy,
}) => {
  if (contextualTabTarget) {
    return <ContextualTabOverlay target={contextualTabTarget} />;
  }
  if (!activeZone) return null;

  const isHoriz = activeZone.isHorizEdge;
  const blocked = activeZone.flagged && !dropPolicy.allowFlaggedZones;
  const color = LINE_COLORS[activeZone.spanKind];
  const length = Math.max(8, activeZone.spanEnd - activeZone.spanStart);

  const lineLeft = isHoriz ? activeZone.spanStart : Math.round(activeZone.axisPos - 2);
  const lineTop = isHoriz ? Math.round(activeZone.axisPos - 2) : activeZone.spanStart;
  const lineWidth = isHoriz ? length : 4;
  const lineHeight = isHoriz ? 4 : length;

  // Offset pill cleanly inward from boundary/seam axis
  const isLowSide = activeZone.side === 'top' || activeZone.side === 'left';
  const midCross = activeZone.spanStart + length / 2;
  const pillLeft = isHoriz
    ? midCross
    : activeZone.axisPos + (isLowSide ? 14 : -14);
  const pillTop = isHoriz
    ? activeZone.axisPos + (isLowSide ? 16 : -16)
    : midCross;

  const spanBadge = blocked
    ? `⚠ LOW-H (${Math.round(activeZone.trueHeight)}px)`
    : activeZone.isFullEdge
      ? `FULL · ${activeZone.spanCount}P`
      : `${activeZone.spanCount}P`;

  return (
    <div data-visualizer="seam-edge-line-exp" className="fixed inset-0 pointer-events-none">
      {/* Expanding / Shrinking Single Edge Line */}
      <div
        style={{
          position: 'fixed',
          left: `${lineLeft}px`,
          top: `${lineTop}px`,
          width: `${lineWidth}px`,
          height: `${lineHeight}px`,
          backgroundColor: blocked ? 'rgba(245, 158, 11, 0.9)' : color,
          boxShadow: `0 0 12px ${color}aa, 0 0 2px #000`,
          borderRadius: '9999px',
          transition:
            'left 120ms cubic-bezier(0.16, 1, 0.3, 1), top 120ms cubic-bezier(0.16, 1, 0.3, 1), width 120ms cubic-bezier(0.16, 1, 0.3, 1), height 120ms cubic-bezier(0.16, 1, 0.3, 1), background-color 90ms ease',
        }}
      >
        {/* Start end-cap tick */}
        <span
          style={{
            position: 'absolute',
            left: isHoriz ? 0 : -3,
            top: isHoriz ? -3 : 0,
            width: isHoriz ? 2 : 10,
            height: isHoriz ? 10 : 2,
            backgroundColor: color,
            borderRadius: '1px',
          }}
        />
        {/* End end-cap tick */}
        <span
          style={{
            position: 'absolute',
            left: isHoriz ? undefined : -3,
            right: isHoriz ? 0 : undefined,
            top: isHoriz ? -3 : undefined,
            bottom: isHoriz ? undefined : 0,
            width: isHoriz ? 2 : 10,
            height: isHoriz ? 10 : 2,
            backgroundColor: color,
            borderRadius: '1px',
          }}
        />
      </div>

      {/* Compact span indicator pill */}
      <div
        style={{
          position: 'fixed',
          left: `${Math.round(pillLeft)}px`,
          top: `${Math.round(pillTop)}px`,
          transform: 'translate(-50%, -50%)',
          borderColor: color,
          transition:
            'left 120ms cubic-bezier(0.16, 1, 0.3, 1), top 120ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border shadow-md whitespace-nowrap ${
          blocked
            ? 'bg-amber-950/95 text-amber-200'
            : 'bg-neutral-950/95 text-white'
        }`}
      >
        {spanBadge}
      </div>
    </div>
  );
};

export function registerSeamEdgeLineExperiment(activate = false): void {
  if (!globalVisualizerRegistry.get(SEAM_EDGE_LINE_VISUALIZER_ID)) {
    globalVisualizerRegistry.register(
      {
        id: SEAM_EDGE_LINE_VISUALIZER_ID,
        name: 'Edge Line [EXP]',
        description: 'Minimal single expanding/shrinking edge indicator (silent in open space)',
        priority: 20,
        renderer: SeamEdgeLineVisualizer,
      },
      activate
    );
  }
}

export default SeamEdgeLineVisualizer;
