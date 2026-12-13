/**
 * @file engine/workspaceEngine.ts
 * @description Headless, framework-agnostic SeamGrid workspace state engine.
 * Coordinates panels, per-panel SeamGrids, Floating SeamCluster auto-dissolve,
 * Divider Pushing cascade, Single-JSON serialization, and configurable SeamDropPolicy.
 * ZERO React, Zustand, or DOM dependencies.
 */

import {
  CorePanelDescriptor,
  DEFAULT_SEAM_DROP_POLICY,
  PanelVariant,
  SeamBehaviorProfile,
  SeamDropPolicy,
  SeamGrid,
  SeamWorkspaceDocument,
  SeamZone,
  SeamZoneRule,
  ViewLifetimeMode,
  ZoneType,
} from './types';
import {
  DEFAULT_MIN_TRACK_PX,
  DEFAULT_SUBHEADER_PX,
  DEFAULT_DEEP_COLLAPSE_RAIL_PX,
  cloneSeamGrid,
  collapseSeamCell,
  collectSeamGridPanelIds,
  computeWindowMinSize,
  createDefaultSeamGrid,
  deepCloneSeamGrids,
  expandSeamCell,
  hydrateSeamGridFromPanels,
  insertPanelIntoSeamGrid,
  removePanelFromSeamGrid,
  resizeSeamTrackWithCascade,
  resolvePanelTrackSpec,
  setSeamGridSubheaderVisibility,
  setSeamPanelFixedSize,
  stripSelfBodyIfPopulated,
  syncSharedIntrinsicTracks,
} from './seamGrid';
import { SEAM_PROFILE_IDS, getGlobalSeamProfileRegistry } from './seamProfiles';
import { isDescendantInSeamGrids } from './seamZoneEngine';
import { deserializeSeamWorkspace, serializeSeamWorkspace } from './seamSerialization';

export interface WorkspaceEngineSnapshot {
  readonly panels: readonly CorePanelDescriptor[];
  readonly seamGrids: Readonly<Record<string, SeamGrid>>;
  readonly activeSeamZone: SeamZone | null;
  readonly computedSeamZones: readonly SeamZone[];
  readonly dropPolicy: SeamDropPolicy;
  readonly lifetimeMode: ViewLifetimeMode;
}

export type WorkspaceEngineListener = (snapshot: WorkspaceEngineSnapshot) => void;

function resolvePanelVariant(panel: CorePanelDescriptor): PanelVariant {
  if (panel.variant) return panel.variant;
  if (panel.type === 'app-frame') return 'app-frame';
  return 'standard';
}

export interface ReconcileSeamGridsOptions {
  /** Overrides whether the root app-frame has a visible in-window subheader/menubar row (true on Win/Linux, false on macOS/hidden). */
  readonly appFrameHasSubheader?: boolean;
}

/**
 * Pure reconciliation helper: keeps every panel's SeamGrid synchronized with a flat Panel[] array.
 * - Preserves existing track weights, fixedPx, minPx, and non-guillotine cell spans.
 * - Hydrates missing container grids from legacy `zone`/`parentId` children.
 * - Ensures every panel owns its role-appropriate default grid (5-zone for core/app-frame, 4-zone for standard/window).
 * - Prunes leaves for panels removed, floated, or reparented elsewhere.
 */
