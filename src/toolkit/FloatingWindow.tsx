import React, { useRef, useState, useMemo, useEffect } from "react";
import { Panel } from "./types";
import {
  Maximize2,
  Minimize2,
  X,
  Anchor,
  CornerRightDown,
  ExternalLink,
  Maximize,
} from "lucide-react";
import { useWorkspace, PanelContext } from "./WorkspaceContext";
import { globalPanelRegistry } from "./PanelRegistry";
import { PanelHeaderComponent, UpperHeader } from "./PanelHeaders";
import { PanelBody } from "./PanelBody";
import { PanelNestedContainer } from "./PanelNestedContainer";
import PanelWrapper from "./PanelWrapper";
import { TabManager, reorderTabArray } from "./TabManager";
import { CornerDotResizeHandle } from "./CornerDotResizeHandle";
import {
  PanelDragEvent,
  getTouchSlop,
  hasExceededTouchSlop,
  getPointerType,
  isPrimaryPointer,
} from "./touchSlop";

interface FloatingWindowProps {
  key?: string;
  panel: Panel;
  onClose: (id: string) => void;
  onUpdatePosition: (
    id: string,
    updates: { x: number; y: number; width?: number; height?: number },
  ) => void;
  onDock: (id: string, zone: "left" | "right" | "bottom" | "center") => void;
  onToggleFullScreen?: (id: string) => void;
  onToggleCollapse?: (id: string) => void;
  onPopout?: (id: string, width?: number, height?: number) => void;
  onDragStart?: (e: PanelDragEvent, panel: Panel) => void;
  onArmDock?: (panel: Panel | null) => void;
}

