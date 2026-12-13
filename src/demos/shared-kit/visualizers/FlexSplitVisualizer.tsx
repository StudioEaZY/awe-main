import React from 'react';
import { VisualizerRenderProps } from '../../../toolkit/VisualizerOverlayHost';
import type {
  Rect,
  SeamDropPolicy,
  SeamSide,
  SeamZone,
  VisualizerDropResolution,
} from '../../../toolkit/engine/types';
import { findCompassPanelSideZone, CompassHoveredTarget } from './CompassDockVisualizer';
import { ClampedFloatingBadge, ContextualTabOverlay } from './ContextualTabOverlay';

const EDGE_THRESHOLD_RATIO = 0.30;

function collectPanelSideZones(
  zones: readonly SeamZone[],
  target: CompassHoveredTarget
): Partial<Record<SeamSide, SeamZone>> {
  const out: Partial<Record<SeamSide, SeamZone>> = {};
  const sides: SeamSide[] = ['top', 'bottom', 'left', 'right'];
  for (let i = 0; i < sides.length; i++) {
    const s = sides[i];
    const match = findCompassPanelSideZone(zones, target, s);
    if (match) out[s] = match;
  }
  return out;
}

/**
 * Pure decoupled pointer resolver for `FlexSplitVisualizer`.
 * Projects the outer 30% edges of any hovered panel onto its valid `SeamZone[]`
 * (making BSP longest-edge splits, Guillotine 1P splits, and Static 2x2 caps immediately responsive
 * across the panel without needing pixel-precise 10px seam hunting), and resolves center body
 * drops to `tab-stack` when permitted by `dropPolicy.tabStackTrigger`.
 */
export function resolveFlexSplitPointerTarget(ctx: {
  readonly pointerPos: { readonly x: number; readonly y: number };
  readonly zones: readonly SeamZone[];
  readonly hoveredPanelTarget: CompassHoveredTarget | null;
  readonly dropPolicy: SeamDropPolicy;
  readonly engineHitZone: SeamZone | null;
}): VisualizerDropResolution | null {
  const { pointerPos, zones, hoveredPanelTarget, dropPolicy, engineHitZone } = ctx;

  if (engineHitZone) {
    return { kind: 'zone', zone: engineHitZone };
  }
  if (!hoveredPanelTarget) return null;

  const r = hoveredPanelTarget.rect;
  if (r.width < 16 || r.height < 16) return null;

  const sideZones = collectPanelSideZones(zones, hoveredPanelTarget);
  const relLeft = (pointerPos.x - r.x) / r.width;
  const relRight = (r.x + r.width - pointerPos.x) / r.width;
  const relTop = (pointerPos.y - r.y) / r.height;
  const relBottom = (r.y + r.height - pointerPos.y) / r.height;

  const candidates: Array<{ side: SeamSide; dist: number; zone: SeamZone }> = [];
  if (sideZones.left && relLeft >= 0 && relLeft <= EDGE_THRESHOLD_RATIO) {
    candidates.push({ side: 'left', dist: relLeft, zone: sideZones.left });
  }
  if (sideZones.right && relRight >= 0 && relRight <= EDGE_THRESHOLD_RATIO) {
    candidates.push({ side: 'right', dist: relRight, zone: sideZones.right });
  }
  if (sideZones.top && relTop >= 0 && relTop <= EDGE_THRESHOLD_RATIO) {
    candidates.push({ side: 'top', dist: relTop, zone: sideZones.top });
  }
  if (sideZones.bottom && relBottom >= 0 && relBottom <= EDGE_THRESHOLD_RATIO) {
    candidates.push({ side: 'bottom', dist: relBottom, zone: sideZones.bottom });
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => a.dist - b.dist);
    return { kind: 'zone', zone: candidates[0].zone };
  }

  const canCenterStack =
    hoveredPanelTarget.canTabStack &&
    (dropPolicy.tabStackTrigger === 'center-body' || dropPolicy.tabStackTrigger === 'both');

  if (canCenterStack) {
    return { kind: 'tab-stack', targetPanelId: hoveredPanelTarget.panelId };
  }

  return null;
}

function getEdgeRailRect(panelRect: Rect, side: SeamSide): Rect {
  const pad = 8;
  const thick = 6;
  if (side === 'left') {
    return { x: panelRect.x + 3, y: panelRect.y + pad, width: thick, height: Math.max(16, panelRect.height - pad * 2) };
  }
  if (side === 'right') {
    return { x: panelRect.x + panelRect.width - 3 - thick, y: panelRect.y + pad, width: thick, height: Math.max(16, panelRect.height - pad * 2) };
  }
  if (side === 'top') {
    return { x: panelRect.x + pad, y: panelRect.y + 3, width: Math.max(16, panelRect.width - pad * 2), height: thick };
  }
  return { x: panelRect.x + pad, y: panelRect.y + panelRect.height - 3 - thick, width: Math.max(16, panelRect.width - pad * 2), height: thick };
}