export function reconcileSeamGrids(
  panels: readonly CorePanelDescriptor[],
  existingGrids: Readonly<Record<string, SeamGrid>> = {},
  options: ReconcileSeamGridsOptions = {}
): Record<string, SeamGrid> {
  const childrenByParent = new Map<string, CorePanelDescriptor[]>();

  for (let i = 0; i < panels.length; i++) {
    const p = panels[i];
    if (p.parentId && p.zone !== 'floating') {
      const list = childrenByParent.get(p.parentId);
      if (list) list.push(p);
      else childrenByParent.set(p.parentId, [p]);
    }
  }

  const nextGrids: Record<string, SeamGrid> = {};

  for (let i = 0; i < panels.length; i++) {
    const panel = panels[i];
    const variant = resolvePanelVariant(panel);
    const isAppFrame = variant === 'app-frame';
    const isPopoutRoot = Boolean(panel.state?.isPopoutRoot);
    const isCluster = Boolean(panel.state?.isSeamCluster);
    const dockedChildren = childrenByParent.get(panel.id) ?? [];
    const validChildIds = new Set(dockedChildren.map((c) => c.id));

    const hasSubheaderRow = isCluster || isPopoutRoot
      ? false
      : isAppFrame
        ? (options.appFrameHasSubheader ?? true)
        : variant === 'core';

    const baseGrid = existingGrids[panel.id] ?? panel.seamGrid ?? null;

    if (!baseGrid) {
      nextGrids[panel.id] = hydrateSeamGridFromPanels(variant, dockedChildren, {
        hasSubheaderRow,
        hideOriginalContent: isAppFrame || isPopoutRoot || variant === 'window' || isCluster || Boolean(panel.state?.hideOriginalOnGroup),
      });
      continue;
    }

    let updated: SeamGrid = baseGrid;

    // Live OS adaptivity on main app-frame subheader row (chromeless popout roots stay without subheader)
    if (isAppFrame && !isPopoutRoot && options.appFrameHasSubheader !== undefined) {
      updated = setSeamGridSubheaderVisibility(updated, options.appFrameHasSubheader, DEFAULT_SUBHEADER_PX);
    }

    // 1. Prune panel cells that are no longer docked children of this container
    const presentIds = collectSeamGridPanelIds(updated);
    for (let j = 0; j < presentIds.length; j++) {
      const cid = presentIds[j];
      if (!validChildIds.has(cid)) {
        updated = removePanelFromSeamGrid(updated, cid);
      }
    }

    // 1b. Guarantee at most one cell per panelId inside this grid
    let dupId: string | undefined;
    do {
      dupId = undefined;
      const seenIds = new Set<string>();
      for (let j = 0; j < updated.cells.length; j++) {
        const pid = updated.cells[j].kind === 'panel' ? updated.cells[j].panelId : undefined;
        if (pid) {
          if (seenIds.has(pid)) {
            dupId = pid;
            break;
          }
          seenIds.add(pid);
        }
      }
      if (dupId) {
        updated = removePanelFromSeamGrid(updated, dupId);
      }
    } while (dupId);

    // 2. Insert any newly attached docked children missing from this grid
    const afterPruneSet = new Set(collectSeamGridPanelIds(updated));
    const bodyRowStart = updated.cells.some((c) => c.kind === 'subheader') ? 1 : 0;
    for (let j = 0; j < dockedChildren.length; j++) {
      const child = dockedChildren[j];
      if (!afterPruneSet.has(child.id)) {
        const z = child.zone;
        const target =
          z === 'left'
            ? { axis: 'vertical' as const, lineIdx: 0, side: 'left' as const, startIdx: bodyRowStart, endIdx: updated.rowTracks.length }
            : z === 'top'
              ? { axis: 'horizontal' as const, lineIdx: bodyRowStart, side: 'top' as const, startIdx: 0, endIdx: updated.colTracks.length }
              : z === 'bottom'
                ? { axis: 'horizontal' as const, lineIdx: updated.rowTracks.length, side: 'bottom' as const, startIdx: 0, endIdx: updated.colTracks.length }
                : { axis: 'vertical' as const, lineIdx: updated.colTracks.length, side: 'right' as const, startIdx: bodyRowStart, endIdx: updated.rowTracks.length };
        const inserted = insertPanelIntoSeamGrid(updated, child.id, target, {
          panelDescriptor: child,
          hostPanelDescriptor: panel,
        });
        if (inserted) {
          updated = inserted;
          afterPruneSet.add(child.id);
        }
      }
    }

    // 3. Strip any stale self-body cells if container has hideOriginalContent and real docked panels
    if (isAppFrame || isPopoutRoot || variant === 'window' || isCluster || Boolean(panel.state?.hideOriginalOnGroup)) {
      updated = stripSelfBodyIfPopulated(updated, DEFAULT_SUBHEADER_PX);
    }

    // 4. Enforce role-accurate track locking/unlocking across single-span & multi-span cells
    const childMap = new Map<string, CorePanelDescriptor>();
    for (let j = 0; j < dockedChildren.length; j++) {
      childMap.set(dockedChildren[j].id, dockedChildren[j]);
    }
    const synced = syncSharedIntrinsicTracks(updated, childMap, DEFAULT_MIN_TRACK_PX);
    if (isPopoutRoot && (synced.colTracks.length === 1 || synced.rowTracks.length === 1)) {
      const solo = cloneSeamGrid(synced);
      let patched = false;
      if (solo.colTracks.length === 1 && solo.colTracks[0].fixedPx !== null) {
        solo.colTracks[0] = { ...solo.colTracks[0], fixedPx: null, weight: 1, lockedIntrinsic: false };
        patched = true;
      }
      if (solo.rowTracks.length === 1 && solo.rowTracks[0].fixedPx !== null) {
        solo.rowTracks[0] = { ...solo.rowTracks[0], fixedPx: null, weight: 1, lockedIntrinsic: false };
        patched = true;
      }
      nextGrids[panel.id] = patched ? solo : synced;
    } else {
      nextGrids[panel.id] = synced;
    }
  }

  return nextGrids;
}

let clusterSeq = 1;

export class WorkspaceEngine {
  private panels: CorePanelDescriptor[] = [];
  private seamGrids: Record<string, SeamGrid> = {};
  private activeSeamZone: SeamZone | null = null;
  private computedSeamZones: readonly SeamZone[] = [];
  private dropPolicy: SeamDropPolicy = { ...DEFAULT_SEAM_DROP_POLICY };
  private activeProfileId: string = SEAM_PROFILE_IDS.SEAM_MOSAIC;
  private lifetimeMode: ViewLifetimeMode = 'geometry-overlay';
  private appFrameHasSubheader = true;
  private readonly listeners = new Set<WorkspaceEngineListener>();

