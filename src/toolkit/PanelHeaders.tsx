import React from "react";
import { Panel } from "./types";
import { TabManager } from "./TabManager";
import { PanelTitlebar } from "./PanelTitlebar";
import { PanelHeader } from "./PanelHeader";
import { PanelSubheader } from "./PanelSubheader";
import { PanelHandle } from "./PanelHandle";
import { PanelControls } from "./PanelControls";
import { PanelDragEvent, getTouchSlop, hasExceededTouchSlop, TOUCH_SLOP } from "./touchSlop";
import { globalShapeRegistry } from "./ShapeRegistry";

export interface HeaderCompositionSlots {
  beforeHandle?: React.ReactNode;
  afterHandle?: React.ReactNode;
  controls?: React.ReactNode | null;
}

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
  onArmDock?: (panel: Panel | null) => void;
  isArmed?: boolean;
  className?: string;
  onToggleCollapse?: (id: string, opts?: { deep?: boolean }) => void;
  slots?: HeaderCompositionSlots;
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

export type HeaderRenderer = (props: HeaderProps) => React.ReactNode;

const customHeaderVariants = new Map<string, HeaderRenderer>();

export function registerHeaderVariant(id: string, renderer: HeaderRenderer): void {
  customHeaderVariants.set(id, renderer);
}

export function unregisterHeaderVariant(id: string): void {
  customHeaderVariants.delete(id);
}

export function getHeaderVariant(id: string): HeaderRenderer | undefined {
  return customHeaderVariants.get(id);
}

