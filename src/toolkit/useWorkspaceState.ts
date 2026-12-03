import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Panel, Layout, ZoneType } from './types';
import { EventBus } from './EventBus';
import { PanelDragEvent, getTouchSlop, isPrimaryPointer } from './touchSlop';
import {
  DockCancellationConfig,
  DockCancelReason,
  resolveCancellationTriggers,
  DockCancellationContext,
} from './DockCancellation';
import { TabManager, TabItem } from './TabManager';
import { WorkspacePersistenceAdapter, WorkspaceLayoutSnapshot } from './persistence';
import { getGlobalPopoutChannel, CrossWindowEvent } from './popoutChannel';
import { CollapseManager } from './CollapseManager';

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
}: WorkspaceStateOptions) {
  const LOCAL_STORAGE_LAYOUT_KEY = `${storagePrefix}_layouts`;
  const LOCAL_STORAGE_ACTIVE_KEY = `${storagePrefix}_active_layout`;
  const LOCAL_STORAGE_THEME_KEY = `${storagePrefix}_theme`;

  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [eventBus] = useState(() => new EventBus());
  const [layouts, setLayouts] = useState<Layout[]>(systemLayouts);
  const [activeLayoutId, setActiveLayoutId] = useState<string>(
    defaultActiveLayoutId || (systemLayouts[0] ? systemLayouts[0].id : '')
  );

  // Active panel lists
  const [panels, setPanels] = useState<Panel[]>(
    systemLayouts[0] ? systemLayouts[0].panels : []
  );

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
      setPanels(pns);
      setLeftWidth(match.leftWidth);
      setRightWidth(match.rightWidth);
      setBottomHeight(match.bottomHeight);
    }

    isInitializedRef.current = true;
    triggerLog('Workspace presets loaded.', 'success', 'INIT', { source: 'storage' });
  }, []);

  // Listen for Popout return IPC messages and window.opener events
  useEffect(() => {
    const popoutChannel = getGlobalPopoutChannel();

    const lastDetectedZoneRef = { current: null as ZoneType | null };
    const activeCrossDragMetaRef = { current: null as { panelId: string; panelType?: string; panelTitle?: string; state?: any } | null };

    const handleRestorePanel = (
      panelId: string,
      panelType?: string,
      panelTitle?: string,
      w?: number,
      h?: number,
      incomingState?: any,
      targetZone?: ZoneType,
      dropX?: number,
      dropY?: number
    ) => {
      const cached = poppedPanelsMapRef.current.get(panelId);
      let persisted: Panel | null = null;

      if (!cached && typeof window !== 'undefined' && window.localStorage) {
        try {
          const raw = window.localStorage.getItem(`awe_popout_panel_${panelId}`);
          if (raw) persisted = JSON.parse(raw);
        } catch {}
      }

      const target = cached || persisted;
      const nextZ = maxZIndex + 1;
      setMaxZIndex(nextZ);

      const effectiveZone = targetZone || (target?.zone && target.zone !== 'floating' ? target.zone : 'floating');

      setPanels((prev) => {
        if (prev.find((p) => p.id === panelId)) return prev;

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
            floatingPos: undefined,
            state: incomingState || basePanel.state,
          };
          return [...prev, dockedItem];
        }

        const restored: Panel = {
          ...basePanel,
          zone: 'floating',
          floatingPos: {
            x: dropX ?? (basePanel.floatingPos?.x ?? 180),
            y: dropY ?? (basePanel.floatingPos?.y ?? 140),
            width: w || basePanel.floatingPos?.width || 380,
            height: h || basePanel.floatingPos?.height || 300,
            zIndex: nextZ,
          },
          state: incomingState || basePanel.state,
        };
        return [...prev, restored];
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

    const unsubscribe = popoutChannel.subscribe((event: CrossWindowEvent) => {
      if (event.type === 'RETURN_PANEL') {
        handleRestorePanel(
          event.panelId,
          event.panelType,
          event.panelTitle,
          event.width,
          event.height,
          event.state,
          event.targetZone
        );
      } else if (event.type === 'CROSS_DOCK_DRAG_START') {
        activeCrossDragMetaRef.current = {
          panelId: event.panelId,
          panelType: event.panelType,
          panelTitle: event.panelTitle,
          state: event.state,
        };
      } else if (event.type === 'CROSS_DOCK_DRAG_MOVE') {
        if (typeof window === 'undefined') return;
        const hostScreenX = window.screenX ?? (window as any).screenLeft ?? 0;
        const hostScreenY = window.screenY ?? (window as any).screenTop ?? 0;
        const clientX = event.screenX - hostScreenX;
        const clientY = event.screenY - hostScreenY;

        const isInsideHost =
          clientX >= 0 &&
          clientX <= window.innerWidth &&
          clientY >= 0 &&
          clientY <= window.innerHeight;

        if (isInsideHost) {
          let zone: ZoneType = 'center';
          const xPct = clientX / Math.max(1, window.innerWidth);
          const yPct = clientY / Math.max(1, window.innerHeight);

          if (yPct < 0.18) zone = 'top';
          else if (xPct < 0.20) zone = 'left';
          else if (xPct > 0.80) zone = 'right';
          else if (yPct > 0.80) zone = 'bottom';
          else zone = 'center';

          lastDetectedZoneRef.current = zone;

          setDraggedPanel((prev) => prev || {
            id: event.panelId,
            type: activeCrossDragMetaRef.current?.panelType || 'panel',
            title: activeCrossDragMetaRef.current?.panelTitle || 'Independent Panel',
            zone: 'floating',
            variant: 'standard',
            state: activeCrossDragMetaRef.current?.state || {},
          });

          popoutChannel.publish({
            type: 'CROSS_DOCK_TARGET_HIGHLIGHT',
            panelId: event.panelId,
            zone,
          });
        } else {
          lastDetectedZoneRef.current = null;
          setDraggedPanel((prev) => (prev?.id === event.panelId ? null : prev));

          popoutChannel.publish({
            type: 'CROSS_DOCK_TARGET_HIGHLIGHT',
            panelId: event.panelId,
            zone: null,
          });
        }
      } else if (event.type === 'CROSS_DOCK_DRAG_END') {
        const targetZone = lastDetectedZoneRef.current;
        setDraggedPanel((prev) => (prev?.id === event.panelId ? null : prev));
        lastDetectedZoneRef.current = null;

        if (event.drop) {
          const hostScreenX = window.screenX ?? (window as any).screenLeft ?? 0;
          const hostScreenY = window.screenY ?? (window as any).screenTop ?? 0;
          const clientX = event.screenX - hostScreenX;
          const clientY = event.screenY - hostScreenY;

          handleRestorePanel(
            event.panelId,
            activeCrossDragMetaRef.current?.panelType,
            activeCrossDragMetaRef.current?.panelTitle,
            380,
            300,
            activeCrossDragMetaRef.current?.state,
            targetZone || undefined,
            Math.max(20, Math.min(clientX - 100, window.innerWidth - 320)),
            Math.max(20, Math.min(clientY - 30, window.innerHeight - 250))
          );
        }

        activeCrossDragMetaRef.current = null;
      }
    });

    const handleWindowMessage = (e: MessageEvent) => {
      if (e.data?.type === 'RETURN_PANEL') {
        handleRestorePanel(
          e.data.panelId,
          e.data.panelType,
          e.data.panelTitle,
          e.data.width,
          e.data.height,
          e.data.state,
          e.data.targetZone
        );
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
      setPanels(match.panels);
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
      setPanels(fallback.panels);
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
      setActiveLayoutId(target.id);
      setPanels(target.panels.map(clonePanelSafe));
      setLeftWidth(target.leftWidth);
      setRightWidth(target.rightWidth);
      setBottomHeight(target.bottomHeight);
      setFocusedPanelId(null);
      setDraggedPanel(null);
      setResizingZone(null);
    }
    triggerLog('Layout restored to factory defaults (in-memory, no reload required).', 'success', 'LAYOUT_RESET', { layoutId: target?.id });
  }, [systemLayouts, defaultActiveLayoutId, LOCAL_STORAGE_LAYOUT_KEY, LOCAL_STORAGE_ACTIVE_KEY, persistenceAdapter]);

  // Pre-drag pristine snapshot and active cancellation trigger teardown handles
  const originSnapshotRef = useRef<Panel | null>(null);
  const activeTriggersCleanupRef = useRef<(() => void) | null>(null);
  const draggedPanelRef = useRef<Panel | null>(null);
  draggedPanelRef.current = draggedPanel;
  const armTimestampRef = useRef<number>(0);

  // Cleanly abort active dock-drag and restore panel to starting geometry
  const handleCancelDock = useCallback(
    (reason: DockCancelReason = 'user-cancelled') => {
      if (activeTriggersCleanupRef.current) {
        activeTriggersCleanupRef.current();
        activeTriggersCleanupRef.current = null;
      }

      const snapshot = originSnapshotRef.current;
      originSnapshotRef.current = null;
      setDraggedPanel(null);

      if (snapshot) {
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
    };
  }, []);

  // Auto-disarm any active armed panel when Touch Mode is disabled
  useEffect(() => {
    const handleTouchModeDisabled = () => {
      if (draggedPanelRef.current) {
        handleCancelDock('touch-mode-disabled');
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('awe:touch-mode-disabled', handleTouchModeDisabled);
      return () => {
        window.removeEventListener('awe:touch-mode-disabled', handleTouchModeDisabled);
      };
    }
  }, [handleCancelDock]);

  // Drag and drop Coordinations with Android Touch Slop recognition and First-Class Cancellation
  const handlePanelDragStart = (e: PanelDragEvent, panel: Panel) => {
    if (!isPrimaryPointer(e)) return;
    if ('button' in e && (e as any).button === 2) return; // ignore right clicks
    const startImmediate = Boolean((e as any).startImmediate || (e as any).isArmed);
    const startX = e.clientX;
    const startY = e.clientY;
    const slop = getTouchSlop(e);

    const initDrag = () => {
      originSnapshotRef.current = clonePanelSafe(panel);
      setDraggedPanel(panel);
      eventBus.publish({ type: 'DOCK_DRAG_START', payload: { panelId: panel.id } });

      // Tear down any previous cancellation listeners
      if (activeTriggersCleanupRef.current) {
        activeTriggersCleanupRef.current();
        activeTriggersCleanupRef.current = null;
      }

      // Initialize cancellation triggers (core defaults + custom developer triggers)
      const triggers = resolveCancellationTriggers(dockCancellationConfig);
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
    };

    if (startImmediate) {
      initDrag();
      return;
    }

    const onMove = (moveEv: PointerEvent | MouseEvent) => {
      const distance = Math.hypot(moveEv.clientX - startX, moveEv.clientY - startY);
      if (distance >= slop) {
        moveEv.preventDefault?.();
        initDrag();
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
    const x = clientX || Math.max(100, Math.min(500, Math.random() * 300 + 100));
    const y = clientY || Math.max(80, Math.min(300, Math.random() * 200 + 80));
    const w = width || 320;
    const h = height || 250;

    const nextZ = maxZIndex + 1;
    setMaxZIndex(nextZ);

    setPanels((prev) =>
      prev.map((p) => {
        if (p.id === id) {
          // If auto-stack with 1 tab remaining, resolve back to regular panel when floating
          const resolved = TabManager.resolveSingleTabStackIfFloating(p);
          return {
            ...resolved,
            headerVariant: resolved.headerVariant || p.headerVariant || 'default',
            zone: 'floating',
            parentId: undefined,
            floatingPos: {
              x,
              y,
              width: w,
              height: h,
              zIndex: nextZ,
            },
          };
        }
        return p;
      })
    );

    const p = panels.find((pan) => pan.id === id);
    if (p) {
      triggerLog(`Panel "${p.title}" undocked to floating.`, 'info', 'PANEL_UNDOCK', { panelId: id });
    }
  };

  const handleGlobalWindowPointerUp = (e: PointerEvent | MouseEvent) => {
    if (draggedPanel) {
      // If armed mode was just initiated within 150ms, ignore this pointer release (belongs to the tap that armed it)
      if (Date.now() - armTimestampRef.current < 150) {
        return;
      }

      // Unconditionally tear down any active cancellation trigger listeners so they never leak into subsequent clicks
      if (activeTriggersCleanupRef.current) {
        activeTriggersCleanupRef.current();
        activeTriggersCleanupRef.current = null;
      }

      // Find drop zone beneath the cursor using elementsFromPoint
      const els = typeof document.elementsFromPoint === 'function'
        ? (document.elementsFromPoint(e.clientX, e.clientY) as HTMLElement[])
        : [document.elementFromPoint(e.clientX, e.clientY)].filter(Boolean) as HTMLElement[];

      const dropZoneEl = els.find((el) => el.classList.contains('spatial-drop-zone')) as HTMLElement | undefined;
      const peeledMeta = draggedPanel.state?.peeledFrom as { containerId: string; tabId: string } | undefined;
      const peeledContainerId = peeledMeta?.containerId;

      // 1. Check if dropped back on self or originating parent container -> Cancel dock cleanly
      const originSelector = `[data-panel-id="${draggedPanel.id}"], [data-panel-body="${draggedPanel.id}"]${
        peeledContainerId ? `, [data-panel-id="${peeledContainerId}"], [data-panel-body="${peeledContainerId}"]` : ''
      }`;
      const isSelfDrop = Boolean(els.find((el) => el.closest?.(originSelector)));
      if (isSelfDrop) {
        handleCancelDock('self-drop');
        return;
      }

      if (dropZoneEl) {
        const parentId = dropZoneEl.dataset.zoneId;
        const targetZone = (dropZoneEl.dataset.zonePos as ZoneType) || (dropZoneEl.dataset.zone as ZoneType) || 'center';

        // Check if dropped onto own zone
        if (parentId === draggedPanel.id || (peeledContainerId && parentId === peeledContainerId)) {
          handleCancelDock('self-drop');
          return;
        }

        // Peripheral overlay zone (e.g. from DropZoneOverlay) without specific parentId
        if (!parentId) {
          handleDropToZone(targetZone);
          return;
        }

        originSnapshotRef.current = null;

        setPanels((prev) => {
          let nextPanels = [...prev];

          // 1. If peeled from a stack container, finalize that container
          if (peeledMeta) {
            nextPanels = nextPanels.map((p) => {
              if (p.id === peeledMeta.containerId) {
                return TabManager.finalizePeeledStack(p, peeledMeta.tabId);
              }
              return p;
            });
          }

          // 2. If targetZone is 'center', stack into parent panel (provided target is not an app-frame root shell)
          if (targetZone === 'center' && parentId) {
            const targetIdx = nextPanels.findIndex((p) => p.id === parentId);
            if (targetIdx >= 0 && nextPanels[targetIdx].type !== 'app-frame') {
              const target = nextPanels[targetIdx];
              const existingTabs = TabManager.getTabs(target);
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
                id: draggedPanel.id,
                title: draggedPanel.title,
                type: draggedPanel.type,
                variant: draggedPanel.variant,
                headerVariant: draggedPanel.headerVariant,
                closable: true,
                state: {
                  ...draggedPanel.state,
                  peeledFrom: undefined,
                  originalVariant: draggedPanel.variant,
                  headerVariant: draggedPanel.headerVariant,
                },
              };

              // Support exact tab insertion index from data-tab-index attribute
              const rawTabIndex = dropZoneEl?.dataset.tabIndex;
              const insertionIndex = rawTabIndex !== undefined ? parseInt(rawTabIndex, 10) : undefined;
              const validInsertionIndex = insertionIndex !== undefined && !isNaN(insertionIndex) ? insertionIndex : undefined;

              let combinedTabs: TabItem[];
              if (existingTabs.length > 0) {
                const base = existingTabs.filter((t) => t.id !== draggedPanel.id);
                if (validInsertionIndex !== undefined && validInsertionIndex >= 0 && validInsertionIndex <= base.length) {
                  combinedTabs = [...base.slice(0, validInsertionIndex), draggedTab, ...base.slice(validInsertionIndex)];
                } else {
                  combinedTabs = [...base, draggedTab];
                }
              } else {
                combinedTabs = [targetTab, draggedTab];
              }

              nextPanels[targetIdx] = {
                ...target,
                state: {
                  ...target.state,
                  isTab: true,
                  isAutoStack: true,
                  stackSource: target.state?.stackSource === 'manual' ? 'manual' : 'auto',
                  tabs: combinedTabs,
                  activeTabId: draggedPanel.id,
                },
              };

              // Filter out draggedPanel if it existed as a top-level panel
              return nextPanels.filter((p) => p.id !== draggedPanel.id || p.id === parentId);
            }
          }

          // 3. Inward directional split
          const others = nextPanels.filter((p) => p.id !== draggedPanel.id);
          const updatedDragged: Panel = {
            ...draggedPanel,
            zone: targetZone,
            parentId: parentId,
            floatingPos: undefined,
            state: {
              ...draggedPanel.state,
              peeledFrom: undefined,
              orientation:
                draggedPanel.variant === 'core' || draggedPanel.variant === 'window'
                  ? 'col'
                  : draggedPanel.state?.lockOrientation
                  ? draggedPanel.state?.orientation || 'row'
                  : ['top', 'bottom'].includes(targetZone)
                  ? 'col'
                  : draggedPanel.state?.orientation || 'col',
            },
          };

          if (targetZone === 'left' || targetZone === 'top') {
            return [updatedDragged, ...others];
          } else {
            return [...others, updatedDragged];
          }
        });

        triggerLog(
          `Panel "${draggedPanel.title}" ${
            targetZone === 'center' ? 'stacked with' : 'docked inside'
          } panel (ID: ${parentId}) at ${targetZone.toUpperCase()}.`,
          'success',
          'PANEL_DOCK',
          { panelId: draggedPanel.id, targetZone, parentId }
        );
        setDraggedPanel(null);
        return;
      }

      // If panel originated from a docked position and was NOT dropped onto a valid spatial drop zone,
      // cancel dock cleanly and restore to origin (prevents accidental undock on click or miss-drop).
      const wasDocked = originSnapshotRef.current && originSnapshotRef.current.zone !== 'floating';
      if (wasDocked) {
        handleCancelDock('empty-space-release');
        return;
      }

      // If panel was already floating, update its floating coordinates
      originSnapshotRef.current = null;
      const x = Math.max(40, e.clientX - 100);
      const y = Math.max(50, e.clientY - 12);
      const nextZ = maxZIndex + 1;
      setMaxZIndex(nextZ);

      setPanels((prev) => {
        let nextPanels = [...prev];

        // If peeled from a stack, finalize that container
        if (peeledMeta) {
          nextPanels = nextPanels.map((p) => {
            if (p.id === peeledMeta.containerId) {
              return TabManager.finalizePeeledStack(p, peeledMeta.tabId);
            }
            return p;
          });
        }

        const existingIdx = nextPanels.findIndex((p) => p.id === draggedPanel.id);
        const floatingItem: Panel = {
          ...draggedPanel,
          headerVariant: draggedPanel.headerVariant || 'default',
          zone: 'floating',
          parentId: undefined,
          floatingPos: {
            x,
            y,
            width: draggedPanel.floatingPos?.width || 320,
            height: draggedPanel.floatingPos?.height || 250,
            zIndex: nextZ,
          },
          state: {
            ...draggedPanel.state,
            peeledFrom: undefined,
          },
        };

        if (existingIdx >= 0) {
          nextPanels[existingIdx] = floatingItem;
        } else {
          nextPanels.push(floatingItem);
        }

        return nextPanels;
      });

      triggerLog(`Floating panel "${draggedPanel.title}" moved to (${x}, ${y}).`, 'info', 'RESIZE', { panelId: draggedPanel.id, x, y });
      setDraggedPanel(null);
    }
  };

  useEffect(() => {
    if (draggedPanel) {
      window.addEventListener('pointerup', handleGlobalWindowPointerUp);
      window.addEventListener('pointercancel', handleGlobalWindowPointerUp);
    }
    return () => {
      window.removeEventListener('pointerup', handleGlobalWindowPointerUp);
      window.removeEventListener('pointercancel', handleGlobalWindowPointerUp);
    };
  }, [draggedPanel, maxZIndex]);

  const handleWindowFocus = (id: string) => {
    setPanels((prev) => {
      const floatingList = prev.filter((p) => p.zone === 'floating');
      const target = floatingList.find((p) => p.id === id);
      if (!target) return prev;

      // Sort existing floating panels by current zIndex to preserve relative ordering
      const sortedFloating = [...floatingList].sort(
        (a, b) => (a.floatingPos?.zIndex || 600) - (b.floatingPos?.zIndex || 600)
      );

      // If target panel is already the top-most floating panel, no-op to eliminate React churn
      if (sortedFloating.length > 0 && sortedFloating[sortedFloating.length - 1].id === id) {
        return prev;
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

      return prev.map((p) => {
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
    });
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
    const act = panels.find((p) => p.id === id);
    if (act) {
      setPanels((prev) => prev.filter((p) => p.id !== id));
      if (focusedPanelId === id) {
        setFocusedPanelId(null);
      }
      triggerLog(`Closed panel: "${act.title}"`, 'warn', 'PANEL_CLOSE', { panelId: id, title: act.title });
    }
  };

  const handlePopoutPanel = (id: string, width?: number, height?: number) => {
    const act = panels.find((p) => p.id === id);
    if (act) {
      // Store in memory map for 1-to-1 restoration
      poppedPanelsMapRef.current.set(act.id, act);

      // Persist rich state to localStorage so detached window can load full tabs/state
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(`awe_popout_panel_${act.id}`, JSON.stringify(act));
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

      const win = window.open(
        url.toString(),
        `awe-popout-${act.id}`,
        `width=${w},height=${h},menubar=no,status=no,toolbar=no,location=no`
      );

      if (!win) {
        triggerLog(`Popout popup blocked by browser settings! Please enable popups.`, 'warn', 'PANEL_POPOUT', { panelId: id, error: 'blocked' });
      } else {
        triggerLog(`Detached panel "${act.title}" into independent window.`, 'success', 'PANEL_POPOUT', { panelId: id, title: act.title });
      }

      if (focusedPanelId === id) {
        setFocusedPanelId(null);
      }
      setPanels((prev) => prev.filter((p) => p.id !== id));
    }
  };

  const handleToggleFullScreen = (id: string) => {
    setPanels((prev) =>
      prev.map((p) => {
        if (p.id === id) {
          return { ...p, isFullScreen: !p.isFullScreen };
        }
        return { ...p, isFullScreen: false };
      })
    );
  };

  const handleToggleCollapse = (id: string) => {
    setPanels((prev) =>
      prev.map((p) => {
        if (p.id === id) {
          const toggled = CollapseManager.toggle(p, (p.collapseMode as any) || 'icon-only');
          triggerLog(
            `Panel "${p.title}" ${toggled.isCollapsed ? 'collapsed (folded)' : 'restored (unfolded)'}.`,
            'info',
            'PANEL_COLLAPSE',
            { panelId: id, isCollapsed: toggled.isCollapsed }
          );
          return toggled;
        }
        return p;
      })
    );
  };

  const handleUpdatePanel = (id: string, updates: Partial<Panel>) => {
    setPanels((prev) =>
      prev.map((p) => {
        if (p.id === id) {
          const merged: Panel = { ...p, ...updates };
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
      })
    );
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
    handleCreateCustomPanelOnFly,
    handleCreateTemplatePanel,
  };
}