  constructor(
    initialPanels: readonly CorePanelDescriptor[] = [],
    options?: {
      readonly lifetimeMode?: ViewLifetimeMode;
      readonly dropPolicy?: Partial<SeamDropPolicy>;
      readonly profileId?: string;
      readonly appFrameHasSubheader?: boolean;
    }
  ) {
    this.lifetimeMode = options?.lifetimeMode ?? 'geometry-overlay';
    if (options?.profileId) {
      const profile = getGlobalSeamProfileRegistry().get(options.profileId);
      if (profile) {
        this.activeProfileId = profile.id;
        this.dropPolicy = {
          ...DEFAULT_SEAM_DROP_POLICY,
          ...profile.dropPolicyOverrides,
          profileId: profile.id,
          allowFloatingClusters:
            profile.allowFloatingClusters ?? DEFAULT_SEAM_DROP_POLICY.allowFloatingClusters,
        };
      }
    }
    if (options?.dropPolicy) {
      this.dropPolicy = { ...this.dropPolicy, ...options.dropPolicy };
    }
    this.appFrameHasSubheader = options?.appFrameHasSubheader ?? true;
    this.panels = [...initialPanels];
    this.seamGrids = reconcileSeamGrids(this.panels, {}, { appFrameHasSubheader: this.appFrameHasSubheader });
  }

  public getSnapshot(): WorkspaceEngineSnapshot {
    return {
      panels: this.panels,
      seamGrids: this.seamGrids,
      activeSeamZone: this.activeSeamZone,
      computedSeamZones: this.computedSeamZones,
      dropPolicy: this.dropPolicy,
      lifetimeMode: this.lifetimeMode,
    };
  }

  public getSeamGrid(panelId: string): SeamGrid | undefined {
    return this.seamGrids[panelId];
  }

  public getAllSeamGrids(): Readonly<Record<string, SeamGrid>> {
    return this.seamGrids;
  }

  public getDropPolicy(): SeamDropPolicy {
    return this.dropPolicy;
  }

  public setDropPolicy(updates: Partial<SeamDropPolicy>): void {
    this.dropPolicy = { ...this.dropPolicy, ...updates };
    this.notify();
  }

  public getActiveProfileId(): string {
    return this.activeProfileId;
  }

  public getActiveProfile(): SeamBehaviorProfile {
    const reg = getGlobalSeamProfileRegistry();
    return reg.get(this.activeProfileId) ?? reg.get(SEAM_PROFILE_IDS.SEAM_MOSAIC)!;
  }

  public setProfile(profileId: string): {
    readonly profile: SeamBehaviorProfile;
    readonly dropPolicy: SeamDropPolicy;
  } | null {
    const profile = getGlobalSeamProfileRegistry().get(profileId);
    if (!profile) return null;
    this.activeProfileId = profile.id;
    this.dropPolicy = {
      ...this.dropPolicy,
      ...profile.dropPolicyOverrides,
      profileId: profile.id,
      allowFloatingClusters:
        profile.allowFloatingClusters ??
        profile.dropPolicyOverrides?.allowFloatingClusters ??
        true,
    };
    this.notify();
    return { profile, dropPolicy: this.dropPolicy };
  }

  /**
   * Resolves the effective composable SeamZoneRule pipeline from the active profile,
   * minus `disabledRuleIds` plus `extraRules`.
   */
  public getEffectiveRules(): SeamZoneRule[] {
    const profile = this.getActiveProfile();
    const disabled = new Set(this.dropPolicy.disabledRuleIds ?? []);
    const merged: SeamZoneRule[] = [];
    for (let i = 0; i < profile.rules.length; i++) {
      const rule = profile.rules[i];
      if (!disabled.has(rule.id)) merged.push(rule);
    }
    const extras = this.dropPolicy.extraRules ?? [];
    for (let i = 0; i < extras.length; i++) {
      const rule = extras[i];
      if (!disabled.has(rule.id)) merged.push(rule);
    }
    return merged;
  }

  public setLifetimeMode(mode: ViewLifetimeMode): void {
    if (this.lifetimeMode === mode) return;
    this.lifetimeMode = mode;
    this.notify();
  }

  public setActiveSeamZone(zone: SeamZone | null): void {
    if (this.activeSeamZone?.key === zone?.key) return;
    this.activeSeamZone = zone;
    this.notify();
  }

  public setComputedSeamZones(zones: readonly SeamZone[]): void {
    this.computedSeamZones = zones;
    this.notify();
  }

  /**
   * Updates AppFrame's Row-0 subheader track dynamically based on host OS / menuBarMode.
   */
  public setAppFrameSubheaderVisible(visible: boolean): Record<string, SeamGrid> {
    if (this.appFrameHasSubheader === visible) return this.seamGrids;
    this.appFrameHasSubheader = visible;
    this.seamGrids = reconcileSeamGrids(this.panels, this.seamGrids, {
      appFrameHasSubheader: visible,
    });
    this.notify();
    return this.seamGrids;
  }

  public syncPanels(nextPanels: readonly CorePanelDescriptor[]): Record<string, SeamGrid> {
    this.panels = [...nextPanels];
    this.seamGrids = reconcileSeamGrids(this.panels, this.seamGrids, {
      appFrameHasSubheader: this.appFrameHasSubheader,
    });
    this.notify();
    return this.seamGrids;
  }

