import type {
  CorePanelDescriptor,
  FloatingPosition,
  Rect,
  SeamDropPolicy,
  SeamGrid,
  SeamZone,
  ViewLifetimeMode,
  ZoneType,
} from './engine/types';
import { WorkspaceEngine } from './engine/workspaceEngine';
import { computeSeamTrackCoords, deepCloneSeamGrids } from './engine/seamGrid';
import { resolveFloatingSizeForUndock } from './spatial/orientationHandshake';
import { SeamTrackCoords, computeSeamZonesForRoot, hitTestSeamZones } from './engine/seamZoneEngine';
import type {
  Panel,
  Layout,
  PopoutCloseBehavior,
  FloatingMode,
  PopoutFloatingBehavior,
} from './types';
import { globalEventBus, EventBus } from './registries/EventBus';
import { globalCommandRegistry, isProtectedAppFramePanel } from './registries/CommandRegistry';
import { globalPanelRegistry } from './registries/PanelRegistry';
import { TabManager } from './spatial/TabManager';
import { CollapseManager } from './spatial/CollapseManager';
import { SpatialTracker } from './spatial/SpatialTracker';
import {
  globalPlatformRegistry,
  isTauriRuntime,
  PopoutWindowSpec,
  sanitizeWindowLabel,
} from './platform';
import { getGlobalPopoutChannel, CrossWindowEvent } from './popoutChannel';
import type { WorkspacePersistenceAdapter } from './persistence/persistence';
import { WorkspaceHistoryAdapter } from './history/WorkspaceHistoryAdapter';
import {
  BoundaryPromptState,
  HistoryStreamAdapter,
  InterleavedHistoryCoordinator,
  InterleavedRedoResult,
  InterleavedUndoResult,
} from './history/InterleavedHistoryCoordinator';

export interface WorkspaceHistoryConfig {
  readonly enabled?: boolean;
  readonly maxDepth?: number;
  readonly documentAdapter?: HistoryStreamAdapter | null;
  readonly undoShortcut?: string;
  readonly redoShortcut?: string;
  readonly sessionTimeoutMs?: number;
}

export interface WorkspaceControllerOptions {
  readonly initialPanels: readonly Panel[];
  readonly initialLayoutId?: string;
  readonly theme?: 'light' | 'dark';
  readonly touchMode?: boolean;
  readonly dropPolicy?: Partial<SeamDropPolicy>;
  readonly profileId?: string;
  readonly lifetimeMode?: ViewLifetimeMode;
  readonly persistence?: WorkspacePersistenceAdapter | null;
  readonly systemLayouts?: Layout[];
  readonly appFrameHasSubheader?: boolean;
  /** How closing an independent popout window behaves: return panels to Main (default) or truly close them. */
  readonly popoutCloseBehavior?: PopoutCloseBehavior;
  /** Floating behavior: 'auto' (native OS window on Tauri, in-window in browsers), 'in-window', or 'native-window'. */
  readonly floatingMode?: FloatingMode;
  /** What floating a panel inside an independent popout window does (default: 'route-to-main'). */
  readonly popoutFloatingBehavior?: PopoutFloatingBehavior;
  /**
   * Interleaved Document + Layout Undo/Redo configuration.
   * Opt-out: enabled by default (`true`). Pass `false` for zero-cost opt-out.
   */
  readonly history?: boolean | WorkspaceHistoryConfig;
  readonly eventBus?: EventBus;
}

export interface InMemoryPopoutHandler {
  readonly openPopout: (
    panel: Panel,
    options?: {
      readonly width?: number;
      readonly height?: number;
      readonly x?: number;
      readonly y?: number;
      readonly popoutRootId?: string;
    }
  ) => Promise<boolean> | boolean;
  readonly closePopout?: (popoutRootId: string) => void;
}

export interface WorkspaceControllerState {
  readonly panels: readonly Panel[];
  readonly seamGrids: Readonly<Record<string, SeamGrid>>;
  readonly focusedPanelId: string | null;
  readonly draggedPanel: Panel | null;
  readonly activeSeamZone: SeamZone | null;
  readonly computedSeamZones: readonly SeamZone[];
  readonly hoveredTabTargetPanelId: string | null;
  readonly activeDragRootId: string | null;
  readonly popoutCloseBehavior: PopoutCloseBehavior;
  readonly floatingMode: FloatingMode;
  readonly popoutFloatingBehavior: PopoutFloatingBehavior;
  readonly theme: 'light' | 'dark';
  readonly touchMode: boolean;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly boundaryPrompt: BoundaryPromptState | null;
}

export type WorkspaceControllerListener = (state: WorkspaceControllerState) => void;

/**
 * Pure TypeScript Headless Workspace Controller.
 * Zero React or UI-framework dependencies; drives `@awe/dom`, `@awe/react`, `@awe/svelte`,
 * or custom headless runtimes with deterministic state, opt-out interleaved history,
 * and safe popout lifecycle management.
 */
export class WorkspaceController {
  public readonly engine: WorkspaceEngine;
  public readonly eventBus: EventBus;
  public readonly spatialTracker: SpatialTracker;
  public readonly historyAdapter: WorkspaceHistoryAdapter;
  public readonly historyCoordinator: InterleavedHistoryCoordinator;
  public readonly historyEnabled: boolean;

  private readonly persistence: WorkspacePersistenceAdapter | null;
  private readonly initialPanels: Panel[];
  private readonly activeLayoutId: string;
  private readonly listeners = new Set<WorkspaceControllerListener>();
  private readonly poppedPanelsMap = new Map<string, Panel>();
  private readonly poppedChildrenMap = new Map<string, Panel[]>();
  private inMemoryPopoutHandler: InMemoryPopoutHandler | null = null;

  private panels: Panel[];
  private seamGrids: Record<string, SeamGrid>;
  private focusedPanelId: string | null = null;
  private draggedPanel: Panel | null = null;
  private activeSeamZone: SeamZone | null = null;
  private computedSeamZones: SeamZone[] = [];
  private hoveredTabTargetPanelId: string | null = null;
  private activeDragRootId: string | null = null;
  private popoutCloseBehavior: PopoutCloseBehavior;
  private floatingMode: FloatingMode;
  private popoutFloatingBehavior: PopoutFloatingBehavior;
  private theme: 'light' | 'dark';
  private touchMode: boolean;
  private isDestroyed = false;

  private unsubPopout: (() => void) | null = null;
  private unsubWindowMessage: (() => void) | null = null;
  private unsubHistoryAdapter: (() => void) | null = null;
  private unsubHistoryCoord: (() => void) | null = null;
  private prevUndoCount = 0;

  // Store original command defs when overriding undo/redo so destroy() restores cleanly
  private readonly registeredCommandCleanup: Array<() => void> = [];