export default function FloatingWindow({
  panel,
  onClose,
  onUpdatePosition,
  onDock,
  onToggleFullScreen,
  onToggleCollapse,
  onPopout,
  onDragStart: externalDragStart,
  onArmDock,
}: FloatingWindowProps) {
  const windowRef = useRef<HTMLDivElement>(null);
  const { eventBus, spatialTracker, viewLifetimeManager, focusPanel, focusedPanelId, draggedPanel, actions, zoningMode, panels, layoutEngine } =
    useWorkspace();
  const isSeamCluster = Boolean(panel.state?.isSeamCluster);
  const isFocused = focusedPanelId === panel.id;
  const isArmed = Boolean(draggedPanel && draggedPanel.id === panel.id);
  const draggedPanelRef = useRef(draggedPanel);
  draggedPanelRef.current = draggedPanel;

  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState<string | false>(false);

  // Gesture Safety by Construction: Track whether an imperative gesture is active.
  // When true, render reads coordinates from the live DOM element instead of from
  // panel.floatingPos props, preventing async state mutations from clobbering
  // in-progress drag/resize transforms.
  const gestureActiveRef = useRef(false);

  const dragRef = useRef({
    isDragging: false,
    dragStartX: 0,
    dragStartY: 0,
    initialX: 0,
    initialY: 0,
    isResizing: false as string | false,
    resizeStartX: 0,
    resizeStartY: 0,
    initialW: 0,
    initialH: 0,
    initialWinX: 0,
    initialWinY: 0,
    pointerId: -1,
    pointerType: 'mouse' as 'mouse' | 'touch' | 'pen',
    isSlopExceeded: false,
    slopThreshold: 8,
  });

  const pos = panel.floatingPos || {
    x: 100,
    y: 100,
    width: 300,
    height: 260,
    zIndex: 10,
  };
  const isCollapsed = panel.isCollapsed || false;

  useEffect(() => {
    if (windowRef.current) {
      spatialTracker.registerPanel(
        panel.id,
        windowRef.current,
        true,
        panel.zone,
        panel.parentId,
      );
    }
    return () => {
      spatialTracker.unregisterPanel(panel.id);
    };
  }, [panel.id, panel.zone, panel.parentId, spatialTracker]);

  useEffect(() => {
    // Keep spatial tracker in sync when floating coords change
    spatialTracker.syncPanelPosition(panel.id);
  }, [
    pos.x,
    pos.y,
    pos.width,
    pos.height,
    isCollapsed,
    panel.collapseMode,
    panel.collapsedSize,
    spatialTracker,
    panel.id,
  ]);

  useEffect(() => {
    // When spatial dock drag starts for this panel, immediately kill floating move listeners
    const unsub = eventBus.subscribe('DOCK_DRAG_START', (payload: any) => {
      if (payload?.panelId === panel.id) {
        removeGlobalListeners();
        setIsDragging(false);
        gestureActiveRef.current = false;
        dragRef.current = {
          ...dragRef.current,
          isDragging: false,
          dragStartX: 0,
          dragStartY: 0,
          isSlopExceeded: false,
        };
      }
    });
    return () => {
      unsub?.();
    };
  }, [eventBus, panel.id]);

  // Custom hitboxes config from panel definition or defaults
  const resizeEdges = panel.state?.resizeEdges || [
    "top",
    "bottom",
    "left",
    "right",
    "top-left",
    "top-right",
    "bottom-left",
    "bottom-right",
  ];
  const resizeIndicatorObj = panel.state?.resizeIndicator;

  const handleGlobalPointerMove = (e: PointerEvent | MouseEvent) => {
    const s = dragRef.current;
    if ('pointerId' in e && s.pointerId !== -1 && (e as PointerEvent).pointerId !== s.pointerId) {
      return;
    }

    if (s.dragStartX !== 0 || s.dragStartY !== 0) {
      // If this panel is actively in spatial dock-drag targeting drop zones,
      // do not concurrently reposition the floating window DOM coordinates underneath.
      if (draggedPanelRef.current && draggedPanelRef.current.id === panel.id) {
        return;
      }

      const dx = e.clientX - s.dragStartX;
      const dy = e.clientY - s.dragStartY;

      // Android Touch Slop: Do not initiate window drag until micro-wobble exceeds threshold
      if (!s.isSlopExceeded) {
        if (!hasExceededTouchSlop(dx, dy, s.slopThreshold)) {
          return;
        }
        s.isSlopExceeded = true;
        s.isDragging = true;
        gestureActiveRef.current = true;
        setIsDragging(true);
      }

      if (s.isDragging) {
        const newX = Math.max(
          0,
          Math.min(window.innerWidth - 100, s.initialX + dx),
        );
        const newY = Math.max(
          40,
          Math.min(window.innerHeight - 100, s.initialY + dy),
        );

        if (windowRef.current) {
          windowRef.current.style.left = `${newX}px`;
          windowRef.current.style.top = `${newY}px`;
          spatialTracker.syncPanelPosition(panel.id);
          viewLifetimeManager?.syncAllRects();
        }
      }
    }

    if (s.resizeStartX !== 0 || s.resizeStartY !== 0) {
      const dx = e.clientX - s.resizeStartX;
      const dy = e.clientY - s.resizeStartY;

      // Android Touch Slop for resizing: ignore minor wobble on edge press
      if (!s.isSlopExceeded) {
        if (!hasExceededTouchSlop(dx, dy, s.slopThreshold)) {
          return;
        }
        s.isSlopExceeded = true;
        gestureActiveRef.current = true;
        viewLifetimeManager?.beginInteraction(`floating-resize-${panel.id}`);
        const dir = s.isResizing;
        if (dir) {
          setIsResizing(dir);
        }
      }

      if (s.isResizing) {
        let newW = s.initialW;
        let newH = s.initialH;
        let newX = s.initialWinX;
        let newY = s.initialWinY;

        const isCircle = Boolean(panel.state?.shape === 'circle' || panel.state?.isCircle);
        const minW = panel.state?.minWidth ?? (isCircle ? 140 : panel.variant === 'core' ? 240 : 46);
        const minH = panel.state?.minHeight ?? (isCircle ? 140 : panel.variant === 'core' ? 120 : 46);

        if (isCircle) {
          // Lock 1:1 aspect ratio during circular resize
          if (s.isResizing.includes("right") || s.isResizing.includes("bottom")) {
            const delta = Math.max(s.isResizing.includes("right") ? dx : 0, s.isResizing.includes("bottom") ? dy : 0);
            newW = Math.max(140, Math.min(600, s.initialW + delta));
            newH = newW;
          } else if (s.isResizing.includes("left") || s.isResizing.includes("top")) {
            const delta = Math.max(s.isResizing.includes("left") ? -dx : 0, s.isResizing.includes("top") ? -dy : 0);
            newW = Math.max(140, Math.min(600, s.initialW + delta));
            newH = newW;
            newX = s.initialWinX + (s.initialW - newW);
            newY = s.initialWinY + (s.initialH - newH);
          }
        } else {
          if (s.isResizing.includes("right"))
            newW = Math.max(minW, Math.min(1600, s.initialW + dx));
          if (s.isResizing.includes("bottom"))
            newH = Math.max(minH, Math.min(1200, s.initialH + dy));
          if (s.isResizing.includes("left")) {
            newW = Math.max(minW, Math.min(1600, s.initialW - dx));
            newX = s.initialWinX + (s.initialW - newW);
          }
          if (s.isResizing.includes("top")) {
            newH = Math.max(minH, Math.min(1200, s.initialH - dy));
            newY = s.initialWinY + (s.initialH - newH);
          }
        }

        if (windowRef.current) {
          windowRef.current.style.left = `${newX}px`;
          windowRef.current.style.top = `${newY}px`;
          windowRef.current.style.width = `${newW}px`;
          windowRef.current.style.height = `${newH}px`;
          spatialTracker.syncPanelPosition(panel.id);
          viewLifetimeManager?.syncAllRects();
        }
      }
    }
  };

  const removeGlobalListeners = () => {
    window.removeEventListener("pointermove", handleGlobalPointerMove);
    window.removeEventListener("pointerup", handleGlobalPointerUp);
    window.removeEventListener("pointercancel", handleGlobalPointerUp);
  };

  const handleGlobalPointerUp = () => {
    const s = dragRef.current;
    removeGlobalListeners();
    gestureActiveRef.current = false;

    if (s.isDragging && s.isSlopExceeded) {
      setIsDragging(false);
      s.isDragging = false;

      // Final commit to Layout Engine only if not actively being dock-dragged
      if (windowRef.current && !(draggedPanelRef.current && draggedPanelRef.current.id === panel.id)) {
        const newX = parseFloat(windowRef.current.style.left) || pos.x;
        const newY = parseFloat(windowRef.current.style.top) || pos.y;
        onUpdatePosition(panel.id, {
          x: newX,
          y: newY,
          width: pos.width,
          height: pos.height,
        });
        spatialTracker.syncPanelPosition(panel.id);
      }
    }

    if (s.isResizing && s.isSlopExceeded) {
      setIsResizing(false);
      s.isResizing = false;

      // Final commit to Layout Engine
      if (windowRef.current) {
        const newX = parseFloat(windowRef.current.style.left) || pos.x;
        const newY = parseFloat(windowRef.current.style.top) || pos.y;
        const newW = parseFloat(windowRef.current.style.width) || pos.width;
        const newH = parseFloat(windowRef.current.style.height) || pos.height;
        onUpdatePosition(panel.id, {
          x: newX,
          y: newY,
          width: newW,
          height: newH,
        });
        spatialTracker.syncPanelPosition(panel.id);
      }
      viewLifetimeManager?.endInteraction(`floating-resize-${panel.id}`);
    }

    // Reset drag tracker state
    dragRef.current = {
      isDragging: false,
      dragStartX: 0,
      dragStartY: 0,
      initialX: 0,
      initialY: 0,
      isResizing: false,
      resizeStartX: 0,
      resizeStartY: 0,
      initialW: 0,
      initialH: 0,
      initialWinX: 0,
      initialWinY: 0,
      pointerId: -1,
      pointerType: 'mouse',
      isSlopExceeded: false,
      slopThreshold: 8,
    };
  };

  useEffect(() => {
    return () => {
      removeGlobalListeners();
      viewLifetimeManager?.endInteraction(`floating-resize-${panel.id}`);
    };
  }, []);

  const startDrag = (e: PanelDragEvent) => {
    if (!isPrimaryPointer(e)) return;
    if ((e.target as HTMLElement).closest(".window-control-btn")) return;
    const isTouchFallback = Boolean((e as any).isTouchMoveFallback || (e as any).allowGripMove);
    if (!isTouchFallback && (e.target as HTMLElement).closest('[data-dock-handle="true"]')) return;
    if (draggedPanelRef.current && draggedPanelRef.current.id === panel.id) return;

    focusPanel(panel.id);
    const pType = getPointerType(e);
    const slop = getTouchSlop(e);
    const pId = 'pointerId' in e ? e.pointerId : -1;

    // Mouse pointers and handover fallbacks start moving immediately without 2nd-pass latency
    const startImmediate = pType === 'mouse' || isTouchFallback;

    dragRef.current = {
      ...dragRef.current,
      isDragging: startImmediate,
      dragStartX: e.clientX,
      dragStartY: e.clientY,
      initialX: pos.x,
      initialY: pos.y,
      pointerId: pId,
      pointerType: pType,
      isSlopExceeded: startImmediate,
      slopThreshold: slop,
    };

    if (startImmediate) {
      gestureActiveRef.current = true;
      setIsDragging(true);
    }

    window.addEventListener("pointermove", handleGlobalPointerMove);
    window.addEventListener("pointerup", handleGlobalPointerUp);
    window.addEventListener("pointercancel", handleGlobalPointerUp);
  };

  const handleResizeStart = (e: PanelDragEvent, direction: string) => {
    if (!isPrimaryPointer(e)) return;
    e.stopPropagation();
    focusPanel(panel.id);

    const pType = getPointerType(e);
    const slop = getTouchSlop(e);
    const pId = 'pointerId' in e ? e.pointerId : -1;
    const startImmediate = pType === 'mouse';

    dragRef.current = {
      ...dragRef.current,
      isResizing: direction,
      resizeStartX: e.clientX,
      resizeStartY: e.clientY,
      initialW: pos.width || 300,
      initialH: pos.height || 260,
      initialWinX: pos.x,
      initialWinY: pos.y,
      pointerId: pId,
      pointerType: pType,
      isSlopExceeded: startImmediate,
      slopThreshold: slop,
    };

    if (startImmediate) {
      gestureActiveRef.current = true;
      setIsResizing(direction);
      viewLifetimeManager?.beginInteraction(`floating-resize-${panel.id}`);
    }

    window.addEventListener("pointermove", handleGlobalPointerMove);
    window.addEventListener("pointerup", handleGlobalPointerUp);
    window.addEventListener("pointercancel", handleGlobalPointerUp);
  };

  const toggleCollapse = () => {
    if (onToggleCollapse) {
      onToggleCollapse(panel.id);
    }
  };

  const updateWindowSize = (w?: number, h?: number) => {
    onUpdatePosition(panel.id, { x: pos.x, y: pos.y, width: w, height: h });
  };

  const panelContextValue = useMemo(
    () => ({
      panelId: panel.id,
      panelType: panel.type,
      panel,
      orientation: (
        panel.variant === "core" || panel.variant === "window"
          ? "vertical"
          : (panel.state?.orientation === 'row' || panel.state?.orientation === 'horizontal')
            ? 'horizontal'
            : (panel.state?.orientation === 'col' || panel.state?.orientation === 'vertical')
              ? 'vertical'
              : ((pos.width || 0) >= (pos.height || 0) ? 'horizontal' : 'vertical')
      ) as 'vertical' | 'horizontal',
      publish: (type: string, payload?: any) => {
        eventBus.publish({ type, payload, sourcePanelId: panel.id });
      },
      subscribe: (type: string, handler: (payload: any) => void) => {
        return eventBus.subscribe(type, (e) => handler(e.payload));
      },
      isFocused,
      isCollapsed: panel.isCollapsed,
      focus: () => focusPanel(panel.id),
      toggleCollapse: () => onToggleCollapse && onToggleCollapse(panel.id),
      updateWindowSize,
      onMoveDragStart: startDrag,
    }),
    [
      panel,
      eventBus,
      pos.x,
      pos.y,
      pos.width,
      pos.height,
      isFocused,
      focusPanel,
      onToggleCollapse,
      onUpdatePosition,
    ],
  );

  const Component = panel.component || globalPanelRegistry.get(panel.type);

  const category = globalPanelRegistry.getCategory(panel.type);
  const childPanels = panels.filter((p) => !p.floatingPos && p.parentId === panel.id);

  const isGroupingCategory = useMemo(() => {
    // Window panel role is an explicit grouping container across all modes
    if (category === 'window' || panel.variant === 'window') return true;
    
    // Core panels natively allow inward docking by design!
    if (category === 'core' || panel.variant === 'core') return true;

    // Selectively activate grouping capabilities for Standard panels based on Zoning Mode
    if (zoningMode === 'eazy' && (category === 'standard' || panel.variant === 'standard')) return true;
    if (zoningMode === 'classic' && (category === 'standard' || panel.variant === 'standard')) return false; 
    
    // Default fallback
    return category === 'standard' || panel.variant === 'standard';
  }, [category, panel.variant, zoningMode]);

  const hideOriginalContent = Boolean(
    (panel.state?.hideOriginalOnGroup || panel.variant === 'window') && childPanels.length > 0
  );

  const handleSelectTab = (tabId: string) => {
    actions.onUpdatePanel?.(panel.id, {
      state: {
        ...panel.state,
        activeTabId: tabId,
      },
    });
  };

  const handleCloseTab = (tabId: string) => {
    const tabs = TabManager.getTabs(panel);
    const filtered = tabs.filter((t) => t.id !== tabId);
    const nextActive = panel.state?.activeTabId === tabId ? (filtered[0]?.id || '') : panel.state?.activeTabId;
    actions.onUpdatePanel?.(panel.id, {
      state: {
        ...panel.state,
        tabs: filtered,
        activeTabId: nextActive,
        isTab: filtered.length > 0,
      },
    });
  };

  const handleReorderTabs = (fromIndex: number, toIndex: number) => {
    const tabs = TabManager.getTabs(panel);
    const reordered = reorderTabArray(tabs, fromIndex, toIndex);
    actions.onUpdatePanel?.(panel.id, {
      state: {
        ...panel.state,
        tabs: reordered,
      },
    });
  };

  // Core Panels and Group Window Panels never allow orientation changes by design.
  // They are strictly locked to vertical column flexbox layout pointing up.
  const isOrientationLocked = panel.variant === "core" || panel.variant === "window";
  const effectiveOrientation = isOrientationLocked ? "col" : (panel.state?.orientation || "col");

  const tabPosition = isOrientationLocked
    ? (panel.state?.tabPosition === "bottom" ? "bottom" : "top")
    : panel.state?.tabPosition || (effectiveOrientation === "row" ? "left" : "top");

  const handleLocation = isOrientationLocked
    ? (panel.state?.handleLocation === "bottom" ? "bottom" : "top")
    : panel.state?.handleLocation || "top";

  const isVerticalTab = !isOrientationLocked && (tabPosition === "left" || tabPosition === "right");
  const isVerticalHandle = !isOrientationLocked && (handleLocation === "left" || handleLocation === "right");
  const isSide = !isOrientationLocked && (isVerticalTab || isVerticalHandle || effectiveOrientation === "row");
  const headerLayout = isSide ? "row" : "col";

  const containerFlexDirection: React.CSSProperties["flexDirection"] = isOrientationLocked
    ? (tabPosition === "bottom" || handleLocation === "bottom" ? "column-reverse" : "column")
    : tabPosition === "left" || (panel.variant === "window" && handleLocation === "left") || (effectiveOrientation === "row" && tabPosition !== "right" && handleLocation !== "right")
      ? "row"
      : tabPosition === "right" || (panel.variant === "window" && handleLocation === "right")
        ? "row-reverse"
        : tabPosition === "bottom" || (panel.variant === "window" && handleLocation === "bottom")
          ? "column-reverse"
          : "column";

  const headerBorderClass = isOrientationLocked
    ? (tabPosition === "bottom" || handleLocation === "bottom"
        ? "border-t border-neutral-200 dark:border-neutral-800 w-full"
        : "w-full")
    : tabPosition === "left" || (panel.variant === "window" && handleLocation === "left") || (effectiveOrientation === "row" && tabPosition !== "right" && handleLocation !== "right")
      ? "border-r border-neutral-200 dark:border-neutral-800 w-auto"
      : tabPosition === "right" || (panel.variant === "window" && handleLocation === "right")
        ? "border-l border-neutral-200 dark:border-neutral-800 w-auto"
        : tabPosition === "bottom" || (panel.variant === "window" && handleLocation === "bottom")
          ? "border-t border-neutral-200 dark:border-neutral-800 w-full"
          : "w-full";

  const isCircle = Boolean(panel.state?.shape === 'circle' || panel.state?.isCircle);
  const isCoreRole = !isCircle && !isSeamCluster && panel.variant === 'core';

  const renderFloatingHeaderStrip = () => (
    <div
      data-tab-drop-target={!isSeamCluster ? panel.id : undefined}
      className={`flex shrink-0 w-full h-full ${headerBorderClass}`}
    >
      <PanelHeaderComponent
        panel={panel}
        isFloating={true}
        isCollapsed={panel.isCollapsed || false}
        isFocused={isFocused}
        onMoveDragStart={startDrag}
        onDockDragStart={(e, override) =>
          externalDragStart && externalDragStart(e, override || panel)
        }
        onDock={onDock}
        onToggleFullScreen={onToggleFullScreen}
        onPopout={onPopout}
        toggleCollapse={toggleCollapse}
        onClose={onClose}
        onSelectTab={handleSelectTab}
        onCloseTab={handleCloseTab}
        onReorderTabs={handleReorderTabs}
        pos={pos}
        headerLayout={headerLayout}
        minimalControls={zoningMode === 'eazy' || panel.state?.minimalControls}
        onContextMenu={(e) => actions.onPanelContextMenu?.(e, panel)}
        onArmDock={onArmDock || actions.onArmDock}
        isArmed={isArmed}
      />
    </div>
  );

  const renderInnerContent = () => {
    const handleFloatingUndock = (id: string, x?: number, y?: number, w?: number, h?: number) => {
      let rect;
      if (windowRef.current) rect = windowRef.current.getBoundingClientRect();
      actions.onUndockPanel?.(id, x, y, w || rect?.width, h || rect?.height);
    };

    if (isSeamCluster) {
      if (layoutEngine?.renderContainer) {
        const renderedCluster = layoutEngine.renderContainer({
          containerId: panel.id,
          panel,
          panels,
          childPanels,
          hideOriginalContent: true,
          hasSubheaderRow: false,
          callbacks: {
            onClose,
            onUndock: handleFloatingUndock,
            onToggleFullScreen,
            onToggleCollapse,
            onPopout,
            onDragStart: externalDragStart,
          },
        });
        if (renderedCluster !== null && renderedCluster !== undefined) {
          return renderedCluster as React.ReactNode;
        }
      }

      return (
        <div className="flex-1 w-full h-full flex min-w-0 min-h-0 gap-1">
          {childPanels.map((cp) => (
            <div key={cp.id} className="flex-1 min-w-0 min-h-0 flex">
              <PanelWrapper
                panel={cp}
                onClose={onClose}
                onUndock={handleFloatingUndock}
                onToggleFullScreen={onToggleFullScreen}
                onToggleCollapse={onToggleCollapse}
                onPopout={onPopout}
                onDragStart={externalDragStart}
              />
            </div>
          ))}
        </div>
      );
    }

    if (isGroupingCategory && childPanels.length > 0) {
      return (
        <PanelNestedContainer
          panel={panel}
          category={category}
          childPanels={childPanels}
          draggedPanel={draggedPanel}
          hideOriginalContent={hideOriginalContent}
          headerLayout={isOrientationLocked ? 'col' : (panel.state?.orientation === 'row' ? 'row' : 'col')}
          isFloating={true}
          isFocused={isFocused}
          Component={Component}
          renderSubheaderCell={isCoreRole ? renderFloatingHeaderStrip : undefined}
          onClose={onClose}
          onUndock={handleFloatingUndock}
          onToggleFullScreen={onToggleFullScreen}
          onToggleCollapse={onToggleCollapse}
          onPopout={onPopout}
          onDragStart={externalDragStart}
          onDoubleClick={(e) => {
            e.stopPropagation();
            if (onToggleFullScreen) onToggleFullScreen(panel.id);
          }}
        />
      );
    }

    if (!isCircle && layoutEngine?.renderContainer) {
      const isWindowRole = panel.variant === 'window';
      const renderedOwn = layoutEngine.renderContainer({
        containerId: panel.id,
        panel,
        panels,
        childPanels,
        hideOriginalContent: isWindowRole,
        hasSubheaderRow: isCoreRole,
        renderSubheaderCell: isCoreRole ? renderFloatingHeaderStrip : undefined,
        renderSelfBodyCell: isWindowRole
          ? () => (
              <div className="flex-1 w-full h-full flex items-center justify-center text-[11px] font-mono text-neutral-400/70 select-none pointer-events-none">
                Empty Group Window — Drop panels inside
              </div>
            )
          : () => (
              <PanelBody
                panel={panel}
                Component={Component}
                allowInwardDocking={isGroupingCategory}
                draggedPanel={draggedPanel}
                isFloating={true}
              />
            ),
        callbacks: {
          onClose,
          onUndock: handleFloatingUndock,
          onToggleFullScreen,
          onToggleCollapse,
          onPopout,
          onDragStart: externalDragStart,
        },
      });
      if (renderedOwn !== null && renderedOwn !== undefined) {
        return renderedOwn as React.ReactNode;
      }
    }

    if (panel.variant === 'window') {
      return (
        <div className="flex-1 w-full h-full flex items-center justify-center text-[11px] font-mono text-neutral-400/70 select-none pointer-events-none">
          Empty Group Window — Drop panels inside
        </div>
      );
    }

    const bodyElement = (
      <PanelBody
        panel={panel}
        Component={Component}
        allowInwardDocking={isGroupingCategory}
        draggedPanel={draggedPanel}
        isFloating={true}
      />
    );

    if (isCoreRole) {
      return (
        <>
          <div className="min-h-8 shrink-0 w-full">{renderFloatingHeaderStrip()}</div>
          <div className="flex-1 min-h-0 min-w-0 flex flex-col">{bodyElement}</div>
        </>
      );
    }

    return bodyElement;
  };

  const circleDiameter = isCircle ? Math.min(pos.width, pos.height) : undefined;

  return (
    <PanelContext.Provider value={panelContextValue}>
      <div
        ref={windowRef}
        data-panel-id={panel.id}
        style={{
          position: "absolute",
          // Gesture Safety by Construction: During an active drag or resize,
          // read coordinates from the live DOM element to prevent async state
          // mutations (websocket, timer, etc.) from overwriting mid-gesture.
          left: (gestureActiveRef.current || (isArmed && windowRef.current?.dataset.ghostMoving === "1")) && windowRef.current
            ? windowRef.current.style.left
            : `${pos.x}px`,
          top: (gestureActiveRef.current || (isArmed && windowRef.current?.dataset.ghostMoving === "1")) && windowRef.current
            ? windowRef.current.style.top
            : `${pos.y}px`,
          width:
            gestureActiveRef.current && windowRef.current
              ? windowRef.current.style.width
              : isCircle
                ? `${circleDiameter}px`
                : isCollapsed &&
                  panel.collapseMode === "icon-only" &&
                  panel.collapsedSize
                  ? `${panel.collapsedSize}px`
                  : `${pos.width}px`,
          height:
            gestureActiveRef.current && windowRef.current
              ? windowRef.current.style.height
              : isCircle
                ? `${circleDiameter}px`
                : isCollapsed && panel.collapseMode === "icon-only"
                  ? `${pos.height}px`
                  : isCollapsed && panel.collapseMode !== "icon-only"
                    ? "auto"
                    : `${pos.height}px`,
          zIndex: isArmed ? 820 : pos.zIndex,
          display:
            isCollapsed && panel.collapseMode === "hidden" ? "none" : "flex",
          flexDirection: "column",
        }}
        className={`${
          isCircle
            ? "rounded-full border-0 shadow-none overflow-visible select-none bg-transparent"
            : "rounded-lg border shadow-xl overflow-visible select-none bg-white dark:bg-[#181818] border-neutral-300 dark:border-neutral-800"
        } ${
          isDragging
            ? "ring-2 ring-sky-500/50 pointer-events-none opacity-90"
            : ""
        } ${isFocused && !isCircle ? "ring-1 ring-sky-500/60" : ""} ${
          isArmed ? "ring-2 ring-sky-400 pointer-events-none opacity-75" : ""
        }`}
        onPointerDownCapture={(e) => {
          const target = e.target as HTMLElement;
          // Never start window move drag or focus churn if the target is or is inside a dock handle
          if (target.closest('[data-dock-handle="true"]')) return;
          focusPanel(panel.id);
          if (draggedPanelRef.current && draggedPanelRef.current.id === panel.id) return;
          if (target.closest('[data-move-handle="true"], [data-awe-drag-region="true"], [data-tauri-drag-region], [data-panel-drag="true"]')) {
            if (!target.closest('.window-control-btn')) {
              startDrag(e);
            }
          }
        }}
      >
        {isCollapsed && panel.collapseMode === "icon-only" ? (
          <div
            onPointerDown={startDrag}
            onMouseDown={startDrag}
            className={`flex items-center justify-between p-1 bg-neutral-100 dark:bg-[#1c1c1c] border-b border-neutral-200 dark:border-neutral-800 shrink-0 cursor-move active:cursor-grabbing touch-none text-neutral-800 dark:text-neutral-200 rounded-t-lg ${isFocused ? "bg-neutral-200 dark:bg-[#222]" : ""} justify-center`}
          >
            <div className="flex gap-1 flex-col w-full items-center">
              <div className="w-8 h-1 bg-neutral-300 dark:bg-neutral-600 rounded-full my-0.5 pointer-events-none" />
              <button
                onPointerDownCapture={(e) => e.stopPropagation()}
                onClick={toggleCollapse}
                title={isCollapsed ? `Expand ${panel.title || 'Panel'}` : `Minimize ${panel.title || 'Panel'}`}
                className="window-control-btn p-1 mt-1 rounded hover:bg-neutral-200 dark:hover:bg-neutral-800 text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors cursor-pointer flex-shrink-0"
              >
                {isCollapsed ? (
                  <Maximize2 size={10} />
                ) : (
                  <Minimize2 size={10} />
                )}
              </button>
            </div>
          </div>
        ) : isSeamCluster ? (
          <React.Fragment>
            {/* Compact Floating SeamCluster Move Handle Strip (never triggers dock zones) */}
            <div
              data-move-handle="true"
              onPointerDown={startDrag}
              onMouseDown={startDrag}
              className="h-3.5 w-full shrink-0 bg-neutral-200/90 dark:bg-neutral-800/90 border-b border-neutral-300 dark:border-neutral-700 flex items-center justify-center cursor-move active:cursor-grabbing touch-none"
              title="Drag to move panel group"
            >
              <span className="w-8 h-1 rounded-full bg-neutral-400/70 dark:bg-neutral-500/70 pointer-events-none" />
            </div>
            <div className="flex-1 min-h-0 min-w-0 relative flex flex-col overflow-hidden rounded-b-lg">
              {renderInnerContent()}
            </div>
          </React.Fragment>
        ) : (
          <React.Fragment>
            {!isCircle && (
              <UpperHeader
                panel={panel}
                isFloating={true}
                onClose={onClose}
                onDragStart={startDrag}
                onContextMenu={(e) => actions.onPanelContextMenu?.(e, panel)}
                onToggleFullScreen={onToggleFullScreen}
                onPopout={onPopout}
                onToggleCollapse={toggleCollapse}
                isCollapsed={isCollapsed}
              />
            )}
            <div
              style={{
                display: "flex",
                flexDirection: isCircle ? "column" : containerFlexDirection,
                flex: 1,
                minHeight: 0,
                minWidth: 0,
                overflow: isCircle ? "visible" : "hidden",
                alignItems: isCircle ? "center" : undefined,
                justifyContent: isCircle ? "center" : undefined,
              }}
            >
              {!isCircle && !isCoreRole && (
                <div
                  data-tab-drop-target={panel.id}
                  className={`flex shrink-0 ${headerBorderClass}`}
                >
                  <PanelHeaderComponent
                    panel={panel}
                    isFloating={true}
                    isCollapsed={panel.isCollapsed || false}
                    isFocused={isFocused}
                    onMoveDragStart={startDrag}
                    onDockDragStart={(e, override) =>
                      externalDragStart && externalDragStart(e, override || panel)
                    }
                    onDock={onDock}
                    onToggleFullScreen={onToggleFullScreen}
                    onPopout={onPopout}
                    toggleCollapse={toggleCollapse}
                    onClose={onClose}
                    onSelectTab={handleSelectTab}
                    onCloseTab={handleCloseTab}
                    onReorderTabs={handleReorderTabs}
                    pos={pos}
                    headerLayout={headerLayout}
                    minimalControls={zoningMode === 'eazy' || panel.state?.minimalControls}
                    onContextMenu={(e) => actions.onPanelContextMenu?.(e, panel)}
                    onArmDock={onArmDock || actions.onArmDock}
                    isArmed={isArmed}
                  />
                </div>
              )}
              {(!isCollapsed || panel.collapseMode === "custom") && (
                <div
                  style={{
                    flex: 1,
                    minHeight: 0,
                    minWidth: 0,
                    position: "relative",
                  }}
                  className={`${isCircle ? 'bg-transparent overflow-visible' : 'bg-white dark:bg-[#151515] overflow-visible rounded-b-lg'} flex flex-col`}
                >
                  {renderInnerContent()}
                </div>
              )}
            </div>
          </React.Fragment>
        )}

        {/* Custom Edge Hitboxes overlay the entire application container */}
        {/* Expand hitboxes slightly outward when focused to make grabbing easier from outside */}
        <div className={`resize-hitboxes pointer-events-none absolute z-[200] transition-all touch-none ${isFocused ? '-top-1.5 -bottom-1.5 -left-1.5 -right-1.5' : 'inset-0'}`}>
          {!isCircle && resizeEdges.includes("top") && (
            <div
              onPointerDown={(e) => handleResizeStart(e, "top")}
              onMouseDown={(e) => handleResizeStart(e, "top")}
              className={`absolute top-0 left-2 right-2 cursor-n-resize hover:bg-sky-500/30 pointer-events-auto touch-none ${isFocused ? 'h-3' : 'h-1.5'}`}
            />
          )}
          {!isCircle && resizeEdges.includes("bottom") && (
            <div
              onPointerDown={(e) => handleResizeStart(e, "bottom")}
              onMouseDown={(e) => handleResizeStart(e, "bottom")}
              className={`absolute bottom-0 left-2 right-2 cursor-s-resize hover:bg-sky-500/30 pointer-events-auto touch-none ${isFocused ? 'h-3' : 'h-1.5'}`}
            />
          )}
          {!isCircle && resizeEdges.includes("left") && (
            <div
              onPointerDown={(e) => handleResizeStart(e, "left")}
              onMouseDown={(e) => handleResizeStart(e, "left")}
              className={`absolute top-2 bottom-2 left-0 cursor-w-resize hover:bg-sky-500/30 pointer-events-auto touch-none ${isFocused ? 'w-3' : 'w-1.5'}`}
            />
          )}
          {!isCircle && resizeEdges.includes("right") && (
            <div
              onPointerDown={(e) => handleResizeStart(e, "right")}
              onMouseDown={(e) => handleResizeStart(e, "right")}
              className={`absolute top-2 bottom-2 right-0 cursor-e-resize hover:bg-sky-500/30 pointer-events-auto touch-none ${isFocused ? 'w-3' : 'w-1.5'}`}
            />
          )}

          {/* Corners */}
          {!isCircle && resizeEdges.includes("top-left") && (
            <div
              onPointerDown={(e) => handleResizeStart(e, "top-left")}
              onMouseDown={(e) => handleResizeStart(e, "top-left")}
              className={`absolute top-0 left-0 cursor-nw-resize hover:bg-sky-500/30 pointer-events-auto touch-none ${isFocused ? 'w-3 h-3' : 'w-2 h-2'}`}
            />
          )}
          {!isCircle && resizeEdges.includes("top-right") && (
            <div
              onPointerDown={(e) => handleResizeStart(e, "top-right")}
              onMouseDown={(e) => handleResizeStart(e, "top-right")}
              className={`absolute top-0 right-0 cursor-ne-resize hover:bg-sky-500/30 pointer-events-auto touch-none ${isFocused ? 'w-3 h-3' : 'w-2 h-2'}`}
            />
          )}
          {!isCircle && resizeEdges.includes("bottom-left") && (
            <div
              onPointerDown={(e) => handleResizeStart(e, "bottom-left")}
              onMouseDown={(e) => handleResizeStart(e, "bottom-left")}
              className={`absolute bottom-0 left-0 cursor-sw-resize hover:bg-sky-500/30 pointer-events-auto touch-none ${isFocused ? 'w-3 h-3' : 'w-2 h-2'}`}
            />
          )}
          {resizeEdges.includes("bottom-right") && (
            <div
              onPointerDown={(e) => handleResizeStart(e, "bottom-right")}
              onMouseDown={(e) => handleResizeStart(e, "bottom-right")}
              className={`absolute bottom-0 right-0 cursor-se-resize hover:bg-sky-500/30 pointer-events-auto touch-none flex items-end justify-end ${isFocused ? 'w-3.5 h-3.5' : 'w-3 h-3'}`}
            >
              <CornerDotResizeHandle
                onPointerDown={(e) => handleResizeStart(e, "bottom-right")}
                onMouseDown={(e) => handleResizeStart(e, "bottom-right")}
                size={isFocused ? 14 : 12}
              />
            </div>
          )}
        </div>
      </div>
    </PanelContext.Provider>
  );
}