  /**
   * Atomically resets engine panels and SeamGrids (used for layout resets, preset switches,
   * and drag-cancel snapshots).
   */
  public reset(
    nextPanels: readonly CorePanelDescriptor[],
    nextGrids?: Readonly<Record<string, SeamGrid>>
  ): Record<string, SeamGrid> {
    this.panels = [...nextPanels];
    this.activeSeamZone = null;
    this.computedSeamZones = [];
    this.seamGrids = reconcileSeamGrids(
      this.panels,
      nextGrids ? deepCloneSeamGrids(nextGrids) : {},
      { appFrameHasSubheader: this.appFrameHasSubheader }
    );
    this.notify();
    return this.seamGrids;
  }

  /**
   * Extracts `panelId` from every host SeamGrid containing it and resolves any transient Floating SeamCluster:
   * - If `panelId` was docked in AppFrame (or another host), peer panels remain docked and expand cleanly.
   * - If `panelId` was inside a 2-panel Floating SeamCluster `{ A, B }`, the cluster automatically dissolves
   *   and promotes the remaining panel `B` to standalone floating at the cluster's coordinates!
   */
  public extractPanelAndResolve(
    panelId: string,
    currentPanels: readonly CorePanelDescriptor[] = this.panels,
    currentGrids: Readonly<Record<string, SeamGrid>> = this.seamGrids
  ): { panels: CorePanelDescriptor[]; seamGrids: Record<string, SeamGrid> } {
    let nextPanels = [...currentPanels];
    const nextGrids: Record<string, SeamGrid> = { ...currentGrids };

    const gridOwnerIds = Object.keys(nextGrids);
    for (let i = 0; i < gridOwnerIds.length; i++) {
      const ownerId = gridOwnerIds[i];
      const grid = nextGrids[ownerId];
      if (!grid || !grid.cells.some((c) => c.kind === 'panel' && c.panelId === panelId)) {
        continue;
      }

      nextGrids[ownerId] = removePanelFromSeamGrid(grid, panelId);

      // Check if owner is a transient Floating SeamCluster that should auto-dissolve
      const ownerPanel = nextPanels.find((p) => p.id === ownerId);
      if (ownerPanel && ownerPanel.state?.isSeamCluster) {
        const remainingIds = collectSeamGridPanelIds(nextGrids[ownerId]).filter((id) => id !== panelId);
        if (remainingIds.length === 1) {
          const survivorId = remainingIds[0];
          nextPanels = nextPanels
            .filter((p) => p.id !== ownerId)
            .map((p) =>
              p.id === survivorId
                ? {
                    ...p,
                    zone: 'floating' as ZoneType,
                    parentId: undefined,
                    floatingPos: ownerPanel.floatingPos ? { ...ownerPanel.floatingPos } : p.floatingPos,
                  }
                : p
            );
          delete nextGrids[ownerId];
        } else if (remainingIds.length === 0) {
          nextPanels = nextPanels.filter((p) => p.id !== ownerId);
          delete nextGrids[ownerId];
        }
      }
    }

    return { panels: nextPanels, seamGrids: nextGrids };
  }

