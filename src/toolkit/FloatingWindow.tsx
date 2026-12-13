import React, { useRef, useState, useMemo, useEffect } from "react";
import { Panel } from "./types";
import { CoreIcon } from "./IconRegistry";
import { globalGripRegistry } from "./GripRegistry";
import { toLocalDelta, snapToDevicePixel } from "./dpi";
import { globalShapeRegistry, resolveShapeClipPath } from "./ShapeRegistry";
import { CollapseManager } from "./CollapseManager";
import { globalCollapseVisualRegistry } from "./CollapseVisualRegistry";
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
  onToggleCollapse?: (id: string, opts?: { deep?: boolean }) => void;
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

      const localDelta = toLocalDelta(
        e.clientX - s.dragStartX,
        e.clientY - s.dragStartY,
        windowRef.current?.offsetParent as HTMLElement | null
      );
      const dx = snapToDevicePixel(localDelta.dx);
      const dy = snapToDevicePixel(localDelta.dy);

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
      const localDelta = toLocalDelta(
        e.clientX - s.resizeStartX,
        e.clientY - s.resizeStartY,
        windowRef.current?.offsetParent as HTMLElement | null
      );
      const dx = snapToDevicePixel(localDelta.dx);
      const dy = snapToDevicePixel(localDelta.dy);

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

        const activeShape = globalShapeRegistry.resolve(panel);
        const lockRatio = activeShape.lockAspectRatio;
        const minW = panel.state?.minWidth ?? activeShape.minSize?.width ?? (panel.variant === 'core' ? 240 : 46);
        const minH = panel.state?.minHeight ?? activeShape.minSize?.height ?? (panel.variant === 'core' ? 120 : 46);

        const fixedW = Boolean(panel.state?.fixedWidth);
        const fixedH = Boolean(panel.state?.fixedHeight);

        if (typeof lockRatio === 'number' && lockRatio > 0 && !fixedW && !fixedH) {
          if (s.isResizing.includes("right") || s.isResizing.includes("bottom")) {
            const delta = Math.max(s.isResizing.includes("right") ? dx : 0, s.isResizing.includes("bottom") ? dy : 0);
            newW = Math.max(minW, Math.min(900, s.initialW + delta));
            newH = Math.max(minH, Math.round(newW / lockRatio));
          } else if (s.isResizing.includes("left") || s.isResizing.includes("top")) {
            const delta = Math.max(s.isResizing.includes("left") ? -dx : 0, s.isResizing.includes("top") ? -dy : 0);
            newW = Math.max(minW, Math.min(900, s.initialW + delta));
            newH = Math.max(minH, Math.round(newW / lockRatio));
            newX = s.initialWinX + (s.initialW - newW);
            newY = s.initialWinY + (s.initialH - newH);
          }
        } else {
          if (!fixedW) {
            if (s.isResizing.includes("right"))
              newW = Math.max(minW, Math.min(1600, s.initialW + dx));
            if (s.isResizing.includes("left")) {
              newW = Math.max(minW, Math.min(1600, s.initialW - dx));
              newX = s.initialWinX + (s.initialW - newW);
            }
          }
          if (!fixedH) {
            if (s.isResizing.includes("bottom"))
              newH = Math.max(minH, Math.min(1200, s.initialH + dy));
            if (s.isResizing.includes("top")) {
              newH = Math.max(minH, Math.min(1200, s.initialH - dy));
              newY = s.initialWinY + (s.initialH - newH);
            }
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

  // Core Panels and Group Window Panels lock body flexbox column orientation,
  // while supporting 4-side tab strips (and 4-side handle locations for windows).
  const isBodyOrientationLocked = panel.variant === "core" || panel.variant === "window";
  const effectiveOrientation = isBodyOrientationLocked ? "col" : (panel.state?.orientation || "col");

  const tabPosition =
    panel.state?.tabPosition || (!isBodyOrientationLocked && effectiveOrientation === "row" ? "left" : "top");

  const handleLocation = panel.state?.handleLocation || "top";

  const isVerticalTab = tabPosition === "left" || tabPosition === "right";
  const isVerticalHandle =
    panel.variant === "window"
      ? handleLocation === "left" || handleLocation === "right"
      : !isBodyOrientationLocked && (handleLocation === "left" || handleLocation === "right");
  const isSide = isVerticalTab || isVerticalHandle || (!isBodyOrientationLocked && effectiveOrientation === "row");
  const headerLayout = isSide ? "row" : "col";

  const containerFlexDirection: React.CSSProperties["flexDirection"] =
    tabPosition === "left" || (panel.variant === "window" && handleLocation === "left") || (!isBodyOrientationLocked && effectiveOrientation === "row" && tabPosition !== "right" && handleLocation !== "right")
      ? "row"
      : tabPosition === "right" || (panel.variant === "window" && handleLocation === "right")
        ? "row-reverse"
        : tabPosition === "bottom" || (panel.variant === "window" && handleLocation === "bottom")
          ? "column-reverse"
          : "column";

  const headerBorderClass =
    tabPosition === "left" || (panel.variant === "window" && handleLocation === "left") || (!isBodyOrientationLocked && effectiveOrientation === "row" && tabPosition !== "right" && handleLocation !== "right")
      ? "border-r border-neutral-200 dark:border-neutral-800 w-auto"
      : tabPosition === "right" || (panel.variant === "window" && handleLocation === "right")
        ? "border-l border-neutral-200 dark:border-neutral-800 w-auto"
        : tabPosition === "bottom" || (panel.variant === "window" && handleLocation === "bottom")
          ? "border-t border-neutral-200 dark:border-neutral-800 w-full"
          : "w-full";

  const shapeAdapter = globalShapeRegistry.resolve(panel);
  const useCustomShape = globalShapeRegistry.shouldUseCustomShapeLayout(panel, true);
  const disableShapeChrome = Boolean(useCustomShape && shapeAdapter.disableStandardFrameChrome);
  const disableShapeResizeEdges = Boolean(useCustomShape && shapeAdapter.disableStandardResizeEdges);
  const isCoreRole = !disableShapeChrome && !isSeamCluster && panel.variant === 'core';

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
        onDock={(id, zone) => onDock(id, zone as "left" | "right" | "bottom" | "center")}
        onToggleFullScreen={onToggleFullScreen}
        onPopout={onPopout}
        onToggleCollapse={onToggleCollapse}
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
          headerLayout={headerLayout}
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

    if (!disableShapeChrome && layoutEngine?.renderContainer) {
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

  const lockedAspectRatio = useCustomShape ? shapeAdapter.lockAspectRatio : undefined;
  const aspectLockedSpan =
    typeof lockedAspectRatio === 'number' && lockedAspectRatio > 0
      ? Math.min(pos.width, pos.height)
      : undefined;
  const effectiveW = aspectLockedSpan ?? pos.width;
  const effectiveH = aspectLockedSpan ? Math.round(aspectLockedSpan / lockedAspectRatio!) : pos.height;
  const shapeClipPath =
    useCustomShape && !disableShapeChrome
      ? resolveShapeClipPath(shapeAdapter, { x: 0, y: 0, width: effectiveW, height: effectiveH }, panel.state?.shapeParams)
      : undefined;

  const isDeepCollapsed = Boolean(isCollapsed && panel.state?.isDeepCollapsed);
  const collapseDims = isCollapsed ? CollapseManager.getDimensions(panel, pos) : null;
  const collapseAxis = CollapseManager.resolveCollapseAxis(panel);
  const isSideCollapsed = Boolean(
    isCollapsed &&
    !isDeepCollapsed &&
    (isSide || (panel.state?.orientation !== 'row' && collapseAxis === 'vertical' && (tabPosition === 'left' || tabPosition === 'right')))
  );

  const isFixedW = Boolean(panel.state?.fixedWidth);
  const isFixedH = Boolean(panel.state?.fixedHeight);
  const isFloatingFullScreen = Boolean(panel.isFullScreen);
  const hasAppShell = panels.some((p) => p.variant === 'app-frame' || p.type === 'app-frame');
  const appShellOffsetPx = hasAppShell ? 34 : 0;

  return (
    <PanelContext.Provider value={panelContextValue}>
      <div
        ref={windowRef}
        data-panel-id={panel.id}
        data-awe-shape={shapeAdapter.id}
        data-awe-collapsed={isDeepCollapsed ? 'deep' : isCollapsed ? 'normal' : undefined}
        style={{
          position: "absolute",
          // Gesture Safety by Construction: During an active drag or resize,
          // read coordinates from the live DOM element to prevent async state
          // mutations (websocket, timer, etc.) from overwriting mid-gesture.
          left: isFloatingFullScreen
            ? "0px"
            : (gestureActiveRef.current || (isArmed && windowRef.current?.dataset.ghostMoving === "1")) && windowRef.current
              ? windowRef.current.style.left
              : `${pos.x}px`,
          top: isFloatingFullScreen
            ? `${appShellOffsetPx}px`
            : (gestureActiveRef.current || (isArmed && windowRef.current?.dataset.ghostMoving === "1")) && windowRef.current
              ? windowRef.current.style.top
              : `${pos.y}px`,
          width: isFloatingFullScreen
            ? "100%"
            : gestureActiveRef.current && windowRef.current
              ? windowRef.current.style.width
              : isDeepCollapsed && collapseDims
                ? typeof collapseDims.width === "number" ? `${collapseDims.width}px` : collapseDims.width
                : isSideCollapsed
                  ? "28px"
                  : aspectLockedSpan !== undefined
                    ? `${effectiveW}px`
                    : `${pos.width}px`,
          height: isFloatingFullScreen
            ? (hasAppShell ? `calc(100% - ${appShellOffsetPx}px)` : "100%")
            : gestureActiveRef.current && windowRef.current
              ? windowRef.current.style.height
              : isDeepCollapsed && collapseDims
                ? typeof collapseDims.height === "number" ? `${collapseDims.height}px` : collapseDims.height
                : isSideCollapsed
                  ? `${pos.height}px`
                  : isCollapsed
                    ? "auto"
                    : aspectLockedSpan !== undefined
                      ? `${effectiveH}px`
                      : `${pos.height}px`,
          zIndex: isArmed ? 820 : isFloatingFullScreen ? 550 : pos.zIndex,
          display:
            isCollapsed && panel.collapseMode === "hidden" ? "none" : "flex",
          flexDirection: "column",
          clipPath: isDeepCollapsed ? undefined : shapeClipPath,
        }}
        className={`${
          disableShapeChrome
            ? "border-0 shadow-none overflow-visible select-none bg-transparent"
            : "rounded-lg border shadow-xl overflow-visible select-none bg-white dark:bg-[#181818] border-neutral-300 dark:border-neutral-800"
        } ${
          isDragging
            ? "ring-2 ring-sky-500/50 pointer-events-none opacity-90"
            : ""
        } ${isFocused && !disableShapeChrome ? "ring-1 ring-sky-500/60" : ""} ${
          isArmed ? "ring-2 ring-sky-400 pointer-events-none opacity-75" : ""
        }`}
        onPointerDownCapture={(e) => {
          const target = e.target as HTMLElement;
          if (useCustomShape && shapeAdapter.containsPoint && windowRef.current) {
            const rect = windowRef.current.getBoundingClientRect();
            if (!shapeAdapter.containsPoint(e.clientX - rect.left, e.clientY - rect.top, { x: 0, y: 0, width: rect.width, height: rect.height }, panel.state?.shapeParams)) {
              return;
            }
          }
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
        {isDeepCollapsed ? (
          globalCollapseVisualRegistry.render({
            panel,
            axis: collapseAxis,
            isDeep: true,
            onRestore: () => toggleCollapse(),
          })
        ) : isSeamCluster ? (
          <React.Fragment>
            {/* Compact Floating SeamCluster Move Handle Strip (never triggers dock zones) */}
            <div
              data-move-handle="true"
              onPointerDown={startDrag}
              onMouseDown={startDrag}
              className="h-3.5 w-full shrink-0 bg-neutral-200/90 dark:bg-neutral-800/90 border-b border-neutral-300 dark:border-neutral-700 flex items-center justify-center cursor-move active:cursor-grabbing touch-none text-neutral-500 dark:text-neutral-400"
              title="Drag to move panel group"
            >
              <span className="pointer-events-none flex items-center justify-center">
                {globalGripRegistry.renderGrip(panel, {
                  panel,
                  explicitType: (panel.state?.gripType as string | undefined) || undefined,
                  orientation: 'horizontal',
                })}
              </span>
            </div>
            <div className="flex-1 min-h-0 min-w-0 relative flex flex-col overflow-hidden rounded-b-lg">
              {renderInnerContent()}
            </div>
          </React.Fragment>
        ) : (
          <React.Fragment>
            {!disableShapeChrome && (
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
                flexDirection: disableShapeChrome ? "column" : containerFlexDirection,
                flex: 1,
                minHeight: 0,
                minWidth: 0,
                overflow: disableShapeChrome ? "visible" : "hidden",
                alignItems: disableShapeChrome ? "center" : undefined,
                justifyContent: disableShapeChrome ? "center" : undefined,
              }}
            >
              {!disableShapeChrome && (!isCoreRole || isCollapsed) && (
                <div
                  data-tab-drop-target={panel.id}
                  className={`flex shrink-0 ${isCollapsed ? 'w-full' : headerBorderClass}`}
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
                    onDock={(id, zone) => onDock(id, zone as "left" | "right" | "bottom" | "center")}
                    onToggleFullScreen={onToggleFullScreen}
                    onPopout={onPopout}
                    onToggleCollapse={onToggleCollapse}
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
                  className={`${disableShapeChrome ? 'bg-transparent overflow-visible' : 'bg-white dark:bg-[#151515] overflow-hidden rounded-b-lg'} flex flex-col`}
                >
                  {renderInnerContent()}
                </div>
              )}
            </div>
          </React.Fragment>
        )}

        {/* Custom Edge Hitboxes overlay the entire application container (hidden when collapsed or fullscreen) */}
        {!isCollapsed && !isDeepCollapsed && !isFloatingFullScreen && (
          <div className={`resize-hitboxes pointer-events-none absolute z-[200] transition-all touch-none ${isFocused ? '-top-1.5 -bottom-1.5 -left-1.5 -right-1.5' : 'inset-0'}`}>
          {!disableShapeResizeEdges && !isFixedH && resizeEdges.includes("top") && (
            <div
              onPointerDown={(e) => handleResizeStart(e, "top")}
              onMouseDown={(e) => handleResizeStart(e, "top")}
              className={`absolute top-0 left-2 right-2 cursor-n-resize hover:bg-sky-500/30 pointer-events-auto touch-none ${isFocused ? 'h-3' : 'h-1.5'}`}
            />
          )}
          {!disableShapeResizeEdges && !isFixedH && resizeEdges.includes("bottom") && (
            <div
              onPointerDown={(e) => handleResizeStart(e, "bottom")}
              onMouseDown={(e) => handleResizeStart(e, "bottom")}
              className={`absolute bottom-0 left-2 right-2 cursor-s-resize hover:bg-sky-500/30 pointer-events-auto touch-none ${isFocused ? 'h-3' : 'h-1.5'}`}
            />
          )}
          {!disableShapeResizeEdges && !isFixedW && resizeEdges.includes("left") && (
            <div
              onPointerDown={(e) => handleResizeStart(e, "left")}
              onMouseDown={(e) => handleResizeStart(e, "left")}
              className={`absolute top-2 bottom-2 left-0 cursor-w-resize hover:bg-sky-500/30 pointer-events-auto touch-none ${isFocused ? 'w-3' : 'w-1.5'}`}
            />
          )}
          {!disableShapeResizeEdges && !isFixedW && resizeEdges.includes("right") && (
            <div
              onPointerDown={(e) => handleResizeStart(e, "right")}
              onMouseDown={(e) => handleResizeStart(e, "right")}
              className={`absolute top-2 bottom-2 right-0 cursor-e-resize hover:bg-sky-500/30 pointer-events-auto touch-none ${isFocused ? 'w-3' : 'w-1.5'}`}
            />
          )}

          {/* Corners */}
          {!disableShapeResizeEdges && !isFixedW && !isFixedH && resizeEdges.includes("top-left") && (
            <div
              onPointerDown={(e) => handleResizeStart(e, "top-left")}
              onMouseDown={(e) => handleResizeStart(e, "top-left")}
              className={`absolute top-0 left-0 cursor-nw-resize hover:bg-sky-500/30 pointer-events-auto touch-none ${isFocused ? 'w-3 h-3' : 'w-2 h-2'}`}
            />
          )}
          {!disableShapeResizeEdges && !isFixedW && !isFixedH && resizeEdges.includes("top-right") && (
            <div
              onPointerDown={(e) => handleResizeStart(e, "top-right")}
              onMouseDown={(e) => handleResizeStart(e, "top-right")}
              className={`absolute top-0 right-0 cursor-ne-resize hover:bg-sky-500/30 pointer-events-auto touch-none ${isFocused ? 'w-3 h-3' : 'w-2 h-2'}`}
            />
          )}
          {!disableShapeResizeEdges && !isFixedW && !isFixedH && resizeEdges.includes("bottom-left") && (
            <div
              onPointerDown={(e) => handleResizeStart(e, "bottom-left")}
              onMouseDown={(e) => handleResizeStart(e, "bottom-left")}
              className={`absolute bottom-0 left-0 cursor-sw-resize hover:bg-sky-500/30 pointer-events-auto touch-none ${isFocused ? 'w-3 h-3' : 'w-2 h-2'}`}
            />
          )}
          {!disableShapeResizeEdges && !isFixedW && !isFixedH && resizeEdges.includes("bottom-right") && (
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
        )}
      </div>
    </PanelContext.Provider>
  );
}
