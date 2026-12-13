import React from 'react';
import { DEFAULT_SEAM_DROP_POLICY } from '../../../toolkit/engine/types';
import type {
  CorePanelDescriptor,
  FloatingPosition,
  Rect,
  SeamDropPolicy,
  SeamSide,
  SeamZone,
  ZoneType,
} from '../../../toolkit/engine/types';
import type {
  ComputeDropTargetsParams,
  EngineFloatingRootRect,
  LayoutContainerRenderProps,
  LayoutEngineAdapter,
} from '../../../toolkit/engine/layoutEngineAdapter';
import type { Panel } from '../../../toolkit/types';
import PanelWrapper from '../../../toolkit/PanelWrapper';

export interface ClassicIdeLayoutEngineOptions {
  readonly leftWidth?: number;
  readonly rightWidth?: number;
  readonly bottomHeight?: number;
  readonly topHeight?: number;
  readonly dropPolicy?: Partial<SeamDropPolicy>;
  readonly appFrameHasSubheader?: boolean;
}

interface RailDimensions {
  leftWidth: number;
  rightWidth: number;
  bottomHeight: number;
  topHeight: number;
}

const RAIL_BAND_THICKNESS = 28;

function getAppFrameId(panels: readonly CorePanelDescriptor[]): string | null {
  const frame = panels.find((p) => p.type === 'app-frame' || p.variant === 'app-frame');
  return frame ? frame.id : null;
}

function makeRailZone(
  hostId: string,
  hostTitle: string,
  side: SeamSide,
  bandRect: Rect,
  ghostRect: Rect
): SeamZone {
  const isHoriz = side === 'top' || side === 'bottom';
  return {
    key: `classic-ide::${hostId}::${side}`,
    seamSignature: `classic-ide::${hostId}::${side}`,
    rootId: hostId,
    rootZ: 0,
    hostPanelId: hostId,
    hostPanelTitle: hostTitle,
    treeDepth: 0,
    axis: isHoriz ? 'horizontal' : 'vertical',
    lineIdx: side === 'left' || side === 'top' ? 0 : 1,
    side,
    isHorizEdge: isHoriz,
    isBoundary: true,
    isFullEdge: true,
    targetIsFixed: false,
    touchesPanel: false,
    startIdx: 0,
    endIdx: 1,
    spanCount: 1,
    totalInRun: 1,
    cellNames: [`${side.toUpperCase()} Rail`],
    label: `Classic IDE · ${side.toUpperCase()} Rail`,
    spanKind: 'full',
    suggestedOrientation: isHoriz ? 'row' : 'col',
    axisPos: side === 'left' ? bandRect.x : side === 'right' ? bandRect.x + bandRect.width : side === 'top' ? bandRect.y : bandRect.y + bandRect.height,
    spanStart: isHoriz ? bandRect.x : bandRect.y,
    spanEnd: isHoriz ? bandRect.x + bandRect.width : bandRect.y + bandRect.height,
    spanLen: isHoriz ? bandRect.width : bandRect.height,
    trackSize: isHoriz ? ghostRect.height : ghostRect.width,
    ringIndex: 0,
    rect: bandRect,
    ghostRect,
    flagged: false,
    flagReason: null,
    trueHeight: isHoriz ? ghostRect.height : bandRect.height,
  };
}

/**
 * Standalone, zero-SeamGrid Classic IDE layout engine implementing `LayoutEngineAdapter`.
 * Contains ZERO imports from seamGrid, seamZoneEngine, or SeamGridRenderer — allowing apps
 * that only import this adapter to tree-shake 100% of SeamGrid out of their production bundle.
 */
