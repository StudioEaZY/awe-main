import React from 'react';
import { VisualizerRenderProps } from '../../../toolkit/VisualizerOverlayHost';
import { SeamSpanKind, SeamZone } from '../../../toolkit/engine/types';
import { getConcentricEdgeLadder } from '../../../toolkit/engine/seamZoneEngine';
import { ClampedFloatingBadge, ContextualTabOverlay } from './ContextualTabOverlay';

const SPAN_COLORS: Record<
  SeamSpanKind,
  { readonly color: string; readonly bg: string; readonly bgActive: string; readonly borderStyle: string }
> = {
  full: {
    color: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.22)',
    bgActive: 'rgba(56, 189, 248, 0.62)',
    borderStyle: 'solid',
  },
  multi: {
    color: '#10b981',
    bg: 'rgba(16, 185, 129, 0.22)',
    bgActive: 'rgba(16, 185, 129, 0.62)',
    borderStyle: 'solid',
  },
  single: {
    color: '#a855f7',
    bg: 'rgba(168, 85, 247, 0.20)',
    bgActive: 'rgba(168, 85, 247, 0.60)',
    borderStyle: 'dashed',
  },
  flagged: {
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.26)',
    bgActive: 'rgba(245, 158, 11, 0.66)',
    borderStyle: 'dashed',
  },
};

const SIDE_SHORT: Record<SeamZone['side'], string> = {
  top: 'T',
  bottom: 'B',
  left: 'L',
  right: 'R',
};

const SIDE_LABEL: Record<SeamZone['side'], string> = {
  top: 'Top',
  bottom: 'Bottom',
  left: 'Left',
  right: 'Right',
};

/**
 * SeamBandsVisualizer (Phase 4 Default)
 * Renders concentric 1P / 2P / 3P+ / FULL / LOW-H seam bands + live Ghost Drop Preview.
 * Contextual header/handle tab stacking always takes priority and hides bands when active.
 */
export const SeamBandsVisualizer: React.FC<VisualizerRenderProps> = ({
  zones,
  activeZone,
  contextualTabTarget,
  dropPolicy,
}) => {
  if (contextualTabTarget) {
    return <ContextualTabOverlay target={contextualTabTarget} />;
  }

  const ladderKeys = activeZone
    ? new Set(getConcentricEdgeLadder(activeZone, zones).map((z) => z.key))
    : null;

  return (
    <div data-visualizer="seam-bands" className="fixed inset-0 pointer-events-none">
      {/* Concentric seam bands */}
      {zones.map((z) => {
        const isHovered = activeZone?.key === z.key;
        const isInLadder = Boolean(ladderKeys?.has(z.key));
        const styleDef = SPAN_COLORS[z.spanKind];
        const showLabel =
          (z.rect.width >= 34 && z.rect.height >= 8) ||
          (z.rect.height >= 34 && z.rect.width >= 8) ||
          z.flagged;
        const isVerticalLabel = z.rect.height > z.rect.width * 2 && z.rect.width < 22;

        return (
          <div
            key={z.key}
            style={{
              position: 'fixed',
              left: `${z.rect.x}px`,
              top: `${z.rect.y}px`,
              width: `${z.rect.width}px`,
              height: `${z.rect.height}px`,
              opacity: isHovered ? 1 : isInLadder ? 0.94 : 0.72,
              backgroundColor: isHovered ? styleDef.bgActive : styleDef.bg,
              border: `1.5px ${styleDef.borderStyle} ${styleDef.color}`,
              boxShadow: isHovered ? `0 0 12px ${styleDef.color}99` : undefined,
            }}
            className={`${isHovered ? 'z-[815]' : 'z-[810]'} rounded-[3px] flex items-center justify-center overflow-hidden transition-opacity duration-75`}
          >
            {showLabel && (
              <span
                style={{
                  color: z.flagged ? '#fef3c7' : '#f8fafc',
                  textShadow: '0 1px 2px rgba(0,0,0,0.9)',
                  writingMode: isVerticalLabel ? 'vertical-rl' : undefined,
                  transform: isVerticalLabel ? 'rotate(180deg)' : undefined,
                }}
                className="font-mono text-[8px] font-semibold tracking-tight whitespace-nowrap px-0.5 select-none leading-none"
              >
                {z.flagged ? `⚠ ${z.spanCount}P·${SIDE_SHORT[z.side]}` : `${z.spanCount}P·${SIDE_SHORT[z.side]}`}
              </span>
            )}
          </div>
        );
      })}

      {/* Ghost Drop Preview + Always-On-Top Clamped Text Helper */}
      {activeZone && (() => {
        const hz = activeZone;
        const styleDef = SPAN_COLORS[hz.spanKind];
        const blocked = hz.flagged && !dropPolicy.allowFlaggedZones;
        const ladder = getConcentricEdgeLadder(hz, zones);
        const ladderIdx = Math.max(0, ladder.findIndex((item) => item.key === hz.key));
        const ringTag = ladder.length > 1 ? `[Ring ${ladderIdx + 1}/${ladder.length}] ` : '';
        const helperText = hz.badgeOverride
          ? hz.badgeOverride
          : blocked
            ? `⚠ LOW-H (${Math.round(hz.trueHeight)}px < ${dropPolicy.minHeightThreshold}px)`
            : `${ringTag}${hz.spanCount}P ${SIDE_LABEL[hz.side]}: ${hz.cellNames.join(' + ')}`;

        return (
          <>
            <div
              style={{
                position: 'fixed',
                left: `${Math.round(hz.ghostRect.x)}px`,
                top: `${Math.round(hz.ghostRect.y)}px`,
                width: `${Math.round(hz.ghostRect.width)}px`,
                height: `${Math.round(hz.ghostRect.height)}px`,
                border: blocked ? '2px dashed #f59e0b' : `2px solid ${styleDef.color}`,
                backgroundColor: blocked ? 'rgba(120, 53, 15, 0.35)' : `${styleDef.color}30`,
                boxShadow: blocked
                  ? '0 0 0 1px rgba(245, 158, 11, 0.5) inset'
                  : `0 0 22px ${styleDef.color}44`,
              }}
              className="z-[830] rounded-lg transition-all duration-75"
            />
            <ClampedFloatingBadge
              anchorRect={hz.ghostRect}
              text={helperText}
              tone={blocked ? 'blocked' : 'default'}
            />
          </>
        );
      })()}
    </div>
  );
};

export default SeamBandsVisualizer;
