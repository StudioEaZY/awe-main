import React from "react";
import { Panel } from "./types";
import { TabManager } from "./TabManager";
import { PanelTitlebar } from "./PanelTitlebar";
import { PanelHeader } from "./PanelHeader";
import { PanelSubheader } from "./PanelSubheader";
import { PanelHandle } from "./PanelHandle";
import { PanelControls } from "./PanelControls";
import { PanelDragEvent, getTouchSlop, hasExceededTouchSlop } from "./touchSlop";
import { X } from "lucide-react";

export interface HeaderProps {
  panel: Panel;
  isFloating: boolean;
  isCollapsed: boolean;
  isFocused: boolean;
  onMoveDragStart: (e: PanelDragEvent) => void;
  onDockDragStart: (e: PanelDragEvent, panelOverride?: Panel) => void;
  onDoubleClick?: (e: PanelDragEvent) => void;
  onUndock?: () => void;
  onToggleFullScreen?: (id: string) => void;
  onPopout?: (id: string, width?: number, height?: number) => void;
  onDock?: (id: string, zone: string) => void;
  toggleCollapse: () => void;
  onClose: (id: string) => void;
  onSelectTab?: (tabId: string) => void;
  onCloseTab?: (tabId: string) => void;
  onReorderTabs?: (fromIndex: number, toIndex: number) => void;
  pos?: { width: number; height: number };
  headerLayout?: "row" | "col";
  onContextMenu?: (e: React.MouseEvent) => void;
  minimalControls?: boolean;
}

export interface UpperHeaderProps {
  panel: Panel;
  isFloating: boolean;
  onClose?: (id: string) => void;
  onDragStart?: (e: PanelDragEvent) => void;
  onDoubleClick?: (e: PanelDragEvent) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  onUndock?: (id: string) => void;
  onToggleFullScreen?: (id: string) => void;
  onPopout?: (id: string, width?: number, height?: number) => void;
  onToggleCollapse?: (id: string) => void;
  isCollapsed?: boolean;
}

/**
 * Baremetal UpperHeader (OS Titlebar)
 * Renders the primary window titlebar where OS control buttons live.
 * By default, this is an actual OS titlebar.
 * Strictly hidden when docked; visible when floating.
 */
export function UpperHeader({
  panel,
  isFloating,
  onClose,
  onDragStart,
  onDoubleClick,
  onContextMenu,
  onUndock,
  onToggleFullScreen,
  onPopout,
  onToggleCollapse,
  isCollapsed,
}: UpperHeaderProps) {
  // 1. UpperHeader (PanelTitlebar): Houses window controls and OS drag.
  // Strictly hidden when docked; visible when floating.
  if (
    !isFloating ||
    panel.type === 'app-frame' ||
    panel.variant === 'app-frame' ||
    panel.state?.suppressTitlebar ||
    panel.headerVariant === 'unified' ||
    panel.headerVariant === 'custom' ||
    panel.headerVariant === 'none'
  ) {
    return null;
  }

  return (
    <PanelTitlebar
      panel={panel}
      isFloating={isFloating}
      onDragStart={onDragStart}
      onDoubleClick={onDoubleClick}
      onClose={onClose}
      onUndock={onUndock}
      onToggleFullScreen={onToggleFullScreen}
      onPopout={onPopout}
      onToggleCollapse={onToggleCollapse}
      isCollapsed={isCollapsed}
      onContextMenu={onContextMenu}
    />
  );
}

/**
 * Helper to dispatch dock drag from PanelHandle:
 * If the panel is a multi-tab stack, peels the active tab out for docking.
 * Otherwise, docks the panel directly.
 */
