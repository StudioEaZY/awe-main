import React, { useRef, useMemo, useEffect, useState } from "react";
import { Panel } from "./types";
import { useWorkspace, PanelContext } from "./WorkspaceContext";
import { globalPanelRegistry } from "./PanelRegistry";
import { PanelHeaderComponent, UpperHeader } from "./PanelHeaders";
import { PanelBody } from "./PanelBody";
import { PanelHeader } from "./PanelHeader";
import { PanelNestedContainer } from "./PanelNestedContainer";
import { assertPanelInvariant, assertActionAllowed } from "./invariants";
import { TabManager, reorderTabArray } from "./TabManager";
import { PanelDragEvent } from "./touchSlop";
import { globalShapeRegistry, resolveShapeClipPath } from "./ShapeRegistry";
import { CollapseManager } from "./CollapseManager";
import { globalCollapseVisualRegistry } from "./CollapseVisualRegistry";

export interface PanelWrapperProps {
  panel: Panel;
  children?: React.ReactNode;
  Component?: React.ComponentType<any> | React.ReactNode;
  onUndock: (
    id: string,
    clientX?: number,
    clientY?: number,
    width?: number,
    height?: number,
  ) => void;
  onPopout?: (id: string, width?: number, height?: number) => void;
  onToggleFullScreen?: (id: string) => void;
  onToggleCollapse?: (id: string, opts?: { deep?: boolean }) => void;
  onClose: (id: string) => void;
  onDragStart?: (e: PanelDragEvent, panel: Panel) => void;
  isFloatingOffset?: boolean;
}

/**
 * Custom equality check for React.memo: skip re-render when the panel reference
 * and key callback references are unchanged. This is the primary memoization
 * barrier that prevents async state mutations (e.g. websocket updates to sibling
 * panels) from triggering re-renders on panels not involved in the mutation.
 */
function panelWrapperPropsAreEqual(
  prev: PanelWrapperProps,
  next: PanelWrapperProps
): boolean {
  return (
    prev.panel === next.panel &&
    prev.Component === next.Component &&
    prev.onUndock === next.onUndock &&
    prev.onClose === next.onClose &&
    prev.onDragStart === next.onDragStart &&
    prev.onPopout === next.onPopout &&
    prev.onToggleFullScreen === next.onToggleFullScreen &&
    prev.onToggleCollapse === next.onToggleCollapse &&
    prev.isFloatingOffset === next.isFloatingOffset &&
    prev.children === next.children
  );
}

