import React from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Layers } from 'lucide-react';
import { VisualizerRenderProps } from '../../../toolkit/VisualizerOverlayHost';
import type {
  Rect,
  SeamDropPolicy,
  SeamSide,
  SeamZone,
  VisualizerDropResolution,
} from '../../../toolkit/engine/types';
import { ClampedFloatingBadge, ContextualTabOverlay } from './ContextualTabOverlay';

export interface CompassHoveredTarget {
  readonly panelId: string;
  readonly title: string;
  readonly rect: Rect;
  readonly canTabStack: boolean;
}

const COMPASS_OFFSET = 36;
const BUTTON_HALF = 15;
const BUTTON_HIT_PAD = 8;
const PADDLE_HALF = 15;
const PADDLE_HIT_PAD = 10;

function pointInCenterSquare(
  px: number,
  py: number,
  cx: number,
  cy: number,
  halfSize: number
): boolean {
  return (
    px >= cx - halfSize &&
    px <= cx + halfSize &&
    py >= cy - halfSize &&
    py <= cy + halfSize
  );
}

function zoneTouchesPanelEdge(zone: SeamZone, panelRect: Rect, side: SeamSide): boolean {
  const tol = 14;
  const gx0 = zone.ghostRect.x;
  const gy0 = zone.ghostRect.y;
  const gx1 = zone.ghostRect.x + zone.ghostRect.width;
  const gy1 = zone.ghostRect.y + zone.ghostRect.height;
  const px0 = panelRect.x;
  const py0 = panelRect.y;
  const px1 = panelRect.x + panelRect.width;
  const py1 = panelRect.y + panelRect.height;

  const horizOverlap = Math.min(gx1, px1) - Math.max(gx0, px0) > 16;
  const vertOverlap = Math.min(gy1, py1) - Math.max(gy0, py0) > 16;

  if (side === 'left') return vertOverlap && Math.abs(gx0 - px0) <= tol;
  if (side === 'right') return vertOverlap && Math.abs(gx1 - px1) <= tol;
  if (side === 'top') return horizOverlap && Math.abs(gy0 - py0) <= tol;
  return horizOverlap && Math.abs(gy1 - py1) <= tol;
}

/**
 * Resolves the best local dock zone along `side` for `hoveredPanelTarget`,
 * working identically across SeamGrid (`app-root` sibling or nested inward) and Classic IDE rails.
 */
export function findCompassPanelSideZone(
  zones: readonly SeamZone[],
  target: CompassHoveredTarget,
  side: SeamSide
): SeamZone | null {
  let best: SeamZone | null = null;
  let bestScore = -1;

  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    if (z.side !== side || z.flagged) continue;

    const isDirectChildHost = z.hostPanelId === target.panelId;
    const isClassicRail = z.key.startsWith('classic-ide::');
    const isMatchingSibling =
      z.spanCount === 1 &&
      (z.cellNames.includes(target.title) || zoneTouchesPanelEdge(z, target.rect, side));

    if (!isDirectChildHost && !isMatchingSibling && !isClassicRail) continue;

    let score = 0;
    if (isDirectChildHost) score += 20;
    if (isMatchingSibling) score += 15;
    if (z.cellNames.includes(target.title)) score += 10;
    if (!z.targetIsFixed) score += 5;
    if (z.spanCount === 1) score += 4;
    if (isClassicRail) score += 2;

    if (score > bestScore || (score === bestScore && best && z.spanCount < best.spanCount)) {
      bestScore = score;
      best = z;
    }
  }

  return best;
}

export function getRootPerimeterZones(zones: readonly SeamZone[]): Record<SeamSide, SeamZone | null> {
  const findEdge = (side: SeamSide) =>
    zones.find(
      (z) =>
        z.side === side &&
        !z.flagged &&
        z.treeDepth === 0 &&
        z.isFullEdge &&
        !z.targetIsFixed
    ) ?? null;
  return {
    top: findEdge('top'),
    bottom: findEdge('bottom'),
    left: findEdge('left'),
    right: findEdge('right'),
  };
}

function getPaddleCenters(rootEdges: Record<SeamSide, SeamZone | null>): Record<SeamSide, { x: number; y: number } | null> {
  return {
    top: rootEdges.top
      ? {
          x: Math.round((rootEdges.top.spanStart + rootEdges.top.spanEnd) / 2),
          y: Math.round(rootEdges.top.rect.y + 20),
        }
      : null,
    bottom: rootEdges.bottom
      ? {
          x: Math.round((rootEdges.bottom.spanStart + rootEdges.bottom.spanEnd) / 2),
          y: Math.round(rootEdges.bottom.rect.y - 12),
        }
      : null,
    left: rootEdges.left
      ? {
          x: Math.round(rootEdges.left.rect.x + 20),
          y: Math.round((rootEdges.left.spanStart + rootEdges.left.spanEnd) / 2),
        }
      : null,
    right: rootEdges.right
      ? {
          x: Math.round(rootEdges.right.rect.x - 12),
          y: Math.round((rootEdges.right.spanStart + rootEdges.right.spanEnd) / 2),
        }
      : null,
  };
}

