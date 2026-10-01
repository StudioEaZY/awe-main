import React, { useRef, useState, useEffect } from "react";
import { HeaderProps } from "../toolkit/PanelHeaders";
import { HotspotContextMenu } from "./HotspotContextMenu";
import { PanelHandle } from "../toolkit/PanelHandle";
import { PanelHeader } from "../toolkit/PanelHeader";
import { PanelControls } from "../toolkit/PanelControls";
import { TabManager } from "../toolkit/TabManager";
import { Maximize2, Minimize2, ExternalLink, Maximize, AppWindow, Anchor, X } from "lucide-react";
import { useTouchHoldGesture, TouchSafeCloseButton } from "./touch-mode";

/**
 * ExtendedRichHeader (Toolkit Extended)
 * Generic desktop-grade rich panel header featuring window controls,
 * context menu trigger on handle, touch-safe close targets, and slot for custom toolbars.
 * Strictly unopinionated: zero hardcoded mock menus or domain buttons.
 */
export function ExtendedRichHeader(props: HeaderProps) {
  const {
    panel,
    isFloating,
    isCollapsed,
    isFocused,
    onMoveDragStart,
    onDockDragStart,
    onDoubleClick,
    onUndock,
    onToggleFullScreen,
    onPopout,
    onDock,
    toggleCollapse,
    onClose,
    pos,
  } = props;

  const isUnified = panel.headerVariant === "unified";

  const handleDockStartWithPeel = (e: any) => {
    const tabs = TabManager.getTabs(panel);
    if (tabs.length > 1) {
      const activeTabId = TabManager.getActiveTabId(panel);
      const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
      const peeled = TabManager.createPeeledTabPanel(panel, activeTab);
      onDockDragStart?.(e, peeled);
    } else {
      onDockDragStart?.(e, panel);
    }
  };

  const { handlePointerDown: handleDockPointerDown } = useTouchHoldGesture({
    panel,
    onDockDragStart: handleDockStartWithPeel,
    onMoveDragStart,
  });

  return (
    <div
      className={`flex flex-col w-full h-full flex-1 bg-neutral-50 dark:bg-[#181818] ${
        isFocused ? "ring-1 ring-sky-500/30" : ""
      }`}
    >
      <div
        className={`flex flex-1 w-full h-full items-center justify-between px-2 py-1.5 bg-neutral-100 dark:bg-[#1c1c1c] text-neutral-800 dark:text-neutral-200 border-b border-neutral-200 dark:border-neutral-800 ${
          isUnified ? "touch-none" : ""
        }`}
        onPointerDown={isUnified ? onMoveDragStart : undefined}
        onMouseDown={isUnified ? onMoveDragStart : undefined}
        onDoubleClick={!isFloating ? onDoubleClick : undefined}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {/* Extended Context Menu wrapped around Docking Handle */}
          <HotspotContextMenu headerProps={props}>
            <PanelHandle
              panel={panel}
              onDockDragStart={handleDockPointerDown}
              orientation="vertical"
              title="Docking hotspot (Touch: Hold 400ms to dock, drag for move)"
            />
          </HotspotContextMenu>

          <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300 pointer-events-none truncate">
            {panel.title}
          </span>
        </div>

        {/* Action Controls - Single Source of Truth Ownership */}
        <PanelControls
          panel={panel}
          host="subheader"
          isFloating={isFloating}
          onClose={onClose}
          onToggleCollapse={toggleCollapse}
          onToggleFullScreen={onToggleFullScreen}
          onPopout={onPopout}
          onUndock={onUndock}
          onDock={onDock}
          isCollapsed={isCollapsed}
          pos={pos}
        />
      </div>
    </div>
  );
}

/**
 * ExtendedUnifiedHeader (Toolkit Extended)
 * Production-grade unified header tailored for clean desktop workflows and EaZY Zoning.
 * Combines compact 28px titlebar, grip handle docking, move dragging, latent tabs, and peeling.
 *
 * Behaviors:
 * 1. Move Drag: Dragging the toolbar body moves the floating window.
 * 2. Dock Drag: Dragging or holding on the grip handle initiates spatial docking.
 * 3. Latent Tabs: Stacking panels renders tab strip above toolbar row.
 * 4. Tab Peeling: Dragging the grip handle when tabbed peels the active tab cleanly.
 * 5. Adaptive Truncation: Hides title gracefully when panel width is restricted.
 * 6. Context Menu: Right-clicking or clicking the grip handle opens the panel context menu.
 */