  constructor(options: WorkspaceControllerOptions) {
    this.eventBus = options.eventBus ?? globalEventBus;
    this.spatialTracker = new SpatialTracker(this.eventBus);
    this.persistence = options.persistence ?? null;
    this.activeLayoutId = options.initialLayoutId ?? 'default';
    this.initialPanels = options.initialPanels.map((p) => ({
      ...p,
      floatingPos: p.floatingPos ? { ...p.floatingPos } : undefined,
      state: p.state ? { ...p.state } : undefined,
    }));
    this.theme = options.theme ?? 'dark';
    this.touchMode = Boolean(options.touchMode);
    this.popoutCloseBehavior = options.popoutCloseBehavior ?? 'return';
    this.floatingMode = options.floatingMode ?? 'auto';
    this.popoutFloatingBehavior = options.popoutFloatingBehavior ?? 'route-to-main';

    let seedPanels = this.initialPanels;
    if (this.persistence && options.systemLayouts) {
      const saved = this.persistence.loadSnapshot(options.systemLayouts, this.activeLayoutId);
      if (saved && Array.isArray(saved.panels) && saved.panels.length > 0) {
        seedPanels = saved.panels;
        if (saved.theme) this.theme = saved.theme;
      }
    }

    this.engine = new WorkspaceEngine(seedPanels, {
      lifetimeMode: options.lifetimeMode ?? 'portal-pool',
      dropPolicy: options.dropPolicy,
      profileId: options.profileId,
      appFrameHasSubheader:
        options.appFrameHasSubheader ?? globalPlatformRegistry.getConfig().menuBarMode === 'in-window',
    });

    const snap = this.engine.getSnapshot();
    this.panels = snap.panels as Panel[];
    this.seamGrids = deepCloneSeamGrids(snap.seamGrids);

    // History setup (Opt-Out: enabled by default unless history === false or history.enabled === false)
    const histCfg: WorkspaceHistoryConfig =
      typeof options.history === 'object' && options.history !== null
        ? options.history
        : {};
    this.historyEnabled = options.history !== false && histCfg.enabled !== false;

    this.historyAdapter = new WorkspaceHistoryAdapter({
      enabled: this.historyEnabled,
      maxDepth: histCfg.maxDepth ?? 100,
      captureSnapshot: () => ({
        panels: this.panels,
        containerLayouts: this.seamGrids,
      }),
      applySnapshot: (snapshot) => {
        this.applyHistorySnapshot(snapshot.panels, snapshot.containerLayouts as Record<string, SeamGrid>);
      },
    });

    this.historyCoordinator = new InterleavedHistoryCoordinator({
      layoutAdapter: {
        canUndo: () => this.historyAdapter.canUndo(),
        canRedo: () => this.historyAdapter.canRedo(),
        undo: () => {
          this.historyAdapter.undo();
        },
        redo: () => {
          this.historyAdapter.redo();
        },
      },
      documentAdapter: histCfg.documentAdapter ?? null,
      sessionTimeoutMs: histCfg.sessionTimeoutMs ?? 15_000,
    });

    if (this.historyEnabled) {
      this.historyAdapter.seedBaseline({
        panels: this.panels,
        containerLayouts: this.seamGrids,
      });

      this.unsubHistoryAdapter = this.historyAdapter.subscribe(() => {
        const nextCount = this.historyAdapter.getUndoStack().length;
        if (!this.historyAdapter.isApplyingHistory() && nextCount > this.prevUndoCount) {
          const delta = nextCount - this.prevUndoCount;
          for (let i = 0; i < delta; i++) {
            this.historyCoordinator.recordLayoutChange();
          }
        }
        this.prevUndoCount = nextCount;
        this.notify();
      });

      this.unsubHistoryCoord = this.historyCoordinator.subscribe(() => {
        this.notify();
      });

      this.registerHistoryCommands(
        histCfg.undoShortcut ?? 'Ctrl+Z',
        histCfg.redoShortcut ?? 'Ctrl+Shift+Z'
      );
    }

    this.bindPopoutListeners();
  }

  private registerHistoryCommands(undoShortcut: string, redoShortcut: string): void {
    const prevUndo = globalCommandRegistry.get('awe.history.undo');
    const prevRedo = globalCommandRegistry.get('awe.history.redo');

    globalCommandRegistry.register({
      id: 'awe.history.undo',
      aliases: ['cmd:workspace-undo'],
      name: 'Undo Workspace Action',
      information: 'Undoes the most recent document or layout action',
      shortcut: undoShortcut,
      plugin: 'Workspace',
      section: 'Workspace',
      type: 'Command',
      icon: 'undo',
      canExecute: () => this.historyCoordinator.canUndo(),
      handler: () => this.undo(),
    });

    globalCommandRegistry.register({
      id: 'awe.history.redo',
      aliases: ['cmd:workspace-redo'],
      name: 'Redo Workspace Action',
      information: 'Redoes the previously undone document or layout action',
      shortcut: redoShortcut,
      plugin: 'Workspace',
      section: 'Workspace',
      type: 'Command',
      icon: 'redo',
      canExecute: () => this.historyCoordinator.canRedo(),
      handler: () => this.redo(),
    });

    this.registeredCommandCleanup.push(() => {
      if (prevUndo) globalCommandRegistry.register(prevUndo);
      if (prevRedo) globalCommandRegistry.register(prevRedo);
    });
  }

  private bindPopoutListeners(): void {
    const channel = getGlobalPopoutChannel();
    const handleReturn = (event: CrossWindowEvent) => {
      if (event.type !== 'RETURN_PANEL') return;
      const saved = this.poppedPanelsMap.get(event.panelId);
      const savedChildren = this.poppedChildrenMap.get(event.panelId) ?? [];
      const incomingChildren = (Array.isArray(event.children) ? event.children : savedChildren) as Panel[];
      const incomingRoot = (event.panel as Panel | undefined) ?? saved;
      const appRoot = this.panels.find((p) => p.variant === 'app-frame' || p.type === 'app-frame');
      const existingIds = new Set(this.panels.map((p) => p.id));
      const incomingChildIds = new Set(incomingChildren.map((c) => c.id));

      const toAdd: Panel[] = [];
      if (!existingIds.has(event.panelId)) {
        const restored: Panel = incomingRoot
          ? {
              ...incomingRoot,
              zone: event.targetZone ?? (incomingRoot.zone === 'floating' ? 'floating' : incomingRoot.zone),
              parentId:
                (event.targetZone ?? incomingRoot.zone) === 'floating'
                  ? undefined
                  : incomingRoot.parentId && (existingIds.has(incomingRoot.parentId) || incomingChildIds.has(incomingRoot.parentId))
                    ? incomingRoot.parentId
                    : appRoot?.id,
              floatingPos:
                (event.targetZone ?? incomingRoot.zone) === 'floating'
                  ? (incomingRoot.floatingPos ?? {
                      x: 160,
                      y: 120,
                      width: event.width || 420,
                      height: event.height || 340,
                      zIndex: 650,
                    })
                  : undefined,
              state: event.state ? { ...incomingRoot.state, ...event.state } : incomingRoot.state,
            }
          : {
              id: event.panelId,
              type: event.panelType || 'standard',
              title: event.panelTitle || 'Restored Panel',
              zone: event.targetZone || 'floating',
              variant: 'standard',
              parentId: event.targetZone && event.targetZone !== 'floating' ? appRoot?.id : undefined,
              floatingPos:
                !event.targetZone || event.targetZone === 'floating'
                  ? {
                      x: 160,
                      y: 120,
                      width: event.width || 420,
                      height: event.height || 340,
                      zIndex: 650,
                    }
                  : undefined,
              state: event.state,
            };
        toAdd.push(restored);
        existingIds.add(restored.id);
      }

      for (const child of incomingChildren) {
        if (existingIds.has(child.id) || isProtectedAppFramePanel(child)) continue;
        const resolvedParent =
          child.parentId && (existingIds.has(child.parentId) || incomingChildIds.has(child.parentId))
            ? child.parentId
            : child.zone !== 'floating'
              ? appRoot?.id
              : undefined;
        toAdd.push({ ...child, parentId: resolvedParent });
        existingIds.add(child.id);
      }

      this.poppedPanelsMap.delete(event.panelId);
      this.poppedChildrenMap.delete(event.panelId);
      if (toAdd.length > 0) {
        this.commitMutation('Restore Popout Panel', [...this.panels, ...toAdd]);
      }

      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.removeItem(`awe_popout_panel_${event.panelId}`);
        }
      } catch {}