  /**
   * Docks `draggedPanel` into a solved `SeamZone` (1P / 2P / 3P+ / FULL).
   * - Enforces ancestor-into-descendant cycle guard.
   * - If docking onto the outer boundary of a standalone floating panel A, wraps `{ A, draggedPanel }`
   *   into a frameless transient Floating SeamCluster so A and B are flat peers (allowing A to be dragged
   *   out later while B resolves cleanly to standalone floating).
   * - Never mutates `panel.state.orientation` forcefully (passive signal only).
   * - Never implicitly creates a manual `window` group panel.
   */
  public dockPanelIntoSeamZone(
    draggedPanel: CorePanelDescriptor,
    zone: SeamZone,
    currentPanels: readonly CorePanelDescriptor[] = this.panels
  ): { panels: CorePanelDescriptor[]; seamGrids: Record<string, SeamGrid> } | null {
    if (zone.flagged && !this.dropPolicy.allowFlaggedZones) {
      return null;
    }

    // Cycle guard
    if (isDescendantInSeamGrids(this.seamGrids, currentPanels, draggedPanel.id, zone.hostPanelId)) {
      return null;
    }

    // 1. Extract draggedPanel from its prior host (auto-dissolving any 2-panel cluster it left behind)
    const extracted = this.extractPanelAndResolve(draggedPanel.id, currentPanels, this.seamGrids);
    let nextPanels = extracted.panels;
    const nextGrids = extracted.seamGrids;

    const hostPanel = nextPanels.find((p) => p.id === zone.hostPanelId);
    if (!hostPanel) return null;

    // 2. Check for Floating Peer Cluster promotion:
    //    When docking onto the OUTER boundary (`zone.isBoundary`) of a standalone floating panel A
    //    (not app-frame, not already a cluster, not a manual `window`), wrap { A, B } as flat peers
    //    inside a transient Floating SeamCluster so either A or B can later be dragged away cleanly!
    const shouldWrapFloatingCluster =
      this.dropPolicy.allowFloatingClusters !== false &&
      hostPanel.zone === 'floating' &&
      !hostPanel.state?.isSeamCluster &&
      hostPanel.variant !== 'app-frame' &&
      hostPanel.variant !== 'window' &&
      zone.isBoundary;

    if (shouldWrapFloatingCluster) {
      const clusterId = `seam-cluster-${clusterSeq++}`;
      const basePos = hostPanel.floatingPos ?? { x: 140, y: 120, width: 320, height: 240, zIndex: 610 };
      const isHorizJoin = zone.side === 'left' || zone.side === 'right';
      const isBefore = zone.side === 'left' || zone.side === 'top';
      const autoOrientation =
        draggedPanel.variant === 'standard' && !draggedPanel.state?.lockOrientation
          ? zone.axis === 'horizontal'
            ? ('row' as const)
            : ('col' as const)
          : draggedPanel.state?.orientation;
      const updatedDragged: CorePanelDescriptor = {
        ...draggedPanel,
        zone: zone.side as ZoneType,
        parentId: clusterId,
        floatingPos: undefined,
        state: {
          ...draggedPanel.state,
          ...(autoOrientation ? { orientation: autoOrientation } : {}),
          peeledFrom: undefined,
        },
      };
      const firstPanel = isBefore ? updatedDragged : hostPanel;
      const secondPanel = isBefore ? hostPanel : updatedDragged;
      const clusterAxis: 'col' | 'row' = isHorizJoin ? 'col' : 'row';
      const firstSpec = resolvePanelTrackSpec(firstPanel, clusterAxis);
      const secondSpec = resolvePanelTrackSpec(secondPanel, clusterAxis);
      const dragPos = draggedPanel.floatingPos;
      const clusterPos = {
        x: basePos.x,
        y: basePos.y,
        width: isHorizJoin
          ? Math.min(
              960,
              Math.round(
                firstSpec.fixedPx !== null || secondSpec.fixedPx !== null
                  ? (firstSpec.fixedPx ?? basePos.width) + (secondSpec.fixedPx ?? (dragPos?.width ?? basePos.width))
                  : basePos.width * 1.65
              )
            )
          : basePos.width,
        height: !isHorizJoin
          ? Math.min(
              720,
              Math.round(
                firstSpec.fixedPx !== null || secondSpec.fixedPx !== null
                  ? (firstSpec.fixedPx ?? basePos.height) + (secondSpec.fixedPx ?? (dragPos?.height ?? basePos.height))
                  : basePos.height * 1.65
              )
            )
          : basePos.height,
        zIndex: basePos.zIndex,
      };

      const makeClusterTrack = (id: string, p: CorePanelDescriptor, spec: ReturnType<typeof resolvePanelTrackSpec>) =>
        spec.fixedPx !== null
          ? {
              id,
              weight: 0,
              fixedPx: spec.fixedPx,
              minPx: spec.minPx,
              lockedIntrinsic: spec.lockedIntrinsic,
              discreteSizes: spec.discreteSizes,
              activeDiscreteIdx: spec.activeDiscreteIdx,
              ownerPanelId: p.id,
            }
          : { id, weight: 1, fixedPx: null, minPx: spec.minPx, ownerPanelId: p.id };

      const clusterGrid: SeamGrid = isHorizJoin
        ? {
            colTracks: [
              makeClusterTrack(`ccol-${clusterSeq}-0`, firstPanel, firstSpec),
              makeClusterTrack(`ccol-${clusterSeq}-1`, secondPanel, secondSpec),
            ],
            rowTracks: [{ id: `crow-${clusterSeq}-0`, weight: 1, fixedPx: null, minPx: 0 }],
            cells: isBefore
              ? [
                  { id: `ccell-${clusterSeq}-0`, kind: 'panel', panelId: draggedPanel.id, c0: 0, c1: 1, r0: 0, r1: 1 },
                  { id: `ccell-${clusterSeq}-1`, kind: 'panel', panelId: hostPanel.id, c0: 1, c1: 2, r0: 0, r1: 1 },
                ]
              : [
                  { id: `ccell-${clusterSeq}-0`, kind: 'panel', panelId: hostPanel.id, c0: 0, c1: 1, r0: 0, r1: 1 },
                  { id: `ccell-${clusterSeq}-1`, kind: 'panel', panelId: draggedPanel.id, c0: 1, c1: 2, r0: 0, r1: 1 },
                ],
          }
        : {
            colTracks: [{ id: `ccol-${clusterSeq}-0`, weight: 1, fixedPx: null, minPx: 0 }],
            rowTracks: [
              makeClusterTrack(`crow-${clusterSeq}-0`, firstPanel, firstSpec),
              makeClusterTrack(`crow-${clusterSeq}-1`, secondPanel, secondSpec),
            ],
            cells: isBefore
              ? [
                  { id: `ccell-${clusterSeq}-0`, kind: 'panel', panelId: draggedPanel.id, c0: 0, c1: 1, r0: 0, r1: 1 },
                  { id: `ccell-${clusterSeq}-1`, kind: 'panel', panelId: hostPanel.id, c0: 0, c1: 1, r0: 1, r1: 2 },
                ]
              : [
                  { id: `ccell-${clusterSeq}-0`, kind: 'panel', panelId: hostPanel.id, c0: 0, c1: 1, r0: 0, r1: 1 },
                  { id: `ccell-${clusterSeq}-1`, kind: 'panel', panelId: draggedPanel.id, c0: 0, c1: 1, r0: 1, r1: 2 },
                ],
          };

      const clusterPanel: CorePanelDescriptor = {
        id: clusterId,
        type: 'seam-cluster',
        title: `${hostPanel.title} + ${draggedPanel.title}`,
        zone: 'floating',
        variant: 'standard',
        headerVariant: 'none',
        floatingPos: clusterPos,
        state: {
          isSeamCluster: true,
          hideOriginalOnGroup: true,
          suppressTitlebar: true,
        },
      };

      const updatedHost: CorePanelDescriptor = {
        ...hostPanel,
        zone: 'center',
        parentId: clusterId,
        floatingPos: undefined,
      };

      const hasDragged = nextPanels.some((p) => p.id === draggedPanel.id);
      nextPanels = nextPanels.map((p) => {
        if (p.id === hostPanel.id) return updatedHost;
        if (p.id === draggedPanel.id) return updatedDragged;
        return p;
      });
      if (!hasDragged) nextPanels.push(updatedDragged);
      nextPanels.push(clusterPanel);

      nextGrids[clusterId] = clusterGrid;

      this.panels = nextPanels;
      this.seamGrids = reconcileSeamGrids(nextPanels, nextGrids, {
        appFrameHasSubheader: this.appFrameHasSubheader,
      });
      this.activeSeamZone = null;
      this.notify();
      return { panels: this.panels, seamGrids: this.seamGrids };
    }

    // 3. Standard SeamGrid insertion into hostPanel's grid
    if (
      hostPanel.variant === 'core' &&
      draggedPanel.variant === 'core' &&
      !this.dropPolicy.allowCoreInCore
    ) {
      return null;
    }

    const hostVariant = resolvePanelVariant(hostPanel);
    const hostGrid =
      nextGrids[hostPanel.id] ??
      createDefaultSeamGrid(hostVariant, {
        hasSubheaderRow:
          hostPanel.state?.isPopoutRoot
            ? false
            : hostVariant === 'app-frame'
              ? this.appFrameHasSubheader
              : hostVariant === 'core',
      });

    // Empty AppFrame / Group Window placeholder replacement: when AppFrame or an empty `window`
    // has 0 docked panels and the drop targets the lone `self-body` cell directly (excluding row-0
    // `subheader`), fill it in-place rather than leaving an empty dead placeholder alongside the first child.
    let inserted: SeamGrid | null = null;
    if (
      (hostVariant === 'app-frame' || hostVariant === 'window') &&
      !hostPanel.state?.isSeamCluster &&
      zone.spanCount === 1 &&
      !hostGrid.cells.some((c) => c.kind === 'panel')
    ) {
      const isHorizLine = zone.axis === 'horizontal';
      const isLowSide = zone.side === 'top' || zone.side === 'left';
      const touching = hostGrid.cells.filter((cell) => {
        const mainMatch = isHorizLine
          ? isLowSide
            ? cell.r0 === zone.lineIdx
            : cell.r1 === zone.lineIdx
          : isLowSide
            ? cell.c0 === zone.lineIdx
            : cell.c1 === zone.lineIdx;
        if (!mainMatch) return false;
        const c0 = isHorizLine ? cell.c0 : cell.r0;
        const c1 = isHorizLine ? cell.c1 : cell.r1;
        return Math.min(c1, zone.endIdx) > Math.max(c0, zone.startIdx);
      });
      if (touching.length === 1 && touching[0].kind === 'self-body') {
        const cloned = cloneSeamGrid(hostGrid);
        const selfIdx = cloned.cells.findIndex((c) => c.id === touching[0].id);
        if (selfIdx !== -1) {
          cloned.cells[selfIdx] = {
            ...cloned.cells[selfIdx],
            kind: 'panel',
            panelId: draggedPanel.id,
          };
          const colSpec = resolvePanelTrackSpec(draggedPanel, 'col');
          if (colSpec.fixedPx !== null && cloned.colTracks[cloned.cells[selfIdx].c0]) {
            cloned.colTracks[cloned.cells[selfIdx].c0] = {
              ...cloned.colTracks[cloned.cells[selfIdx].c0],
              weight: 0,
              fixedPx: colSpec.fixedPx,
              minPx: colSpec.minPx,
              lockedIntrinsic: colSpec.lockedIntrinsic,
              discreteSizes: colSpec.discreteSizes,
              activeDiscreteIdx: colSpec.activeDiscreteIdx,
              ownerPanelId: draggedPanel.id,
            };
          }
          const rowSpec = resolvePanelTrackSpec(draggedPanel, 'row');
          if (rowSpec.fixedPx !== null && cloned.rowTracks[cloned.cells[selfIdx].r0]) {
            cloned.rowTracks[cloned.cells[selfIdx].r0] = {
              ...cloned.rowTracks[cloned.cells[selfIdx].r0],
              weight: 0,
              fixedPx: rowSpec.fixedPx,
              minPx: rowSpec.minPx,
              lockedIntrinsic: rowSpec.lockedIntrinsic,
              discreteSizes: rowSpec.discreteSizes,
              activeDiscreteIdx: rowSpec.activeDiscreteIdx,
              ownerPanelId: draggedPanel.id,
            };
          }
          inserted = cloned;
        }
      }
    }

    if (!inserted) {
      const maxMain = zone.axis === 'horizontal' ? hostGrid.rowTracks.length : hostGrid.colTracks.length;
      const maxCross = zone.axis === 'horizontal' ? hostGrid.colTracks.length : hostGrid.rowTracks.length;
      const isLowSide = zone.side === 'top' || zone.side === 'left';
      const safeLineIdx = isLowSide
        ? Math.max(0, Math.min(maxMain - 1, zone.lineIdx))
        : Math.max(1, Math.min(maxMain, zone.lineIdx));
      const safeStartIdx = Math.max(0, Math.min(maxCross - 1, zone.startIdx));
      const safeEndIdx = Math.max(safeStartIdx + 1, Math.min(maxCross, zone.endIdx));

      inserted = insertPanelIntoSeamGrid(
        hostGrid,
        draggedPanel.id,
        {
          axis: zone.axis,
          lineIdx: safeLineIdx,
          side: zone.side,
          startIdx: safeStartIdx,
          endIdx: safeEndIdx,
        },
        { panelDescriptor: draggedPanel, hostPanelDescriptor: hostPanel }
      );
    }
    if (!inserted) return null;

    nextGrids[hostPanel.id] = inserted;

    const autoOrientation =
      draggedPanel.variant === 'standard' && !draggedPanel.state?.lockOrientation
        ? zone.axis === 'horizontal'
          ? ('row' as const)
          : ('col' as const)
        : draggedPanel.state?.orientation;

    const updatedPanel: CorePanelDescriptor = {
      ...draggedPanel,
      zone: zone.side as ZoneType,
      parentId: hostPanel.id,
      floatingPos: undefined,
      state: {
        ...draggedPanel.state,
        ...(autoOrientation ? { orientation: autoOrientation } : {}),
        peeledFrom: undefined,
      },
    };

    const exists = nextPanels.some((p) => p.id === draggedPanel.id);
    nextPanels = exists
      ? nextPanels.map((p) => (p.id === draggedPanel.id ? updatedPanel : p))
      : [...nextPanels, updatedPanel];

    this.panels = nextPanels;
    this.seamGrids = reconcileSeamGrids(nextPanels, nextGrids, {
      appFrameHasSubheader: this.appFrameHasSubheader,
    });
    this.activeSeamZone = null;
    this.notify();

    return { panels: this.panels, seamGrids: this.seamGrids };
  }