export function hasHeaderVariant(id: string): boolean {
  return customHeaderVariants.has(id);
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
    panel.headerVariant === 'none' ||
    (panel.headerVariant && hasHeaderVariant(panel.headerVariant))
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
export function triggerGripDockDrag(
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

let lastArmTimestamp = 0;

/**
 * Returns true if Touch Mode or Simulated Touch is globally active
 */
export function isTouchModeActive(): boolean {
  if (typeof document === 'undefined') return false;
  return (
    document.documentElement.getAttribute('data-awe-touch-mode') === 'true' ||
    document.documentElement.getAttribute('data-awe-simulated-touch') === 'true'
  );
}

/**
 * Resolves the contextual tooltip for grip handles:
 * - Touch Mode: describes tap-to-arm and un-armed move drag
 * - Desktop Mode: describes drag-to-dock and context menu (never arming)
 */
export function getGripTooltip(isArmed = false): string {
  if (!isTouchModeActive()) {
    return 'Drag to dock (Right-click for options)';
  }
  return isArmed
    ? 'Armed for docking. Tap to disarm or drag to dock.'
    : 'Drag to move. Tap to arm docking.';
}

/**
 * Universal toggle arm helper across all panel headers
 */
export function togglePanelArm(panel: Panel, onArmDock?: (panel: Panel | null) => void, isArmed = false) {
  if (!onArmDock) return;
  const isTouchActive = isTouchModeActive();
  // In desktop mode (Touch Mode OFF), arming is strictly disabled (only disarming an existing armed state is permitted)
  if (!isTouchActive && !isArmed) return;

  const now = Date.now();
  if (now - lastArmTimestamp < 50) return;
  lastArmTimestamp = now;
  onArmDock(isArmed ? null : panel);
  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    try {
      navigator.vibrate(isArmed ? [15] : [30, 20]);
    } catch {}
  }
}

/**
 * Unified Pointer & Touch Interaction for PanelHandle:
 * In Desktop (Mouse/Pen): Dragging immediately initiates dock drag. Clicking NEVER arms.
 * In Touch Mode (Armed Docking):
 * 1. Tapping (pointerup without moving > touch slop) arms or disarms docking (`onArmDock`).
 * 2. Dragging while NOT armed immediately falls back to window move drag (zero accidental docks).
 * 3. Dragging while armed initiates live spatial dock-drag.
 * Zero hold timers, zero delays.
 */
export function handleGripPointerDown(
  e: PanelDragEvent,
  panel: Panel,
  onDockDragStart: (e: PanelDragEvent, panelOverride?: Panel) => void,
  onMoveDragStart?: (e: PanelDragEvent) => void,
  onArmDock?: (panel: Panel | null) => void,
  isArmed = false
) {
  e.stopPropagation();
  const isTouchActive = isTouchModeActive();

  // 1. DESKTOP MODE (Touch Mode OFF):
  // Immediate live dock drag on grip handle for all pointer types (mouse, pen, touch).
  // Passes original pointerdown event to onDockDragStart (handlePanelDragStart),
  // which listens for drag displacement and starts spatial docking, while clicks/taps without movement are clean no-ops that never arm.
  if (!isTouchActive) {
    triggerGripDockDrag(e, panel, onDockDragStart);
    return;
  }

  // 2. TOUCH MODE (Touch Mode ON):
  // If already armed: dragging initiates immediate dock drag
  if (isArmed) {
    (e as any).startImmediate = true;
    triggerGripDockDrag(e, panel, onDockDragStart);
    return;
  }

  // If un-armed in Touch Mode:
  // Disambiguate tap-to-arm vs un-armed move fallback
  const startX = e.clientX;
  const startY = e.clientY;
  const startTime = Date.now();
  const slop = getTouchSlop(e);
  let gestureMoved = false;

  const onMove = (moveEv: PointerEvent) => {
    const dx = moveEv.clientX - startX;
    const dy = moveEv.clientY - startY;
    if (!gestureMoved && hasExceededTouchSlop(dx, dy, slop)) {
      gestureMoved = true;
      cleanup();
      // In touch mode: Dragging without arming -> window move drag
      (moveEv as any).isTouchMoveFallback = true;
      onMoveDragStart?.(moveEv as any);
    }
  };

  const onUp = () => {
    cleanup();
    if (!gestureMoved) {
      const elapsed = Date.now() - startTime;
      if (elapsed < 600) {
        togglePanelArm(panel, onArmDock, isArmed);
      }
    }
  };

  const cleanup = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
  };

  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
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
    onToggleCollapse,
    toggleCollapse,
    onClose,
    onSelectTab,
    onCloseTab,
    onReorderTabs,
    headerLayout,
    onContextMenu,
    minimalControls = false,
    onArmDock,
    isArmed = false,
    slots,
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
          {slots?.beforeHandle}
          <PanelHandle
            panel={panel}
            onDockDragStart={(e) =>
              handleGripPointerDown(e, panel, onDockDragStart, onMoveDragStart, onArmDock, isArmed)
            }
            onDoubleClick={
              panel.state?.doubleClickToCollapse === false
                ? undefined
                : (e) => (onToggleCollapse ? onToggleCollapse(panel.id, { deep: e.shiftKey }) : toggleCollapse?.())
            }
            onContextMenu={onContextMenu}
            orientation={isSide ? "vertical" : "horizontal"}
            isEazy={minimalControls}
            className={isArmed ? "!text-sky-400 bg-sky-500/20 ring-1 ring-sky-400 rounded animate-pulse" : ""}
            title={getGripTooltip(isArmed)}
          />
          {slots?.afterHandle}
          {!isSide && (
            <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-neutral-200 dark:bg-neutral-800 text-neutral-500 pointer-events-none shrink-0">
              CORE
            </span>
          )}
        </div>

        {/* Priority #2: Controls cascade to Subheader when Titlebar is absent */}
        {slots?.controls !== undefined ? (
          slots.controls
        ) : (
          <PanelControls
            panel={panel}
            host="subheader"
            isFloating={isFloating}
            controlFilter={panel.state?.controlFilter}
            onClose={onClose}
            onToggleCollapse={onToggleCollapse ?? (() => toggleCollapse?.())}
            onToggleFullScreen={onToggleFullScreen}
            onPopout={onPopout}
            onUndock={onUndock}
          />
        )}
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
  onToggleCollapse,
  toggleCollapse,
  onClose,
  onSelectTab,
  onCloseTab,
  onReorderTabs,
  headerLayout,
  onContextMenu,
  minimalControls = false,
  onArmDock,
  isArmed = false,
  slots,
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
          {slots?.beforeHandle}
          <PanelHandle
            panel={panel}
            onDockDragStart={(e) =>
              handleGripPointerDown(e, panel, onDockDragStart, onMoveDragStart, onArmDock, isArmed)
            }
            onDoubleClick={
              panel.state?.doubleClickToCollapse === false
                ? undefined
                : (e) => (onToggleCollapse ? onToggleCollapse(panel.id, { deep: e.shiftKey }) : toggleCollapse?.())
            }
            onContextMenu={onContextMenu}
            orientation={isSide ? "vertical" : "horizontal"}
            isEazy={minimalControls}
            className={isArmed ? "!text-sky-400 bg-sky-500/20 ring-1 ring-sky-400 rounded animate-pulse" : ""}
            title={getGripTooltip(isArmed)}
          />
          {slots?.afterHandle}
        </div>
        {/* Priority #2: Controls cascade to Subheader when Titlebar is absent */}
        {slots?.controls !== undefined ? (
          slots.controls
        ) : (
          <PanelControls
            panel={panel}
            host="subheader"
            isFloating={isFloating}
            controlFilter={panel.state?.controlFilter}
            onClose={onClose}
            onToggleCollapse={onToggleCollapse ?? (() => toggleCollapse?.())}
            onToggleFullScreen={onToggleFullScreen}
            onPopout={onPopout}
            onUndock={onUndock}
          />
        )}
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
  onToggleCollapse,
  toggleCollapse,
  onClose,
  onSelectTab,
  onCloseTab,
  onReorderTabs,
  headerLayout,
  onContextMenu,
  minimalControls = false,
  onMoveDragStart,
  onArmDock,
  isArmed = false,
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
          onDockDragStart={(e) =>
            handleGripPointerDown(e, panel, onDockDragStart, onMoveDragStart, onArmDock, isArmed)
          }
          onDoubleClick={
            panel.state?.doubleClickToCollapse === false
              ? undefined
              : (e) => (onToggleCollapse ? onToggleCollapse(panel.id, { deep: e.shiftKey }) : toggleCollapse?.())
          }
          onContextMenu={onContextMenu}
          orientation={isSide ? "vertical" : "horizontal"}
          gripType="full-width"
          className={`w-full h-full flex-1 ${isArmed ? "!text-sky-400 bg-sky-500/20 ring-1 ring-sky-400 rounded animate-pulse" : ""}`}
          title={getGripTooltip(isArmed)}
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
  onToggleCollapse,
  toggleCollapse,
  onToggleFullScreen,
  onPopout,
  onUndock,
  onSelectTab,
  onCloseTab,
  onReorderTabs,
  headerLayout,
  onContextMenu,
  minimalControls = false,
  onArmDock,
  isArmed = false,
  slots,
}: HeaderProps) {
  const tabPosition = panel.state?.tabPosition || (headerLayout === "row" ? "left" : "top");
  const isVerticalTab = tabPosition === "left" || tabPosition === "right";
  const isSide = headerLayout === "row" || isVerticalTab || (panel.variant === "standard" && panel.state?.orientation === "row");
  const isTab = Boolean(panel.state?.isTab || (panel.state?.tabs && panel.state.tabs.length > 0));

  const sizing = panel.state?.sizing;
  const discreteWidths = Array.isArray(sizing?.discreteWidths) ? sizing.discreteWidths : undefined;
  const discreteIdx = typeof panel.state?.activeDiscreteIdx === "number" ? panel.state.activeDiscreteIdx : 0;
  const intrinsicMaxWidth =
    !isFloating && panel.variant === "standard" && !isSide && sizing?.dockedSizing !== "flex"
      ? (discreteWidths?.[discreteIdx] ?? (typeof sizing?.minWidth === "number" ? sizing.minWidth : panel.state?.collapsedSize))
      : undefined;

  const tabBorderClass = isVerticalTab
    ? tabPosition === "right" ? "border-l" : "border-r"
    : tabPosition === "bottom" ? "border-t" : "border-b";

  return (
    <div
      style={intrinsicMaxWidth ? { maxWidth: intrinsicMaxWidth } : undefined}
      className={`flex ${
        isSide ? "flex-row h-full" : "flex-col w-full max-w-full min-w-0"
      } shrink-0 select-none overflow-hidden ${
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
          isSide ? "flex-col w-6 h-full py-1" : "flex-row w-full max-w-full min-w-0 h-6 overflow-hidden"
        } items-center justify-between bg-neutral-100 dark:bg-[#1a1a1a] border-${
          isSide ? "r" : "b"
        } border-neutral-200 dark:border-neutral-800 px-1 select-none touch-none`}
        onPointerDown={(e) => {
          const target = e.target as HTMLElement;
          if (target.closest(".window-control-btn")) return;
          if (target.closest('[data-dock-handle="true"]')) return;
          if (isArmed) {
            triggerGripDockDrag(e, panel, onDockDragStart);
            return;
          }
          if (isFloating) onMoveDragStart?.(e);
        }}
        onDoubleClick={onDoubleClick}
        onContextMenu={onContextMenu}
      >
        <div className={`flex items-center gap-1 min-w-0 flex-1 ${isSide ? "flex-col" : "truncate"}`}>
          {slots?.beforeHandle}
          <PanelHandle
            panel={panel}
            onDockDragStart={(e) =>
              handleGripPointerDown(e, panel, onDockDragStart, onMoveDragStart, onArmDock, isArmed)
            }
            onDoubleClick={
              panel.state?.doubleClickToCollapse === false
                ? undefined
                : (e) => (onToggleCollapse ? onToggleCollapse(panel.id, { deep: e.shiftKey }) : toggleCollapse?.())
            }
            onContextMenu={onContextMenu}
            orientation={isSide ? "vertical" : "horizontal"}
            isEazy={minimalControls}
            className={isArmed ? "!text-sky-400 bg-sky-500/20 ring-1 ring-sky-400 rounded animate-pulse" : ""}
            title={getGripTooltip(isArmed)}
          />
          {slots?.afterHandle}
          {!isSide && (intrinsicMaxWidth === undefined || intrinsicMaxWidth > 96) && (
            <span className="text-[11px] font-medium text-neutral-600 dark:text-neutral-300 truncate pointer-events-none">
              {panel.title}
            </span>
          )}
        </div>

        {slots?.controls !== undefined ? (
          slots.controls
        ) : (
          <PanelControls
            panel={panel}
            host="subheader"
            isFloating={isFloating}
            shouldRender={true}
            controlFilter={panel.state?.controlFilter !== undefined ? panel.state.controlFilter : ['close']}
            onClose={onClose}
            onToggleCollapse={onToggleCollapse ?? (() => toggleCollapse?.())}
            onToggleFullScreen={onToggleFullScreen}
            onPopout={onPopout}
            onUndock={onUndock}
          />
        )}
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
  const { panel, isFloating } = props;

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

  // Custom shaped panels (e.g. Circle, Spline, Polygon) revert cleanly to their base variant
  // header when docked unless `defaultDockedBehavior === 'preserve-shape'` or `dockedBehavior === 'keep-custom'`.
  const isCustomShape = globalShapeRegistry.isCustomShape(panel);
  const revertCustomShapeWhenDocked =
    isCustomShape && !globalShapeRegistry.shouldUseCustomShapeLayout(panel, isFloating);
  const effectiveHeaderVariant = revertCustomShapeWhenDocked
    ? (panel.state?.dockedHeaderVariant as string | undefined) ||
      (customHeaderVariants.has("unified") ? "unified" : "default")
    : panel.headerVariant;

  // 2. Custom registered header variant hook
  if (effectiveHeaderVariant && customHeaderVariants.has(effectiveHeaderVariant)) {
    const customRenderer = customHeaderVariants.get(effectiveHeaderVariant)!;
    return <>{customRenderer(props)}</>;
  }

  // 3. Handle explicit suppression / shell variants
  if (
    effectiveHeaderVariant === "custom" ||
    effectiveHeaderVariant === "app-shell" ||
    effectiveHeaderVariant === "app-frame" ||
    effectiveHeaderVariant === "none" ||
    panel.type === "app-frame" ||
    panel.variant === "app-frame"
  ) {
    return null;
  }

  if (effectiveHeaderVariant === "unified") {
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