      channel.publish({
        type: 'POPOUT_RESTORE_ACK',
        panelId: event.panelId,
        success: true,
      });
    };

    this.unsubPopout = channel.subscribe(handleReturn);

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      const onWindowMsg = (ev: MessageEvent) => {
        if (ev.data && ev.data.type === 'RETURN_PANEL') {
          handleReturn(ev.data as CrossWindowEvent);
        }
      };
      window.addEventListener('message', onWindowMsg);
      this.unsubWindowMessage = () => window.removeEventListener('message', onWindowMsg);
    }
  }

  public getState(): WorkspaceControllerState {
    return {
      panels: this.panels,
      seamGrids: this.seamGrids,
      focusedPanelId: this.focusedPanelId,
      draggedPanel: this.draggedPanel,
      activeSeamZone: this.activeSeamZone,
      computedSeamZones: this.computedSeamZones,
      hoveredTabTargetPanelId: this.hoveredTabTargetPanelId,
      activeDragRootId: this.activeDragRootId,
      popoutCloseBehavior: this.popoutCloseBehavior,
      floatingMode: this.floatingMode,
      popoutFloatingBehavior: this.popoutFloatingBehavior,
      theme: this.theme,
      touchMode: this.touchMode,
      canUndo: this.historyEnabled && this.historyCoordinator.canUndo(),
      canRedo: this.historyEnabled && this.historyCoordinator.canRedo(),
      boundaryPrompt: this.historyEnabled ? this.historyCoordinator.getPrompt() : null,
    };
  }

  public subscribe(listener: WorkspaceControllerListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public setTheme(theme: 'light' | 'dark'): void {
    if (this.theme === theme) return;
    this.theme = theme;
    this.persistCurrent();
    this.notify();
  }

  public setTouchMode(touchMode: boolean): void {
    if (this.touchMode === touchMode) return;
    this.touchMode = touchMode;
    this.notify();
  }

  public setPopoutCloseBehavior(behavior: PopoutCloseBehavior): void {
    if (this.popoutCloseBehavior === behavior) return;
    this.popoutCloseBehavior = behavior;
    this.notify();
  }

  public setFloatingMode(mode: FloatingMode): void {
    if (this.floatingMode === mode) return;
    this.floatingMode = mode;
    this.notify();
  }

  public setPopoutFloatingBehavior(behavior: PopoutFloatingBehavior): void {
    if (this.popoutFloatingBehavior === behavior) return;
    this.popoutFloatingBehavior = behavior;
    this.notify();
  }

  public resolveEffectiveFloatingMode(): 'in-window' | 'native-window' {
    if (this.floatingMode === 'native-window') return 'native-window';
    if (this.floatingMode === 'in-window') return 'in-window';
    return isTauriRuntime() && Boolean(globalPlatformRegistry.getHostBridge().openPopoutWindow)
      ? 'native-window'
      : 'in-window';
  }

  public setDocumentHistoryAdapter(adapter: HistoryStreamAdapter | null): void {
    this.historyCoordinator.setDocumentAdapter(adapter);
    this.notify();
  }

  public recordDocumentChange(): void {
    if (!this.historyEnabled) return;
    this.historyCoordinator.recordDocumentChange();
  }

  public undo(options?: { readonly enterLayout?: boolean }): InterleavedUndoResult {
    if (!this.historyEnabled) return { performed: 'none' };
    return this.historyCoordinator.requestUndo(options);
  }

  public redo(): InterleavedRedoResult {
    if (!this.historyEnabled) return { performed: 'none' };
    return this.historyCoordinator.requestRedo();
  }

  public enterLayoutUndo(): InterleavedUndoResult {
    return this.undo({ enterLayout: true });
  }

  public dismissBoundaryPrompt(): void {
    this.historyCoordinator.dismissPrompt();
  }

  public focusPanel(id: string | null): void {
    if (!id) {
      if (this.focusedPanelId !== null) {
        this.focusedPanelId = null;
        this.notify();
      }
      return;
    }

    const target = this.panels.find((p) => p.id === id);
    if (!target) return;

    let changed = this.focusedPanelId !== id;
    this.focusedPanelId = id;

    if (target.zone === 'floating' && target.floatingPos) {
      const maxZ = this.panels.reduce(
        (m, p) => (p.zone === 'floating' && p.floatingPos ? Math.max(m, p.floatingPos.zIndex || 600) : m),
        600
      );
      if ((target.floatingPos.zIndex || 600) < maxZ) {
        const nextZ = maxZ + 1;
        this.panels = this.panels.map((p) =>
          p.id === id && p.floatingPos ? { ...p, floatingPos: { ...p.floatingPos, zIndex: nextZ } } : p
        );
        changed = true;
      }
    }

    if (changed) this.notify();
  }

  public addPanel(panelOrType: Panel | string, overrides: Partial<Panel> = {}): Panel {
    const panel: Panel =
      typeof panelOrType === 'string'
        ? (globalPanelRegistry.createPanelInstance(panelOrType, overrides) as Panel)
        : panelOrType;
    this.commitMutation(`Add Panel "${panel.title}"`, [...this.panels, panel]);
    this.focusPanel(panel.id);
    return panel;
  }

  public closePanel(id: string): boolean {
    const target = this.panels.find((p) => p.id === id);
    if (!target || isProtectedAppFramePanel(target)) return false;

    const dropIds = new Set<string>([id, ...this.collectDescendants(id).map((d) => d.id)]);
    const extracted = this.engine.extractPanelAndResolve(id, this.panels, this.seamGrids);
    const nextPanels = extracted.panels.filter((p) => !dropIds.has(p.id));
    if (this.focusedPanelId && dropIds.has(this.focusedPanelId)) this.focusedPanelId = null;
    this.commitMutation(`Close Panel "${target.title}"`, nextPanels, extracted.seamGrids);
    return true;
  }

  public setInMemoryPopoutHandler(handler: InMemoryPopoutHandler | null): void {
    this.inMemoryPopoutHandler = handler;
  }

  private findAncestorPopoutRootId(
    panelId: string,
    panels: readonly Panel[] = this.panels
  ): string | null {
    const byId = new Map<string, Panel>();
    for (const p of panels) byId.set(p.id, p);

    let cur: Panel | undefined = byId.get(panelId);
    let guard = 0;
    while (cur && guard++ < 32) {
      if (cur.state?.isPopoutRoot) return cur.id;
      cur = cur.parentId ? byId.get(cur.parentId) : undefined;
    }

    const start = byId.get(panelId);
    const marker = start?.state?.popoutWindowId;
    if (typeof marker === 'string' && byId.get(marker)?.state?.isPopoutRoot) {
      return marker;
    }
    return null;
  }

  private stripPopoutMarker(panel: Panel): Panel {
    if (!panel.state?.popoutWindowId) return panel;
    const { popoutWindowId: _ignored, ...rest } = panel.state;
    return { ...panel, state: rest };
  }

  private syncSubtreePopoutOwnership(rootPanelId: string, panels: Panel[]): Panel[] {
    const destRootId = this.findAncestorPopoutRootId(rootPanelId, panels);
    const affectedIds = new Set<string>([rootPanelId]);
    const queue: string[] = [rootPanelId];
    while (queue.length > 0) {
      const pid = queue.shift()!;
      for (const p of panels) {
        if (p.parentId === pid && !affectedIds.has(p.id)) {
          affectedIds.add(p.id);
          queue.push(p.id);
        }
      }
    }

    return panels.map((p) => {
      if (!affectedIds.has(p.id)) return p;
      if (destRootId) {
        return p.state?.popoutWindowId === destRootId
          ? p
          : { ...p, state: { ...p.state, popoutWindowId: destRootId } };
      }
      return this.stripPopoutMarker(p);
    });
  }

  private restorePopoutRootToMain(popoutRootId: string, labelPrefix = 'Return Popout'): boolean {
    const popoutRoot = this.panels.find((p) => p.id === popoutRootId && p.state?.isPopoutRoot);
    if (!popoutRoot) return false;

    const directChildren = this.panels.filter(
      (p) =>
        p.id !== popoutRootId &&
        (p.parentId === popoutRootId || (p.zone === 'floating' && p.state?.popoutWindowId === popoutRootId))
    );
    const allSubtreeIds = new Set<string>([popoutRootId, ...this.collectDescendants(popoutRootId).map((d) => d.id)]);
    for (const dc of directChildren) {
      allSubtreeIds.add(dc.id);
      for (const d of this.collectDescendants(dc.id)) allSubtreeIds.add(d.id);
    }

    let floatIdx = 0;
    const nextPanels = this.panels
      .filter((p) => p.id !== popoutRootId)
      .map((p) => {
        if (!allSubtreeIds.has(p.id)) return p;
        const cleaned = this.stripPopoutMarker(p);
        if (p.parentId === popoutRootId || p.zone === 'floating') {
          const offset = floatIdx++ * 24;
          const resolvedSize = resolveFloatingSizeForUndock(cleaned, cleaned.floatingPos?.width, cleaned.floatingPos?.height, {
            width: 380,
            height: 300,
          });
          return {
            ...cleaned,
            parentId: undefined,
            zone: 'floating' as const,
            floatingPos: cleaned.floatingPos ?? {
              x: 150 + offset,
              y: 110 + offset,
              width: resolvedSize.width,
              height: resolvedSize.height,
              zIndex: 620 + floatIdx,
            },
          };
        }
        return cleaned;
      });

    const nextGrids = deepCloneSeamGrids(this.seamGrids);
    delete nextGrids[popoutRootId];
    this.commitMutation(`${labelPrefix} "${popoutRoot.title}"`, nextPanels, nextGrids, true);
    this.inMemoryPopoutHandler?.closePopout?.(popoutRootId);
    return true;
  }

  public handlePopoutWindowClosed(popoutRootId: string): void {
    const popoutRoot = this.panels.find((p) => p.id === popoutRootId && p.state?.isPopoutRoot);
    if (!popoutRoot) {
      this.returnInMemoryPopoutPanel(popoutRootId);
      return;
    }

    if (this.popoutCloseBehavior === 'return') {
      this.restorePopoutRootToMain(popoutRootId, 'Return');
      return;
    }

    const dropIds = new Set<string>([popoutRootId, ...this.collectDescendants(popoutRootId).map((d) => d.id)]);
    for (const p of this.panels) {
      if (p.zone === 'floating' && p.state?.popoutWindowId === popoutRootId) {
        dropIds.add(p.id);
        for (const d of this.collectDescendants(p.id)) dropIds.add(d.id);
      }
    }
    const nextPanels = this.panels.filter((p) => !dropIds.has(p.id));
    const nextGrids = deepCloneSeamGrids(this.seamGrids);
    for (const did of dropIds) {
      delete nextGrids[did];
    }
    if (this.focusedPanelId && dropIds.has(this.focusedPanelId)) {
      this.focusedPanelId = null;
    }
    this.commitMutation(`Close Independent Window "${popoutRoot.title}"`, nextPanels, nextGrids, true);
    this.inMemoryPopoutHandler?.closePopout?.(popoutRootId);
  }

  public returnInMemoryPopoutPanel(idOrRootId: string): void {
    const directRoot = this.panels.find((p) => p.id === idOrRootId && p.state?.isPopoutRoot);
    if (directRoot) {
      this.restorePopoutRootToMain(directRoot.id, 'Return Popout');
      return;
    }

    const ancestorRootId = this.findAncestorPopoutRootId(idOrRootId);
    if (ancestorRootId) {
      this.restorePopoutRootToMain(ancestorRootId, 'Return Popout');
      return;
    }

    const target = this.panels.find((p) => p.id === idOrRootId);
    if (!target || !target.state?.popoutWindowId) return;
    const nextPanels = this.panels.map((p) => (p.id === idOrRootId ? this.stripPopoutMarker(p) : p));
    this.commitMutation(`Return Popout "${target.title}"`, nextPanels, this.seamGrids, false);
    this.inMemoryPopoutHandler?.closePopout?.(idOrRootId);
  }

  public updatePanel(id: string, updates: Partial<Panel>, recordHistory = true): void {
    const nextPanels = this.panels.map((p) => {
      if (p.id !== id) return p;
      const merged: Panel = { ...p, ...updates };
      if (updates.state && typeof document !== 'undefined') {
        const el = document.querySelector<HTMLElement>(`[data-panel-id="${CSS.escape(id)}"]`);
        if (el) {
          const rect = el.getBoundingClientRect();
          const nextState = { ...merged.state };
          if (updates.state.fixedWidth === true && nextState.fixedWidthPx === undefined && rect.width > 0) {
            nextState.fixedWidthPx = Math.round(rect.width);
          }
          if (updates.state.fixedHeight === true && nextState.fixedHeightPx === undefined && rect.height > 0) {
            nextState.fixedHeightPx = Math.round(rect.height);
          }
          merged.state = nextState;
        }
      }
      return merged;
    });
    if (recordHistory) {
      this.commitMutation('Update Panel', nextPanels);
    } else {
      this.panels = nextPanels;
      this.seamGrids = this.engine.syncPanels(nextPanels);
      this.notify();
    }
  }

  public floatPanel(id: string, pos?: Partial<FloatingPosition>): boolean {
    const target = this.panels.find((p) => p.id === id);
    if (!target || isProtectedAppFramePanel(target)) return false;

    if (this.resolveEffectiveFloatingMode() === 'native-window' && !target.state?.allowInWindowFloat) {
      void this.popoutPanel(id, pos);
      return true;
    }

    const srcPopoutRoot = this.findAncestorPopoutRootId(id);
    if (srcPopoutRoot && this.popoutFloatingBehavior === 'popout-new-window') {
      void this.popoutPanel(id, pos);
      return true;
    }

    const maxZ = this.panels.reduce(
      (m, p) => (p.zone === 'floating' && p.floatingPos ? Math.max(m, p.floatingPos.zIndex || 600) : m),
      600
    );
    const resolvedSize = resolveFloatingSizeForUndock(target, pos?.width, pos?.height, { width: 340, height: 280 });
    const nextPos: FloatingPosition = {
      x: pos?.x ?? target.floatingPos?.x ?? 160,
      y: pos?.y ?? target.floatingPos?.y ?? 110,
      width: resolvedSize.width,
      height: resolvedSize.height,
      zIndex: pos?.zIndex ?? maxZ + 1,
    };

    const res = this.engine.floatPanel(id, nextPos, this.panels);
    if (!res) return false;

    const keepLocalPopout = Boolean(srcPopoutRoot && this.popoutFloatingBehavior === 'local');
    const subtreeIds = new Set<string>([id, ...this.collectDescendants(id).map((d) => d.id)]);
    const nextPanels = (res.panels as Panel[]).map((p) => {
      if (!subtreeIds.has(p.id)) return p;
      if (keepLocalPopout && srcPopoutRoot) {
        return { ...p, state: { ...p.state, popoutWindowId: srcPopoutRoot } };
      }
      return this.stripPopoutMarker(p);
    });

    this.commitMutation(`Float "${target.title}"`, nextPanels, res.seamGrids, true);
    this.focusPanel(id);
    return true;
  }

  public moveFloatingPanel(id: string, x: number, y: number, commit = true): void {
    const nextPanels = this.panels.map((p) =>
      p.id === id && p.floatingPos
        ? { ...p, floatingPos: { ...p.floatingPos, x, y } }
        : p
    );
    if (commit) {
      this.commitMutation('Move Floating Window', nextPanels);
    } else {
      this.panels = nextPanels;
      this.notify();
    }
  }

  public resizeFloatingPanel(
    id: string,
    rect: { x: number; y: number; width: number; height: number },
    commit = true
  ): void {
    const nextPanels = this.panels.map((p) =>
      p.id === id && p.floatingPos
        ? { ...p, floatingPos: { ...p.floatingPos, ...rect } }
        : p
    );
    if (commit) {
      this.commitMutation('Resize Floating Window', nextPanels);
    } else {
      this.panels = nextPanels;
      this.notify();
    }
  }

  public beginGesture(label = 'Workspace Gesture'): void {
    if (this.historyEnabled) {
      this.historyAdapter.beginGesture(label, {
        panels: this.panels,
        containerLayouts: this.seamGrids,
      });
    }
  }

  public commitGesture(): void {
    if (this.historyEnabled) {
      this.historyAdapter.commitGesture({
        panels: this.panels,
        containerLayouts: this.seamGrids,
      });
    }
  }

  public resizeSeamTrack(
    containerId: string,
    trackType: 'col' | 'row',
    seamIdx: number,
    deltaPx: number,
    totalAxisPx: number,
    commit = false
  ): void {
    const nextGrid = this.engine.resizeSeamTrack(containerId, trackType, seamIdx, deltaPx, totalAxisPx);
    if (!nextGrid) return;
    this.seamGrids = deepCloneSeamGrids(this.engine.getAllSeamGrids());
    if (commit && this.historyEnabled) {
      this.historyAdapter.syncState(
        { panels: this.panels, containerLayouts: this.seamGrids },
        'Resize Seam Track'
      );
      this.persistCurrent();
    }
    this.notify();
  }

  public toggleCollapse(id: string, opts?: { deep?: boolean }): void {
    const target = this.panels.find((p) => p.id === id);
    if (!target || isProtectedAppFramePanel(target)) return;

    const nextCollapsed = !target.isCollapsed;
    if (opts?.deep && target.parentId) {
      const hostGrid = this.seamGrids[target.parentId];
      const axis = CollapseManager.resolveCollapseAxis(target, hostGrid);
      const grids = this.engine.setDockedPanelCollapsed(id, nextCollapsed, axis);
      if (grids) {
        this.seamGrids = deepCloneSeamGrids(grids);
      }
    }

    const nextPanels = this.panels.map((p) =>
      p.id === id
        ? {
            ...p,
            isCollapsed: nextCollapsed,
            state: {
              ...p.state,
              isDeepCollapsed: Boolean(opts?.deep && nextCollapsed),
            },
          }
        : p
    );
    this.commitMutation(nextCollapsed ? `Collapse "${target.title}"` : `Expand "${target.title}"`, nextPanels, this.seamGrids, false);
  }

  public toggleFullScreen(id: string): void {
    const target = this.panels.find((p) => p.id === id);
    if (!target || isProtectedAppFramePanel(target)) return;
    const nextPanels = this.panels.map((p) =>
      p.id === id ? { ...p, isFullScreen: !p.isFullScreen } : { ...p, isFullScreen: false }
    );
    this.commitMutation(`Toggle Fullscreen "${target.title}"`, nextPanels);
  }

  public selectTab(panelId: string, tabId: string): void {
    const panel = this.panels.find((p) => p.id === panelId);
    if (!panel) return;
    this.updatePanel(panelId, {
      state: { ...panel.state, activeTabId: tabId },
    }, false);
  }

  public closeTab(panelId: string, tabId: string): void {
    const panel = this.panels.find((p) => p.id === panelId);
    if (!panel) return;
    const tabs = TabManager.getTabs(panel);
    if (tabs.length <= 1) {
      this.closePanel(panelId);
      return;
    }
    const nextTabs = tabs.filter((t) => t.id !== tabId);
    const nextActive =
      panel.state?.activeTabId === tabId ? nextTabs[0]?.id : panel.state?.activeTabId;
    this.updatePanel(panelId, {
      state: {
        ...panel.state,
        tabs: nextTabs,
        activeTabId: nextActive,
      },
    });
  }

  public stackIntoTab(sourcePanelId: string, targetPanelId: string): boolean {
    if (sourcePanelId === targetPanelId) return false;
    const source = this.panels.find((p) => p.id === sourcePanelId);
    const target = this.panels.find((p) => p.id === targetPanelId);
    if (!source || !target || isProtectedAppFramePanel(source) || isProtectedAppFramePanel(target)) {
      return false;
    }

    const existingTabs = TabManager.getTabs(target);
    const baseTabs =
      existingTabs.length > 0
        ? existingTabs
        : [
            {
              id: target.id,
              title: target.title,
              type: target.type,
              variant: target.variant,
              headerVariant: target.headerVariant,
              closable: true,
              state: target.state,
            },
          ];

    const sourceTabs = TabManager.getTabs(source);
    const incomingTabs =
      sourceTabs.length > 0
        ? sourceTabs
        : [
            {
              id: source.id,
              title: source.title,
              type: source.type,
              variant: source.variant,
              headerVariant: source.headerVariant,
              closable: true,
              state: source.state,
            },
          ];

    const merged = [...baseTabs];
    for (const t of incomingTabs) {
      if (!merged.some((m) => m.id === t.id)) merged.push(t);
    }

    const extracted = this.engine.extractPanelAndResolve(sourcePanelId, this.panels, this.seamGrids);
    const targetPopoutRootId = this.findAncestorPopoutRootId(targetPanelId, extracted.panels as Panel[]);
    const nextPanels = extracted.panels
      .filter((p) => p.id !== sourcePanelId)
      .map((p) => {
        if (p.id !== targetPanelId) return p;
        const baseState = targetPopoutRootId
          ? { ...p.state, popoutWindowId: targetPopoutRootId }
          : this.stripPopoutMarker(p as Panel).state;
        return {
          ...p,
          state: {
            ...baseState,
            isTab: true,
            tabs: merged,
            activeTabId: incomingTabs[0]?.id ?? p.id,
          },
        };
      });

    this.commitMutation(`Stack "${source.title}" into "${target.title}"`, nextPanels, extracted.seamGrids);
    this.focusPanel(targetPanelId);
    return true;
  }

  // ---------------------------------------------------------------------------
  // Drag & Drop Zone Evaluation
  // ---------------------------------------------------------------------------

  public startDockDrag(panelId: string): void {
    const panel = this.panels.find((p) => p.id === panelId);
    if (!panel || isProtectedAppFramePanel(panel)) return;
    this.draggedPanel = panel;
    const mainRoot = this.panels.find((p) => isProtectedAppFramePanel(p) && !p.state?.isPopoutRoot);
    this.activeDragRootId = this.findAncestorPopoutRootId(panelId) ?? mainRoot?.id ?? null;
    this.beginGesture(`Move / Dock "${panel.title}"`);
    this.recomputeZones(undefined, this.activeDragRootId);
    this.notify();
  }

  public updateDockDragPointer(
    clientX: number,
    clientY: number,
    measureContainer: (id: string) => Rect | null,
    targetRootId?: string | null
  ): void {
    if (!this.draggedPanel) return;
    const mainRoot = this.panels.find((p) => isProtectedAppFramePanel(p) && !p.state?.isPopoutRoot);
    const resolvedRootId =
      targetRootId !== undefined ? targetRootId : (this.activeDragRootId ?? mainRoot?.id ?? null);
    const rootChanged = this.activeDragRootId !== resolvedRootId;
    this.activeDragRootId = resolvedRootId;
    this.recomputeZones(measureContainer, resolvedRootId);
    const hit = hitTestSeamZones(clientX, clientY, this.computedSeamZones);
    const nextZone = hit ?? null;

    if (rootChanged || this.activeSeamZone?.key !== nextZone?.key) {
      this.activeSeamZone = nextZone;
      this.engine.setActiveSeamZone(nextZone);
      this.notify();
    }
  }

  public setHoveredTabTarget(panelId: string | null): void {
    if (this.hoveredTabTargetPanelId === panelId) return;
    this.hoveredTabTargetPanelId = panelId;
    this.notify();
  }

  public commitDockDrag(clientX?: number, clientY?: number): boolean {
    const dragged = this.draggedPanel;
    const zone = this.activeSeamZone;
    const tabTargetId = this.hoveredTabTargetPanelId;
    const dragRootId = this.activeDragRootId;

    this.draggedPanel = null;
    this.activeSeamZone = null;
    this.computedSeamZones = [];
    this.hoveredTabTargetPanelId = null;
    this.activeDragRootId = null;
    this.engine.setActiveSeamZone(null);
    this.engine.setComputedSeamZones([]);

    if (!dragged) return false;

    if (tabTargetId && tabTargetId !== dragged.id) {
      const ok = this.stackIntoTab(dragged.id, tabTargetId);
      this.commitGesture();
      return ok;
    }

    if (zone) {
      const res = this.engine.dockPanelIntoSeamZone(dragged, zone, this.panels);
      if (res) {
        const syncedPanels = this.syncSubtreePopoutOwnership(dragged.id, res.panels as Panel[]);
        this.commitMutation(`Dock "${dragged.title}"`, syncedPanels, res.seamGrids, true);
        this.commitGesture();
        return true;
      }
    }

    // Empty-space auto-float policy if dropped outside any zone
    const policy = this.engine.getDropPolicy();
    if (policy.emptySpaceBehavior === 'auto-float' && (dragged.zone !== 'floating' || dragRootId)) {
      const w = dragged.floatingPos?.width ?? 360;
      const h = dragged.floatingPos?.height ?? 280;
      const x = Math.max(16, (clientX ?? 200) - Math.round(w / 2));
      const y = Math.max(40, (clientY ?? 160) - 14);
      const floated = this.floatPanel(dragged.id, { x, y, width: w, height: h });
      this.commitGesture();
      return floated;
    }

    this.commitGesture();
    this.notify();
    return false;
  }

  public cancelDockDrag(): void {
    this.draggedPanel = null;
    this.activeSeamZone = null;
    this.computedSeamZones = [];
    this.hoveredTabTargetPanelId = null;
    this.activeDragRootId = null;
    this.engine.setActiveSeamZone(null);
    this.engine.setComputedSeamZones([]);
    this.historyAdapter.cancelGesture();
    this.notify();
  }

  private recomputeZones(
    measureContainer?: (id: string) => Rect | null,
    targetRootId?: string | null
  ): void {
    if (!this.draggedPanel) {
      this.computedSeamZones = [];
      return;
    }
    const coordsMap = new Map<string, SeamTrackCoords>();
    for (const p of this.panels) {
      const grid = this.seamGrids[p.id];
      if (!grid) continue;
      let rect: Rect | null = null;
      if (measureContainer) {
        rect = measureContainer(p.id);
      } else if (typeof document !== 'undefined') {
        const el = document.querySelector<HTMLElement>(`[data-panel-id="${p.id}"] [data-awe-grid="true"], [data-awe-panel-grid="${p.id}"]`);
        if (el) {
          const r = el.getBoundingClientRect();
          rect = { x: r.left, y: r.top, width: r.width, height: r.height };
        }
      }
      if (rect && rect.width >= 32 && rect.height >= 24) {
        coordsMap.set(p.id, computeSeamTrackCoords(grid, rect));
      }
    }

    const panelsById = new Map<string, CorePanelDescriptor>();
    for (let i = 0; i < this.panels.length; i++) {
      panelsById.set(this.panels[i].id, this.panels[i]);
    }

    const activePopoutRoot = Boolean(
      targetRootId && panelsById.get(targetRootId)?.state?.isPopoutRoot
    );

    const zones: SeamZone[] = [];
    for (const root of this.panels) {
      if (root.id === this.draggedPanel.id) continue;
      const isRootContainer = root.variant === 'app-frame' || root.type === 'app-frame' || root.zone === 'floating';
      if (!isRootContainer) continue;

      if (activePopoutRoot) {
        const matchPopoutRoot = root.id === targetRootId;
        const matchLocalFloat =
          root.zone === 'floating' &&
          this.popoutFloatingBehavior === 'local' &&
          root.state?.popoutWindowId === targetRootId;
        if (!matchPopoutRoot && !matchLocalFloat) continue;
      } else {
        if (root.state?.isPopoutRoot) continue;
        if (root.zone === 'floating' && root.state?.popoutWindowId) continue;
      }

      const grid = this.seamGrids[root.id];
      if (!grid) continue;
      const rootZ = root.variant === 'app-frame' ? 0 : (root.floatingPos?.zIndex ?? 600);
      zones.push(
        ...computeSeamZonesForRoot(
          root,
          root.id,
          rootZ,
          this.seamGrids,
          coordsMap,
          panelsById,
          this.panels,
          {
            excludePanelId: this.draggedPanel.id,
            draggedPanel: this.draggedPanel,
            policy: this.engine.getDropPolicy(),
            rules: this.engine.getEffectiveRules(),
          }
        )
      );
    }

    this.computedSeamZones = zones;
    this.engine.setComputedSeamZones(zones);
  }

  private collectDescendants(rootId: string): Panel[] {
    const descendants: Panel[] = [];
    const queue: string[] = [rootId];
    const seen = new Set<string>([rootId]);
    while (queue.length > 0) {
      const parentId = queue.shift()!;
      for (const p of this.panels) {
        if (p.parentId === parentId && !seen.has(p.id)) {
          seen.add(p.id);
          descendants.push(p);
          queue.push(p.id);
        }
      }
    }
    return descendants;
  }

  /**
   * Pops a panel out into a detached OS / browser window.
   * Safe Rollback Guarantee: if opening fails or is blocked, the panel stays mounted in `panels`.
   */
  public async popoutPanel(
    id: string,
    options?: { readonly width?: number; readonly height?: number; readonly x?: number; readonly y?: number }
  ): Promise<boolean> {
    const target = this.panels.find((p) => p.id === id);
    if (!target || isProtectedAppFramePanel(target)) return false;
    const bridge = globalPlatformRegistry.getHostBridge();
    if (typeof window === 'undefined' && !bridge.openPopoutWindow && !this.inMemoryPopoutHandler) {
      return false;
    }
    const label = `awe-popout-${sanitizeWindowLabel(target.id)}`;
    const w = options?.width ?? target.floatingPos?.width ?? 680;
    const h = options?.height ?? target.floatingPos?.height ?? 520;

    // Path A: Native Host Bridge (Tauri / Electron / CEF)
    if (bridge.openPopoutWindow) {
      if (!bridge.closePopoutWindow && (import.meta as any).env?.DEV) {
        console.warn(
          '[AWE Popout] HostWindowBridge.openPopoutWindow is set without closePopoutWindow. Popout restore/close calls may rely on window.close() fallback.'
        );
      }
    } else if (this.inMemoryPopoutHandler) {
      // Path B: Browser Same-Origin Live DOM Popout (Chromeless SeamGrid Root, Single Runtime)
      if (isTauriRuntime() && (import.meta as any).env?.DEV) {
        console.warn(
          '[AWE Popout] Tauri runtime detected without HostWindowBridge.openPopoutWindow. Call globalPlatformRegistry.setHostBridge(createTauriHostBridge({ getCurrentWindow, WebviewWindow })) for native OS popouts.'
        );
      }

      const existingPopoutRootId = this.findAncestorPopoutRootId(target.id);
      if (existingPopoutRootId) {
        const directInPopout = this.panels.filter((p) => p.parentId === existingPopoutRootId);
        if (directInPopout.length === 1 && directInPopout[0].id === target.id) {
          await this.inMemoryPopoutHandler.openPopout(target, {
            width: w,
            height: h,
            x: options?.x,
            y: options?.y,
            popoutRootId: existingPopoutRootId,
          });
          return true;
        }
      }

      const popoutRootId = this.panels.some((p) => p.id === label)
        ? `${label}-${Date.now().toString(36)}`
        : label;

      const ok = Boolean(
        await this.inMemoryPopoutHandler.openPopout(target, {
          width: w,
          height: h,
          x: options?.x,
          y: options?.y,
          popoutRootId,
        })
      );
      if (!ok) {
        console.warn(`[AWE Popout] Browser popup blocked for panel "${target.title}". Panel preserved in workspace.`);
        return false;
      }

      const extracted =
        target.zone !== 'floating'
          ? this.engine.extractPanelAndResolve(target.id, this.panels, this.seamGrids)
          : { panels: this.panels, seamGrids: this.seamGrids };

      const popoutRoot: Panel = {
        id: popoutRootId,
        title: target.title,
        type: 'app-frame',
        zone: 'center',
        variant: 'app-frame',
        state: {
          isPopoutRoot: true,
          popoutWindowId: popoutRootId,
        },
      };

      const nextPanels = [
        ...(extracted.panels as Panel[]).map((p) => {
          if (p.id !== target.id) return p;
          const { peeledFrom: _peeled, ...restState } = p.state ?? {};
          return {
            ...p,
            zone: 'center' as const,
            parentId: popoutRootId,
            floatingPos: undefined,
            state: { ...restState, popoutWindowId: popoutRootId },
          };
        }),
        popoutRoot,
      ];

      this.commitMutation(
        `Popout "${target.title}"`,
        nextPanels,
        extracted.seamGrids,
        true
      );
      return true;
    }

    const descendants = this.collectDescendants(target.id);
    const descendantIds = new Set(descendants.map((d) => d.id));
    const storageKey = `awe_popout_panel_${target.id}`;
    this.poppedPanelsMap.set(target.id, target);
    if (descendants.length > 0) {
      this.poppedChildrenMap.set(target.id, descendants);
    }

    try {
      window.localStorage?.setItem(
        storageKey,
        JSON.stringify({ ...target, panel: target, children: descendants })
      );
    } catch {}

    const url = new URL(window.location.href);
    url.searchParams.set('popout', 'true');
    url.searchParams.set('panelId', target.id);
    url.searchParams.set('panelType', target.type);
    url.searchParams.set('title', target.title);
    if (target.variant) url.searchParams.set('variant', target.variant);
    if (target.headerVariant) url.searchParams.set('headerVariant', target.headerVariant);
    url.searchParams.set('theme', this.theme);

    const spec: PopoutWindowSpec = {
      panelId: target.id,
      label,
      title: target.title,
      url: url.toString(),
      width: w,
      height: h,
      x: options?.x,
      y: options?.y,
    };

    let opened = false;

    if (bridge.openPopoutWindow) {
      try {
        opened = Boolean(await bridge.openPopoutWindow(spec));
      } catch (err) {
        console.error('[AWE Popout] HostWindowBridge.openPopoutWindow failed:', err);
        opened = false;
      }
    } else {
      const win = window.open(
        spec.url,
        spec.label,
        `width=${spec.width},height=${spec.height},menubar=no,status=no,toolbar=no,location=no`
      );
      opened = Boolean(win);
    }

    if (!opened) {
      // Rollback: never strand or delete the panel if popup was blocked or WebviewWindow failed
      this.poppedPanelsMap.delete(target.id);
      this.poppedChildrenMap.delete(target.id);
      try {
        window.localStorage?.removeItem(storageKey);
      } catch {}
      console.warn(`[AWE Popout] Could not open popout window for panel "${target.title}". Panel preserved in workspace.`);
      return false;
    }

    const extracted = this.engine.extractPanelAndResolve(target.id, this.panels, this.seamGrids);
    const nextPanels = extracted.panels.filter((p) => p.id !== target.id && !descendantIds.has(p.id));
    if (this.focusedPanelId === target.id || (this.focusedPanelId && descendantIds.has(this.focusedPanelId))) {
      this.focusedPanelId = null;
    }
    this.commitMutation(`Popout "${target.title}"`, nextPanels, extracted.seamGrids, false);
    return true;
  }

  public resetLayout(): void {
    this.persistence?.clearSnapshot();
    const nextGrids = this.engine.reset(this.initialPanels);
    this.panels = [...(this.engine.getSnapshot().panels as Panel[])];
    this.seamGrids = deepCloneSeamGrids(nextGrids);
    this.focusedPanelId = null;
    if (this.historyEnabled) {
      this.historyAdapter.syncState(
        { panels: this.panels, containerLayouts: this.seamGrids },
        'Reset Layout'
      );
    }
    this.notify();
  }

  private applyHistorySnapshot(panels: Panel[], containerLayouts: Record<string, SeamGrid>): void {
    const nextGrids = this.engine.reset(panels, containerLayouts);
    this.panels = [...(this.engine.getSnapshot().panels as Panel[])];
    this.seamGrids = deepCloneSeamGrids(nextGrids);
    this.persistCurrent();
    this.notify();
  }

  private pruneEmptyPopoutRoots(
    panels: Panel[],
    grids: Record<string, SeamGrid>
  ): { panels: Panel[]; seamGrids: Record<string, SeamGrid>; closedIds: string[] } {
    const popoutRoots = panels.filter((p) => p.state?.isPopoutRoot === true);
    if (popoutRoots.length === 0) {
      return { panels, seamGrids: grids, closedIds: [] };
    }

    const emptyIds = new Set<string>();
    const closedIds: string[] = [];
    for (const root of popoutRoots) {
      const hasOccupants = panels.some(
        (c) =>
          c.id !== root.id &&
          (c.parentId === root.id || (c.zone === 'floating' && c.state?.popoutWindowId === root.id))
      );
      if (!hasOccupants) {
        emptyIds.add(root.id);
        closedIds.push(root.id);
      }
    }
    if (emptyIds.size === 0) {
      return { panels, seamGrids: grids, closedIds: [] };
    }

    const nextPanels = panels.filter((p) => !emptyIds.has(p.id));
    const nextGrids = deepCloneSeamGrids(grids);
    for (const eid of emptyIds) {
      delete nextGrids[eid];
    }
    return { panels: nextPanels, seamGrids: nextGrids, closedIds };
  }

  private commitMutation(
    label: string,
    nextPanels: CorePanelDescriptor[],
    explicitGrids?: Record<string, SeamGrid>,
    resyncEngine = true
  ): void {
    let resolvedPanels = nextPanels as Panel[];
    let resolvedGrids = explicitGrids ? deepCloneSeamGrids(explicitGrids) : this.seamGrids;

    const pruned = this.pruneEmptyPopoutRoots(resolvedPanels, resolvedGrids);
    resolvedPanels = pruned.panels;
    resolvedGrids = pruned.seamGrids;

    if (resyncEngine) {
      const grids = this.engine.reset(resolvedPanels, resolvedGrids);
      this.panels = [...(this.engine.getSnapshot().panels as Panel[])];
      this.seamGrids = deepCloneSeamGrids(grids);
    } else {
      this.panels = resolvedPanels;
      this.seamGrids = deepCloneSeamGrids(resolvedGrids);
    }

    if (this.historyEnabled && !this.historyAdapter.isApplyingHistory()) {
      this.historyAdapter.syncState(
        { panels: this.panels, containerLayouts: this.seamGrids },
        label
      );
    }
    this.persistCurrent();
    this.notify();

    for (const cid of pruned.closedIds) {
      this.inMemoryPopoutHandler?.closePopout?.(cid);
    }
  }

  private persistCurrent(): void {
    if (!this.persistence) return;
    this.persistence.saveSnapshot({
      activeLayoutId: this.activeLayoutId,
      panels: this.panels,
      leftWidth: 260,
      rightWidth: 300,
      bottomHeight: 200,
      theme: this.theme,
      version: 2,
      timestamp: Date.now(),
    });
  }

  private notify(): void {
    if (this.isDestroyed) return;
    const snapshot = this.getState();
    for (const listener of this.listeners) {
      try {
        listener(snapshot);
      } catch (err) {
        console.error('[WorkspaceController] Listener error:', err);
      }
    }
  }

  public destroy(): void {
    if (this.isDestroyed) return;
    this.isDestroyed = true;
    this.listeners.clear();
    this.unsubPopout?.();
    this.unsubWindowMessage?.();
    this.unsubHistoryAdapter?.();
    this.unsubHistoryCoord?.();
    for (const restore of this.registeredCommandCleanup) {
      restore();
    }
    this.registeredCommandCleanup.length = 0;
  }
}