/**
 * Pure decoupled pointer target resolver for `CompassDockVisualizer`.
 * Turns both the 5-way center compass rose (N/S/E/W + Center tab stack) and the 4 outer root
 * perimeter paddles into real interactive drop zones while letting SeamGrid / Classic IDE edge
 * zones continue working cleanly when the pointer is outside the compass radius.
 */
export function resolveCompassPointerTarget(ctx: {
  readonly pointerPos: { readonly x: number; readonly y: number };
  readonly zones: readonly SeamZone[];
  readonly hoveredPanelTarget: CompassHoveredTarget | null;
  readonly dropPolicy: SeamDropPolicy;
  readonly engineHitZone: SeamZone | null;
}): VisualizerDropResolution | null {
  const { pointerPos, zones, hoveredPanelTarget } = ctx;
  const px = pointerPos.x;
  const py = pointerPos.y;

  // 1. Check outer root perimeter paddles first
  const rootEdges = getRootPerimeterZones(zones);
  const paddleCenters = getPaddleCenters(rootEdges);
  const sides: SeamSide[] = ['top', 'bottom', 'left', 'right'];
  for (let i = 0; i < sides.length; i++) {
    const side = sides[i];
    const center = paddleCenters[side];
    const edgeZone = rootEdges[side];
    if (center && edgeZone && pointInCenterSquare(px, py, center.x, center.y, PADDLE_HALF + PADDLE_HIT_PAD)) {
      return { kind: 'zone', zone: edgeZone };
    }
  }

  // 2. Check 5-way compass rose centered over the hovered panel
  if (hoveredPanelTarget) {
    const cx = Math.round(hoveredPanelTarget.rect.x + hoveredPanelTarget.rect.width / 2);
    const cy = Math.round(hoveredPanelTarget.rect.y + hoveredPanelTarget.rect.height / 2);
    const hitRadius = BUTTON_HALF + BUTTON_HIT_PAD;

    const localTop = findCompassPanelSideZone(zones, hoveredPanelTarget, 'top') ?? rootEdges.top;
    if (localTop && pointInCenterSquare(px, py, cx, cy - COMPASS_OFFSET, hitRadius)) {
      return { kind: 'zone', zone: localTop };
    }

    const localBottom = findCompassPanelSideZone(zones, hoveredPanelTarget, 'bottom') ?? rootEdges.bottom;
    if (localBottom && pointInCenterSquare(px, py, cx, cy + COMPASS_OFFSET, hitRadius)) {
      return { kind: 'zone', zone: localBottom };
    }

    const localLeft = findCompassPanelSideZone(zones, hoveredPanelTarget, 'left') ?? rootEdges.left;
    if (localLeft && pointInCenterSquare(px, py, cx - COMPASS_OFFSET, cy, hitRadius)) {
      return { kind: 'zone', zone: localLeft };
    }

    const localRight = findCompassPanelSideZone(zones, hoveredPanelTarget, 'right') ?? rootEdges.right;
    if (localRight && pointInCenterSquare(px, py, cx + COMPASS_OFFSET, cy, hitRadius)) {
      return { kind: 'zone', zone: localRight };
    }

    if (
      hoveredPanelTarget.canTabStack &&
      pointInCenterSquare(px, py, cx, cy, BUTTON_HALF + 6)
    ) {
      return { kind: 'tab-stack', targetPanelId: hoveredPanelTarget.panelId };
    }
  }

  // Outside compass buttons -> yield to normal SeamGrid / Classic IDE edge hit-testing
  return null;
}

/**
 * CompassDockVisualizer
 * Interactive desktop 5-way Docking Compass rose (N/S/E/W/Center-Tab) + outer root edge paddles,
 * powered strictly by `SeamZone[]` and decoupled from spatial profiles or engines.
 */
