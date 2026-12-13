import React from 'react';
import type {
  CorePanelDescriptor,
  FloatingPosition,
  Rect,
  SeamDropPolicy,
  SeamGrid,
  SeamZone,
  ViewLifetimeMode,
} from './engine/types';
import type {
  ComputeDropTargetsParams,
  EngineFloatingRootRect,
  LayoutContainerRenderProps,
  LayoutEngineAdapter,
} from './engine/layoutEngineAdapter';
import {
  computeSeamTrackCoords,
  createDefaultSeamGrid,
  deepCloneSeamGrids,
  hydrateSeamGridFromPanels,
  projectFullscreenSeamGrid,
} from './engine/seamGrid';
import {
  SeamTrackCoords,
  computeSeamZonesForRoot,
  hitTestSeamZones,
} from './engine/seamZoneEngine';
import { WorkspaceEngine } from './engine/workspaceEngine';
import { getGlobalSeamProfileRegistry } from './engine/seamProfiles';
import { SeamGridRenderer, measureSeamGridTracks } from './SeamGridRenderer';
import type { Panel } from './types';

export interface SeamLayoutEngineOptions {
  readonly initialPanels?: readonly CorePanelDescriptor[];
  readonly lifetimeMode?: ViewLifetimeMode;
  readonly dropPolicy?: Partial<SeamDropPolicy>;
  readonly profileId?: string;
  readonly appFrameHasSubheader?: boolean;
}

/**
 * Tree-shakeable factory returning a `LayoutEngineAdapter` backed by AWE's headless
 * SeamGrid engine and `SeamGridRenderer`. Applications that inject their own custom
 * `LayoutEngineAdapter` instead of calling `createSeamLayoutEngine` eliminate 100% of
 * SeamGrid code from their production bundle.
 */
