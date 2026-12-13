import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Panel,
  Layout,
  ZoneType,
  PopoutCloseBehavior,
  FloatingMode,
  PopoutFloatingBehavior,
} from './types';
import { EventBus } from './EventBus';
import { SpatialTracker } from './SpatialTracker';
import { DEFAULT_SEAM_DROP_POLICY } from './engine/types';
import type {
  ContextualTabTarget,
  Rect,
  SeamDropPolicy,
  SeamGrid,
  SeamZone,
  ViewLifetimeMode,
  VisualizerDropResolution,
} from './engine/types';
import { globalVisualizerRegistry } from './engine/visualizerRegistry';
import type {
  EngineFloatingRootRect,
  HoveredPanelTarget,
  LayoutEngineAdapter,
} from './engine/layoutEngineAdapter';
import { PanelDragEvent, getTouchSlop, isPrimaryPointer } from './touchSlop';
import {
  DockCancellationConfig,
  DockCancelReason,
  resolveCancellationTriggers,
  DockCancellationContext,
} from './DockCancellation';
import { TabManager, TabItem } from './TabManager';
import { WorkspacePersistenceAdapter, WorkspaceLayoutSnapshot } from './persistence';
import { globalPanelRegistry } from './PanelRegistry';
import { getGlobalPopoutChannel, CrossWindowEvent, isPopoutWindow, getPopoutParams } from './popoutChannel';
import { CollapseManager } from './CollapseManager';
import { isProtectedAppFramePanel } from './CommandRegistry';
import { globalPlatformRegistry, isTauriRuntime, sanitizeWindowLabel } from './platform';
import { resolveFloatingSizeForUndock } from './orientationHandshake';

export interface WorkspaceSplitDefaults {
  leftWidth?: number;
  rightWidth?: number;
  bottomHeight?: number;
}

export interface WorkspaceStateEvent {
  type:
    | 'INIT'
    | 'LAYOUT_SELECT'
    | 'LAYOUT_SAVE'
    | 'LAYOUT_DELETE'
    | 'LAYOUT_RESET'
    | 'PANEL_DOCK'
    | 'PANEL_UNDOCK'
    | 'PANEL_CLOSE'
    | 'PANEL_POPOUT'
    | 'PANEL_COLLAPSE'
    | 'PANEL_CREATE'
    | 'RESIZE'
    | 'DOCK_CANCEL';
  source?: string;
  level: 'info' | 'success' | 'warn' | 'error' | 'input';
  message: string;
  payload?: Record<string, any>;
  timestamp: number;
}

export interface WorkspaceStateOptions {
  systemLayouts: Layout[];
  defaultActiveLayoutId?: string;
  storagePrefix?: string;
  defaultSplitSizes?: WorkspaceSplitDefaults;
  onLog?: (text: string, type: 'info' | 'success' | 'warn' | 'error' | 'input') => void;
  onEvent?: (event: WorkspaceStateEvent) => void;
  dockCancellationConfig?: DockCancellationConfig;
  persistenceAdapter?: WorkspacePersistenceAdapter;
  autoSave?: boolean;
  lifetimeMode?: ViewLifetimeMode;
  initialDropPolicy?: Partial<SeamDropPolicy>;
  /** Opt-in layout engine adapter (e.g. createSeamLayoutEngine or createClassicIdeLayoutEngine). */
  layoutEngine?: LayoutEngineAdapter;
  popoutCloseBehavior?: PopoutCloseBehavior;
  floatingMode?: FloatingMode;
  popoutFloatingBehavior?: PopoutFloatingBehavior;
}

export function clonePanelSafe(p: Panel): Panel {
  return {
    ...p,
    floatingPos: p.floatingPos ? { ...p.floatingPos } : undefined,
    state: p.state ? { ...p.state } : undefined,
  };
}