export const CompassDockVisualizer: React.FC<VisualizerRenderProps> = ({
  zones,
  activeZone,
  hoveredPanelTarget,
  contextualTabTarget,
  visualizerDropResolution,
  pointerPos,
  dropPolicy,
}) => {
  if (contextualTabTarget) {
    return <ContextualTabOverlay target={contextualTabTarget} />;
  }

  const rootEdges = getRootPerimeterZones(zones);
  const paddleCenters = getPaddleCenters(rootEdges);

  const compassCenter = hoveredPanelTarget
    ? {
        x: Math.round(hoveredPanelTarget.rect.x + hoveredPanelTarget.rect.width / 2),
        y: Math.round(hoveredPanelTarget.rect.y + hoveredPanelTarget.rect.height / 2),
      }
    : null;

  const localNorth = hoveredPanelTarget ? findCompassPanelSideZone(zones, hoveredPanelTarget, 'top') : null;
  const localSouth = hoveredPanelTarget ? findCompassPanelSideZone(zones, hoveredPanelTarget, 'bottom') : null;
  const localWest = hoveredPanelTarget ? findCompassPanelSideZone(zones, hoveredPanelTarget, 'left') : null;
  const localEast = hoveredPanelTarget ? findCompassPanelSideZone(zones, hoveredPanelTarget, 'right') : null;

  const isHoveringRoseDir = (dx: number, dy: number): boolean => {
    if (!compassCenter || !pointerPos) return false;
    return pointInCenterSquare(
      pointerPos.x,
      pointerPos.y,
      compassCenter.x + dx,
      compassCenter.y + dy,
      BUTTON_HALF + BUTTON_HIT_PAD
    );
  };

  const showCenterTabPreview = Boolean(
    visualizerDropResolution?.kind === 'tab-stack' && hoveredPanelTarget?.canTabStack
  );

  const roseButtonClass = (isActive: boolean, enabled: boolean) =>
    isActive
      ? 'bg-sky-500 border-sky-200 text-white scale-110 shadow-[0_0_14px_rgba(56,189,248,0.85)]'
      : enabled
        ? 'bg-neutral-900/95 border-neutral-500 text-neutral-100'
        : 'bg-neutral-950/60 border-neutral-800 text-neutral-600';

  return (
    <div data-visualizer="compass-dock" className="fixed inset-0 pointer-events-none">
      {/* 1. Active Split Ghost Preview or Interactive Center Tab Preview */}
      {activeZone && (() => {
        const blocked = activeZone.flagged && !dropPolicy.allowFlaggedZones;
        const text = activeZone.badgeOverride
          ? activeZone.badgeOverride
          : blocked
            ? `⚠ LOW-H (${Math.round(activeZone.trueHeight)}px < ${dropPolicy.minHeightThreshold}px)`
            : `${activeZone.spanCount}P ${activeZone.side.toUpperCase()} · ${activeZone.cellNames.join(' + ')}`;
        return (
          <>
            <div
              style={{
                position: 'fixed',
                left: `${Math.round(activeZone.ghostRect.x)}px`,
                top: `${Math.round(activeZone.ghostRect.y)}px`,
                width: `${Math.round(activeZone.ghostRect.width)}px`,
                height: `${Math.round(activeZone.ghostRect.height)}px`,
              }}
              className={`z-[825] rounded-lg border-2 transition-all duration-75 ${
                blocked
                  ? 'border-dashed border-amber-400 bg-amber-500/20'
                  : 'border-sky-400 bg-sky-500/25 shadow-[0_0_24px_rgba(56,189,248,0.35)]'
              }`}
            />
            <ClampedFloatingBadge
              anchorRect={activeZone.ghostRect}
              text={text}
              tone={blocked ? 'blocked' : 'default'}
            />
          </>
        );
      })()}

      {showCenterTabPreview && hoveredPanelTarget && (
        <>
          <div
            style={{
              position: 'fixed',
              left: `${Math.round(hoveredPanelTarget.rect.x + 8)}px`,
              top: `${Math.round(hoveredPanelTarget.rect.y + 8)}px`,
              width: `${Math.max(40, Math.round(hoveredPanelTarget.rect.width - 16))}px`,
              height: `${Math.max(40, Math.round(hoveredPanelTarget.rect.height - 16))}px`,
            }}
            className="z-[825] rounded-lg border-2 border-emerald-400 bg-emerald-500/18 shadow-[0_0_24px_rgba(16,185,129,0.28)]"
          />
          <ClampedFloatingBadge
            anchorRect={hoveredPanelTarget.rect}
            text={`Stack Tab into "${hoveredPanelTarget.title}"`}
            tone="tab"
          />
        </>
      )}

      {/* 2. Interactive Root Perimeter Outer Edge Paddles */}
      {(
        [
          { side: 'top' as SeamSide, Icon: ArrowUp },
          { side: 'bottom' as SeamSide, Icon: ArrowDown },
          { side: 'left' as SeamSide, Icon: ArrowLeft },
          { side: 'right' as SeamSide, Icon: ArrowRight },
        ] as const
      ).map(({ side, Icon }) => {
        const center = paddleCenters[side];
        const edgeZone = rootEdges[side];
        if (!center || !edgeZone) return null;
        const isHit = activeZone?.key === edgeZone.key;
        return (
          <div
            key={side}
            data-compass-paddle={side}
            style={{
              position: 'fixed',
              left: `${center.x}px`,
              top: `${center.y}px`,
              transform: 'translate(-50%, -50%)',
            }}
            className={`z-[845] w-[30px] h-[30px] rounded-md border flex items-center justify-center shadow-lg transition-transform ${
              isHit
                ? 'bg-sky-500 border-sky-200 text-white scale-115 shadow-[0_0_14px_rgba(56,189,248,0.85)]'
                : 'bg-neutral-900/92 border-neutral-500 text-neutral-200'
            }`}
          >
            <Icon size={14} />
          </div>
        );
      })}

      {/* 3. Interactive Center 5-Way Compass Rose Anchored on Hovered Panel */}
      {compassCenter && (
        <div
          style={{
            position: 'fixed',
            left: `${compassCenter.x}px`,
            top: `${compassCenter.y}px`,
            transform: 'translate(-50%, -50%)',
          }}
          className="z-[850] pointer-events-none"
        >
          {/* Backdrop diamond */}
          <div
            style={{
              position: 'fixed',
              left: '0px',
              top: '0px',
              transform: 'translate(-50%, -50%) rotate(45deg)',
            }}
            className="w-20 h-20 rounded-xl bg-neutral-950/65 border border-neutral-700/80 shadow-2xl backdrop-blur-[2px]"
          />

          {/* North */}
          <div
            style={{
              position: 'fixed',
              left: '0px',
              top: `-${COMPASS_OFFSET}px`,
              transform: 'translate(-50%, -50%)',
            }}
            className={`w-[30px] h-[30px] rounded-md border flex items-center justify-center transition-transform ${roseButtonClass(
              isHoveringRoseDir(0, -COMPASS_OFFSET) && Boolean(localNorth || rootEdges.top),
              Boolean(localNorth || rootEdges.top)
            )}`}
          >
            <ArrowUp size={14} />
          </div>

          {/* South */}
          <div
            style={{
              position: 'fixed',
              left: '0px',
              top: `${COMPASS_OFFSET}px`,
              transform: 'translate(-50%, -50%)',
            }}
            className={`w-[30px] h-[30px] rounded-md border flex items-center justify-center transition-transform ${roseButtonClass(
              isHoveringRoseDir(0, COMPASS_OFFSET) && Boolean(localSouth || rootEdges.bottom),
              Boolean(localSouth || rootEdges.bottom)
            )}`}
          >
            <ArrowDown size={14} />
          </div>

          {/* West */}
          <div
            style={{
              position: 'fixed',
              left: `-${COMPASS_OFFSET}px`,
              top: '0px',
              transform: 'translate(-50%, -50%)',
            }}
            className={`w-[30px] h-[30px] rounded-md border flex items-center justify-center transition-transform ${roseButtonClass(
              isHoveringRoseDir(-COMPASS_OFFSET, 0) && Boolean(localWest || rootEdges.left),
              Boolean(localWest || rootEdges.left)
            )}`}
          >
            <ArrowLeft size={14} />
          </div>

          {/* East */}
          <div
            style={{
              position: 'fixed',
              left: `${COMPASS_OFFSET}px`,
              top: '0px',
              transform: 'translate(-50%, -50%)',
            }}
            className={`w-[30px] h-[30px] rounded-md border flex items-center justify-center transition-transform ${roseButtonClass(
              isHoveringRoseDir(COMPASS_OFFSET, 0) && Boolean(localEast || rootEdges.right),
              Boolean(localEast || rootEdges.right)
            )}`}
          >
            <ArrowRight size={14} />
          </div>

          {/* Center Tab Stack Button */}
          <div
            style={{
              position: 'fixed',
              left: '0px',
              top: '0px',
              transform: 'translate(-50%, -50%)',
            }}
            className={`w-[32px] h-[32px] rounded-md border flex items-center justify-center shadow-lg transition-transform ${
              showCenterTabPreview
                ? 'bg-emerald-500 border-emerald-200 text-white scale-115 shadow-[0_0_16px_rgba(16,185,129,0.9)]'
                : hoveredPanelTarget?.canTabStack
                  ? 'bg-neutral-900/95 border-neutral-400 text-neutral-100'
                  : 'bg-neutral-950/60 border-neutral-800 text-neutral-600'
            }`}
          >
            <Layers size={14} />
          </div>
        </div>
      )}
    </div>
  );
};

export default CompassDockVisualizer;