function PanelWrapperInner({
  panel,
  children,
  Component: componentProp,
  onUndock,
  onPopout,
  onToggleFullScreen,
  onToggleCollapse,
  onClose,
  onDragStart,
  isFloatingOffset = false,
}: PanelWrapperProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { eventBus, spatialTracker, focusPanel, focusedPanelId } =
    useWorkspace();
  const isFocused = focusedPanelId === panel.id;
  assertPanelInvariant(panel);

  useEffect(() => {
    if (containerRef.current) {
      spatialTracker.registerPanel(
        panel.id,
        containerRef.current,
        false,
        panel.zone,
        panel.parentId,
      );
    }
    return () => {
      spatialTracker.unregisterPanel(panel.id);
    };
  }, [panel.id, panel.zone, panel.parentId, spatialTracker]);

  const handlePointerDown = (e: PanelDragEvent, panelOverride?: Panel) => {
    focusPanel(panel.id);
    if ((e.target as HTMLElement).closest(".panel-header-btn")) return;

    if (onDragStart) {
      onDragStart(e, panelOverride || panel);
    }
  };

  const handleDoubleTabClick = (e: PanelDragEvent) => {
    e.stopPropagation();
    assertActionAllowed('undock', panel);
    let rect;
    if (containerRef.current) {
      rect = containerRef.current.getBoundingClientRect();
    }
    onUndock(panel.id, e.clientX, e.clientY, rect?.width, rect?.height);
  };

  const handleUndockClick = () => {
    assertActionAllowed('undock', panel);
    let rect;
    if (containerRef.current) {
      rect = containerRef.current.getBoundingClientRect();
    }
    onUndock(panel.id, undefined, undefined, rect?.width, rect?.height);
  };

  const handlePopoutClick = () => {
    if (!onPopout) return;
    let rect;
    if (containerRef.current) {
      rect = containerRef.current.getBoundingClientRect();
    }
    onPopout(
      panel.id,
      Math.max(300, rect?.width || 320),
      Math.max(200, rect?.height || 250),
    );
  };

  const panelContextValue = useMemo(
    () => ({
      panelId: panel.id,
      panelType: panel.type,
      panel,
      orientation: (
        panel.variant === "core" || panel.variant === "window"
          ? "vertical"
          : panel.state?.orientation === "row" ||
            panel.state?.orientation === "horizontal" ||
            panel.zone === "bottom" ||
            panel.zone === "center"
            ? "horizontal"
            : "vertical"
      ) as 'vertical' | 'horizontal',
      suggestedOrientation: (
        panel.zone === 'top' || panel.zone === 'bottom'
          ? 'row'
          : panel.zone === 'left' || panel.zone === 'right'
            ? 'col'
            : undefined
      ) as 'row' | 'col' | undefined,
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
      updateWindowSize: (width?: number, height?: number) => {
        if (!isFloatingOffset && panel.variant === 'standard' && width !== undefined && height !== undefined) {
          actions.onSetDockedPanelSize?.(panel.id, width, height);
        }
      },
    }),
    [
      panel,
      eventBus,
      isFocused,
      focusPanel,
      onToggleCollapse,
    ],
  );

  const Component = componentProp || panel.component || globalPanelRegistry.get(panel.type);

  // Core Panels and Group Window Panels keep locked vertical body semantics by design,
  // while supporting 4-side tab strip placement (and 4-side handle locations for windows).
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

  const category = globalPanelRegistry.getCategory(panel.type);
  const { actions, draggedPanel, zoningMode, layoutEngine, panels: allWorkspacePanels } = useWorkspace();
  const childPanels = allWorkspacePanels.filter((p) => !p.floatingPos && p.parentId === panel.id);
  const isAppFrame = panel.variant === 'app-frame' || panel.type === 'app-frame';
  const isSeamCluster = Boolean(panel.state?.isSeamCluster);
  const isWindowRole = !isSeamCluster && panel.variant === 'window';
  const isCoreRole = !isAppFrame && !isSeamCluster && panel.variant === 'core';
  const shapeAdapter = globalShapeRegistry.resolve(panel);
  const useCustomShapeLayout = globalShapeRegistry.shouldUseCustomShapeLayout(panel, isFloatingOffset);
  const customShapeClip = useCustomShapeLayout
    ? resolveShapeClipPath(shapeAdapter, { x: 0, y: 0, width: 220, height: 220 }, panel.state?.shapeParams)
    : undefined;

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

  const renderPanelHeaderStrip = () => (
    <div
      data-tab-drop-target={!isAppFrame ? panel.id : undefined}
      className={`flex shrink-0 w-full h-full ${headerBorderClass}`}
    >
      <PanelHeaderComponent
        panel={panel}
        isFloating={isFloatingOffset}
        isCollapsed={panel.isCollapsed || false}
        isFocused={isFocused}
        onMoveDragStart={handlePointerDown}
        onDockDragStart={handlePointerDown}
        onDoubleClick={handleDoubleTabClick}
        onUndock={handleUndockClick}
        onToggleFullScreen={onToggleFullScreen}
        onPopout={onPopout}
        onToggleCollapse={onToggleCollapse}
        toggleCollapse={() =>
          onToggleCollapse && onToggleCollapse(panel.id)
        }
        onClose={onClose}
        onSelectTab={handleSelectTab}
        onCloseTab={handleCloseTab}
        onReorderTabs={handleReorderTabs}
        headerLayout={headerLayout}
        minimalControls={zoningMode === 'eazy' || panel.state?.minimalControls}
        onContextMenu={(e) => actions.onPanelContextMenu?.(e, panel)}
        onArmDock={actions.onArmDock}
        isArmed={Boolean(draggedPanel && draggedPanel.id === panel.id)}
      />
    </div>
  );

  const renderInnerContent = () => {
    if (isSeamCluster) {
      if (layoutEngine?.renderContainer) {
        const renderedCluster = layoutEngine.renderContainer({
          containerId: panel.id,
          panel,
          panels: allWorkspacePanels,
          childPanels,
          hideOriginalContent: true,
          hasSubheaderRow: false,
          callbacks: {
            onClose,
            onUndock: actions.onUndockPanel,
            onToggleFullScreen: actions.onToggleFullScreen,
            onToggleCollapse: actions.onToggleCollapse,
            onPopout: actions.onPopout,
            onDragStart: actions.onPanelDragStart,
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
                onUndock={actions.onUndockPanel}
                onToggleFullScreen={onToggleFullScreen}
                onToggleCollapse={onToggleCollapse}
                onPopout={onPopout}
                onDragStart={actions.onPanelDragStart}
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
          isFloating={isFloatingOffset}
          isFocused={isFocused}
          Component={Component}
          children={children}
          renderSubheaderCell={isCoreRole ? renderPanelHeaderStrip : undefined}
          onClose={onClose}
          onUndock={actions.onUndockPanel}
          onToggleFullScreen={actions.onToggleFullScreen}
          onToggleCollapse={actions.onToggleCollapse}
          onPopout={actions.onPopout}
          onDragStart={actions.onPanelDragStart}
          onDoubleClick={handleDoubleTabClick}
        />
      );
    }

    if (!useCustomShapeLayout && !isAppFrame && layoutEngine?.renderContainer) {
      const rendered = layoutEngine.renderContainer({
        containerId: panel.id,
        panel,
        panels: allWorkspacePanels,
        childPanels,
        hideOriginalContent: isWindowRole,
        hasSubheaderRow: isCoreRole,
        renderSubheaderCell: isCoreRole ? renderPanelHeaderStrip : undefined,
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
                isFloating={isFloatingOffset}
              >
                {children}
              </PanelBody>
            ),
        callbacks: {
          onClose,
          onUndock: actions.onUndockPanel,
          onToggleFullScreen: actions.onToggleFullScreen,
          onToggleCollapse: actions.onToggleCollapse,
          onPopout: actions.onPopout,
          onDragStart: actions.onPanelDragStart,
        },
      });
      if (rendered !== null && rendered !== undefined) {
        return rendered as React.ReactNode;
      }
    }

    if (isWindowRole) {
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
        isFloating={isFloatingOffset}
      >
        {children}
      </PanelBody>
    );

    if (isCoreRole) {
      return (
        <>
          <div className="min-h-8 shrink-0 w-full">{renderPanelHeaderStrip()}</div>
          <div className="flex-1 min-h-0 min-w-0 flex flex-col">{bodyElement}</div>
        </>
      );
    }

    return bodyElement;
  };

  const isDeepCollapsed = Boolean(panel.isCollapsed && panel.state?.isDeepCollapsed && !isAppFrame);
  const collapseAxis =
    (isDeepCollapsed && (panel.state?.deepCollapseAxis as 'horizontal' | 'vertical' | undefined)) ||
    CollapseManager.resolveCollapseAxis(panel);

  if (isDeepCollapsed) {
    return (
      <PanelContext.Provider value={panelContextValue}>
        <div
          ref={containerRef}
          data-panel-id={panel.id}
          data-awe-collapsed="deep"
          className="awe-leaf w-full h-full flex overflow-hidden"
        >
          {globalCollapseVisualRegistry.render({
            panel,
            axis: collapseAxis,
            isDeep: true,
            onRestore: () => onToggleCollapse?.(panel.id),
          })}
        </div>
      </PanelContext.Provider>
    );
  }

  return (
    <PanelContext.Provider value={panelContextValue}>
      <div
        ref={containerRef}
        data-panel-id={panel.id}
        className="awe-leaf bg-white dark:bg-[#151515]"
        style={{
          display: "flex",
          flexDirection: "column",
          height: "100%",
          width: "100%",
          overflow: "hidden",
          clipPath: customShapeClip,
        }}
        onPointerDownCapture={(e) => {
          const target = e.target as HTMLElement;
          if (target.closest('[data-dock-handle="true"]')) return;
          focusPanel(panel.id);
          if (target.closest('[data-move-handle="true"]')) {
            handlePointerDown(e);
          }
        }}
      >
        {!isSeamCluster && (
          <UpperHeader
            panel={panel}
            isFloating={isFloatingOffset}
            onClose={onClose}
            onDragStart={handlePointerDown}
            onDoubleClick={handleDoubleTabClick}
            onContextMenu={(e) => actions.onPanelContextMenu?.(e, panel)}
            onUndock={handleUndockClick}
            onToggleFullScreen={onToggleFullScreen}
            onPopout={onPopout}
            onToggleCollapse={() => onToggleCollapse && onToggleCollapse(panel.id)}
            isCollapsed={panel.isCollapsed}
          />
        )}

        <div
          style={{
            display: "flex",
            flexDirection: containerFlexDirection,
            flex: 1,
            minHeight: 0,
            minWidth: 0,
          }}
        >
          {/* Master Lower Header: Rendered outside grid for standard/window (4-zone), inside Row-0 SeamGrid for core (5-zone), or directly when core is normal-collapsed */}
          {(!isCoreRole || panel.isCollapsed) && !isSeamCluster && (
            <div
              data-tab-drop-target={!isAppFrame ? panel.id : undefined}
              className={`flex shrink-0 ${panel.isCollapsed ? 'w-full' : headerBorderClass}`}
            >
              <PanelHeaderComponent
                panel={panel}
                isFloating={isFloatingOffset}
                isCollapsed={panel.isCollapsed || false}
                isFocused={isFocused}
                onMoveDragStart={handlePointerDown}
                onDockDragStart={handlePointerDown}
                onDoubleClick={handleDoubleTabClick}
                onUndock={handleUndockClick}
                onToggleFullScreen={onToggleFullScreen}
                onPopout={onPopout}
                onToggleCollapse={onToggleCollapse}
                toggleCollapse={() =>
                  onToggleCollapse && onToggleCollapse(panel.id)
                }
                onClose={onClose}
                onSelectTab={handleSelectTab}
                onCloseTab={handleCloseTab}
                onReorderTabs={handleReorderTabs}
                headerLayout={headerLayout}
                minimalControls={zoningMode === 'eazy' || panel.state?.minimalControls}
                onContextMenu={(e) => actions.onPanelContextMenu?.(e, panel)}
                onArmDock={actions.onArmDock}
                isArmed={Boolean(draggedPanel && draggedPanel.id === panel.id)}
              />
            </div>
          )}

          {/* Internal Panel Frame */}
          {(!panel.isCollapsed ||
            panel.collapseMode === "custom") && (
            <div
              style={{
                flex: 1,
                minHeight: 0,
                minWidth: 0,
                position: "relative",
              }}
              className="bg-white dark:bg-[#151515] flex flex-col"
            >
              {renderInnerContent()}
            </div>
          )}
        </div>
      </div>
    </PanelContext.Provider>
  );
}

const PanelWrapper = React.memo(PanelWrapperInner, panelWrapperPropsAreEqual);
export default PanelWrapper;