export function ExtendedUnifiedHeader(props: HeaderProps) {
  const {
    panel,
    isFloating,
    isFocused,
    onMoveDragStart,
    onDockDragStart,
    onDoubleClick,
    onClose,
    onSelectTab,
    onCloseTab,
    onReorderTabs,
    headerLayout,
    onContextMenu,
    minimalControls = true,
  } = props;

  const containerRef = useRef<HTMLDivElement>(null);
  const initialWidth = panel.floatingPos?.width || (panel.collapseMode === 'icon-only' ? panel.collapsedSize : undefined) || 240;
  const [containerWidth, setContainerWidth] = useState<number>(initialWidth);

  useEffect(() => {
    if (!containerRef.current || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry && entry.contentRect.width > 0) {
        setContainerWidth(entry.contentRect.width);
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const tabPosition = panel.state?.tabPosition || (headerLayout === "row" ? "left" : "top");
  const isVerticalTab = tabPosition === "left" || tabPosition === "right";
  const isVerticalHandle = panel.state?.handleLocation === "left" || panel.state?.handleLocation === "right";
  const isSide = headerLayout === "row" || isVerticalTab || isVerticalHandle;
  const isTab = Boolean(panel.state?.isTab || (panel.state?.tabs && panel.state.tabs.length > 0));

  const tabBorderClass = isVerticalTab
    ? tabPosition === "right" ? "border-l" : "border-r"
    : tabPosition === "bottom" ? "border-t" : "border-b";

  // Touch gesture binding: grip handle activates dock drag (with active tab peel) and NEVER triggers window move
  const { handlePointerDown: handleDockPointerDown } = useTouchHoldGesture({
    panel,
    onDockDragStart: (e) => {
      if (onDockDragStart) {
        const tabs = TabManager.getTabs(panel);
        if (tabs.length > 1) {
          const activeTabId = TabManager.getActiveTabId(panel);
          const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
          const peeled = TabManager.createPeeledTabPanel(panel, activeTab);
          onDockDragStart(e, peeled);
        } else {
          onDockDragStart(e, panel);
        }
      }
    },
    onMoveDragStart: undefined,
    allowMoveFallback: false,
  });

  const handleGripContextMenu = (e: React.MouseEvent) => {
    if (onContextMenu) {
      e.preventDefault();
      e.stopPropagation();
      onContextMenu(e);
    }
  };

  const showCloseBtn = Boolean(onClose && panel.state?.closable !== false);
  const titleChars = (panel.title || "").length;
  const estimatedTitleWidth = Math.max(30, titleChars * 7.5 + 16);
  const occupiedWidth = 24 + (showCloseBtn ? 22 : 0) + 12;
  const canShowTitle = !isTab && !isSide && (containerWidth - occupiedWidth) >= estimatedTitleWidth;

  return (
    <div
      ref={containerRef}
      className={`flex ${
        isSide ? "flex-row h-full" : "flex-col w-full"
      } shrink-0 select-none ${
        isFocused ? "ring-1 ring-sky-500/40" : ""
      }`}
    >
      {/* Tab Strip when stacked */}
      {isTab && (
        <div
          className={`flex ${
            isVerticalTab ? `flex-col h-full ${tabBorderClass} w-[28px]` : `flex-row w-full ${tabBorderClass}`
          } items-center bg-neutral-100/90 dark:bg-[#181818] border-neutral-200 dark:border-neutral-800 shrink-0`}
        >
          <PanelHeader
            panel={panel}
            isTab={true}
            isActive={true}
            position={tabPosition}
            onDoubleClick={onDoubleClick}
            onClose={onClose}
            onSelectTab={onSelectTab}
            onCloseTab={onCloseTab}
            onReorderTabs={onReorderTabs}
            onContextMenu={onContextMenu}
            className={isVerticalTab ? "w-[28px] h-full" : "px-2.5 py-0.5 text-[11px] h-6 border-none flex-1 truncate"}
          />
        </div>
      )}

      {/* Unified Toolbar Row: dragging the row moves the window; grip docks */}
      <div
        data-tauri-drag-region
        data-move-handle="true"
        className={`flex ${
          isSide
            ? "flex-col w-7 h-full py-1 px-1 border-r justify-between items-center"
            : "flex-row w-full h-7 px-1.5 border-b justify-between items-center"
        } bg-neutral-100 dark:bg-[#181818] border-neutral-200 dark:border-neutral-800 select-none touch-none`}
        onPointerDown={(e) => {
          const target = e.target as HTMLElement;
          if (target.closest('[data-dock-handle="true"]') || target.closest(".window-control-btn")) return;
          onMoveDragStart?.(e);
        }}
        onDoubleClick={onDoubleClick}
        onContextMenu={onContextMenu}
      >
        {/* Grip Handle Slot */}
        <div
          onClick={handleGripContextMenu}
          onContextMenu={handleGripContextMenu}
          className="cursor-pointer hover:text-sky-400 transition-colors flex items-center justify-center shrink-0"
          title="Drag to dock / Click for Window Menu"
        >
          <PanelHandle
            panel={panel}
            onDockDragStart={handleDockPointerDown}
            onContextMenu={handleGripContextMenu}
            orientation={isSide ? "vertical" : "horizontal"}
            isEazy={minimalControls}
            className={isSide ? "!w-5 !py-0.5" : "!px-0.5 !py-0.5"}
            title="Drag to dock (Hold in touch mode). Right-click for options."
          />
        </div>

        {/* Center: Adaptive Horizontal Title (Only rendered in wide mode) */}
        {canShowTitle && (
          <div className="flex-1 min-w-0 px-1.5 overflow-hidden flex items-center">
            <span
              className="text-[11px] font-medium tracking-tight text-neutral-600 dark:text-neutral-300 truncate pointer-events-none"
              title={panel.title}
            >
              {panel.title}
            </span>
          </div>
        )}

        {/* Window Controls (Priority #2: Subheader owns controls in Unified mode) */}
        <PanelControls
          panel={panel}
          host="subheader"
          isFloating={isFloating}
          onClose={onClose}
          buttonSize={10}
        />
      </div>
    </div>
  );
}

/**
 * ExtendedCustomHeader (Toolkit Extended)
 * Minimal 28px single-row header chrome without tab strip.
 */
export function ExtendedCustomHeader(props: HeaderProps) {
  const {
    panel,
    onMoveDragStart,
    onDockDragStart,
    onDoubleClick,
    onClose,
    onContextMenu,
    minimalControls = true,
  } = props;

  const handleContextMenu = (e: React.MouseEvent) => {
    if (onContextMenu) {
      e.preventDefault();
      e.stopPropagation();
      onContextMenu(e);
    }
  };

  return (
    <div
      data-tauri-drag-region
      data-move-handle="true"
      className="flex flex-row w-full h-7 items-center justify-between bg-neutral-100 dark:bg-[#181818] border-b border-neutral-200 dark:border-neutral-800 px-1.5 select-none touch-none shrink-0"
      onPointerDown={(e) => {
        const target = e.target as HTMLElement;
        if (target.closest('[data-dock-handle="true"]') || target.closest(".window-control-btn")) return;
        onMoveDragStart?.(e);
      }}
      onDoubleClick={onDoubleClick}
      onContextMenu={handleContextMenu}
    >
      <div className="flex items-center gap-1.5 min-w-0 flex-1">
        <PanelHandle
          panel={panel}
          onDockDragStart={onDockDragStart}
          onContextMenu={handleContextMenu}
          isEazy={minimalControls}
          title="Drag to dock. Right-click for options."
        />
        <span
          className="text-[11px] font-medium tracking-tight text-neutral-600 dark:text-neutral-300 truncate pointer-events-none"
          title={panel.title}
        >
          {panel.title}
        </span>
      </div>

      <PanelControls
        panel={panel}
        host="subheader"
        isFloating={props.isFloating}
        onClose={onClose}
        buttonSize={11}
      />
    </div>
  );
}

export default ExtendedUnifiedHeader;