/**
 * FlexSplitVisualizer
 * Clean FlexLayout / BSP / Bounded-Grid translucent split box visualizer + subtle edge axis rails
 * showing which split edges are allowed by the active spatial profile.
 */
export const FlexSplitVisualizer: React.FC<VisualizerRenderProps> = ({
  zones,
  activeZone,
  hoveredPanelTarget,
  contextualTabTarget,
  visualizerDropResolution,
  dropPolicy,
}) => {
  if (contextualTabTarget) {
    return <ContextualTabOverlay target={contextualTabTarget} />;
  }

  const sideZones = hoveredPanelTarget ? collectPanelSideZones(zones, hoveredPanelTarget) : null;
  const availableSides = sideZones ? (Object.keys(sideZones) as SeamSide[]) : [];
  const canCenterStack =
    visualizerDropResolution?.kind === 'tab-stack' ||
    Boolean(
      !activeZone &&
        hoveredPanelTarget?.canTabStack &&
        (dropPolicy.tabStackTrigger === 'center-body' || dropPolicy.tabStackTrigger === 'both')
    );

  return (
    <div data-visualizer="flex-split" className="fixed inset-0 pointer-events-none">
      {/* Subtle allowed-edge guide rails for hovered panel (makes BSP T/B vs L/R & 2x2 caps self-evident) */}
      {hoveredPanelTarget &&
        availableSides.map((side) => {
          const rail = getEdgeRailRect(hoveredPanelTarget.rect, side);
          const isActiveSide = activeZone?.side === side;
          return (
            <div
              key={side}
              style={{
                position: 'fixed',
                left: `${Math.round(rail.x)}px`,
                top: `${Math.round(rail.y)}px`,
                width: `${Math.round(rail.width)}px`,
                height: `${Math.round(rail.height)}px`,
              }}
              className={`z-[818] rounded-full transition-all duration-75 ${
                isActiveSide
                  ? 'bg-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.9)]'
                  : 'bg-sky-400/45 border border-sky-300/60'
              }`}
            />
          );
        })}

      {/* Active directional split preview + clamped badge */}
      {activeZone && (() => {
        const blocked = activeZone.flagged && !dropPolicy.allowFlaggedZones;
        const text = activeZone.badgeOverride
          ? activeZone.badgeOverride
          : blocked
            ? `⚠ LOW-H (${Math.round(activeZone.trueHeight)}px < ${dropPolicy.minHeightThreshold}px)`
            : `Dock ${activeZone.side.toUpperCase()} · ${activeZone.cellNames.join(' + ')}`;
        return (
          <>
            <div
              style={{
                position: 'fixed',
                left: `${Math.round(activeZone.ghostRect.x)}px`,
                top: `${Math.round(activeZone.ghostRect.y)}px`,
                width: `${Math.round(activeZone.ghostRect.width)}px`,
                height: `${Math.round(activeZone.ghostRect.height)}px`,
                transition: 'all 100ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
              className={`z-[830] rounded-md border-2 backdrop-blur-[1px] ${
                blocked
                  ? 'border-dashed border-amber-400 bg-amber-500/20'
                  : 'border-sky-400 bg-sky-500/22 shadow-[inset_0_0_24px_rgba(56,189,248,0.28)]'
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

      {/* Center-body tab stack highlight */}
      {!activeZone && canCenterStack && hoveredPanelTarget && (() => {
        const padX = Math.min(24, Math.round(hoveredPanelTarget.rect.width * 0.12));
        const padY = Math.min(24, Math.round(hoveredPanelTarget.rect.height * 0.12));
        const innerRect: Rect = {
          x: Math.round(hoveredPanelTarget.rect.x + padX),
          y: Math.round(hoveredPanelTarget.rect.y + padY),
          width: Math.max(40, Math.round(hoveredPanelTarget.rect.width - padX * 2)),
          height: Math.max(40, Math.round(hoveredPanelTarget.rect.height - padY * 2)),
        };
        const noSplitZonesLeft = zones.length === 0;
        const label = noSplitZonesLeft
          ? `Grid Limit Reached — Stack Tab in "${hoveredPanelTarget.title}"`
          : `Stack as Tab in "${hoveredPanelTarget.title}"`;
        return (
          <>
            <div
              style={{
                position: 'fixed',
                left: `${innerRect.x}px`,
                top: `${innerRect.y}px`,
                width: `${innerRect.width}px`,
                height: `${innerRect.height}px`,
                transition: 'all 100ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
              className="z-[830] rounded-lg border-2 border-emerald-400 bg-emerald-500/18 shadow-[inset_0_0_24px_rgba(16,185,129,0.22)]"
            />
            <ClampedFloatingBadge anchorRect={innerRect} text={label} tone="tab" />
          </>
        );
      })()}
    </div>
  );
};

export default FlexSplitVisualizer;