export function useWorkspaceState({
  systemLayouts,
  defaultActiveLayoutId,
  storagePrefix = 'awe_workspace',
  defaultSplitSizes,
  onLog,
  onEvent,
  dockCancellationConfig,
  persistenceAdapter,
  autoSave = true,
  lifetimeMode = 'geometry-overlay',
  initialDropPolicy,
  layoutEngine,
  popoutCloseBehavior = 'return',
  floatingMode = 'auto',
  popoutFloatingBehavior = 'route-to-main',
}: WorkspaceStateOptions) {
  const LOCAL_STORAGE_LAYOUT_KEY = `${storagePrefix}_layouts`;
  const LOCAL_STORAGE_ACTIVE_KEY = `${storagePrefix}_active_layout`;
  const LOCAL_STORAGE_THEME_KEY = `${storagePrefix}_theme`;

  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [eventBus] = useState(() => new EventBus());
  const [spatialTracker] = useState(() => new SpatialTracker(eventBus));
  const [layouts, setLayouts] = useState<Layout[]>(systemLayouts);
  const [activeLayoutId, setActiveLayoutId] = useState<string>(
    defaultActiveLayoutId || (systemLayouts[0] ? systemLayouts[0].id : '')
  );

  // Active panel lists
  const [panels, setPanels] = useState<Panel[]>(
    systemLayouts[0] ? systemLayouts[0].panels : []
  );

  // Injected LayoutEngineAdapter instance (tree-shakeable: Core never imports SeamGrid directly)
  const engineRef = useRef<LayoutEngineAdapter | null>(layoutEngine ?? null);
  const prevEnginePropRef = useRef<LayoutEngineAdapter | undefined>(layoutEngine);
  if (layoutEngine && engineRef.current !== layoutEngine) {
    engineRef.current = layoutEngine;
  }

  const [seamGrids, setSeamGrids] = useState<Readonly<Record<string, SeamGrid>>>(
    () => (engineRef.current?.getState().containerLayouts ?? {}) as Readonly<Record<string, SeamGrid>>
  );
  const [computedSeamZones, setComputedSeamZones] = useState<readonly SeamZone[]>([]);
  const [activeSeamZone, setActiveSeamZone] = useState<SeamZone | null>(null);
  const [hoveredPanelTarget, setHoveredPanelTarget] = useState<HoveredPanelTarget | null>(null);
  const [contextualTabTarget, setContextualTabTarget] = useState<ContextualTabTarget | null>(null);
  const [visualizerDropResolution, setVisualizerDropResolution] = useState<VisualizerDropResolution | null>(null);
  const [pointerPos, setPointerPos] = useState<{ x: number; y: number } | null>(null);
  const [dropPolicy, setDropPolicy] = useState<SeamDropPolicy>(() =>
    engineRef.current
      ? { ...engineRef.current.getDropPolicy(), ...initialDropPolicy }
      : { ...DEFAULT_SEAM_DROP_POLICY, ...initialDropPolicy }
  );
  const [activeProfileId, setActiveProfileId] = useState<string>(
    () => engineRef.current?.getActiveProfileId?.() ?? 'seam-mosaic'
  );

  const seamGridsRef = useRef<Readonly<Record<string, SeamGrid>>>(seamGrids);
  seamGridsRef.current = seamGrids;
  const computedZonesRef = useRef<readonly SeamZone[]>(computedSeamZones);
  computedZonesRef.current = computedSeamZones;
  const activeSeamZoneRef = useRef<SeamZone | null>(activeSeamZone);
  activeSeamZoneRef.current = activeSeamZone;
  const hoveredPanelTargetRef = useRef<HoveredPanelTarget | null>(hoveredPanelTarget);
  hoveredPanelTargetRef.current = hoveredPanelTarget;
  const contextualTabTargetRef = useRef<ContextualTabTarget | null>(contextualTabTarget);
  contextualTabTargetRef.current = contextualTabTarget;
  const visualizerDropResolutionRef = useRef<VisualizerDropResolution | null>(visualizerDropResolution);
  visualizerDropResolutionRef.current = visualizerDropResolution;
  const dropPolicyRef = useRef<SeamDropPolicy>(dropPolicy);
  dropPolicyRef.current = dropPolicy;
  const panelsRef = useRef<Panel[]>(panels);
  panelsRef.current = panels;

  const popoutParamsRef = useRef(isPopoutWindow() ? getPopoutParams() : null);
  const inPopoutWindow = Boolean(popoutParamsRef.current);
  const windowIdRef = useRef<string>(
    popoutParamsRef.current ? `awe-popout-${popoutParamsRef.current.panelId}` : 'main'
  );
  const popoutCloseBehaviorRef = useRef<PopoutCloseBehavior>(popoutCloseBehavior);
  popoutCloseBehaviorRef.current = popoutCloseBehavior;
  const floatingModeRef = useRef<FloatingMode>(floatingMode);
  floatingModeRef.current = floatingMode;
  const popoutFloatingBehaviorRef = useRef<PopoutFloatingBehavior>(popoutFloatingBehavior);
  popoutFloatingBehaviorRef.current = popoutFloatingBehavior;
  const screenOffsetRef = useRef<{ x: number; y: number }>({
    x: typeof window !== 'undefined' ? (window.screenX ?? 0) : 0,
    y: typeof window !== 'undefined' ? (window.screenY ?? 0) : 0,
  });
  const skipReturnOnCloseRef = useRef(false);
  const activeCaptureRef = useRef<{ el: HTMLElement | null; pointerId: number } | null>(null);
  const activeCrossOutgoingRef = useRef<{
    panelId: string;
    active: boolean;
    sourceWindowId: string;
    cleanPanel: Panel;
    children: Panel[];
  } | null>(null);
  const activeCrossPendingAckRef = useRef<{
    panelId: string;
    timer: number;
  } | null>(null);
  const activeCrossIncomingRef = useRef<{
    panelId: string;
    sourceWindowId: string;
    panel: Panel;
    children: Panel[];
  } | null>(null);
  const crossCallbacksRef = useRef<{
    detectContextualTabHotspot?: (px: number, py: number, excludeId: string | null, peeled?: string | null) => ContextualTabTarget | null;
    detectHoveredPanel?: (px: number, py: number, excludeId: string | null) => HoveredPanelTarget | null;
    collectFloatingRootRects?: (excludeId: string | null) => EngineFloatingRootRect[];
    commitTabStack?: (tabTargetId: string, activeDragged: Panel) => void;
    commitSeamZoneDrop?: (zone: SeamZone, activeDragged: Panel) => void;
  }>({});

  const collectSubtreePanels = useCallback((rootId: string, list: readonly Panel[]): Panel[] => {
    const descendants: Panel[] = [];
    const queue: string[] = [rootId];
    const seen = new Set<string>([rootId]);
    while (queue.length > 0) {
      const pid = queue.shift()!;
      for (const p of list) {
        if (p.parentId === pid && !seen.has(p.id)) {
          seen.add(p.id);
          descendants.push(clonePanelSafe(p));
          queue.push(p.id);
        }
      }
    }
    return descendants;
  }, []);

  const broadcastCrossWindow = useCallback((channel: ReturnType<typeof getGlobalPopoutChannel>, ev: CrossWindowEvent) => {
    channel.publish(ev);
    if (typeof window !== 'undefined' && window.opener) {
      try {
        window.opener.postMessage(ev, '*');
      } catch {}
    }
  }, []);

  useEffect(() => {
    const prevEngine = prevEnginePropRef.current;
    prevEnginePropRef.current = layoutEngine;
    engineRef.current = layoutEngine ?? null;
    if (!layoutEngine) return;

    if (prevEngine !== layoutEngine) {
      const resetLayouts = layoutEngine.reset(panelsRef.current) as Readonly<Record<string, SeamGrid>>;
      seamGridsRef.current = resetLayouts;
      setSeamGrids({ ...resetLayouts });
      const nextPolicy = layoutEngine.getDropPolicy();
      setDropPolicy(nextPolicy);
      dropPolicyRef.current = nextPolicy;
      const nextProf = layoutEngine.getActiveProfileId?.() ?? 'seam-mosaic';
      setActiveProfileId(nextProf);
      const preferredVizIds =
        layoutEngine.getPreferredVisualizerIds?.(nextProf) ??
        layoutEngine.defaultVisualizerIds;
      if (preferredVizIds && preferredVizIds.length > 0) {
        const registered = preferredVizIds.filter((id) => Boolean(globalVisualizerRegistry.get(id)));
        if (registered.length > 0) {
          globalVisualizerRegistry.setActiveIds(registered);
        }
      }
      setActiveSeamZone(null);
      setComputedSeamZones([]);
      setHoveredPanelTarget(null);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('awe:seam-drop-policy-changed', { detail: nextPolicy }));
        window.dispatchEvent(
          new CustomEvent('awe:seam-profile-changed', {
            detail: { profileId: nextProf, engineId: layoutEngine.id },
          })
        );
      }
      return;
    }

    const nextLayouts = layoutEngine.syncPanels(panels) as Readonly<Record<string, SeamGrid>>;
    seamGridsRef.current = nextLayouts;
    setSeamGrids({ ...nextLayouts });
  }, [panels, layoutEngine]);

  // Split boundaries sizes (derived from config or active layout defaults)
  const initialLeft = defaultSplitSizes?.leftWidth ?? (systemLayouts[0]?.leftWidth ?? 250);
  const initialRight = defaultSplitSizes?.rightWidth ?? (systemLayouts[0]?.rightWidth ?? 290);
  const initialBottom = defaultSplitSizes?.bottomHeight ?? (systemLayouts[0]?.bottomHeight ?? 180);

  const [leftWidth, setLeftWidth] = useState<number>(initialLeft);
  const [rightWidth, setRightWidth] = useState<number>(initialRight);
  const [bottomHeight, setBottomHeight] = useState<number>(initialBottom);

  // Drag overlay triggers
  const [draggedPanel, setDraggedPanel] = useState<Panel | null>(null);
  const [maxZIndex, setMaxZIndex] = useState<number>(600);
  const maxZIndexRef = useRef<number>(maxZIndex);
  maxZIndexRef.current = maxZIndex;
  const [focusedPanelId, setFocusedPanelId] = useState<string | null>(null);

  // Active resizer dividers
  const [resizingZone, setResizingZone] = useState<'left' | 'right' | 'bottom' | null>(null);

  // Track initialization to avoid premature persistence overwrites
  const isInitializedRef = useRef(false);
  // Popped-out detached panels cache to allow 100% fidelity restoration
  const poppedPanelsMapRef = useRef<Map<string, Panel>>(new Map());

  const triggerLog = (
    text: string,
    type: 'info' | 'success' | 'warn' | 'error' | 'input' = 'info',
    eventType: WorkspaceStateEvent['type'] = 'INIT',
    payload?: Record<string, any>
  ) => {
    if (onEvent) {
      onEvent({
        type: eventType,
        level: type,
        message: text,
        payload,
        timestamp: Date.now(),
      });
    }
    if (onLog) {
      onLog(text, type);
    }
  };

  // Restore stored layouts, custom positions, and parameters
  useEffect(() => {
    const savedTheme = localStorage.getItem(LOCAL_STORAGE_THEME_KEY);
    if (savedTheme === 'light' || savedTheme === 'dark') {
      setTheme(savedTheme);
    }

    // 1. Try pluggable persistence adapter first if provided
    if (persistenceAdapter) {
      const snapshot = persistenceAdapter.loadSnapshot(systemLayouts, defaultActiveLayoutId);
      if (snapshot) {
        if (snapshot.theme === 'light' || snapshot.theme === 'dark') {
          setTheme(snapshot.theme);
        }
        if (snapshot.customLayouts && Array.isArray(snapshot.customLayouts)) {
          setLayouts([...systemLayouts, ...snapshot.customLayouts]);
        }
        setActiveLayoutId(snapshot.activeLayoutId);
        
        let currentMaxZ = 600;
        const normalizedPanels = snapshot.panels.map((p) => {
          if (p.zone === 'floating' && p.floatingPos) {
            const newZ = Math.max(600, p.floatingPos.zIndex || 600);
            if (newZ > currentMaxZ) currentMaxZ = newZ;
            return { ...p, floatingPos: { ...p.floatingPos, zIndex: newZ } };
          }
          return p;
        });

        setMaxZIndex(currentMaxZ);
        if (engineRef.current) {
          const restoredGrids = engineRef.current.reset(normalizedPanels) as Readonly<Record<string, SeamGrid>>;
          seamGridsRef.current = restoredGrids;
          setSeamGrids({ ...restoredGrids });
        }
        panelsRef.current = normalizedPanels;
        setPanels(normalizedPanels);
        setLeftWidth(snapshot.leftWidth);
        setRightWidth(snapshot.rightWidth);
        setBottomHeight(snapshot.bottomHeight);

        isInitializedRef.current = true;
        triggerLog('Workspace state restored from persistence adapter.', 'success', 'INIT', { source: 'persistence' });
        return;
      }
    }

    // 2. Standard preset fallback
    const savedLayoutsText = localStorage.getItem(LOCAL_STORAGE_LAYOUT_KEY);
    const savedActiveId = localStorage.getItem(LOCAL_STORAGE_ACTIVE_KEY);

    let loadedLayouts = systemLayouts;
    if (savedLayoutsText) {
      try {
        const parsed = JSON.parse(savedLayoutsText);
        const customLayouts = parsed.filter((l: any) => !l.isSystem);
        loadedLayouts = [...systemLayouts, ...customLayouts];
        setLayouts(loadedLayouts);
      } catch (e) {
        console.error('Failed restoring layout storage', e);
      }
    }

    let activeIdToLoad = savedActiveId || activeLayoutId;
    let match = loadedLayouts.find((l) => l.id === activeIdToLoad);
    if (!match && systemLayouts.length > 0) {
      activeIdToLoad = systemLayouts[0].id;
      match = systemLayouts[0];
    }

    if (match) {
      setActiveLayoutId(activeIdToLoad);
      let pns = match.panels;
      
      // Normalize any floating panel z-indexes to be >= 600 so they always stay above docked panels
      let currentMaxZ = 600;
      pns = pns.map(p => {
        if (p.zone === 'floating' && p.floatingPos) {
          const newZ = Math.max(600, p.floatingPos.zIndex || 600);
          if (newZ > currentMaxZ) currentMaxZ = newZ;
          return { ...p, floatingPos: { ...p.floatingPos, zIndex: newZ } };
        }
        return p;
      });
      
      setMaxZIndex(currentMaxZ);
      if (engineRef.current) {
        const loadedGrids = engineRef.current.reset(pns) as Readonly<Record<string, SeamGrid>>;
        seamGridsRef.current = loadedGrids;
        setSeamGrids({ ...loadedGrids });
      }
      panelsRef.current = pns;
      setPanels(pns);
      setLeftWidth(match.leftWidth);
      setRightWidth(match.rightWidth);
      setBottomHeight(match.bottomHeight);
    }

    isInitializedRef.current = true;
    triggerLog('Workspace presets loaded.', 'success', 'INIT', { source: 'storage' });
  }, []);

  // Calibrate screen-to-client coordinate offset & handle popout close behavior cleanly
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onCalibrateMove = (ev: PointerEvent) => {
      screenOffsetRef.current = {
        x: ev.screenX - ev.clientX,
        y: ev.screenY - ev.clientY,
      };
    };
    window.addEventListener('pointermove', onCalibrateMove, { passive: true });

    const onBeforeUnload = () => {
      if (!inPopoutWindow || !popoutParamsRef.current) return;
      const rootParamId = popoutParamsRef.current.panelId;
      let resolvedCloseBehavior: PopoutCloseBehavior = popoutCloseBehaviorRef.current;
      try {
        const stored = window.localStorage?.getItem('awe_demo3_popout_close_behavior');
        if (stored === 'return' || stored === 'close') {
          resolvedCloseBehavior = stored;
        }
      } catch {}

      if (!skipReturnOnCloseRef.current && resolvedCloseBehavior === 'return') {
        const live = panelsRef.current.filter((p) => !isProtectedAppFramePanel(p));
        const rootMatch = live.find((p) => p.id === rootParamId) ?? live[0];
        if (rootMatch) {
          const popRootPanel = panelsRef.current.find((p) => isProtectedAppFramePanel(p));
          const children = live
            .filter((p) => p.id !== rootMatch.id)
            .map((p) =>
              p.parentId === popRootPanel?.id
                ? {
                    ...p,
                    parentId: undefined,
                    zone: 'floating' as const,
                    floatingPos: p.floatingPos ?? { x: 180, y: 140, width: 360, height: 280, zIndex: 650 },
                  }
                : p
            );
          const restoredRoot: Panel = {
            ...rootMatch,
            parentId: undefined,
            zone: 'floating',
            floatingPos: rootMatch.floatingPos ?? {
              x: 160,
              y: 120,
              width: window.innerWidth,
              height: window.innerHeight,
              zIndex: 650,
            },
          };
          const payload: CrossWindowEvent = {
            type: 'RETURN_PANEL',
            panelId: restoredRoot.id,
            panelType: restoredRoot.type,
            panelTitle: restoredRoot.title,
            targetZone: 'floating',
            width: window.innerWidth,
            height: window.innerHeight,
            state: restoredRoot.state,
            panel: restoredRoot,
            children,
          };
          getGlobalPopoutChannel().publish(payload);
          if (window.opener) {
            try {
              window.opener.postMessage(payload, '*');
            } catch {}
          }
        }
      }

      try {
        window.localStorage?.removeItem(`awe_popout_panel_${rootParamId}`);
      } catch {}
    };

    if (inPopoutWindow) {
      window.addEventListener('beforeunload', onBeforeUnload);
    }
    return () => {
      window.removeEventListener('pointermove', onCalibrateMove);
      if (inPopoutWindow) {
        window.removeEventListener('beforeunload', onBeforeUnload);
      }
    };
  }, [inPopoutWindow]);

  // Listen for Popout return & symmetric bidirectional cross-window drag IPC
  useEffect(() => {
    const popoutChannel = getGlobalPopoutChannel();

    const handleRestorePanel = (
      panelId: string,
      panelType?: string,
      panelTitle?: string,
      w?: number,
      h?: number,
      incomingState?: any,
      targetZone?: ZoneType,
      dropX?: number,
      dropY?: number,
      incomingPanel?: Panel,
      incomingChildren?: Panel[]
    ) => {
      const cached = poppedPanelsMapRef.current.get(panelId);
      let persisted: any = null;

      if (!cached && typeof window !== 'undefined' && window.localStorage) {
        try {
          const raw = window.localStorage.getItem(`awe_popout_panel_${panelId}`);
          if (raw) persisted = JSON.parse(raw);
        } catch {}
      }

      const target: Panel | undefined = incomingPanel || cached || (persisted?.panel ?? persisted);
      const savedChildren: Panel[] = Array.isArray(incomingChildren)
        ? incomingChildren
        : Array.isArray(persisted?.children)
          ? persisted.children
          : [];
      const nextZ = maxZIndex + 1;
      setMaxZIndex(nextZ);

      const effectiveZone = targetZone || (target?.zone && target.zone !== 'floating' ? target.zone : 'floating');

      setPanels((prev) => {
        const existingIds = new Set(prev.map((p) => p.id));
        const appRoot = prev.find((p) => isProtectedAppFramePanel(p));
        const childIds = new Set(savedChildren.map((c) => c.id));
        const added: Panel[] = [];

        if (!existingIds.has(panelId)) {
          const basePanel: Panel = target || {
            id: panelId,
            type: panelType || 'panel',
            title: panelTitle || panelType || 'Panel',
            zone: 'floating',
            variant: 'standard',
            state: incomingState || {},
          };

          if (effectiveZone !== 'floating') {
            const dockedItem: Panel = {
              ...basePanel,
              zone: effectiveZone,
              parentId:
                basePanel.parentId && (existingIds.has(basePanel.parentId) || childIds.has(basePanel.parentId))
                  ? basePanel.parentId
                  : appRoot?.id,
              floatingPos: undefined,
              state: incomingState || basePanel.state,
            };
            added.push(dockedItem);
          } else {
            const restored: Panel = {
              ...basePanel,
              zone: 'floating',
              parentId: undefined,
              floatingPos: {
                x: dropX ?? (basePanel.floatingPos?.x ?? 180),
                y: dropY ?? (basePanel.floatingPos?.y ?? 140),
                width: w || basePanel.floatingPos?.width || 380,
                height: h || basePanel.floatingPos?.height || 300,
                zIndex: nextZ,
              },
              state: incomingState || basePanel.state,
            };
            added.push(restored);
          }
          existingIds.add(panelId);
        }

        for (const child of savedChildren) {
          if (existingIds.has(child.id) || isProtectedAppFramePanel(child)) continue;
          const resolvedParent =
            child.parentId && (existingIds.has(child.parentId) || childIds.has(child.parentId))
              ? child.parentId
              : child.zone !== 'floating'
                ? appRoot?.id
                : undefined;
          added.push({ ...child, parentId: resolvedParent });
          existingIds.add(child.id);
        }

        if (added.length === 0) return prev;
        const nextList = [...prev, ...added];
        if (engineRef.current) {
          const synced = engineRef.current.reset(nextList, seamGridsRef.current) as Readonly<Record<string, SeamGrid>>;
          seamGridsRef.current = synced;
          setSeamGrids({ ...synced });
        }
        panelsRef.current = nextList;
        return nextList;
      });

      if (effectiveZone === 'left' && leftWidth === 0) setLeftWidth(initialLeft || 240);
      if (effectiveZone === 'right' && rightWidth === 0) setRightWidth(initialRight || 260);
      if (effectiveZone === 'bottom' && bottomHeight === 0) setBottomHeight(initialBottom || 150);

      poppedPanelsMapRef.current.delete(panelId);
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.removeItem(`awe_popout_panel_${panelId}`);
        }
      } catch {}

      popoutChannel.publish({
        type: 'POPOUT_RESTORE_ACK',
        panelId,
        success: true,
      });

      triggerLog(`Restored panel "${panelTitle || panelId}" into ${effectiveZone} workspace.`, 'success', 'PANEL_DOCK', { panelId, zone: effectiveZone });
    };

    const clearCrossDropHighlight = (panelId?: string) => {
      if (panelId && activeCrossIncomingRef.current && activeCrossIncomingRef.current.panelId !== panelId) {
        return;
      }
      activeCrossIncomingRef.current = null;
      draggedPanelRef.current = null;
      setDraggedPanel(null);
      setActiveSeamZone(null);
      setComputedSeamZones([]);
      setHoveredPanelTarget(null);
      setContextualTabTarget(null);
      setVisualizerDropResolution(null);
      setPointerPos(null);
      engineRef.current?.setActiveDropTarget?.(null);
      engineRef.current?.setComputedDropTargets?.([]);
    };

    const handleCrossEvent = (event: CrossWindowEvent) => {
      if (event.type === 'RETURN_PANEL') {
        handleRestorePanel(
          event.panelId,
          event.panelType,
          event.panelTitle,
          event.width,
          event.height,
          event.state,
          event.targetZone,
          undefined,
          undefined,
          event.panel,
          event.children
        );
      } else if (event.type === 'CROSS_DOCK_DRAG_START') {
        if (event.sourceWindowId === windowIdRef.current) return;
        const incomingPanel: Panel = event.panel
          ? clonePanelSafe(event.panel)
          : {
              id: event.panelId,
              type: event.panelType || 'standard',
              title: event.panelTitle || 'Panel',
              zone: 'floating',
              variant: 'standard',
              state: event.state || {},
            };
        activeCrossIncomingRef.current = {
          panelId: event.panelId,
          sourceWindowId: event.sourceWindowId ?? 'unknown',
          panel: incomingPanel,
          children: Array.isArray(event.children) ? event.children.map(clonePanelSafe) : [],
        };
      } else if (event.type === 'CROSS_DOCK_DRAG_MOVE') {
        if (typeof window === 'undefined' || event.sourceWindowId === windowIdRef.current) return;
        const localX = event.screenX - screenOffsetRef.current.x;
        const localY = event.screenY - screenOffsetRef.current.y;
        const isInsideHost =
          localX >= 0 &&
          localX <= window.innerWidth &&
          localY >= 0 &&
          localY <= window.innerHeight;

        if (!isInsideHost) {
          if (draggedPanelRef.current?.id === event.panelId) {
            clearCrossDropHighlight(event.panelId);
          }
          return;
        }

        const existing = activeCrossIncomingRef.current;
        const incomingPanel: Panel = event.panel
          ? clonePanelSafe(event.panel)
          : existing?.panel ?? {
              id: event.panelId,
              type: 'standard',
              title: 'Panel',
              zone: 'floating',
              variant: 'standard',
              state: {},
            };
        const incomingChildren: Panel[] = Array.isArray(event.children)
          ? event.children.map(clonePanelSafe)
          : existing?.children ?? [];

        activeCrossIncomingRef.current = {
          panelId: event.panelId,
          sourceWindowId: event.sourceWindowId ?? existing?.sourceWindowId ?? 'unknown',
          panel: incomingPanel,
          children: incomingChildren,
        };
        draggedPanelRef.current = incomingPanel;
        setDraggedPanel((prev) => (prev?.id === incomingPanel.id ? prev : incomingPanel));

        const zones = engineRef.current
          ? engineRef.current.computeDropTargets({
              panels: panelsRef.current,
              excludePanelId: incomingPanel.id,
              draggedPanel: incomingPanel,
              measureContainer: (pid: string): Rect | null => {
                const el = document.querySelector<HTMLElement>(`[data-panel-id="${pid}"]`);
                if (!el) return null;
                const r = el.getBoundingClientRect();
                return { x: r.left, y: r.top, width: r.width, height: r.height };
              },
            })
          : [];
        computedZonesRef.current = zones;
        setComputedSeamZones(zones);
        engineRef.current?.setComputedDropTargets?.(zones);
        setPointerPos({ x: localX, y: localY });

        const contextual = crossCallbacksRef.current.detectContextualTabHotspot?.(localX, localY, incomingPanel.id, null) ?? null;
        if (contextual) {
          setContextualTabTarget(contextual);
          setHoveredPanelTarget(null);
          setActiveSeamZone(null);
          setVisualizerDropResolution(null);
          engineRef.current?.setActiveDropTarget?.(null);
          return;
        }

        setContextualTabTarget(null);
        const hovered = crossCallbacksRef.current.detectHoveredPanel?.(localX, localY, incomingPanel.id) ?? null;
        const floatingRects = crossCallbacksRef.current.collectFloatingRootRects?.(incomingPanel.id) ?? [];
        const engineHit =
          engineRef.current?.hitTestDropTarget(
            localX,
            localY,
            zones,
            floatingRects
          ) ?? null;
        const vizRes = resolveActiveVisualizerTarget(localX, localY, zones, hovered, engineHit);

        setHoveredPanelTarget(hovered);
        if (vizRes?.kind === 'zone' && vizRes.zone) {
          setActiveSeamZone(vizRes.zone);
          setVisualizerDropResolution(vizRes);
          engineRef.current?.setActiveDropTarget?.(vizRes.zone);
        } else if (vizRes?.kind === 'tab-stack') {
          setActiveSeamZone(null);
          setVisualizerDropResolution(vizRes);
          engineRef.current?.setActiveDropTarget?.(null);
        } else {
          setActiveSeamZone(engineHit);
          setVisualizerDropResolution(null);
          engineRef.current?.setActiveDropTarget?.(engineHit);
        }
      } else if (event.type === 'CROSS_DOCK_DRAG_END') {
        if (event.sourceWindowId === windowIdRef.current) return;
        const incoming = activeCrossIncomingRef.current;
        if (!incoming || incoming.panelId !== event.panelId) return;

        if (!event.drop || typeof window === 'undefined') {
          clearCrossDropHighlight(event.panelId);
          return;
        }

        const localX = event.screenX - screenOffsetRef.current.x;
        const localY = event.screenY - screenOffsetRef.current.y;
        const isInsideHost =
          localX >= 0 &&
          localX <= window.innerWidth &&
          localY >= 0 &&
          localY <= window.innerHeight;

        const cleanPanel: Panel = {
          ...incoming.panel,
          parentId: undefined,
          state: incoming.panel.state ? { ...incoming.panel.state, peeledFrom: undefined } : undefined,
        };

        const activeZones =
          computedZonesRef.current.length > 0
            ? computedZonesRef.current
            : engineRef.current?.computeDropTargets({
                panels: panelsRef.current,
                excludePanelId: cleanPanel.id,
                draggedPanel: cleanPanel,
                measureContainer: (pid: string): Rect | null => {
                  const el = document.querySelector<HTMLElement>(`[data-panel-id="${pid}"]`);
                  if (!el) return null;
                  const r = el.getBoundingClientRect();
                  return { x: r.left, y: r.top, width: r.width, height: r.height };
                },
              }) ?? [];
        const contextualHotspot =
          (crossCallbacksRef.current.detectContextualTabHotspot?.(localX, localY, cleanPanel.id, null) ?? null) ??
          contextualTabTargetRef.current;
        const floatingRectsEnd = crossCallbacksRef.current.collectFloatingRootRects?.(cleanPanel.id) ?? [];
        const engineHitZone =
          engineRef.current?.hitTestDropTarget(
            localX,
            localY,
            activeZones,
            floatingRectsEnd
          ) ?? null;
        const bodyTargetForViz = crossCallbacksRef.current.detectHoveredPanel?.(localX, localY, cleanPanel.id) ?? null;
        const vizResolution =
          resolveActiveVisualizerTarget(localX, localY, activeZones, bodyTargetForViz, engineHitZone) ??
          visualizerDropResolutionRef.current;
        const resolvedZone =
          vizResolution?.kind === 'zone' && vizResolution.zone
            ? vizResolution.zone
            : engineHitZone ?? activeSeamZoneRef.current;

        const canCommit =
          isInsideHost || Boolean(contextualHotspot) || Boolean(resolvedZone) || vizResolution?.kind === 'tab-stack';

        if (!canCommit) {
          clearCrossDropHighlight(event.panelId);
          return;
        }

        // Pre-seed recursive descendants of a group/core panel before docking into target window
        if (incoming.children.length > 0) {
          const existingIds = new Set(panelsRef.current.map((p) => p.id));
          const addedChildren = incoming.children.filter(
            (c) => !existingIds.has(c.id) && !isProtectedAppFramePanel(c)
          );
          if (addedChildren.length > 0) {
            const nextList = [...panelsRef.current, ...addedChildren];
            panelsRef.current = nextList;
            setPanels(nextList);
          }
        }

        activeCrossIncomingRef.current = null;

        if (contextualHotspot && contextualHotspot.panelId !== cleanPanel.id) {
          crossCallbacksRef.current.commitTabStack?.(contextualHotspot.panelId, cleanPanel);
        } else if (vizResolution?.kind === 'tab-stack' && vizResolution.targetPanelId && vizResolution.targetPanelId !== cleanPanel.id) {
          crossCallbacksRef.current.commitTabStack?.(vizResolution.targetPanelId, cleanPanel);
        } else if (resolvedZone) {
          crossCallbacksRef.current.commitSeamZoneDrop?.(resolvedZone, cleanPanel);
        } else {
          clearCrossDropHighlight(event.panelId);
          handleRestorePanel(
            cleanPanel.id,
            cleanPanel.type,
            cleanPanel.title,
            cleanPanel.floatingPos?.width ?? 380,
            cleanPanel.floatingPos?.height ?? 300,
            cleanPanel.state,
            inPopoutWindow ? 'center' : 'floating',
            Math.max(20, Math.min(localX - 100, window.innerWidth - 320)),
            Math.max(20, Math.min(localY - 30, window.innerHeight - 250)),
            cleanPanel,
            incoming.children
          );
        }

        broadcastCrossWindow(popoutChannel, {
          type: 'CROSS_DOCK_COMMIT_ACK',
          panelId: event.panelId,
          sourceWindowId: incoming.sourceWindowId,
          targetWindowId: windowIdRef.current,
          accepted: true,
        });
      } else if (event.type === 'CROSS_DOCK_COMMIT_ACK') {
        if (!event.accepted || event.sourceWindowId !== windowIdRef.current) return;
        const pending = activeCrossPendingAckRef.current;
        if (pending && pending.panelId === event.panelId) {
          window.clearTimeout(pending.timer);
          activeCrossPendingAckRef.current = null;
        }
        activeCrossOutgoingRef.current = null;

        if (activeTriggersCleanupRef.current) {
          activeTriggersCleanupRef.current();
          activeTriggersCleanupRef.current = null;
        }
        originSnapshotRef.current = null;
        originLayoutSnapshotRef.current = null;
        dockDragModeRef.current = null;
        dragGhostMetaRef.current = null;
        draggedPanelRef.current = null;

        const descendants = collectSubtreePanels(event.panelId, panelsRef.current);
        const dropIds = new Set<string>([event.panelId, ...descendants.map((d) => d.id)]);

        let nextPanels = panelsRef.current.filter((p) => !dropIds.has(p.id));
        if (engineRef.current) {
          const extracted = engineRef.current.extractPanel(event.panelId, panelsRef.current);
          nextPanels = (extracted.panels as Panel[]).filter((p) => !dropIds.has(p.id));
          const nextGrids = engineRef.current.reset(
            nextPanels,
            extracted.containerLayouts
          ) as Readonly<Record<string, SeamGrid>>;
          seamGridsRef.current = nextGrids;
          setSeamGrids({ ...nextGrids });
        }
        panelsRef.current = nextPanels;
        setPanels(nextPanels);
        setActiveSeamZone(null);
        setComputedSeamZones([]);
        setHoveredPanelTarget(null);
        setContextualTabTarget(null);
        setVisualizerDropResolution(null);
        setPointerPos(null);
        engineRef.current?.setActiveDropTarget?.(null);
        engineRef.current?.setComputedDropTargets?.([]);
        setDraggedPanel(null);

        if (inPopoutWindow) {
          const remaining = nextPanels.filter((p) => !isProtectedAppFramePanel(p));
          if (remaining.length === 0) {
            skipReturnOnCloseRef.current = true;
            try {
              if (popoutParamsRef.current) {
                window.localStorage?.removeItem(`awe_popout_panel_${popoutParamsRef.current.panelId}`);
              }
            } catch {}
            setTimeout(() => window.close(), 30);
          }
        }
      }
    };

    const unsubscribe = popoutChannel.subscribe(handleCrossEvent);

    const handleWindowMessage = (e: MessageEvent) => {
      if (e.data && typeof e.data.type === 'string') {
        handleCrossEvent(e.data as CrossWindowEvent);
      }
    };

    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('message', handleWindowMessage);
    }

    return () => {
      unsubscribe();
      if (typeof window !== 'undefined' && window.removeEventListener) {
        window.removeEventListener('message', handleWindowMessage);
      }
    };
  }, [maxZIndex]);

  // Auto-persist active layout state & panel positions across browser refreshes
  useEffect(() => {
    if (!isInitializedRef.current) return;
    if (persistenceAdapter && autoSave) {
      const customLayouts = layouts.filter((l) => !l.isSystem);
      persistenceAdapter.saveSnapshot({
        activeLayoutId,
        panels,
        leftWidth,
        rightWidth,
        bottomHeight,
        customLayouts,
        theme,
        timestamp: Date.now(),
      });
    }
  }, [panels, leftWidth, rightWidth, bottomHeight, activeLayoutId, layouts, theme, persistenceAdapter, autoSave]);

  // Theme layout syncing
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem(LOCAL_STORAGE_THEME_KEY, theme);
  }, [theme]);

  const onStartResizing = (e: PanelDragEvent, zone: 'left' | 'right' | 'bottom') => {
    e.preventDefault();
    setResizingZone(zone);
  };

  // Global cursor move and resize binds
  useEffect(() => {
    const handleGlobalPointerMove = (e: PointerEvent | MouseEvent) => {
      if (!resizingZone) return;

      if (resizingZone === 'left') {
        const newWidth = Math.max(0, Math.min(450, e.clientX));
        setLeftWidth(newWidth);
      } else if (resizingZone === 'right') {
        const newWidth = Math.max(0, Math.min(450, window.innerWidth - e.clientX));
        setRightWidth(newWidth);
      } else if (resizingZone === 'bottom') {
        const newHeight = Math.max(0, Math.min(400, window.innerHeight - e.clientY));
        setBottomHeight(newHeight);
      }
    };

    const handleGlobalPointerUp = () => {
      if (resizingZone) {
        triggerLog(`Resized panel region: ${resizingZone.toUpperCase()} layout slots updated.`, 'info', 'RESIZE', { zone: resizingZone });
        setResizingZone(null);
      }
    };

    if (resizingZone) {
      window.addEventListener('pointermove', handleGlobalPointerMove);
      window.addEventListener('pointerup', handleGlobalPointerUp);
      window.addEventListener('pointercancel', handleGlobalPointerUp);
    }

    return () => {
      window.removeEventListener('pointermove', handleGlobalPointerMove);
      window.removeEventListener('pointerup', handleGlobalPointerUp);
      window.removeEventListener('pointercancel', handleGlobalPointerUp);
    };
  }, [resizingZone]);

  // Presets Save/Delete Ops & Synchronization Helper
  const savePresetsToStorage = (allL: Layout[], activeId: string) => {
    localStorage.setItem(LOCAL_STORAGE_LAYOUT_KEY, JSON.stringify(allL));
    localStorage.setItem(LOCAL_STORAGE_ACTIVE_KEY, activeId);
    setActiveLayoutId(activeId);
  };

  const handleSelectLayout = (id: string) => {
    const match = layouts.find((l) => l.id === id);
    if (match) {
      const nextPanels = match.panels.map(clonePanelSafe);
      if (engineRef.current) {
        const nextGrids = engineRef.current.reset(nextPanels) as Readonly<Record<string, SeamGrid>>;
        seamGridsRef.current = nextGrids;
        setSeamGrids({ ...nextGrids });
      }
      panelsRef.current = nextPanels;
      setPanels(nextPanels);
      setLeftWidth(match.leftWidth);
      setRightWidth(match.rightWidth);
      setBottomHeight(match.bottomHeight);
      setActiveLayoutId(id);
      localStorage.setItem(LOCAL_STORAGE_ACTIVE_KEY, id);
      triggerLog(`Workspace configurations transitioned to: "${match.name}"`, 'success', 'LAYOUT_SELECT', { layoutId: id, name: match.name });
    }
  };

  const handleSaveActiveLayout = (name: string) => {
    const newPreset: Layout = {
      id: `layout-${Date.now()}`,
      name,
      panels: [...panels],
      leftWidth,
      rightWidth,
      bottomHeight,
    };

    const nextPresets = [...layouts, newPreset];
    setLayouts(nextPresets);
    savePresetsToStorage(nextPresets, newPreset.id);
    triggerLog(`Preserved Layout Setup: "${name}" saved to standard LocalStorage.`, 'success', 'LAYOUT_SAVE', { name, layoutId: newPreset.id });
  };

  const handleDeleteActiveLayout = (id: string) => {
    const target = layouts.find((l) => l.id === id);
    if (!target || target.isSystem) {
      triggerLog('Cannot delete critical default templates!', 'error', 'LAYOUT_DELETE', { layoutId: id, error: 'is-system' });
      return;
    }

    const nextPresets = layouts.filter((l) => l.id !== id);
    setLayouts(nextPresets);
    const fallbackId = systemLayouts[0] ? systemLayouts[0].id : '';
    savePresetsToStorage(nextPresets, fallbackId);

    if (systemLayouts[0]) {
      const fallback = systemLayouts[0];
      const nextPanels = fallback.panels.map(clonePanelSafe);
      if (engineRef.current) {
        const nextGrids = engineRef.current.reset(nextPanels) as Readonly<Record<string, SeamGrid>>;
        seamGridsRef.current = nextGrids;
        setSeamGrids({ ...nextGrids });
      }
      panelsRef.current = nextPanels;
      setPanels(nextPanels);
      setLeftWidth(fallback.leftWidth);
      setRightWidth(fallback.rightWidth);
      setBottomHeight(fallback.bottomHeight);
    }
    triggerLog(`Eliminated custom Layout preset: "${target.name}"`, 'warn', 'LAYOUT_DELETE', { layoutId: id, name: target.name });
  };

  const handleResetLayouts = useCallback((layoutIdToResetTo?: string) => {
    if (persistenceAdapter) {
      persistenceAdapter.clearSnapshot();
    }
    localStorage.removeItem(LOCAL_STORAGE_LAYOUT_KEY);
    localStorage.removeItem(LOCAL_STORAGE_ACTIVE_KEY);
    setLayouts(systemLayouts);

    const target = layoutIdToResetTo
      ? systemLayouts.find((l) => l.id === layoutIdToResetTo) || systemLayouts[0]
      : systemLayouts.find((l) => l.id === defaultActiveLayoutId) || systemLayouts[0];

    if (target) {
      const freshPanels = target.panels.map(clonePanelSafe);
      if (engineRef.current) {
        const resetGrids = engineRef.current.reset(freshPanels) as Readonly<Record<string, SeamGrid>>;
        seamGridsRef.current = resetGrids;
        setSeamGrids({ ...resetGrids });
      }
      panelsRef.current = freshPanels;
      setActiveLayoutId(target.id);
      setPanels(freshPanels);
      setLeftWidth(target.leftWidth);
      setRightWidth(target.rightWidth);
      setBottomHeight(target.bottomHeight);
      setFocusedPanelId(null);
      setDraggedPanel(null);
      setActiveSeamZone(null);
      setComputedSeamZones([]);
      setResizingZone(null);
    }
    triggerLog('Layout restored to factory defaults (in-memory, no reload required).', 'success', 'LAYOUT_RESET', { layoutId: target?.id });
  }, [systemLayouts, defaultActiveLayoutId, LOCAL_STORAGE_LAYOUT_KEY, LOCAL_STORAGE_ACTIVE_KEY, persistenceAdapter]);

  // Pre-drag pristine snapshot (panels + containerLayouts) and active cancellation trigger teardown handles
  const originSnapshotRef = useRef<Panel | null>(null);
  const originLayoutSnapshotRef = useRef<{
    panels: Panel[];
    containerLayouts: Record<string, unknown>;
    draggedPanelId: string;
  } | null>(null);
  const dockDragModeRef = useRef<'drag' | 'armed' | null>(null);
  const dragGhostMetaRef = useRef<{
    offsetX: number;
    offsetY: number;
    width: number;
    height: number;
    x: number;
    y: number;
  } | null>(null);
  const activeTriggersCleanupRef = useRef<(() => void) | null>(null);
  const draggedPanelRef = useRef<Panel | null>(null);
  draggedPanelRef.current = draggedPanel;
  const armTimestampRef = useRef<number>(0);

  // Cleanly abort active dock-drag and restore exact pre-drag panels + container layouts
  const handleCancelDock = useCallback(
    (reason: DockCancelReason = 'user-cancelled') => {
      if (activeTriggersCleanupRef.current) {
        activeTriggersCleanupRef.current();
        activeTriggersCleanupRef.current = null;
      }
      if (activeCaptureRef.current) {
        try {
          activeCaptureRef.current.el?.releasePointerCapture?.(activeCaptureRef.current.pointerId);
        } catch {}
        activeCaptureRef.current = null;
      }
      if (activeCrossOutgoingRef.current?.active) {
        const out = activeCrossOutgoingRef.current;
        activeCrossOutgoingRef.current = null;
        broadcastCrossWindow(getGlobalPopoutChannel(), {
          type: 'CROSS_DOCK_DRAG_END',
          panelId: out.panelId,
          screenX: 0,
          screenY: 0,
          drop: false,
          sourceWindowId: out.sourceWindowId,
        });
      }

      const layoutSnap = originLayoutSnapshotRef.current;
      const snapshot = originSnapshotRef.current;
      originLayoutSnapshotRef.current = null;
      originSnapshotRef.current = null;
      dockDragModeRef.current = null;
      dragGhostMetaRef.current = null;
      draggedPanelRef.current = null;

      setDraggedPanel(null);
      setActiveSeamZone(null);
      setComputedSeamZones([]);
      setHoveredPanelTarget(null);
      setContextualTabTarget(null);
      setVisualizerDropResolution(null);
      setPointerPos(null);
      engineRef.current?.setActiveDropTarget?.(null);
      engineRef.current?.setComputedDropTargets?.([]);

      if (snapshot && typeof document !== 'undefined') {
        const ghostEl = document.querySelector<HTMLElement>(`[data-panel-id="${snapshot.id}"]`);
        if (ghostEl) delete ghostEl.dataset.ghostMoving;
      }

      if (layoutSnap && engineRef.current) {
        const restoredPanels = layoutSnap.panels.map(clonePanelSafe);
        const restoredGrids = engineRef.current.reset(
          restoredPanels,
          layoutSnap.containerLayouts
        ) as Readonly<Record<string, SeamGrid>>;
        panelsRef.current = restoredPanels;
        seamGridsRef.current = restoredGrids;
        setPanels(restoredPanels);
        setSeamGrids({ ...restoredGrids });
      } else if (snapshot) {
        setPanels((prev) =>
          prev.map((p) => (p.id === snapshot.id ? clonePanelSafe(snapshot) : p))
        );
      }

      eventBus.publish({
        type: 'dock:cancelled',
        payload: {
          panelId: snapshot?.id,
          reason,
          timestamp: Date.now(),
        },
      });

      triggerLog(
        `Dock cancelled (${reason}). "${snapshot?.title || 'Panel'}" restored to starting position.`,
        'warn',
        'DOCK_CANCEL',
        { panelId: snapshot?.id, reason }
      );
    },
    [eventBus]
  );

  // Teardown active triggers on unmount
  useEffect(() => {
    return () => {
      if (activeTriggersCleanupRef.current) {
        activeTriggersCleanupRef.current();
        activeTriggersCleanupRef.current = null;
      }
      if (activeCaptureRef.current) {
        try {
          activeCaptureRef.current.el?.releasePointerCapture?.(activeCaptureRef.current.pointerId);
        } catch {}
        activeCaptureRef.current = null;
      }
      if (activeCrossOutgoingRef.current?.active) {
        const out = activeCrossOutgoingRef.current;
        activeCrossOutgoingRef.current = null;
        broadcastCrossWindow(getGlobalPopoutChannel(), {
          type: 'CROSS_DOCK_DRAG_END',
          panelId: out.panelId,
          screenX: 0,
          screenY: 0,
          drop: false,
          sourceWindowId: out.sourceWindowId,
        });
      }
    };
  }, []);

  // Auto-disarm any active armed panel when Touch Mode is disabled & bridge Dev Hub live drop policy updates
  useEffect(() => {
    const handleTouchModeDisabled = () => {
      if (draggedPanelRef.current) {
        handleCancelDock('touch-mode-disabled');
      }
    };
    const handlePolicyUpdateEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<Partial<SeamDropPolicy>>).detail;
      if (detail && typeof detail === 'object' && engineRef.current) {
        const nextPolicy = engineRef.current.setDropPolicy(detail);
        setDropPolicy(nextPolicy);
        dropPolicyRef.current = nextPolicy;
        window.dispatchEvent(new CustomEvent('awe:seam-drop-policy-changed', { detail: nextPolicy }));
      }
    };
    const handlePolicyQueryEvent = () => {
      if (!engineRef.current) return;
      window.dispatchEvent(
        new CustomEvent('awe:seam-drop-policy-changed', {
          detail: engineRef.current.getDropPolicy(),
        })
      );
    };
    const handleProfileUpdateEvent = (ev: Event) => {
      const profileId = (ev as CustomEvent<{ profileId: string }>).detail?.profileId;
      if (!profileId || !engineRef.current?.setProfile) return;
      const res = engineRef.current.setProfile(profileId);
      if (!res) return;
      setActiveProfileId(res.profileId);
      setDropPolicy(res.dropPolicy);
      dropPolicyRef.current = res.dropPolicy;
      window.dispatchEvent(new CustomEvent('awe:seam-drop-policy-changed', { detail: res.dropPolicy }));
      window.dispatchEvent(
        new CustomEvent('awe:seam-profile-changed', {
          detail: {
            profileId: res.profileId,
            preferredVisualizerId: res.preferredVisualizerId,
            engineId: engineRef.current.id,
          },
        })
      );
    };
    const handleProfileQueryEvent = () => {
      if (!engineRef.current) return;
      window.dispatchEvent(
        new CustomEvent('awe:seam-profile-changed', {
          detail: {
            profileId: engineRef.current.getActiveProfileId?.() ?? 'seam-mosaic',
            engineId: engineRef.current.id,
          },
        })
      );
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('awe:touch-mode-disabled', handleTouchModeDisabled);
      window.addEventListener('awe:seam-drop-policy-update', handlePolicyUpdateEvent);
      window.addEventListener('awe:seam-drop-policy-query', handlePolicyQueryEvent);
      window.addEventListener('awe:seam-profile-update', handleProfileUpdateEvent);
      window.addEventListener('awe:seam-profile-query', handleProfileQueryEvent);
      return () => {
        window.removeEventListener('awe:touch-mode-disabled', handleTouchModeDisabled);
        window.removeEventListener('awe:seam-drop-policy-update', handlePolicyUpdateEvent);
        window.removeEventListener('awe:seam-drop-policy-query', handlePolicyQueryEvent);
        window.removeEventListener('awe:seam-profile-update', handleProfileUpdateEvent);
        window.removeEventListener('awe:seam-profile-query', handleProfileQueryEvent);
      };
    }
  }, [handleCancelDock]);

  // Drag and drop Coordinations with Android Touch Slop recognition and First-Class Cancellation
  const handlePanelDragStart = (e: PanelDragEvent, panel: Panel) => {
    if (isProtectedAppFramePanel(panel)) return;
    if (!isPrimaryPointer(e)) return;
    if ('button' in e && (e as any).button === 2) return; // ignore right clicks
    const startImmediate = Boolean((e as any).startImmediate || (e as any).isArmed);
    const startX = e.clientX;
    const startY = e.clientY;
    const slop = getTouchSlop(e);
    const pointerTarget = ('currentTarget' in e ? (e.currentTarget as HTMLElement | null) : null) ?? null;
    const pointerId = 'pointerId' in e ? (e as PointerEvent).pointerId : -1;

    const initDrag = (pointerX: number, pointerY: number) => {
      if (pointerTarget && pointerId >= 0) {
        try {
          pointerTarget.setPointerCapture?.(pointerId);
          activeCaptureRef.current = { el: pointerTarget, pointerId };
        } catch {}
      }
      // 1. Atomic snapshot BEFORE mutating layout (supports exact restore on ESC / right-click / empty-space-cancel)
      originSnapshotRef.current = clonePanelSafe(panel);
      originLayoutSnapshotRef.current = {
        panels: panelsRef.current.map(clonePanelSafe),
        containerLayouts: engineRef.current?.captureContainerLayouts() ?? {},
        draggedPanelId: panel.id,
      };
      dockDragModeRef.current = 'drag';

      const domRect =
        typeof document !== 'undefined'
          ? document.querySelector<HTMLElement>(`[data-panel-id="${panel.id}"]`)?.getBoundingClientRect() ?? null
          : null;

      let activePanel: Panel = panel;
      const isAppFrame = panel.variant === 'app-frame' || panel.type === 'app-frame';
      const existsInWorkspace = panelsRef.current.some((p) => p.id === panel.id);

      // 2. Prototype-faithful Dock Drag: if currently docked, detach immediately into a live
      //    floating drag ghost so target SeamGrid tracks reflow BEFORE solving drop seams!
      if (!isAppFrame && existsInWorkspace && panel.zone !== 'floating' && engineRef.current) {
        const ghostW = Math.max(240, Math.min(420, Math.round(domRect?.width ?? 320)));
        const ghostH = Math.max(160, Math.min(320, Math.round(domRect?.height ?? 240)));
        const offsetX = Math.round(ghostW * 0.35);
        const offsetY = 20;
        const winW = typeof window !== 'undefined' ? window.innerWidth : 1280;
        const winH = typeof window !== 'undefined' ? window.innerHeight : 800;
        const x = Math.max(16, Math.min(winW - 100, Math.round(pointerX - offsetX)));
        const y = Math.max(40, Math.min(winH - 80, Math.round(pointerY - offsetY)));
        const nextZ = Math.min(699, maxZIndexRef.current + 1);
        setMaxZIndex(nextZ);

        const floated = engineRef.current.floatPanel(
          panel.id,
          { x, y, width: ghostW, height: ghostH, zIndex: nextZ },
          panelsRef.current
        );
        if (floated) {
          panelsRef.current = floated.panels as Panel[];
          seamGridsRef.current = floated.containerLayouts as Readonly<Record<string, SeamGrid>>;
          setPanels(floated.panels as Panel[]);
          setSeamGrids({ ...(floated.containerLayouts as Readonly<Record<string, SeamGrid>>) });
          const found = (floated.panels as Panel[]).find((p) => p.id === panel.id);
          if (found) activePanel = found;
        }
        dragGhostMetaRef.current = { offsetX, offsetY, width: ghostW, height: ghostH, x, y };
      } else {
        const w = panel.floatingPos?.width ?? Math.round(domRect?.width ?? 320);
        const h = panel.floatingPos?.height ?? Math.round(domRect?.height ?? 240);
        const offsetX = domRect
          ? Math.max(16, Math.min(Math.max(16, domRect.width - 16), Math.round(pointerX - domRect.left)))
          : Math.round(w * 0.35);
        const offsetY = domRect
          ? Math.max(8, Math.min(36, Math.round(pointerY - domRect.top)))
          : 20;
        const x = panel.floatingPos?.x ?? Math.round(pointerX - offsetX);
        const y = panel.floatingPos?.y ?? Math.round(pointerY - offsetY);
        dragGhostMetaRef.current = { offsetX, offsetY, width: w, height: h, x, y };
      }

      draggedPanelRef.current = activePanel;
      setDraggedPanel(activePanel);
      eventBus.publish({ type: 'DOCK_DRAG_START', payload: { panelId: activePanel.id } });

      // Tear down any previous cancellation listeners
      if (activeTriggersCleanupRef.current) {
        activeTriggersCleanupRef.current();
        activeTriggersCleanupRef.current = null;
      }

      // SeamGrid drags extract to a floating ghost under the pointer; disable self-drop cancellation
      // so edge bands overlapping original bounds never falsely abort the drop.
      const triggers = resolveCancellationTriggers({
        ...dockCancellationConfig,
        cancelOnSelfDrop: false,
      });
      const cleanups: (() => void)[] = [];
      const context: DockCancellationContext = {
        draggedPanel: activePanel,
        originSnapshot: originSnapshotRef.current,
        cancel: (reason) => handleCancelDock(reason),
      };

      triggers.forEach((trigger) => {
        try {
          const cleanupFn = trigger(context);
          if (typeof cleanupFn === 'function') cleanups.push(cleanupFn);
        } catch (err) {
          console.error('Failed to register dock cancellation trigger:', err);
        }
      });

      activeTriggersCleanupRef.current = () => {
        cleanups.forEach((c) => {
          try {
            c();
          } catch {}
        });
      };
    };

    if (startImmediate) {
      initDrag(startX, startY);
      return;
    }

    const onMove = (moveEv: PointerEvent | MouseEvent) => {
      const distance = Math.hypot(moveEv.clientX - startX, moveEv.clientY - startY);
      if (distance >= slop) {
        moveEv.preventDefault?.();
        initDrag(moveEv.clientX, moveEv.clientY);
        cleanup();
      }
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', cleanup);
      window.removeEventListener('pointercancel', cleanup);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', cleanup);
    window.addEventListener('pointercancel', cleanup);
  };

  /**
   * Armed Docking Mode (Touch & Accessibility First)
   * Tapping a grip handle arms the panel for docking:
   * - Illuminates all valid drop targets across the workspace.
   * - Single-tap on any zone commits the dock (WCAG 2.5.7 compliant).
   * - Dragging moves into spatial dock-drag.
   * - Tapping again or tapping outside disarms cleanly.
   */
  const handleArmDock = useCallback((panel: Panel | null) => {
    const active = draggedPanelRef.current;
    if (!panel || (active && active.id === panel.id)) {
      handleCancelDock('arm-toggle');
      return;
    }
    armTimestampRef.current = Date.now();
    originSnapshotRef.current = clonePanelSafe(panel);
    originLayoutSnapshotRef.current = {
      panels: panelsRef.current.map(clonePanelSafe),
      containerLayouts: engineRef.current?.captureContainerLayouts() ?? {},
      draggedPanelId: panel.id,
    };
    dockDragModeRef.current = 'armed';
    dragGhostMetaRef.current = null;
    draggedPanelRef.current = panel;
    setDraggedPanel(panel);
    eventBus.publish({ type: 'DOCK_DRAG_START', payload: { panelId: panel.id } });

    // Tear down any previous cancellation listeners
    if (activeTriggersCleanupRef.current) {
      activeTriggersCleanupRef.current();
      activeTriggersCleanupRef.current = null;
    }

    // In armed mode, the user has tapped to arm, meaning their pointer will release over the grip/panel.
    // We explicitly exclude cancelOnSelfDrop so releasing the tap does not immediately disarm.
    const triggers = resolveCancellationTriggers({
      ...dockCancellationConfig,
      cancelOnSelfDrop: false,
    });
    const cleanups: (() => void)[] = [];
    const context: DockCancellationContext = {
      draggedPanel: panel,
      originSnapshot: originSnapshotRef.current,
      cancel: (reason) => handleCancelDock(reason),
    };

    triggers.forEach((trigger) => {
      try {
        const cleanupFn = trigger(context);
        if (typeof cleanupFn === 'function') cleanups.push(cleanupFn);
      } catch (err) {
        console.error('Failed to register dock cancellation trigger:', err);
      }
    });

    activeTriggersCleanupRef.current = () => {
      cleanups.forEach((c) => {
        try {
          c();
        } catch {}
      });
    };
  }, [dockCancellationConfig, eventBus, handleCancelDock]);

  const handleDropToZone = (zone: ZoneType) => {
    if (!draggedPanel) return;

    if (activeTriggersCleanupRef.current) {
      activeTriggersCleanupRef.current();
      activeTriggersCleanupRef.current = null;
    }
    originSnapshotRef.current = null;

    const peeledMeta = draggedPanel.state?.peeledFrom as { containerId: string; tabId: string } | undefined;

    setPanels((prev) => {
      let nextPanels = [...prev];

      // If peeled from a stack container, finalize the source container first
      if (peeledMeta) {
        nextPanels = nextPanels.map((p) => {
          if (p.id === peeledMeta.containerId) {
            return TabManager.finalizePeeledStack(p, peeledMeta.tabId);
          }
          return p;
        });
      }

      const existingIdx = nextPanels.findIndex((p) => p.id === draggedPanel.id);
      const dockedItem: Panel = {
        ...draggedPanel,
        zone,
        parentId: undefined,
        floatingPos: undefined,
        state: {
          ...draggedPanel.state,
          peeledFrom: undefined,
        },
      };

      if (existingIdx >= 0) {
        nextPanels[existingIdx] = dockedItem;
      } else {
        nextPanels.push(dockedItem);
      }

      return nextPanels;
    });

    if (zone === 'left' && leftWidth === 0) setLeftWidth(initialLeft || 240);
    if (zone === 'right' && rightWidth === 0) setRightWidth(initialRight || 260);
    if (zone === 'bottom' && bottomHeight === 0) setBottomHeight(initialBottom || 150);

    triggerLog(`Panel "${draggedPanel.title}" docked back into ${zone.toUpperCase()} zone.`, 'success', 'PANEL_DOCK', { panelId: draggedPanel.id, zone });
    setDraggedPanel(null);
  };

  const handleDockFloatingPanel = (id: string, zone: ZoneType) => {
    if (activeTriggersCleanupRef.current) {
      activeTriggersCleanupRef.current();
      activeTriggersCleanupRef.current = null;
    }
    originSnapshotRef.current = null;

    const peeledMeta =
      draggedPanel?.id === id
        ? (draggedPanel.state?.peeledFrom as { containerId: string; tabId: string } | undefined)
        : undefined;

    setDraggedPanel(null);

    setPanels((prev) => {
      let nextPanels = [...prev];

      if (peeledMeta) {
        nextPanels = nextPanels.map((p) => {
          if (p.id === peeledMeta.containerId) {
            return TabManager.finalizePeeledStack(p, peeledMeta.tabId);
          }
          return p;
        });
      }

      const existingIdx = nextPanels.findIndex((p) => p.id === id);
      const targetPanel = existingIdx >= 0 ? nextPanels[existingIdx] : draggedPanel;
      if (!targetPanel) return nextPanels;

      const defaultOrientation =
        targetPanel.variant === 'core' || targetPanel.variant === 'window'
          ? 'col'
          : targetPanel.state?.lockOrientation
          ? targetPanel.state?.orientation || 'row'
          : ['top', 'bottom'].includes(zone)
          ? 'col'
          : targetPanel.state?.orientation || 'col';

      const isAppFrame = targetPanel.variant === 'app-frame' || targetPanel.type === 'app-frame';
      let effectiveParentId = targetPanel.parentId;
      if (!isAppFrame && zone !== 'floating' && !effectiveParentId) {
        const appFrame = nextPanels.find((p) => p.type === 'app-frame' || p.variant === 'app-frame');
        if (appFrame) {
          console.warn(
            `[AWE AppShell Invariant] Docked panel "${targetPanel.title}" (id: "${targetPanel.id}") was docked into zone "${zone}" without a parentId. In accordance with Single Source of Truth rules (Everything is a Panel), child panels cannot split with the root app-frame. Automatically forcing parentId to "${appFrame.id}". If this was unintentional, explicitly assign a parentId.`
          );
          effectiveParentId = appFrame.id;
        }
      }

      const dockedItem: Panel = {
        ...targetPanel,
        zone,
        parentId: effectiveParentId,
        floatingPos: undefined,
        state: {
          ...targetPanel.state,
          orientation: defaultOrientation,
          peeledFrom: undefined,
        },
      };

      if (existingIdx >= 0) {
        nextPanels[existingIdx] = dockedItem;
      } else {
        nextPanels.push(dockedItem);
      }

      return nextPanels;
    });

    if (zone === 'left' && leftWidth === 0) setLeftWidth(initialLeft || 240);
    if (zone === 'right' && rightWidth === 0) setRightWidth(initialRight || 260);
    if (zone === 'bottom' && bottomHeight === 0) setBottomHeight(initialBottom || 150);

    const match = panels.find((p) => p.id === id) || draggedPanel;
    if (match) {
      triggerLog(`Panel "${match.title}" docked back into ${zone.toUpperCase()} zone.`, 'success', 'PANEL_DOCK', { panelId: id, zone });
    }
  };

  const handleUndockPanel = (id: string, clientX?: number, clientY?: number, width?: number, height?: number) => {
    const targetPanel = panelsRef.current.find((p) => p.id === id);
    if (!targetPanel || isProtectedAppFramePanel(targetPanel)) return;

    const effectiveFloatMode =
      floatingModeRef.current === 'native-window'
        ? 'native-window'
        : floatingModeRef.current === 'in-window'
          ? 'in-window'
          : isTauriRuntime() && Boolean(globalPlatformRegistry.getHostBridge().openPopoutWindow)
            ? 'native-window'
            : 'in-window';

    if (effectiveFloatMode === 'native-window' && !targetPanel.state?.allowInWindowFloat) {
      void handlePopoutPanel(id, width, height);
      return;
    }

    if (inPopoutWindow && popoutFloatingBehaviorRef.current === 'popout-new-window') {
      void handlePopoutPanel(id, width, height);
      return;
    }

    if (inPopoutWindow && popoutFloatingBehaviorRef.current === 'route-to-main') {
      const descendants = collectSubtreePanels(id, panelsRef.current);
      const dropIds = new Set<string>([id, ...descendants.map((d) => d.id)]);
      const cleanedPanel: Panel = {
        ...clonePanelSafe(targetPanel),
        parentId: undefined,
        zone: 'floating',
      };
      broadcastCrossWindow(getGlobalPopoutChannel(), {
        type: 'RETURN_PANEL',
        panelId: id,
        panelType: cleanedPanel.type,
        panelTitle: cleanedPanel.title,
        targetZone: 'floating',
        width: width ?? cleanedPanel.floatingPos?.width ?? 360,
        height: height ?? cleanedPanel.floatingPos?.height ?? 280,
        state: cleanedPanel.state,
        panel: cleanedPanel,
        children: descendants,
      });

      let nextPanels = panelsRef.current.filter((p) => !dropIds.has(p.id));
      if (engineRef.current) {
        const extracted = engineRef.current.extractPanel(id, panelsRef.current);
        nextPanels = (extracted.panels as Panel[]).filter((p) => !dropIds.has(p.id));
        const nextGrids = engineRef.current.reset(
          nextPanels,
          extracted.containerLayouts
        ) as Readonly<Record<string, SeamGrid>>;
        seamGridsRef.current = nextGrids;
        setSeamGrids({ ...nextGrids });
      }
      panelsRef.current = nextPanels;
      setPanels(nextPanels);
      if (nextPanels.filter((p) => !isProtectedAppFramePanel(p)).length === 0) {
        skipReturnOnCloseRef.current = true;
        try {
          if (popoutParamsRef.current) {
            window.localStorage?.removeItem(`awe_popout_panel_${popoutParamsRef.current.panelId}`);
          }
        } catch {}
        setTimeout(() => window.close(), 30);
      }
      return;
    }

    const x = clientX || Math.max(100, Math.min(500, Math.random() * 300 + 100));
    const y = clientY || Math.max(80, Math.min(300, Math.random() * 200 + 80));
    const resolvedSize = resolveFloatingSizeForUndock(targetPanel, width, height, { width: 320, height: 250 });
    const w = resolvedSize.width;
    const h = resolvedSize.height;

    const nextZ = Math.min(699, maxZIndexRef.current + 1);
    setMaxZIndex(nextZ);

    const prepared = panelsRef.current.map((p) => {
      if (p.id !== id) return p;
      const expanded = p.isCollapsed ? CollapseManager.expand(p) : p;
      const resolved = TabManager.resolveSingleTabStackIfFloating(expanded);
      return {
        ...resolved,
        headerVariant: resolved.headerVariant || p.headerVariant || 'default',
      };
    });

    if (engineRef.current) {
      const floated = engineRef.current.floatPanel(
        id,
        { x, y, width: w, height: h, zIndex: nextZ },
        prepared
      );
      if (floated) {
        panelsRef.current = floated.panels as Panel[];
        seamGridsRef.current = floated.containerLayouts as Readonly<Record<string, SeamGrid>>;
        setPanels(floated.panels as Panel[]);
        setSeamGrids({ ...(floated.containerLayouts as Readonly<Record<string, SeamGrid>>) });
      }
    } else {
      const fallbackPanels = prepared.map((p) =>
        p.id === id
          ? {
              ...p,
              zone: 'floating' as ZoneType,
              parentId: undefined,
              floatingPos: { x, y, width: w, height: h, zIndex: nextZ },
            }
          : p
      );
      panelsRef.current = fallbackPanels;
      setPanels(fallbackPanels);
    }

    const p = panelsRef.current.find((pan) => pan.id === id);
    if (p) {
      triggerLog(`Panel "${p.title}" undocked to floating.`, 'info', 'PANEL_UNDOCK', { panelId: id });
    }
  };

  const collectFloatingRootRects = useCallback(
    (excludePanelId: string | null): EngineFloatingRootRect[] => {
      const roots: EngineFloatingRootRect[] = [];
      const currentPanels = panelsRef.current;
      for (let i = 0; i < currentPanels.length; i++) {
        const p = currentPanels[i];
        if (p.zone !== 'floating' || p.parentId) continue;
        if (excludePanelId && p.id === excludePanelId) continue;
        const el =
          typeof document !== 'undefined'
            ? document.querySelector<HTMLElement>(`[data-panel-id="${p.id}"]`)
            : null;
        if (el) {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) {
            roots.push({
              panelId: p.id,
              zIndex: p.floatingPos?.zIndex ?? 600,
              rect: { x: r.left, y: r.top, width: r.width, height: r.height },
            });
            continue;
          }
        }
        if (p.floatingPos) {
          roots.push({
            panelId: p.id,
            zIndex: p.floatingPos.zIndex ?? 600,
            rect: {
              x: p.floatingPos.x,
              y: p.floatingPos.y,
              width: p.floatingPos.width,
              height: p.floatingPos.height,
            },
          });
        }
      }
      return roots;
    },
    []
  );

  const computeLiveSeamZones = useCallback(
    (excludePanelId: string | null): SeamZone[] => {
      if (!engineRef.current) return [];
      return engineRef.current.computeDropTargets({
        panels: panelsRef.current,
        excludePanelId,
        draggedPanel: draggedPanelRef.current,
        measureContainer: (panelId: string): Rect | null => {
          if (typeof document === 'undefined') return null;
          const el = document.querySelector<HTMLElement>(`[data-panel-id="${panelId}"]`);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { x: r.left, y: r.top, width: r.width, height: r.height };
        },
      });
    },
    []
  );

  const detectHoveredPanel = useCallback(
    (px: number, py: number, excludeId: string | null): HoveredPanelTarget | null => {
      if (typeof document === 'undefined') return null;
      const currentPanels = panelsRef.current;
      const floatingRoots = collectFloatingRootRects(excludeId);
      let topmostFloatId: string | null = null;
      let highestZ = -1;
      for (let i = 0; i < floatingRoots.length; i++) {
        const f = floatingRoots[i];
        const r = f.rect;
        if (px >= r.x && px <= r.x + r.width && py >= r.y && py <= r.y + r.height && f.zIndex > highestZ) {
          highestZ = f.zIndex;
          topmostFloatId = f.panelId;
        }
      }

      const byId = new Map<string, Panel>();
      for (let i = 0; i < currentPanels.length; i++) {
        byId.set(currentPanels[i].id, currentPanels[i]);
      }

      const getDepthAndRoot = (p: Panel): { depth: number; rootId: string } => {
        let cur: Panel | undefined = p;
        let rootId = p.id;
        let depth = 0;
        while (cur?.parentId && depth < 32) {
          rootId = cur.parentId;
          cur = byId.get(cur.parentId);
          depth++;
        }
        return { depth, rootId };
      };

      let best: { panel: Panel; rect: Rect; depth: number } | null = null;
      for (let i = 0; i < currentPanels.length; i++) {
        const panel = currentPanels[i];
        if (excludeId && panel.id === excludeId) continue;
        if (panel.state?.isSeamCluster) continue;
        const el = document.querySelector<HTMLElement>(`[data-panel-id="${panel.id}"]`);
        if (!el) continue;
        const dr = el.getBoundingClientRect();
        if (dr.width < 20 || dr.height < 20) continue;
        if (px < dr.left || px > dr.left + dr.width || py < dr.top || py > dr.top + dr.height) continue;

        const { depth, rootId } = getDepthAndRoot(panel);
        if (topmostFloatId && panel.id !== topmostFloatId && rootId !== topmostFloatId) {
          continue;
        }
        if (
          !best ||
          depth > best.depth ||
          (depth === best.depth && dr.width * dr.height < best.rect.width * best.rect.height)
        ) {
          best = {
            panel,
            rect: { x: dr.left, y: dr.top, width: dr.width, height: dr.height },
            depth,
          };
        }
      }

      if (!best) return null;
      const isAppFrame = best.panel.variant === 'app-frame' || best.panel.type === 'app-frame';
      return {
        panelId: best.panel.id,
        title: best.panel.title,
        rect: best.rect,
        canTabStack: !isAppFrame && !best.panel.state?.isSeamCluster,
      };
    },
    [collectFloatingRootRects]
  );

  const detectContextualTabHotspot = useCallback(
    (
      px: number,
      py: number,
      excludeId: string | null,
      peeledContainerId?: string | null
    ): ContextualTabTarget | null => {
      if (typeof document === 'undefined') return null;
      const currentPanels = panelsRef.current;
      const byId = new Map<string, Panel>();
      for (let i = 0; i < currentPanels.length; i++) byId.set(currentPanels[i].id, currentPanels[i]);

      const floatingRoots = collectFloatingRootRects(excludeId).sort((a, b) => b.zIndex - a.zIndex);
      let topmostFloatId: string | null = null;
      for (let i = 0; i < floatingRoots.length; i++) {
        const r = floatingRoots[i].rect;
        if (px >= r.x && px <= r.x + r.width && py >= r.y && py <= r.y + r.height) {
          topmostFloatId = floatingRoots[i].panelId;
          break;
        }
      }

      const getRootId = (p: Panel): string => {
        let cur: Panel | undefined = p;
        let rootId = p.id;
        let guard = 0;
        while (cur?.parentId && guard < 32) {
          rootId = cur.parentId;
          cur = byId.get(cur.parentId);
          guard++;
        }
        return rootId;
      };

      const PAD_X = 10;
      const PAD_Y = 8;
      // Match ONLY actual Tab Strips (when available) and the Panel Handle grip — never the entire titlebar/subheader bar.
      const candidates = document.querySelectorAll<HTMLElement>(
        '[data-awe-tab-strip-hotspot], [data-dock-handle="true"]'
      );

      let bestTarget: ContextualTabTarget | null = null;
      let bestPriority = -1;
      let bestDistSq = Infinity;

      for (let i = 0; i < candidates.length; i++) {
        const el = candidates[i];
        const panelId = el.dataset.aweTabStripHotspot || el.dataset.panelId;
        if (!panelId) continue;
        if (excludeId && panelId === excludeId) continue;
        if (peeledContainerId && panelId === peeledContainerId) continue;

        const target = byId.get(panelId);
        if (!target) continue;
        const isAppFrame = target.variant === 'app-frame' || target.type === 'app-frame';
        if (isAppFrame || target.state?.isSeamCluster) continue;

        const rootId = getRootId(target);
        if (topmostFloatId && target.id !== topmostFloatId && rootId !== topmostFloatId) {
          continue;
        }

        const r = el.getBoundingClientRect();
        if (r.width < 6 || r.height < 6) continue;
        if (
          px < r.left - PAD_X ||
          px > r.right + PAD_X ||
          py < r.top - PAD_Y ||
          py > r.bottom + PAD_Y
        ) {
          continue;
        }

        const isTabStrip = Boolean(el.dataset.aweTabStripHotspot);
        const priority = isTabStrip ? 2 : 1;
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const distSq = (px - cx) * (px - cx) + (py - cy) * (py - cy);

        if (priority > bestPriority || (priority === bestPriority && distSq < bestDistSq)) {
          const panelEl = document.querySelector<HTMLElement>(`[data-panel-id="${target.id}"]`);
          const pr = panelEl ? panelEl.getBoundingClientRect() : r;
          const isAlreadyTabbed = Boolean(
            target.state?.isTab || (Array.isArray(target.state?.tabs) && target.state.tabs.length > 0)
          );
          bestPriority = priority;
          bestDistSq = distSq;
          bestTarget = {
            panelId: target.id,
            panelTitle: target.title,
            hotspotKind: isTabStrip ? 'tab-strip' : 'panel-handle',
            hotspotRect: { x: r.left, y: r.top, width: r.width, height: r.height },
            panelRect: { x: pr.left, y: pr.top, width: pr.width, height: pr.height },
            isAlreadyTabbed,
          };
        }
      }

      return bestTarget;
    },
    [collectFloatingRootRects]
  );

  const resolveActiveVisualizerTarget = useCallback(
    (
      px: number,
      py: number,
      zones: readonly SeamZone[],
      hovered: HoveredPanelTarget | null,
      engineHit: SeamZone | null
    ): VisualizerDropResolution | null => {
      const activeVisualizers = globalVisualizerRegistry.getActive();
      for (let i = activeVisualizers.length - 1; i >= 0; i--) {
        const resolver = activeVisualizers[i].resolvePointerTarget;
        if (!resolver) continue;
        const res = resolver({
          pointerPos: { x: px, y: py },
          zones,
          hoveredPanelTarget: hovered,
          dropPolicy: dropPolicyRef.current,
          engineHitZone: engineHit,
        });
        if (res && res.kind !== 'none') {
          return res;
        }
      }
      return null;
    },
    []
  );

  const commitSeamZoneDrop = useCallback(
    (zone: SeamZone, activeDragged: Panel) => {
      if (activeTriggersCleanupRef.current) {
        activeTriggersCleanupRef.current();
        activeTriggersCleanupRef.current = null;
      }

      if (zone.flagged && !dropPolicyRef.current.allowFlaggedZones) {
        triggerLog(
          `Blocked: "${zone.label}" flagged (${zone.flagReason}). Enable "Allow Low-H" in policy to dock.`,
          'warn',
          'DOCK_CANCEL',
          { panelId: activeDragged.id, zoneKey: zone.key }
        );
        handleCancelDock('flagged-zone-blocked');
        return;
      }

      originSnapshotRef.current = null;
      originLayoutSnapshotRef.current = null;
      dockDragModeRef.current = null;
      dragGhostMetaRef.current = null;
      draggedPanelRef.current = null;

      if (typeof document !== 'undefined') {
        const ghostEl = document.querySelector<HTMLElement>(`[data-panel-id="${activeDragged.id}"]`);
        if (ghostEl) delete ghostEl.dataset.ghostMoving;
      }

      const peeledMeta = activeDragged.state?.peeledFrom as { containerId: string; tabId: string } | undefined;
      let basePanels = [...panelsRef.current];
      if (peeledMeta) {
        basePanels = basePanels.map((p) =>
          p.id === peeledMeta.containerId ? TabManager.finalizePeeledStack(p, peeledMeta.tabId) : p
        );
      }

      const result = engineRef.current?.dockIntoTarget(activeDragged, zone, basePanels);
      if (result) {
        panelsRef.current = result.panels as Panel[];
        seamGridsRef.current = result.containerLayouts as Readonly<Record<string, SeamGrid>>;
        setPanels(result.panels as Panel[]);
        setSeamGrids({ ...(result.containerLayouts as Readonly<Record<string, SeamGrid>>) });
      }

      triggerLog(
        `Docked "${activeDragged.title}" across ${zone.spanCount}P (${zone.cellNames.join(' + ')})`,
        zone.flagged ? 'warn' : 'success',
        'PANEL_DOCK',
        {
          panelId: activeDragged.id,
          hostPanelId: zone.hostPanelId,
          side: zone.side,
          spanCount: zone.spanCount,
          suggestedOrientation: zone.suggestedOrientation,
        }
      );

      setActiveSeamZone(null);
      setComputedSeamZones([]);
      setHoveredPanelTarget(null);
      setContextualTabTarget(null);
      setVisualizerDropResolution(null);
      setPointerPos(null);
      engineRef.current?.setActiveDropTarget?.(null);
      engineRef.current?.setComputedDropTargets?.([]);
      setDraggedPanel(null);
    },
    [handleCancelDock]
  );

  const commitTabStack = useCallback(
    (tabTargetId: string, activeDragged: Panel) => {
      if (activeTriggersCleanupRef.current) {
        activeTriggersCleanupRef.current();
        activeTriggersCleanupRef.current = null;
      }

      originSnapshotRef.current = null;
      originLayoutSnapshotRef.current = null;
      dockDragModeRef.current = null;
      dragGhostMetaRef.current = null;
      draggedPanelRef.current = null;

      if (typeof document !== 'undefined') {
        const ghostEl = document.querySelector<HTMLElement>(`[data-panel-id="${activeDragged.id}"]`);
        if (ghostEl) delete ghostEl.dataset.ghostMoving;
      }

      const peeledMeta = activeDragged.state?.peeledFrom as { containerId: string; tabId: string } | undefined;
      let basePanels = [...panelsRef.current];
      if (peeledMeta) {
        basePanels = basePanels.map((p) =>
          p.id === peeledMeta.containerId ? TabManager.finalizePeeledStack(p, peeledMeta.tabId) : p
        );
      }

      const extracted = engineRef.current?.extractPanel(activeDragged.id, basePanels);
      let nextPanels = extracted ? (extracted.panels as Panel[]) : basePanels;
      let nextLayouts = extracted ? extracted.containerLayouts : seamGridsRef.current;

      const targetIdx = nextPanels.findIndex((p) => p.id === tabTargetId);
      if (targetIdx >= 0 && nextPanels[targetIdx].type !== 'app-frame') {
        const target = nextPanels[targetIdx];
        const existingTabs = TabManager.getTabs(target);
        const wasAlreadyTabbed = Boolean(target.state?.isTab || existingTabs.length > 0);
        const autoPromotedTabStrip =
          target.state?.autoPromotedTabStrip !== undefined
            ? target.state.autoPromotedTabStrip
            : !wasAlreadyTabbed;
        const targetTab: TabItem =
          existingTabs.length > 0
            ? existingTabs[0]
            : {
                id: target.id,
                title: target.title,
                type: target.type,
                variant: target.variant,
                headerVariant: target.headerVariant,
                closable: true,
                state: {
                  ...target.state,
                  originalVariant: target.variant,
                  headerVariant: target.headerVariant,
                },
              };
        const draggedTab: TabItem = {
          id: activeDragged.id,
          title: activeDragged.title,
          type: activeDragged.type,
          variant: activeDragged.variant,
          headerVariant: activeDragged.headerVariant,
          closable: true,
          state: {
            ...activeDragged.state,
            peeledFrom: undefined,
            originalVariant: activeDragged.variant,
            headerVariant: activeDragged.headerVariant,
          },
        };
        const combinedTabs =
          existingTabs.length > 0
            ? [...existingTabs.filter((t) => t.id !== activeDragged.id), draggedTab]
            : [targetTab, draggedTab];

        nextPanels[targetIdx] = {
          ...target,
          state: {
            ...target.state,
            isTab: true,
            isAutoStack: true,
            autoPromotedTabStrip,
            pendingAutoResolveOnFloat: target.state?.stackSource === 'manual' ? undefined : true,
            stackSource: target.state?.stackSource === 'manual' ? 'manual' : 'auto',
            tabs: combinedTabs,
            activeTabId: activeDragged.id,
          },
        };
        nextPanels = nextPanels.filter((p) => p.id !== activeDragged.id || p.id === tabTargetId);
        if (engineRef.current) {
          nextLayouts = engineRef.current.syncPanels(nextPanels);
        }
      }

      panelsRef.current = nextPanels;
      seamGridsRef.current = nextLayouts as Readonly<Record<string, SeamGrid>>;
      setPanels(nextPanels);
      setSeamGrids({ ...(nextLayouts as Readonly<Record<string, SeamGrid>>) });

      triggerLog(
        `Panel "${activeDragged.title}" stacked into "${tabTargetId}" tabs.`,
        'success',
        'PANEL_DOCK',
        { panelId: activeDragged.id, targetZone: 'center', parentId: tabTargetId }
      );
      setActiveSeamZone(null);
      setComputedSeamZones([]);
      setHoveredPanelTarget(null);
      setContextualTabTarget(null);
      setVisualizerDropResolution(null);
      setPointerPos(null);
      engineRef.current?.setActiveDropTarget?.(null);
      engineRef.current?.setComputedDropTargets?.([]);
      setDraggedPanel(null);
    },
    []
  );

  const handleCommitSeamZone = useCallback(
    (zone: SeamZone) => {
      const active = draggedPanelRef.current;
      if (!active) return;
      commitSeamZoneDrop(zone, active);
    },
    [commitSeamZoneDrop]
  );

  const handleCommitTabStack = useCallback(
    (targetPanelId: string) => {
      const active = draggedPanelRef.current;
      if (!active || targetPanelId === active.id) return;
      commitTabStack(targetPanelId, active);
    },
    [commitTabStack]
  );

  crossCallbacksRef.current = {
    detectContextualTabHotspot,
    detectHoveredPanel,
    collectFloatingRootRects,
    commitTabStack,
    commitSeamZoneDrop,
  };

  const handleResizeSeamTrack = useCallback(
    (containerId: string, trackType: 'col' | 'row', seamIdx: number, deltaPx: number, totalAxisPx: number) => {
      const updated = engineRef.current?.resizeTrack?.(containerId, trackType, seamIdx, deltaPx, totalAxisPx);
      if (updated && engineRef.current) {
        const snap = engineRef.current.captureContainerLayouts() as Readonly<Record<string, SeamGrid>>;
        seamGridsRef.current = snap;
        setSeamGrids({ ...snap });
      }
    },
    []
  );

  const handleSetDockedPanelSize = useCallback((panelId: string, widthPx?: number, heightPx?: number) => {
    const updated = engineRef.current?.setDockedPanelSize?.(panelId, widthPx, heightPx);
    if (updated && engineRef.current) {
      const snap = engineRef.current.captureContainerLayouts() as Readonly<Record<string, SeamGrid>>;
      seamGridsRef.current = snap;
      setSeamGrids({ ...snap });
    }
  }, []);

  const handleSetAppFrameSubheaderVisible = useCallback((visible: boolean) => {
    if (!engineRef.current?.setAppFrameSubheaderVisible) return;
    const nextGrids = engineRef.current.setAppFrameSubheaderVisible(visible) as Readonly<Record<string, SeamGrid>>;
    seamGridsRef.current = nextGrids;
    setSeamGrids({ ...nextGrids });
  }, []);

  const handleSetDropPolicy = useCallback((updates: Partial<SeamDropPolicy>) => {
    if (!engineRef.current) return;
    const nextPolicy = engineRef.current.setDropPolicy(updates);
    setDropPolicy(nextPolicy);
    dropPolicyRef.current = nextPolicy;
  }, []);

  const handleSetProfile = useCallback((profileId: string) => {
    if (!engineRef.current?.setProfile) return null;
    const res = engineRef.current.setProfile(profileId);
    if (!res) return null;
    setActiveProfileId(res.profileId);
    setDropPolicy(res.dropPolicy);
    dropPolicyRef.current = res.dropPolicy;
    const preferredIds = res.preferredVisualizerId
      ? [res.preferredVisualizerId]
      : engineRef.current.getPreferredVisualizerIds?.(res.profileId);
    if (preferredIds && preferredIds.length > 0) {
      const registered = preferredIds.filter((id) => Boolean(globalVisualizerRegistry.get(id)));
      if (registered.length > 0) {
        globalVisualizerRegistry.setActiveIds(registered);
      }
    }
    return res;
  }, []);

  const handlePromoteToGroupWindow = useCallback(
    (panelIds: string[], title = 'Panel Group') => {
      const groupId = `window-group-${Date.now()}`;
      const result = engineRef.current?.promoteToGroupWindow?.(panelIds, groupId, title);
      if (!result) return;
      panelsRef.current = result.panels as Panel[];
      seamGridsRef.current = result.containerLayouts as Readonly<Record<string, SeamGrid>>;
      setPanels(result.panels as Panel[]);
      setSeamGrids({ ...(result.containerLayouts as Readonly<Record<string, SeamGrid>>) });
    },
    []
  );

  const serializeWorkspaceDocument = useCallback(() => {
    return engineRef.current?.serializeDocument?.(activeLayoutId, theme) ?? null;
  }, [activeLayoutId, theme]);

  const restoreWorkspaceDocument = useCallback((raw: string | unknown) => {
    const doc = engineRef.current?.restoreFromDocument?.(raw);
    if (!doc) return false;
    panelsRef.current = doc.panels as Panel[];
    setPanels(doc.panels as Panel[]);
    if (doc.theme === 'light' || doc.theme === 'dark') setTheme(doc.theme);
    setActiveLayoutId(doc.activeLayoutId);
    if (engineRef.current) {
      const nextGrids = engineRef.current.captureContainerLayouts() as Readonly<Record<string, SeamGrid>>;
      seamGridsRef.current = nextGrids;
      setSeamGrids({ ...nextGrids });
    }
    return true;
  }, []);

  const handleGlobalWindowPointerUp = (e: PointerEvent | MouseEvent) => {
    if (activeCaptureRef.current) {
      try {
        activeCaptureRef.current.el?.releasePointerCapture?.(activeCaptureRef.current.pointerId);
      } catch {}
      activeCaptureRef.current = null;
    }
    if (activeCrossIncomingRef.current) return;

    if (draggedPanel) {
      // If armed mode was just initiated within 150ms, ignore this pointer release (belongs to the tap that armed it)
      if (Date.now() - armTimestampRef.current < 150) {
        return;
      }

      if (activeCrossOutgoingRef.current?.active) {
        const out = activeCrossOutgoingRef.current;
        activeCrossOutgoingRef.current = null;
        if (activeTriggersCleanupRef.current) {
          activeTriggersCleanupRef.current();
          activeTriggersCleanupRef.current = null;
        }
        const screenX = 'screenX' in e ? e.screenX : 0;
        const screenY = 'screenY' in e ? e.screenY : 0;
        broadcastCrossWindow(getGlobalPopoutChannel(), {
          type: 'CROSS_DOCK_DRAG_END',
          panelId: out.panelId,
          screenX,
          screenY,
          drop: true,
          sourceWindowId: out.sourceWindowId,
        });
        if (activeCrossPendingAckRef.current) {
          window.clearTimeout(activeCrossPendingAckRef.current.timer);
        }
        const timer = window.setTimeout(() => {
          if (activeCrossPendingAckRef.current?.panelId === out.panelId) {
            activeCrossPendingAckRef.current = null;
            handleCancelDock('outside-no-target');
          }
        }, 180);
        activeCrossPendingAckRef.current = { panelId: out.panelId, timer };
        return;
      }

      // Unconditionally tear down any active cancellation trigger listeners so they never leak into subsequent clicks
      if (activeTriggersCleanupRef.current) {
        activeTriggersCleanupRef.current();
        activeTriggersCleanupRef.current = null;
      }

      const els = typeof document.elementsFromPoint === 'function'
        ? (document.elementsFromPoint(e.clientX, e.clientY) as HTMLElement[])
        : [document.elementFromPoint(e.clientX, e.clientY)].filter(Boolean) as HTMLElement[];

      const dropZoneEl = els.find((el) => el.classList.contains('spatial-drop-zone')) as HTMLElement | undefined;
      const peeledMeta = draggedPanel.state?.peeledFrom as { containerId: string; tabId: string } | undefined;
      const peeledContainerId = peeledMeta?.containerId;

      // 1. Check if dropped back on self or originating parent container ONLY for legacy armed mode
      //    (SeamGrid grip drags detach into a floating ghost under the cursor and never self-drop cancel)
      if (dockDragModeRef.current !== 'drag') {
        const originSelector = `[data-panel-id="${draggedPanel.id}"], [data-panel-body="${draggedPanel.id}"]${
          peeledContainerId ? `, [data-panel-id="${peeledContainerId}"], [data-panel-body="${peeledContainerId}"]` : ''
        }`;
        const isSelfDrop = Boolean(els.find((el) => el.closest?.(originSelector)));
        if (isSelfDrop) {
          handleCancelDock('self-drop');
          return;
        }
      }

      // 2. Legacy peripheral DropZoneOverlay (e.g. Demo 1) without specific parentId
      if (dropZoneEl && !dropZoneEl.dataset.zoneId) {
        const targetZone = (dropZoneEl.dataset.zonePos as ZoneType) || (dropZoneEl.dataset.zone as ZoneType) || 'center';
        originLayoutSnapshotRef.current = null;
        dockDragModeRef.current = null;
        dragGhostMetaRef.current = null;
        setActiveSeamZone(null);
        setComputedSeamZones([]);
        setHoveredPanelTarget(null);
        setPointerPos(null);
        handleDropToZone(targetZone);
        return;
      }

      // 2.5. Contextual Header Tab-Strip / Panel-Handle hotspot ALWAYS takes highest priority
      //       (preserves auto-floating in center space while converting non-tabbed panels cleanly).
      const contextualHotspot =
        detectContextualTabHotspot(e.clientX, e.clientY, draggedPanel.id, peeledContainerId) ??
        contextualTabTargetRef.current;
      if (
        contextualHotspot &&
        contextualHotspot.panelId !== draggedPanel.id &&
        contextualHotspot.panelId !== peeledContainerId
      ) {
        commitTabStack(contextualHotspot.panelId, draggedPanel);
        return;
      }

      // 3. Geometric SeamGrid / Adapter + Interactive Visualizer drop target hit-test
      const activeZones =
        computedZonesRef.current.length > 0
          ? computedZonesRef.current
          : computeLiveSeamZones(draggedPanel.id);
      const engineHitZone =
        engineRef.current?.hitTestDropTarget(
          e.clientX,
          e.clientY,
          activeZones,
          collectFloatingRootRects(draggedPanel.id)
        ) ?? null;
      const bodyTargetForViz = detectHoveredPanel(e.clientX, e.clientY, draggedPanel.id);
      const vizResolution =
        resolveActiveVisualizerTarget(
          e.clientX,
          e.clientY,
          activeZones,
          bodyTargetForViz,
          engineHitZone
        ) ?? visualizerDropResolutionRef.current;

      if (vizResolution?.kind === 'zone' && vizResolution.zone) {
        commitSeamZoneDrop(vizResolution.zone, draggedPanel);
        return;
      }
      if (
        vizResolution?.kind === 'tab-stack' &&
        vizResolution.targetPanelId &&
        vizResolution.targetPanelId !== draggedPanel.id &&
        vizResolution.targetPanelId !== peeledContainerId
      ) {
        commitTabStack(vizResolution.targetPanelId, draggedPanel);
        return;
      }

      const hitZone = engineHitZone ?? activeSeamZoneRef.current;

      if (hitZone) {
        commitSeamZoneDrop(hitZone, draggedPanel);
        return;
      }

      // 4. Latent Tab Stacking on Header / Tab Strip (`[data-tab-drop-target]`) OR Center-Body (`tabStackTrigger`)
      const policy = dropPolicyRef.current;
      if (policy.tabStackTrigger === 'header-strip' || policy.tabStackTrigger === 'both') {
        let tabTargetId: string | undefined;
        for (let i = 0; i < els.length; i++) {
          const match = els[i].closest?.('[data-tab-drop-target]') as HTMLElement | null;
          if (match?.dataset.tabDropTarget) {
            tabTargetId = match.dataset.tabDropTarget;
            break;
          }
        }
        if (tabTargetId && tabTargetId !== draggedPanel.id && tabTargetId !== peeledContainerId) {
          commitTabStack(tabTargetId, draggedPanel);
          return;
        }
      }

      if (policy.tabStackTrigger === 'center-body' || policy.tabStackTrigger === 'both') {
        const bodyTarget =
          detectHoveredPanel(e.clientX, e.clientY, draggedPanel.id) ?? hoveredPanelTargetRef.current;
        if (
          bodyTarget?.canTabStack &&
          bodyTarget.panelId !== draggedPanel.id &&
          bodyTarget.panelId !== peeledContainerId
        ) {
          commitTabStack(bodyTarget.panelId, draggedPanel);
          return;
        }
      }

      // Released outside any drop target and outside any tab drop target:
      // Respect SeamDropPolicy ('auto-float' vs 'cancel-to-origin').
      const originOrigPanel = originLayoutSnapshotRef.current?.panels.find(
        (p) => p.id === draggedPanel.id
      );
      const wasDocked =
        (originOrigPanel && originOrigPanel.zone !== 'floating') ||
        (originSnapshotRef.current && originSnapshotRef.current.zone !== 'floating');
      if (wasDocked && dropPolicyRef.current.emptySpaceBehavior === 'cancel-to-origin') {
        handleCancelDock('empty-space-release');
        return;
      }

      const ghostMeta = dragGhostMetaRef.current;
      originSnapshotRef.current = null;
      originLayoutSnapshotRef.current = null;
      dockDragModeRef.current = null;
      dragGhostMetaRef.current = null;
      draggedPanelRef.current = null;

      if (typeof document !== 'undefined') {
        const ghostEl = document.querySelector<HTMLElement>(`[data-panel-id="${draggedPanel.id}"]`);
        if (ghostEl) delete ghostEl.dataset.ghostMoving;
      }

      const w = ghostMeta?.width ?? draggedPanel.floatingPos?.width ?? 300;
      const h = ghostMeta?.height ?? draggedPanel.floatingPos?.height ?? 240;
      const x =
        ghostMeta?.x ??
        Math.max(24, Math.min(window.innerWidth - 100, e.clientX - Math.round(w * 0.35)));
      const y =
        ghostMeta?.y ??
        Math.max(44, Math.min(window.innerHeight - 80, e.clientY - 24));
      const nextZ = Math.min(699, maxZIndexRef.current + 1);
      setMaxZIndex(nextZ);

      let basePanels = [...panelsRef.current];
      if (peeledMeta) {
        basePanels = basePanels.map((p) =>
          p.id === peeledMeta.containerId ? TabManager.finalizePeeledStack(p, peeledMeta.tabId) : p
        );
      }

      // Resolve any auto-promoted 1-tab panel returning to float so its tab strip auto-reverts
      basePanels = basePanels.map((p) =>
        p.id === draggedPanel.id ? TabManager.resolveSingleTabStackIfFloating(p) : p
      );

      const existsInBase = basePanels.some((p) => p.id === draggedPanel.id);
      if (existsInBase && engineRef.current) {
        const floated = engineRef.current.floatPanel(
          draggedPanel.id,
          { x, y, width: w, height: h, zIndex: nextZ },
          basePanels
        );
        if (floated) {
          panelsRef.current = floated.panels as Panel[];
          seamGridsRef.current = floated.containerLayouts as Readonly<Record<string, SeamGrid>>;
          setPanels(floated.panels as Panel[]);
          setSeamGrids({ ...(floated.containerLayouts as Readonly<Record<string, SeamGrid>>) });
        }
      } else {
        const resolvedDragged = TabManager.resolveSingleTabStackIfFloating(draggedPanel);
        const floatingItem: Panel = {
          ...resolvedDragged,
          headerVariant: resolvedDragged.headerVariant || 'default',
          zone: 'floating',
          parentId: undefined,
          floatingPos: { x, y, width: w, height: h, zIndex: nextZ },
          state: {
            ...resolvedDragged.state,
            peeledFrom: undefined,
          },
        };
        const nextPanels = existsInBase
          ? basePanels.map((p) => (p.id === draggedPanel.id ? floatingItem : p))
          : [...basePanels, floatingItem];
        panelsRef.current = nextPanels;
        setPanels(nextPanels);
        if (engineRef.current) {
          const synced = engineRef.current.syncPanels(nextPanels) as Readonly<Record<string, SeamGrid>>;
          seamGridsRef.current = synced;
          setSeamGrids({ ...synced });
        }
      }

      triggerLog(`Panel "${draggedPanel.title}" floated at (${x}, ${y}).`, 'info', 'PANEL_UNDOCK', { panelId: draggedPanel.id, x, y });
      setActiveSeamZone(null);
      setComputedSeamZones([]);
      setHoveredPanelTarget(null);
      setContextualTabTarget(null);
      setVisualizerDropResolution(null);
      setPointerPos(null);
      engineRef.current?.setActiveDropTarget?.(null);
      engineRef.current?.setComputedDropTargets?.([]);
      setDraggedPanel(null);
    }
  };

  useEffect(() => {
    if (!draggedPanel) {
      setActiveSeamZone(null);
      setComputedSeamZones([]);
      setHoveredPanelTarget(null);
      setContextualTabTarget(null);
      setVisualizerDropResolution(null);
      setPointerPos(null);
      engineRef.current?.setActiveDropTarget?.(null);
      engineRef.current?.setComputedDropTargets?.([]);
      return;
    }

    let rafCancelled = false;
    const refreshZones = () => {
      if (rafCancelled) return;
      const zones = computeLiveSeamZones(draggedPanel.id);
      computedZonesRef.current = zones;
      setComputedSeamZones(zones);
      engineRef.current?.setComputedDropTargets?.(zones);
    };

    const rafId = window.requestAnimationFrame(refreshZones);

    const handleMove = (ev: PointerEvent) => {
      if (activeCrossIncomingRef.current) return;

      const isOutsideWindow =
        ev.clientX < 0 ||
        ev.clientX > window.innerWidth ||
        ev.clientY < 0 ||
        ev.clientY > window.innerHeight;

      if (isOutsideWindow) {
        const channel = getGlobalPopoutChannel();
        if (!activeCrossOutgoingRef.current?.active) {
          const basePanels = originLayoutSnapshotRef.current?.panels ?? panelsRef.current;
          const cleanPanel = clonePanelSafe(originSnapshotRef.current ?? draggedPanel);
          const children = collectSubtreePanels(draggedPanel.id, basePanels);
          activeCrossOutgoingRef.current = {
            panelId: draggedPanel.id,
            active: true,
            sourceWindowId: windowIdRef.current,
            cleanPanel,
            children,
          };
          broadcastCrossWindow(channel, {
            type: 'CROSS_DOCK_DRAG_START',
            panelId: cleanPanel.id,
            panelType: cleanPanel.type,
            panelTitle: cleanPanel.title,
            screenX: ev.screenX,
            screenY: ev.screenY,
            sourceWindowId: windowIdRef.current,
            panel: cleanPanel,
            children,
            state: cleanPanel.state,
          });
        }
        setActiveSeamZone(null);
        setComputedSeamZones([]);
        setHoveredPanelTarget(null);
        setContextualTabTarget(null);
        setVisualizerDropResolution(null);
        setPointerPos(null);
        engineRef.current?.setActiveDropTarget?.(null);

        const out = activeCrossOutgoingRef.current;
        broadcastCrossWindow(channel, {
          type: 'CROSS_DOCK_DRAG_MOVE',
          panelId: draggedPanel.id,
          screenX: ev.screenX,
          screenY: ev.screenY,
          sourceWindowId: windowIdRef.current,
          panel: out.cleanPanel,
          children: out.children,
        });
        return;
      }

      if (activeCrossOutgoingRef.current?.active) {
        const out = activeCrossOutgoingRef.current;
        activeCrossOutgoingRef.current = null;
        broadcastCrossWindow(getGlobalPopoutChannel(), {
          type: 'CROSS_DOCK_DRAG_END',
          panelId: out.panelId,
          screenX: ev.screenX,
          screenY: ev.screenY,
          drop: false,
          sourceWindowId: out.sourceWindowId,
        });
      }

      if (dockDragModeRef.current === 'drag' && dragGhostMetaRef.current) {
        const meta = dragGhostMetaRef.current;
        const nextX = Math.max(12, Math.min(window.innerWidth - 100, Math.round(ev.clientX - meta.offsetX)));
        const nextY = Math.max(40, Math.min(window.innerHeight - 60, Math.round(ev.clientY - meta.offsetY)));
        meta.x = nextX;
        meta.y = nextY;

        const ghostEl = document.querySelector<HTMLElement>(`[data-panel-id="${draggedPanel.id}"]`);
        if (ghostEl) {
          ghostEl.dataset.ghostMoving = '1';
          ghostEl.style.left = `${nextX}px`;
          ghostEl.style.top = `${nextY}px`;
          spatialTracker.syncPanelPosition(draggedPanel.id);
          eventBus.publish({ type: 'SPATIAL_GEOMETRY_UPDATED', payload: { panelId: draggedPanel.id } });
        }
      }

      if (computedZonesRef.current.length === 0) {
        refreshZones();
      }

      const peeledContainerId =
        (draggedPanel.state?.peeledFrom as { containerId?: string } | undefined)?.containerId ?? null;
      const contextual = detectContextualTabHotspot(
        ev.clientX,
        ev.clientY,
        draggedPanel.id,
        peeledContainerId
      );
      setPointerPos({ x: ev.clientX, y: ev.clientY });

      if (contextual) {
        setContextualTabTarget(contextual);
        setHoveredPanelTarget(null);
        setActiveSeamZone(null);
        setVisualizerDropResolution(null);
        engineRef.current?.setActiveDropTarget?.(null);
        return;
      }

      setContextualTabTarget(null);
      const hovered = detectHoveredPanel(ev.clientX, ev.clientY, draggedPanel.id);
      const engineHit =
        engineRef.current?.hitTestDropTarget(
          ev.clientX,
          ev.clientY,
          computedZonesRef.current,
          collectFloatingRootRects(draggedPanel.id)
        ) ?? null;

      const vizRes = resolveActiveVisualizerTarget(
        ev.clientX,
        ev.clientY,
        computedZonesRef.current,
        hovered,
        engineHit
      );

      setHoveredPanelTarget(hovered);
      if (vizRes?.kind === 'zone' && vizRes.zone) {
        setActiveSeamZone(vizRes.zone);
        setVisualizerDropResolution(vizRes);
        engineRef.current?.setActiveDropTarget?.(vizRes.zone);
      } else if (vizRes?.kind === 'tab-stack') {
        setActiveSeamZone(null);
        setVisualizerDropResolution(vizRes);
        engineRef.current?.setActiveDropTarget?.(null);
      } else {
        setActiveSeamZone(engineHit);
        setVisualizerDropResolution(null);
        engineRef.current?.setActiveDropTarget?.(engineHit);
      }
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleGlobalWindowPointerUp);
    window.addEventListener('pointercancel', handleGlobalWindowPointerUp);
    return () => {
      rafCancelled = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleGlobalWindowPointerUp);
      window.removeEventListener('pointercancel', handleGlobalWindowPointerUp);
    };
  }, [
    draggedPanel,
    computeLiveSeamZones,
    collectFloatingRootRects,
    detectHoveredPanel,
    detectContextualTabHotspot,
    resolveActiveVisualizerTarget,
    eventBus,
    spatialTracker,
  ]);

  const handleWindowFocus = (id: string) => {
    const prev = panelsRef.current;
    const floatingList = prev.filter((p) => p.zone === 'floating');
    const target = floatingList.find((p) => p.id === id);
    if (!target) return;

    // Sort existing floating panels by current zIndex to preserve relative ordering
    const sortedFloating = [...floatingList].sort(
      (a, b) => (a.floatingPos?.zIndex || 600) - (b.floatingPos?.zIndex || 600)
    );

    // If target panel is already the top-most floating panel, no-op to eliminate React churn
    if (sortedFloating.length > 0 && sortedFloating[sortedFloating.length - 1].id === id) {
      return;
    }

    // Re-index from base 600 upwards, placing target panel at the very top (highest zIndex)
    const nonTargetFloating = sortedFloating.filter((p) => p.id !== id);
    let currentZ = 600;
    const zMap = new Map<string, number>();

    for (const p of nonTargetFloating) {
      zMap.set(p.id, currentZ++);
    }
    // Target panel receives the top-most zIndex in Tier 5 (600 - 699)
    zMap.set(id, currentZ);
    setMaxZIndex(currentZ);

    const nextPanels = prev.map((p) => {
      if (p.zone === 'floating' && p.floatingPos && zMap.has(p.id)) {
        return {
          ...p,
          floatingPos: {
            ...p.floatingPos,
            zIndex: zMap.get(p.id)!,
          },
        };
      }
      return p;
    });
    panelsRef.current = nextPanels;
    setPanels(nextPanels);
  };

  const handleFocusPanel = (id: string) => {
    setFocusedPanelId((prev) => (prev === id ? prev : id));
    handleWindowFocus(id);
  };

  const handleUpdateFloatingPos = (
    id: string,
    updates: { x: number; y: number; width?: number; height?: number }
  ) => {
    setPanels((prev) =>
      prev.map((p) => {
        if (p.id === id && p.floatingPos) {
          return {
            ...p,
            floatingPos: {
              ...p.floatingPos,
              x: updates.x,
              y: updates.y,
              width: updates.width !== undefined ? updates.width : p.floatingPos.width,
              height: updates.height !== undefined ? updates.height : p.floatingPos.height,
            },
          };
        }
        return p;
      })
    );
  };

  const handleClosePanel = (id: string) => {
    const act = panelsRef.current.find((p) => p.id === id);
    if (!act || isProtectedAppFramePanel(act)) return;

    let nextPanels = panelsRef.current.filter((p) => p.id !== id);
    if (engineRef.current) {
      const extracted = engineRef.current.extractPanel(id, panelsRef.current);
      nextPanels = (extracted.panels as Panel[]).filter((p) => p.id !== id);
      const nextGrids = engineRef.current.reset(
        nextPanels,
        extracted.containerLayouts
      ) as Readonly<Record<string, SeamGrid>>;
      seamGridsRef.current = nextGrids;
      setSeamGrids({ ...nextGrids });
    }
    panelsRef.current = nextPanels;
    setPanels(nextPanels);
    if (focusedPanelId === id) {
      setFocusedPanelId(null);
    }
    triggerLog(`Closed panel: "${act.title}"`, 'warn', 'PANEL_CLOSE', { panelId: id, title: act.title });
  };

  const handlePopoutPanel = async (id: string, width?: number, height?: number): Promise<boolean> => {
    const act = panelsRef.current.find((p) => p.id === id);
    if (!act || isProtectedAppFramePanel(act)) return false;

    const descendants: Panel[] = [];
    const queue: string[] = [act.id];
    const seenIds = new Set<string>([act.id]);
    while (queue.length > 0) {
      const parentId = queue.shift()!;
      for (const p of panelsRef.current) {
        if (p.parentId === parentId && !seenIds.has(p.id)) {
          seenIds.add(p.id);
          descendants.push(p);
          queue.push(p.id);
        }
      }
    }

    const storageKey = `awe_popout_panel_${act.id}`;
    // Store in memory map for 1-to-1 restoration
    poppedPanelsMapRef.current.set(act.id, act);

    // Persist rich state + descendants to localStorage so detached window can load full workspace
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(storageKey, JSON.stringify({ ...act, panel: act, children: descendants }));
      }
    } catch {}

    const url = new URL(window.location.href);
    url.searchParams.set('popout', 'true');
    url.searchParams.set('panelId', act.id);
    url.searchParams.set('panelType', act.type);
    url.searchParams.set('title', act.title);
    if (act.variant) url.searchParams.set('variant', act.variant);
    if (act.headerVariant) url.searchParams.set('headerVariant', act.headerVariant);
    url.searchParams.set('theme', theme);

    const w = width || (act.floatingPos ? act.floatingPos.width : 680);
    const h = height || (act.floatingPos ? act.floatingPos.height : 520);
    const label = `awe-popout-${sanitizeWindowLabel(act.id)}`;

    const bridge = globalPlatformRegistry.getHostBridge();
    let opened = false;

    if (bridge.openPopoutWindow) {
      try {
        opened = Boolean(
          await bridge.openPopoutWindow({
            panelId: act.id,
            label,
            title: act.title,
            url: url.toString(),
            width: w,
            height: h,
          })
        );
      } catch {
        opened = false;
      }
    } else {
      const win = window.open(
        url.toString(),
        label,
        `width=${w},height=${h},menubar=no,status=no,toolbar=no,location=no`
      );
      opened = Boolean(win);
    }

    if (!opened) {
      poppedPanelsMapRef.current.delete(act.id);
      try {
        window.localStorage?.removeItem(storageKey);
      } catch {}
      triggerLog(
        `Popout blocked or failed to open for "${act.title}". Panel preserved in workspace.`,
        'warn',
        'PANEL_POPOUT',
        { panelId: id, error: 'blocked' }
      );
      return false;
    }

    triggerLog(`Detached panel "${act.title}" into independent window.`, 'success', 'PANEL_POPOUT', {
      panelId: id,
      title: act.title,
    });

    if (focusedPanelId && seenIds.has(focusedPanelId)) {
      setFocusedPanelId(null);
    }
    let nextPanels = panelsRef.current.filter((p) => !seenIds.has(p.id));
    if (engineRef.current) {
      const extracted = engineRef.current.extractPanel(id, panelsRef.current);
      nextPanels = (extracted.panels as Panel[]).filter((p) => !seenIds.has(p.id));
      const nextGrids = engineRef.current.reset(
        nextPanels,
        extracted.containerLayouts
      ) as Readonly<Record<string, SeamGrid>>;
      seamGridsRef.current = nextGrids;
      setSeamGrids({ ...nextGrids });
    }
    panelsRef.current = nextPanels;
    setPanels(nextPanels);
    return true;
  };

  const handleToggleFullScreen = (id: string) => {
    const target = panelsRef.current.find((p) => p.id === id);
    if (isProtectedAppFramePanel(target)) return;
    const nextPanels = panelsRef.current.map((p) => {
      if (p.id === id) {
        return { ...p, isFullScreen: !p.isFullScreen };
      }
      return { ...p, isFullScreen: false };
    });
    panelsRef.current = nextPanels;
    setPanels(nextPanels);
  };

  const handleToggleCollapse = (id: string, opts?: { deep?: boolean }) => {
    const target = panelsRef.current.find((p) => p.id === id);
    if (!target || isProtectedAppFramePanel(target)) return;

    const isDocked = target.zone !== 'floating' && Boolean(target.parentId);
    const hasTabs = Boolean(target.state?.isTab || (target.state?.tabs && target.state.tabs.length > 1));
    const tabPos = target.state?.tabPosition as string | undefined;
    const handleLoc = target.state?.handleLocation as string | undefined;
    const isSideStrip =
      (hasTabs && (tabPos === 'left' || tabPos === 'right')) ||
      (target.variant === 'window' && (handleLoc === 'left' || handleLoc === 'right')) ||
      (target.variant === 'standard' && target.state?.orientation === 'row');

    const wantsDeep = opts?.deep === true;
    const isPromotingToDeep = Boolean(target.isCollapsed && wantsDeep && !target.state?.isDeepCollapsed);
    const nextCollapsed = isPromotingToDeep ? true : !target.isCollapsed;
    const hostGrid = isDocked && target.parentId ? seamGridsRef.current[target.parentId] : undefined;
    const axis = CollapseManager.resolveCollapseAxis(target, hostGrid);
    const railPx = wantsDeep ? 16 : 28;

    if (isDocked && engineRef.current?.setDockedPanelCollapsed) {
      if (isPromotingToDeep) {
        engineRef.current.setDockedPanelCollapsed(id, false, axis);
      }
      // Deep collapse ALWAYS folds a track to 16px rail; normal collapse folds matching strip axis (horizontal rows or side tabs/strips) to 28px
      const shouldFoldNormalTrack = axis === 'horizontal' || isSideStrip;
      if (wantsDeep || !nextCollapsed || shouldFoldNormalTrack) {
        const updatedGrids = engineRef.current.setDockedPanelCollapsed(id, nextCollapsed, axis, railPx);
        if (updatedGrids) {
          const snap = engineRef.current.captureContainerLayouts() as Readonly<Record<string, SeamGrid>>;
          seamGridsRef.current = snap;
          setSeamGrids({ ...snap });
        }
      }
    }

    setPanels((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const toggled = wantsDeep
          ? CollapseManager.toggle(p, 'line', { deep: true, railPx: 16, axis })
          : CollapseManager.toggle(p, hasTabs ? 'tab-strip' : 'header-only', { axis });
        triggerLog(
          `Panel "${p.title}" ${toggled.isCollapsed ? (wantsDeep ? 'deep-collapsed to rail' : 'collapsed') : 'restored'}.`,
          'info',
          'PANEL_COLLAPSE',
          { panelId: id, isCollapsed: toggled.isCollapsed, deep: wantsDeep }
        );
        return toggled;
      })
    );
  };

  const handleUpdatePanel = (id: string, updates: Partial<Panel>) => {
    const nextPanels = panelsRef.current.map((p) => {
      if (p.id === id) {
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
        // Invariant: Core and Group Window panels NEVER allow horizontal/row orientation by design.
        // They are strictly locked to vertical column flexbox layout pointing up.
        if (
          (merged.variant === 'core' || merged.variant === 'window') &&
          merged.state?.orientation &&
          merged.state.orientation !== 'col'
        ) {
          merged.state = { ...merged.state, orientation: 'col' };
        }
        return merged;
      }
      return p;
    });
    panelsRef.current = nextPanels;
    setPanels(nextPanels);
    if (engineRef.current) {
      const synced = engineRef.current.reset(nextPanels, seamGridsRef.current) as Readonly<Record<string, SeamGrid>>;
      seamGridsRef.current = synced;
      setSeamGrids({ ...synced });
    }
  };

  const handleCreatePanel = (config: Partial<Panel> & { title: string; type: string }): Panel => {
    const newId = config.id || `panel-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const nextZ = maxZIndex + 1;
    setMaxZIndex(nextZ);
    const finalVariant = config.variant || 'standard';
    const finalState = { ...config.state };
    if (
      (finalVariant === 'core' || finalVariant === 'window') &&
      finalState.orientation &&
      finalState.orientation !== 'col'
    ) {
      finalState.orientation = 'col';
    }
    const newPanel: Panel = {
      id: newId,
      zone: 'floating',
      floatingPos: { x: 180, y: 140, width: 350, height: 280, zIndex: nextZ },
      ...config,
      variant: finalVariant,
      state: finalState,
    };

    setPanels((prev) => {
      const isAppFrame = newPanel.variant === 'app-frame' || newPanel.type === 'app-frame';
      if (!isAppFrame && newPanel.zone !== 'floating' && !newPanel.parentId) {
        const appFrame = prev.find((p) => p.type === 'app-frame' || p.variant === 'app-frame');
        if (appFrame) {
          console.warn(
            `[AWE AppShell Invariant] Docked panel "${newPanel.title}" (type: "${newPanel.type}") was created in zone "${newPanel.zone}" without a parentId. In accordance with Single Source of Truth rules (Everything is a Panel), child panels cannot split with the root app-frame. Automatically forcing parentId to "${appFrame.id}". If this was unintentional, explicitly assign a parentId.`
          );
          newPanel.parentId = appFrame.id;
        }
      }
      return [...prev, newPanel];
    });
    triggerLog(`Created panel: "${config.title}"`, 'success', 'PANEL_CREATE', { panelId: newPanel.id, title: config.title, type: config.type });
    return newPanel;
  };

  const handleCreatePanels = (
    configs: Array<
      (Partial<Panel> & { title?: string; type: string }) & { useBlueprint?: boolean }
    >
  ): Panel[] => {
    if (configs.length === 0) return [];
    let currentZ = maxZIndexRef.current;
    const created: Panel[] = configs.map((config, idx) => {
      currentZ += 1;
      const base = config.useBlueprint
        ? (globalPanelRegistry.createPanelInstance(config.type, {
            ...config,
            zIndex: currentZ,
            offsetIndex: idx,
          }) as Panel)
        : ({
            id: config.id || `panel-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
            zone: 'floating',
            floatingPos: { x: 180 + idx * 24, y: 140 + idx * 24, width: 350, height: 280, zIndex: currentZ },
            title: config.title || config.type,
            ...config,
          } as Panel);

      const finalVariant = base.variant || 'standard';
      const finalState = base.state ? { ...base.state } : {};
      if (
        (finalVariant === 'core' || finalVariant === 'window') &&
        finalState.orientation &&
        finalState.orientation !== 'col'
      ) {
        finalState.orientation = 'col';
      }
      return {
        ...base,
        variant: finalVariant,
        state: Object.keys(finalState).length > 0 ? finalState : undefined,
      };
    });

    maxZIndexRef.current = currentZ;
    setMaxZIndex(currentZ);

    setPanels((prev) => {
      const appFrame = prev.find((p) => p.type === 'app-frame' || p.variant === 'app-frame');
      const normalized = created.map((np) => {
        const isAppFrame = np.variant === 'app-frame' || np.type === 'app-frame';
        if (!isAppFrame && np.zone !== 'floating' && !np.parentId && appFrame) {
          return { ...np, parentId: appFrame.id };
        }
        return np;
      });
      return [...prev, ...normalized];
    });

    triggerLog(`Created ${created.length} panel(s)`, 'success', 'PANEL_CREATE', {
      panelIds: created.map((p) => p.id),
    });
    return created;
  };

  const handleCreateCustomPanelOnFly = (title: string, defaultMarkdown?: string) => {
    return handleCreatePanel({
      title,
      type: 'custom',
      customContent: defaultMarkdown || `## Workspace sandbox notes - ${title}\n\nType notes here.`,
      floatingPos: { x: 150, y: 150, width: 350, height: 300, zIndex: maxZIndex + 1 },
    });
  };

  const handleCreateTemplatePanel = (
    title: string,
    variant: 'core' | 'standard' | 'window',
    type: string,
    headerVariant: 'default' | 'unified' | 'custom' = 'default',
    state?: any
  ) => {
    return handleCreatePanel({
      title,
      type,
      variant,
      headerVariant,
      state,
      floatingPos: { x: 200, y: 150, width: 350, height: 300, zIndex: maxZIndex + 1 },
    });
  };

  return {
    eventBus,
    spatialTracker,
    layoutEngine: engineRef.current ?? undefined,
    activeProfileId,
    containerLayouts: seamGrids as Readonly<Record<string, unknown>>,
    seamGrids,
    computedSeamZones,
    activeSeamZone,
    hoveredPanelTarget,
    contextualTabTarget,
    visualizerDropResolution,
    pointerPos,
    dropPolicy,
    handleResizeSeamTrack,
    handleSetDockedPanelSize,
    handleCommitSeamZone,
    handleCommitTabStack,
    handleSetAppFrameSubheaderVisible,
    handleSetDropPolicy,
    handleSetProfile,
    handlePromoteToGroupWindow,
    serializeWorkspaceDocument,
    restoreWorkspaceDocument,
    theme,
    setTheme,
    layouts,
    setLayouts,
    activeLayoutId,
    panels,
    setPanels,
    leftWidth,
    setLeftWidth,
    rightWidth,
    setRightWidth,
    bottomHeight,
    setBottomHeight,
    draggedPanel,
    setDraggedPanel,
    resizingZone,
    setResizingZone,
    onStartResizing,
    handleSelectLayout,
    handleSaveActiveLayout,
    handleDeleteActiveLayout,
    handleResetLayouts,
    handlePanelDragStart,
    handleArmDock,
    handleDropToZone,
    handleDockFloatingPanel,
    handleCancelDock,
    handleUndockPanel,
    handlePopoutPanel,
    handleToggleFullScreen,
    handleToggleCollapse,
    handleWindowFocus,
    handleFocusPanel,
    focusedPanelId,
    handleUpdateFloatingPos,
    handleClosePanel,
    handleUpdatePanel,
    handleCreatePanel,
    handleCreatePanels,
    handleCreateCustomPanelOnFly,
    handleCreateTemplatePanel,
  };
}