function triggerGripDockDrag(
  e: PanelDragEvent,
  panel: Panel,
  onDockDragStart: (e: PanelDragEvent, panelOverride?: Panel) => void
) {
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

/**
 * Baremetal CoreHeader (2nd Header + 3rd Subheader for Core Panels)
 * Enforces strict hierarchy:
 * 2. Header (where tabs live; hidden if not tabbed)
 * 3. Subheader (where handles and contextual strips live; always rendered)
 */
export function CoreHeader(props: HeaderProps) {
  const {
    panel,
    isFloating,
    isFocused,
    onMoveDragStart,
    onDockDragStart,
    onDoubleClick,
    onUndock,
    onToggleFullScreen,
    onPopout,
    toggleCollapse,
    onClose,
    onSelectTab,
    onCloseTab,
    onReorderTabs,
    headerLayout,
    onContextMenu,
    minimalControls = false,
  } = props;
  const tabPosition = panel.state?.tabPosition || (headerLayout === "row" ? "left" : "top");
  const isVerticalTab = tabPosition === "left" || tabPosition === "right";
  const isSide = headerLayout === "row" || isVerticalTab;
  const isTab = Boolean(panel.state?.isTab || (panel.state?.tabs && panel.state.tabs.length > 0));

  const tabBorderClass = isVerticalTab
    ? tabPosition === "right" ? "border-l" : "border-r"
    : tabPosition === "bottom" ? "border-t" : "border-b";

  return (
    <div
      className={`flex ${isSide ? "flex-row h-full" : "flex-col w-full"} shrink-0 select-none ${
        isFocused ? "ring-1 ring-sky-500/30" : ""
      }`}
    >
      {/* 2. Header: Where tabs live! Hidden if not tabbed */}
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

      {/* 3. Subheader: Where handles live and controls cascade when docked */}
      <PanelSubheader
        panel={panel}
        orientation={isSide ? "row" : "col"}
        className={`flex ${
          isSide ? "w-5 h-full flex-col justify-start" : "w-full h-5 flex-row justify-between"
        } items-center px-1.5 py-0 bg-neutral-50 dark:bg-[#141414] border-b border-neutral-200 dark:border-neutral-800`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <PanelHandle
            panel={panel}
            onDockDragStart={(e) => {
              e.stopPropagation();
              triggerGripDockDrag(e, panel, onDockDragStart);
            }}
            onContextMenu={onContextMenu}
            orientation={isSide ? "vertical" : "horizontal"}
            isEazy={minimalControls}
            title="Drag to dock (Right-click for options)"
          />
          {!isSide && (
            <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-neutral-200 dark:bg-neutral-800 text-neutral-500 pointer-events-none shrink-0">
              CORE
            </span>
          )}
        </div>

        {/* Priority #2: Controls cascade to Subheader when Titlebar is absent */}
        <PanelControls
          panel={panel}
          host="subheader"
          isFloating={isFloating}
          onClose={onClose}
          onToggleCollapse={toggleCollapse}
          onToggleFullScreen={onToggleFullScreen}
          onPopout={onPopout}
          onUndock={onUndock}
        />
      </PanelSubheader>
    </div>
  );
}

/**
 * Baremetal StandardHeader (2nd Header + 3rd Subheader for Standard Panels)
 * Enforces strict hierarchy:
 * 2. Header (where tabs live; hidden if not tabbed)
 * 3. Subheader (where handles live; always rendered)
 */
export function StandardHeader({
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
  onSelectTab,
  onCloseTab,
  onReorderTabs,
  headerLayout,
  onContextMenu,
  minimalControls = false,
}: HeaderProps) {
  const tabPosition = panel.state?.tabPosition || (headerLayout === "row" ? "left" : "top");
  const isVerticalTab = tabPosition === "left" || tabPosition === "right";
  const isSide = headerLayout === "row" || isVerticalTab;
  const isTab = Boolean(panel.state?.isTab || (panel.state?.tabs && panel.state.tabs.length > 0));

  const tabBorderClass = isVerticalTab
    ? tabPosition === "right" ? "border-l" : "border-r"
    : tabPosition === "bottom" ? "border-t" : "border-b";

  return (
    <div
      className={`flex ${isSide ? "flex-row h-full" : "flex-col w-full"} shrink-0 select-none ${
        isFocused ? "ring-1 ring-sky-500/30" : ""
      }`}
    >
      {/* 2. Header: Where tabs live! Hidden if not tabbed */}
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

      {/* 3. Subheader: Where handles live! */}
      <PanelSubheader
        panel={panel}
        orientation={isSide ? "row" : "col"}
        className={`flex ${
          isSide ? "w-5 h-full flex-col justify-start" : "w-full h-5 flex-row justify-between"
        } items-center px-1.5 py-0 bg-neutral-50 dark:bg-[#141414] border-b border-neutral-200 dark:border-neutral-800`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <PanelHandle
            panel={panel}
            onDockDragStart={(e) => {
              e.stopPropagation();
              triggerGripDockDrag(e, panel, onDockDragStart);
            }}
            onContextMenu={onContextMenu}
            orientation={isSide ? "vertical" : "horizontal"}
            isEazy={minimalControls}
            title="Drag to dock (Right-click for options)"
          />
        </div>
        {/* Priority #2: Controls cascade to Subheader when Titlebar is absent */}
        <PanelControls
          panel={panel}
          host="subheader"
          isFloating={isFloating}
          onClose={onClose}
          onToggleCollapse={toggleCollapse}
          onToggleFullScreen={onToggleFullScreen}
          onPopout={onPopout}
          onUndock={onUndock}
        />
      </PanelSubheader>
    </div>
  );
}

/**
 * Baremetal WindowHeader (Group Window Panel)
 * Enforces strict hierarchy:
 * 2. Header (Tabs live here by default, ALWAYS before Subheader in windows)
 * 3. Subheader (Full-width group handle lives here)
 */
export function WindowHeader({
  panel,
  isFloating,
  isFocused,
  onDockDragStart,
  onDoubleClick,
  onClose,
  onSelectTab,
  onCloseTab,
  onReorderTabs,
  headerLayout,
  onContextMenu,
  minimalControls = false,
}: HeaderProps) {
  const tabPosition = panel.state?.tabPosition || (headerLayout === "row" ? "left" : "top");
  const handleLocation = panel.state?.handleLocation || "top";
  const isVerticalTab = tabPosition === "left" || tabPosition === "right";
  const isVerticalHandle = handleLocation === "left" || handleLocation === "right";
  const isSide = headerLayout === "row" || isVerticalTab || isVerticalHandle;
  const isTab = Boolean(panel.state?.isTab || (panel.state?.tabs && panel.state.tabs.length > 0));

  const tabBorderClass = isVerticalTab
    ? tabPosition === "right" ? "border-l" : "border-r"
    : tabPosition === "bottom" ? "border-t" : "border-b";

  return (
    <div
      className={`flex ${isSide ? "flex-row h-full" : "flex-col w-full"} shrink-0 select-none ${
        isFocused ? "ring-1 ring-sky-500/30" : ""
      }`}
    >
      {/* 2. Header: Where tabs live! Hidden if not tabbed */}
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

      {/* 3. Subheader: Where handles live! */}
      <PanelSubheader
        panel={panel}
        orientation={isSide ? "row" : "col"}
        className={`flex ${
          isSide ? "w-4 h-full" : "w-full h-4"
        } items-center justify-center p-0 overflow-hidden bg-neutral-100 dark:bg-[#1a1a1a]`}
      >
        <PanelHandle
          panel={panel}
          onDockDragStart={(e) => {
            e.stopPropagation();
            onDockDragStart(e);
          }}
          onContextMenu={onContextMenu}
          orientation={isSide ? "vertical" : "horizontal"}
          gripType="full-width"
          className="w-full h-full flex-1"
          title="Drag group to dock (Right-click for options)"
        />
      </PanelSubheader>
    </div>
  );
}

/**
 * Baremetal UnifiedHeader
 * Unifies titlebar + header + subheader into a single compact toolbar row.
 * Used for Photoshop tools, quick actions, or minimal status bars.
 * When converted to tabs (isTab: true), renders the PanelHeader tab strip.
 */
export function UnifiedHeader({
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
  minimalControls = false,
}: HeaderProps) {
  const tabPosition = panel.state?.tabPosition || (headerLayout === "row" ? "left" : "top");
  const isVerticalTab = tabPosition === "left" || tabPosition === "right";
  const isSide = headerLayout === "row" || isVerticalTab;
  const isTab = Boolean(panel.state?.isTab || (panel.state?.tabs && panel.state.tabs.length > 0));

  const tabBorderClass = isVerticalTab
    ? tabPosition === "right" ? "border-l" : "border-r"
    : tabPosition === "bottom" ? "border-t" : "border-b";

  return (
    <div
      className={`flex ${
        isSide ? "flex-row h-full" : "flex-col w-full"
      } shrink-0 select-none ${
        isFocused ? "ring-1 ring-sky-500/30" : ""
      }`}
    >
      {/* 2. Header: Where tabs live! Hidden if not tabbed */}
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

      {/* Unified Handle + Controls Row */}
      <div
        className={`flex ${
          isSide ? "flex-col w-6 h-full py-1" : "flex-row w-full h-6"
        } items-center justify-between bg-neutral-100 dark:bg-[#1a1a1a] border-${
          isSide ? "r" : "b"
        } border-neutral-200 dark:border-neutral-800 px-1 select-none touch-none`}
        onPointerDown={onMoveDragStart}
        onMouseDown={onMoveDragStart}
        onDoubleClick={onDoubleClick}
        onContextMenu={onContextMenu}
      >
        <div className={`flex items-center gap-1 min-w-0 flex-1 ${isSide ? "flex-col" : "truncate"}`}>
          <PanelHandle
            panel={panel}
            onDockDragStart={(e) => {
              e.stopPropagation();
              const isTouchActive = typeof document !== 'undefined' && document.documentElement.getAttribute('data-awe-touch-mode') === 'true';
              if (!isTouchActive) {
                triggerGripDockDrag(e, panel, onDockDragStart);
                return;
              }

              const startX = e.clientX;
              const startY = e.clientY;
              const slop = getTouchSlop(e);
              let gestureMoved = false;

              const timer = setTimeout(() => {
                if (!gestureMoved) {
                  if (typeof navigator !== 'undefined' && navigator.vibrate) {
                    try { navigator.vibrate(40); } catch {}
                  }
                  cleanup();
                  triggerGripDockDrag(e, panel, onDockDragStart);
                }
              }, 400);

              const onMove = (moveEv: PointerEvent) => {
                const dx = moveEv.clientX - startX;
                const dy = moveEv.clientY - startY;
                if (hasExceededTouchSlop(dx, dy, slop)) {
                  clearTimeout(timer);
                  gestureMoved = true;
                  cleanup();
                  triggerGripDockDrag(e, panel, onDockDragStart);
                }
              };

              const cleanup = () => {
                clearTimeout(timer);
                window.removeEventListener('pointermove', onMove);
                window.removeEventListener('pointerup', cleanup);
                window.removeEventListener('pointercancel', cleanup);
              };

              window.addEventListener('pointermove', onMove);
              window.addEventListener('pointerup', cleanup);
              window.addEventListener('pointercancel', cleanup);
            }}
            onContextMenu={onContextMenu}
            orientation={isSide ? "vertical" : "horizontal"}
            isEazy={minimalControls}
            title="Drag to move (Hold 400ms to dock)"
          />
          {!isSide && (
            <span className="text-[11px] font-medium text-neutral-600 dark:text-neutral-300 truncate pointer-events-none">
              {panel.title}
            </span>
          )}
        </div>

        <PanelControls
          panel={panel}
          host="subheader"
          isFloating={isFloating}
          onClose={onClose}
        />
      </div>
    </div>
  );
}

/**
 * Master PanelHeaderComponent
 * Resolves the appropriate header based on panel headerVariant, panel.headerComponent, or panel role.
 * Follows strict deterministic resolution:
 * 1. Direct descriptor slot injection (`panel.headerComponent`) has absolute precedence.
 * 2. Explicit suppression / shell variants ('app-shell', 'custom', 'none') are suppressed.
 * 3. Built-in variants and roles ('unified', 'window', 'standard', 'core') are resolved deterministically.
 */
export function PanelHeaderComponent(props: HeaderProps) {
  const { panel } = props;

  // 1. Direct slot model: panel.headerComponent takes highest precedence
  if (panel.headerComponent) {
    if (typeof panel.headerComponent === "function") {
      const CustomComp = panel.headerComponent as React.ComponentType<HeaderProps>;
      return <CustomComp {...props} />;
    }
    if (React.isValidElement(panel.headerComponent)) {
      return <>{panel.headerComponent}</>;
    }
  }

  // 2. Handle explicit suppression / shell variants
  if (
    panel.headerVariant === "custom" ||
    panel.headerVariant === "app-shell" ||
    panel.headerVariant === "app-frame" ||
    panel.headerVariant === "none" ||
    panel.type === "app-frame" ||
    panel.variant === "app-frame"
  ) {
    return null;
  }

  if (panel.headerVariant === "unified") {
    return <UnifiedHeader {...props} />;
  }

  const variant = panel.variant || "core";
  if (variant === "window") {
    return <WindowHeader {...props} />;
  }
  if (variant === "standard") {
    return <StandardHeader {...props} />;
  }
  return <CoreHeader {...props} />;
}