export function createSeamLayoutEngine(options: SeamLayoutEngineOptions = {}): LayoutEngineAdapter {
  const engine = new WorkspaceEngine(options.initialPanels ?? [], {
    lifetimeMode: options.lifetimeMode,
    dropPolicy: options.dropPolicy,
    profileId: options.profileId,
    appFrameHasSubheader: options.appFrameHasSubheader,
  });

  return {
    id: 'awe.engine.seam-grid',
    name: 'SeamGrid (Non-Guillotine 2D Track-Grid)',
    defaultVisualizerIds: ['awe.viz.seam-bands'],

    getPreferredVisualizerIds(profileId: string) {
      const profile = getGlobalSeamProfileRegistry().get(profileId);
      return profile?.preferredVisualizerId
        ? [profile.preferredVisualizerId]
        : ['awe.viz.seam-bands'];
    },

    getState() {
      const snap = engine.getSnapshot();
      return {
        panels: snap.panels,
        containerLayouts: snap.seamGrids,
        activeDropTarget: snap.activeSeamZone,
        computedDropTargets: snap.computedSeamZones,
        dropPolicy: snap.dropPolicy,
        activeProfileId: engine.getActiveProfileId(),
      };
    },

    syncPanels(panels) {
      return engine.syncPanels(panels);
    },

    reset(panels, snapshot) {
      return engine.reset(panels, snapshot as Readonly<Record<string, SeamGrid>> | undefined);
    },

    captureContainerLayouts() {
      return deepCloneSeamGrids(engine.getAllSeamGrids());
    },

    computeDropTargets(params: ComputeDropTargetsParams): SeamZone[] {
      const { panels, excludePanelId, draggedPanel, measureContainer } = params;
      const currentGrids = engine.getAllSeamGrids();
      const panelsById = new Map<string, CorePanelDescriptor>();
      for (let i = 0; i < panels.length; i++) {
        panelsById.set(panels[i].id, panels[i]);
      }

      const coordsMap = new Map<string, SeamTrackCoords>();
      if (typeof document !== 'undefined') {
        const gridEls = document.querySelectorAll<HTMLElement>('[data-role="panel-grid"][data-panel-id]');
        gridEls.forEach((gridEl) => {
          const pid = gridEl.dataset.panelId;
          if (!pid) return;
          const grid = currentGrids[pid];
          if (!grid) return;
          const measured = measureSeamGridTracks(gridEl, grid);
          if (measured) coordsMap.set(pid, measured);
        });
      }

      for (let i = 0; i < panels.length; i++) {
        const p = panels[i];
        if (coordsMap.has(p.id)) continue;
        const grid = currentGrids[p.id];
        if (!grid) continue;
        const rect: Rect | null = measureContainer(p.id);
        if (rect && rect.width >= 32 && rect.height >= 24) {
          coordsMap.set(p.id, computeSeamTrackCoords(grid, rect));
        }
      }

      const policy = engine.getDropPolicy();
      const rules = engine.getEffectiveRules();
      const computeOpts = {
        minHeightThreshold: policy.minHeightThreshold,
        excludePanelId,
        rules,
        draggedPanel,
        policy,
      };

      let allZones: SeamZone[] = [];
      const appFrame = panels.find((p) => p.type === 'app-frame' || p.variant === 'app-frame');
      if (appFrame) {
        allZones = allZones.concat(
          computeSeamZonesForRoot(
            appFrame,
            appFrame.id,
            0,
            currentGrids,
            coordsMap,
            panelsById,
            panels,
            computeOpts
          )
        );
      } else {
        const rootDocked = panels.filter((p) => !p.parentId && p.zone !== 'floating');
        for (let i = 0; i < rootDocked.length; i++) {
          const rp = rootDocked[i];
          allZones = allZones.concat(
            computeSeamZonesForRoot(
              rp,
              rp.id,
              0,
              currentGrids,
              coordsMap,
              panelsById,
              panels,
              computeOpts
            )
          );
        }
      }

      const floatingRoots = panels
        .filter((p) => p.zone === 'floating' && !p.parentId && p.id !== excludePanelId)
        .sort((a, b) => (a.floatingPos?.zIndex ?? 600) - (b.floatingPos?.zIndex ?? 600));

      for (let i = 0; i < floatingRoots.length; i++) {
        const fp = floatingRoots[i];
        allZones = allZones.concat(
          computeSeamZonesForRoot(
            fp,
            fp.id,
            fp.floatingPos?.zIndex ?? 600,
            currentGrids,
            coordsMap,
            panelsById,
            panels,
            computeOpts
          )
        );
      }

      return allZones;
    },

    hitTestDropTarget(
      px: number,
      py: number,
      zones: readonly SeamZone[],
      floatingRootRects?: readonly EngineFloatingRootRect[]
    ) {
      return hitTestSeamZones(px, py, zones, floatingRootRects ?? []);
    },

    dockIntoTarget(draggedPanel, target, currentPanels) {
      const res = engine.dockPanelIntoSeamZone(draggedPanel, target, currentPanels);
      if (!res) return null;
      return {
        panels: res.panels,
        containerLayouts: res.seamGrids,
      };
    },

    floatPanel(panelId, floatingPos: FloatingPosition, currentPanels) {
      const res = engine.floatPanel(panelId, floatingPos, currentPanels);
      if (!res) return null;
      return {
        panels: res.panels,
        containerLayouts: res.seamGrids,
      };
    },

    extractPanel(panelId, currentPanels) {
      const res = engine.extractPanelAndResolve(panelId, currentPanels, engine.getAllSeamGrids());
      return {
        panels: res.panels,
        containerLayouts: res.seamGrids,
      };
    },

    resizeTrack(containerId, trackType, seamIdx, deltaPx, totalAxisPx) {
      return engine.resizeSeamTrack(containerId, trackType, seamIdx, deltaPx, totalAxisPx);
    },

    setDockedPanelSize(panelId, widthPx, heightPx) {
      return engine.setDockedPanelSize(panelId, widthPx, heightPx);
    },

    setDockedPanelCollapsed(panelId, collapsed, axis, railPx) {
      return engine.setDockedPanelCollapsed(panelId, collapsed, axis, railPx);
    },

    setAppFrameSubheaderVisible(visible) {
      return engine.setAppFrameSubheaderVisible(visible);
    },

    getDropPolicy() {
      return engine.getDropPolicy();
    },

    setDropPolicy(updates) {
      engine.setDropPolicy(updates);
      return engine.getDropPolicy();
    },

    getActiveProfileId() {
      return engine.getActiveProfileId();
    },

    setProfile(profileId) {
      const res = engine.setProfile(profileId);
      if (!res) return null;
      return {
        profileId: res.profile.id,
        dropPolicy: res.dropPolicy,
        preferredVisualizerId: res.profile.preferredVisualizerId,
      };
    },

    promoteToGroupWindow(panelIds, groupId, title) {
      const res = engine.promoteToGroupWindow(panelIds, groupId, title);
      if (!res) return null;
      return {
        panels: res.panels,
        containerLayouts: res.seamGrids,
      };
    },

    serializeDocument(activeLayoutId, theme) {
      return engine.serializeDocument(activeLayoutId, theme);
    },

    restoreFromDocument(raw) {
      return engine.restoreFromDocument(raw);
    },

    setActiveDropTarget(zone) {
      engine.setActiveSeamZone(zone);
    },

    setComputedDropTargets(zones) {
      engine.setComputedSeamZones(zones);
    },

    renderContainer(props: LayoutContainerRenderProps) {
      const {
        containerId,
        panel,
        panels,
        childPanels,
        hideOriginalContent,
        hasSubheaderRow,
        renderSubheaderCell,
        renderSelfBodyCell,
        callbacks,
      } = props;

      const variant = panel.variant || (panel.type === 'app-frame' ? 'app-frame' : 'standard');
      const baseGrid =
        engine.getSeamGrid(containerId) ??
        panel.seamGrid ??
        (childPanels.length > 0
          ? hydrateSeamGridFromPanels(variant, childPanels, {
              hasSubheaderRow,
              hideOriginalContent,
            })
          : createDefaultSeamGrid(variant, { hasSubheaderRow }));

      const panelList = panels as Panel[];
      const fsPanel = panelList.find((p) => p.isFullScreen);
      let grid = baseGrid;
      if (fsPanel && fsPanel.zone !== 'floating') {
        const panelsById = new Map<string, Panel>();
        for (let i = 0; i < panelList.length; i++) panelsById.set(panelList[i].id, panelList[i]);
        grid = projectFullscreenSeamGrid(baseGrid, panelsById, fsPanel.id);
      }

      return (
        <SeamGridRenderer
          containerId={containerId}
          grid={grid}
          panels={panels as Panel[]}
          renderSubheaderCell={renderSubheaderCell}
          renderSelfBodyCell={renderSelfBodyCell}
          onClose={callbacks.onClose}
          onUndock={callbacks.onUndock}
          onToggleFullScreen={callbacks.onToggleFullScreen}
          onToggleCollapse={callbacks.onToggleCollapse}
          onPopout={callbacks.onPopout}
          onDragStart={callbacks.onDragStart}
        />
      );
    },
  };
}