export function createClassicIdeLayoutEngine(
  options: ClassicIdeLayoutEngineOptions = {}
): LayoutEngineAdapter {
  let panelsState: CorePanelDescriptor[] = [];
  let rails: RailDimensions = {
    leftWidth: options.leftWidth ?? 250,
    rightWidth: options.rightWidth ?? 290,
    bottomHeight: options.bottomHeight ?? 180,
    topHeight: options.topHeight ?? 140,
  };
  let hasSubheader = options.appFrameHasSubheader ?? true;
  let activeDropTarget: SeamZone | null = null;
  let computedDropTargets: readonly SeamZone[] = [];
  let dropPolicy: SeamDropPolicy = {
    ...DEFAULT_SEAM_DROP_POLICY,
    profileId: 'classic-ide',
    tabStackTrigger: 'both',
    allowFloatingClusters: false,
    ...options.dropPolicy,
  };

  function renderClassicShell(
    containerId: string,
    typedChildren: Panel[],
    hasSubheaderRow: boolean,
    renderSubheaderCell: (() => any) | undefined,
    callbacks: LayoutContainerRenderProps['callbacks']
  ) {
    const topPanels = typedChildren.filter((p) => p.zone === 'top');
    const leftPanels = typedChildren.filter((p) => p.zone === 'left');
    const rightPanels = typedChildren.filter((p) => p.zone === 'right');
    const bottomPanels = typedChildren.filter((p) => p.zone === 'bottom');
    const centerPanels = typedChildren.filter(
      (p) => p.zone !== 'top' && p.zone !== 'left' && p.zone !== 'right' && p.zone !== 'bottom'
    );

    const renderSlot = (child: Panel) => (
      <div key={child.id} className="flex-1 min-w-0 min-h-0 flex">
        <PanelWrapper
          panel={child}
          onClose={callbacks.onClose}
          onUndock={callbacks.onUndock}
          onToggleFullScreen={callbacks.onToggleFullScreen}
          onToggleCollapse={callbacks.onToggleCollapse}
          onPopout={callbacks.onPopout}
          onDragStart={callbacks.onDragStart}
        />
      </div>
    );

    return (
      <div
        data-role="classic-ide-shell"
        data-panel-id={containerId}
        className="flex-1 w-full h-full min-w-0 min-h-0 flex flex-col bg-neutral-200/40 dark:bg-neutral-900/50"
      >
        {hasSubheaderRow && renderSubheaderCell && (
          <div className="h-8 shrink-0 w-full">{renderSubheaderCell()}</div>
        )}

        {topPanels.length > 0 && (
          <div
            style={{ height: `${rails.topHeight}px` }}
            className="shrink-0 w-full flex gap-0.5 border-b border-neutral-300 dark:border-neutral-800"
          >
            {topPanels.map(renderSlot)}
          </div>
        )}

        <div className="flex-1 min-w-0 min-h-0 flex gap-0.5">
          {leftPanels.length > 0 && (
            <div
              style={{ width: `${rails.leftWidth}px` }}
              className="shrink-0 h-full flex flex-col gap-0.5 border-r border-neutral-300 dark:border-neutral-800"
            >
              {leftPanels.map(renderSlot)}
            </div>
          )}

          <div className="flex-1 min-w-0 min-h-0 flex gap-0.5">
            {centerPanels.length > 0 ? (
              centerPanels.map(renderSlot)
            ) : (
              <div className="flex-1 w-full h-full flex items-center justify-center text-xs font-mono text-neutral-500/70 select-none pointer-events-none">
                Classic IDE Center Deck
              </div>
            )}
          </div>

          {rightPanels.length > 0 && (
            <div
              style={{ width: `${rails.rightWidth}px` }}
              className="shrink-0 h-full flex flex-col gap-0.5 border-l border-neutral-300 dark:border-neutral-800"
            >
              {rightPanels.map(renderSlot)}
            </div>
          )}
        </div>

        {bottomPanels.length > 0 && (
          <div
            style={{ height: `${rails.bottomHeight}px` }}
            className="shrink-0 w-full flex gap-0.5 border-t border-neutral-300 dark:border-neutral-800"
          >
            {bottomPanels.map(renderSlot)}
          </div>
        )}
      </div>
    );
  }

  return {
    id: 'awe.engine.classic-ide',
    name: 'Classic IDE (Standalone Zero-SeamGrid)',
    defaultVisualizerIds: ['awe.viz.compass-dock'],

    getState() {
      return {
        panels: panelsState,
        containerLayouts: { rails: { ...rails }, hasSubheader },
        activeDropTarget,
        computedDropTargets,
        dropPolicy,
        activeProfileId: 'classic-ide',
      };
    },

    syncPanels(panels) {
      panelsState = [...panels];
      return { rails: { ...rails }, hasSubheader };
    },

    reset(panels, snapshot) {
      panelsState = [...panels];
      activeDropTarget = null;
      computedDropTargets = [];
      const snapRails = (snapshot as { rails?: Partial<RailDimensions> } | undefined)?.rails;
      if (snapRails) {
        rails = { ...rails, ...snapRails };
      }
      return { rails: { ...rails }, hasSubheader };
    },

    captureContainerLayouts() {
      return { rails: { ...rails }, hasSubheader };
    },

    computeDropTargets(params: ComputeDropTargetsParams): SeamZone[] {
      const { panels, measureContainer } = params;
      const appFrame = panels.find((p) => p.type === 'app-frame' || p.variant === 'app-frame');
      const host = appFrame ?? panels.find((p) => !p.parentId && p.zone !== 'floating');
      if (!host) return [];

      const rect = measureContainer(host.id);
      if (!rect || rect.width < 60 || rect.height < 60) return [];

      const subOffset = host.variant === 'app-frame' && hasSubheader ? 32 : 0;
      const bodyX = rect.x;
      const bodyY = rect.y + subOffset;
      const bodyW = rect.width;
      const bodyH = Math.max(40, rect.height - subOffset);
      const t = RAIL_BAND_THICKNESS;

      return [
        makeRailZone(
          host.id,
          host.title,
          'left',
          { x: bodyX, y: bodyY + t, width: t, height: Math.max(20, bodyH - t * 2) },
          { x: bodyX, y: bodyY, width: Math.min(280, Math.round(bodyW * 0.25)), height: bodyH }
        ),
        makeRailZone(
          host.id,
          host.title,
          'right',
          { x: bodyX + bodyW - t, y: bodyY + t, width: t, height: Math.max(20, bodyH - t * 2) },
          { x: bodyX + bodyW - Math.min(300, Math.round(bodyW * 0.25)), y: bodyY, width: Math.min(300, Math.round(bodyW * 0.25)), height: bodyH }
        ),
        makeRailZone(
          host.id,
          host.title,
          'top',
          { x: bodyX + t, y: bodyY, width: Math.max(20, bodyW - t * 2), height: t },
          { x: bodyX, y: bodyY, width: bodyW, height: Math.min(180, Math.round(bodyH * 0.24)) }
        ),
        makeRailZone(
          host.id,
          host.title,
          'bottom',
          { x: bodyX + t, y: bodyY + bodyH - t, width: Math.max(20, bodyW - t * 2), height: t },
          { x: bodyX, y: bodyY + bodyH - Math.min(200, Math.round(bodyH * 0.26)), width: bodyW, height: Math.min(200, Math.round(bodyH * 0.26)) }
        ),
      ];
    },

    hitTestDropTarget(
      px: number,
      py: number,
      zones: readonly SeamZone[],
      floatingRootRects: readonly EngineFloatingRootRect[] = []
    ) {
      for (let i = 0; i < floatingRootRects.length; i++) {
        const r = floatingRootRects[i].rect;
        if (px >= r.x && px <= r.x + r.width && py >= r.y && py <= r.y + r.height) {
          return null;
        }
      }
      for (let i = 0; i < zones.length; i++) {
        const z = zones[i];
        if (px >= z.rect.x && px <= z.rect.x + z.rect.width && py >= z.rect.y && py <= z.rect.y + z.rect.height) {
          return z;
        }
      }
      return null;
    },

    dockIntoTarget(draggedPanel, target, currentPanels) {
      const appFrameId = getAppFrameId(currentPanels) ?? target.hostPanelId;
      const zone = target.side as ZoneType;
      const updatedPanel: CorePanelDescriptor = {
        ...draggedPanel,
        zone,
        parentId: appFrameId,
        floatingPos: undefined,
        state: {
          ...draggedPanel.state,
          peeledFrom: undefined,
        },
      };

      const exists = currentPanels.some((p) => p.id === draggedPanel.id);
      const nextPanels = exists
        ? currentPanels.map((p) => (p.id === draggedPanel.id ? updatedPanel : p))
        : [...currentPanels, updatedPanel];

      panelsState = nextPanels;
      activeDropTarget = null;
      return {
        panels: nextPanels,
        containerLayouts: { rails: { ...rails }, hasSubheader },
      };
    },

    floatPanel(panelId, floatingPos: FloatingPosition, currentPanels) {
      const target = currentPanels.find((p) => p.id === panelId);
      if (!target || target.variant === 'app-frame' || target.type === 'app-frame') return null;

      const nextPanels = currentPanels.map((p) =>
        p.id === panelId
          ? {
              ...p,
              zone: 'floating' as ZoneType,
              parentId: undefined,
              floatingPos: { ...floatingPos },
              state: { ...p.state, peeledFrom: undefined },
            }
          : p
      );
      panelsState = nextPanels;
      activeDropTarget = null;
      return {
        panels: nextPanels,
        containerLayouts: { rails: { ...rails }, hasSubheader },
      };
    },

    extractPanel(panelId, currentPanels) {
      const nextPanels = currentPanels.map((p) =>
        p.id === panelId ? { ...p, parentId: undefined } : p
      );
      panelsState = nextPanels;
      return {
        panels: nextPanels,
        containerLayouts: { rails: { ...rails }, hasSubheader },
      };
    },

    setAppFrameSubheaderVisible(visible) {
      hasSubheader = visible;
      return { rails: { ...rails }, hasSubheader };
    },

    getDropPolicy() {
      return dropPolicy;
    },

    setDropPolicy(updates) {
      dropPolicy = { ...dropPolicy, ...updates };
      return dropPolicy;
    },

    getActiveProfileId() {
      return 'classic-ide';
    },

    setActiveDropTarget(zone) {
      activeDropTarget = zone;
    },

    setComputedDropTargets(zones) {
      computedDropTargets = zones;
    },

    renderRoot(props: LayoutContainerRenderProps) {
      const docked = (props.panels as Panel[]).filter(
        (p) => !p.parentId && p.zone !== 'floating' && p.variant !== 'app-frame' && p.type !== 'app-frame'
      );
      return renderClassicShell(props.containerId, docked, props.hasSubheaderRow, props.renderSubheaderCell, props.callbacks);
    },

    renderContainer(props: LayoutContainerRenderProps) {
      const {
        containerId,
        panel,
        childPanels,
        hasSubheaderRow,
        renderSubheaderCell,
        callbacks,
      } = props;

      // Only AppFrame acts as the 4-zone Classic IDE shell; nested/leaf panels render standard body
      if (panel.variant !== 'app-frame' && panel.type !== 'app-frame') {
        return null;
      }

      return renderClassicShell(containerId, childPanels as Panel[], hasSubheaderRow, renderSubheaderCell, callbacks);
    },
  };
}