  /**
   * Detaches `panelId` cleanly to floating coordinates (closing its hole & auto-dissolving
   * any 2-panel Floating SeamCluster it exited).
   */
  public floatPanel(
    panelId: string,
    floatingPos: { x: number; y: number; width: number; height: number; zIndex: number },
    currentPanels: readonly CorePanelDescriptor[] = this.panels
  ): { panels: CorePanelDescriptor[]; seamGrids: Record<string, SeamGrid> } | null {
    const target = currentPanels.find((p) => p.id === panelId);
    if (!target || target.variant === 'app-frame' || target.type === 'app-frame') return null;

    const extracted = this.extractPanelAndResolve(panelId, currentPanels, this.seamGrids);
    const nextPanels = extracted.panels.map((p) =>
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

    this.panels = nextPanels;
    this.seamGrids = reconcileSeamGrids(nextPanels, extracted.seamGrids, {
      appFrameHasSubheader: this.appFrameHasSubheader,
    });
    this.activeSeamZone = null;
    this.notify();

    return { panels: this.panels, seamGrids: this.seamGrids };
  }

  /**
   * Resizes an interior grid seam with Divider Pushing (`minSize` cascade).
   */
  public resizeSeamTrack(
    containerId: string,
    trackType: 'col' | 'row',
    seamIdx: number,
    deltaPx: number,
    totalAxisPx: number,
    defaultMinPx = DEFAULT_MIN_TRACK_PX
  ): SeamGrid | null {
    const current = this.seamGrids[containerId];
    if (!current) return null;
    // Dynamically refresh any child `window` minPx on this grid before pushing divider
    const adjusted = this.applyWindowMinsToGrid(containerId, current);
    const next = resizeSeamTrackWithCascade(adjusted, trackType, seamIdx, deltaPx, totalAxisPx, defaultMinPx);
    if (next === current) return current;
    this.seamGrids = { ...this.seamGrids, [containerId]: next };
    this.notify();
    return next;
  }

  private applyWindowMinsToGrid(containerId: string, grid: SeamGrid): SeamGrid {
    const next = cloneSeamGrid(grid);
    let dirty = false;
    for (const cell of next.cells) {
      if (cell.kind !== 'panel' || !cell.panelId) continue;
      const child = this.panels.find((p) => p.id === cell.panelId);
      if (child?.variant !== 'window') continue;
      const childGrid = this.seamGrids[child.id];
      const grandChildren = this.panels.filter((p) => p.parentId === child.id && p.zone !== 'floating');
      const solved = computeWindowMinSize(childGrid, grandChildren, this.seamGrids);
      if (cell.c1 - cell.c0 === 1 && next.colTracks[cell.c0] && next.colTracks[cell.c0].minPx !== solved.minWidth) {
        next.colTracks[cell.c0].minPx = solved.minWidth;
        dirty = true;
      }
      if (cell.r1 - cell.r0 === 1 && next.rowTracks[cell.r0] && next.rowTracks[cell.r0].minPx !== solved.minHeight) {
        next.rowTracks[cell.r0].minPx = solved.minHeight;
        dirty = true;
      }
    }
    return dirty ? next : grid;
  }

  /**
   * Updates an intrinsic/discrete docked panel size (e.g. Photoshop Tools 1-col <-> 2-col).
   */
  public setDockedPanelSize(panelId: string, widthPx?: number, heightPx?: number): Record<string, SeamGrid> | null {
    const panel = this.panels.find((p) => p.id === panelId);
    if (!panel?.parentId) return null;
    const hostGrid = this.seamGrids[panel.parentId];
    if (!hostGrid) return null;
    const nextGrid = setSeamPanelFixedSize(hostGrid, panelId, widthPx, heightPx);
    if (nextGrid === hostGrid) return null;
    this.seamGrids = { ...this.seamGrids, [panel.parentId]: nextGrid };
    this.notify();
    return this.seamGrids;
  }

  /**
   * Toggles Deep Collapse on a docked panel's SeamGrid track, reclaiming flex space for siblings.
   */
  public setDockedPanelCollapsed(
    panelId: string,
    collapsed: boolean,
    axis: 'horizontal' | 'vertical' = 'vertical',
    railPx = DEFAULT_DEEP_COLLAPSE_RAIL_PX
  ): Record<string, SeamGrid> | null {
    const panel = this.panels.find((p) => p.id === panelId);
    if (!panel?.parentId) return null;
    const hostGrid = this.seamGrids[panel.parentId];
    if (!hostGrid) return null;
    const nextGrid = collapsed
      ? collapseSeamCell(hostGrid, panelId, axis, railPx)
      : expandSeamCell(hostGrid, panelId);
    if (nextGrid === hostGrid) return null;
    this.seamGrids = { ...this.seamGrids, [panel.parentId]: nextGrid };
    this.notify();
    return this.seamGrids;
  }

  /**
   * Explicit/manual Group Window (`window` role) promotion.
   */
  public promoteToGroupWindow(
    panelIds: readonly string[],
    groupId: string,
    title = 'Panel Group'
  ): { panels: CorePanelDescriptor[]; seamGrids: Record<string, SeamGrid> } | null {
    const members = this.panels.filter((p) => panelIds.includes(p.id) && p.variant !== 'app-frame');
    if (members.length === 0) return null;

    const anchor = members[0];
    const groupPanel: CorePanelDescriptor = {
      id: groupId,
      type: 'window-group',
      title,
      variant: 'window',
      zone: anchor.zone,
      parentId: anchor.parentId,
      floatingPos: anchor.floatingPos ? { ...anchor.floatingPos } : undefined,
      state: { orientation: 'col', hideOriginalOnGroup: true },
    };

    const memberIdSet = new Set(members.map((m) => m.id));
    const nextPanels: CorePanelDescriptor[] = [
      ...this.panels.map((p) =>
        memberIdSet.has(p.id)
          ? { ...p, parentId: groupId, zone: 'center' as ZoneType, floatingPos: undefined }
          : p
      ),
      groupPanel,
    ];

    this.panels = nextPanels;
    this.seamGrids = reconcileSeamGrids(nextPanels, this.seamGrids, {
      appFrameHasSubheader: this.appFrameHasSubheader,
    });
    this.notify();
    return { panels: this.panels, seamGrids: this.seamGrids };
  }

  /**
   * Single-JSON Layout Serialization (`SeamWorkspaceDocument v2`).
   */
  public serializeDocument(activeLayoutId: string, theme?: 'light' | 'dark'): SeamWorkspaceDocument {
    return serializeSeamWorkspace({
      activeLayoutId,
      theme,
      panels: this.panels,
      seamGrids: this.seamGrids,
    });
  }

  /**
   * Restores workspace panels + exact SeamGrid track weights/cells from a serialized JSON document.
   */
  public restoreFromDocument(raw: string | unknown): SeamWorkspaceDocument | null {
    const doc = deserializeSeamWorkspace(raw);
    if (!doc) return null;
    this.panels = [...doc.panels];
    this.seamGrids = reconcileSeamGrids(this.panels, doc.seamGrids, {
      appFrameHasSubheader: this.appFrameHasSubheader,
    });
    this.activeSeamZone = null;
    this.notify();
    return doc;
  }

  public subscribe(listener: WorkspaceEngineListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }
}
