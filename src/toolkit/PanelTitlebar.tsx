import React, { useRef } from "react";
import { Panel } from "./types";
import { PanelDragEvent, getTouchSlop } from "./touchSlop";
import { PanelControls } from "./PanelControls";
import {
  getHostDragRegionAttributes,
  handleHostDragPointerDown,
  handleHostDragDoubleClick,
} from "./platform";

export interface PanelTitlebarProps {
  panel: Panel;
  isFloating?: boolean;
  onDragStart?: (e: PanelDragEvent) => void;
  onDoubleClick?: (e: PanelDragEvent) => void;
  onClose?: (id: string) => void;
  onUndock?: (id: string) => void;
  onToggleFullScreen?: (id: string) => void;
  onPopout?: (id: string, width?: number, height?: number) => void;
  onToggleCollapse?: (id: string) => void;
  isCollapsed?: boolean;
  className?: string;
  children?: React.ReactNode;
  onContextMenu?: (e: React.MouseEvent) => void;
}

/**
 * Baremetal PanelTitlebar Primitive
 * Responsible for window/panel drag movement and window controls by default.
 * Can be replaced by or unified with PanelHeader.
 * Supports mouse, pen, and touch pointers with Android touch slop tap/double-tap detection.
 */
export const PanelTitlebar: React.FC<PanelTitlebarProps> = ({
  panel,
  isFloating = false,
  onDragStart,
  onDoubleClick,
  onClose,
  onUndock,
  onToggleFullScreen,
  onPopout,
  onToggleCollapse,
  isCollapsed = false,
  className = "",
  children,
  onContextMenu,
}) => {
  // App frame delegates its dragging to the registered native host shell bridge
  const isAppFrame = panel.variant === "app-frame" || panel.type === "app-frame";
  const hostDragAttrs = getHostDragRegionAttributes(isAppFrame);
  const lastTapRef = useRef({ time: 0, x: 0, y: 0 });

  const handleTitlebarPointerDown = (e: React.PointerEvent) => {
    if (isAppFrame && handleHostDragPointerDown(e)) {
      return;
    }
    onDragStart?.(e);
  };

  const handleTitlebarDoubleClick = (e: React.MouseEvent) => {
    if (isAppFrame && handleHostDragDoubleClick(e)) {
      return;
    }
    onDoubleClick?.(e);
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    if (onContextMenu) {
      e.preventDefault();
      e.stopPropagation();
      onContextMenu(e);
    }
  };

  // Android-style tap / double-tap detection for touch and pen
  const handlePointerUp = (e: React.PointerEvent) => {
    if (!onDoubleClick) return;
    const now = Date.now();
    const prev = lastTapRef.current;
    const dt = now - prev.time;
    const dx = Math.abs(e.clientX - prev.x);
    const dy = Math.abs(e.clientY - prev.y);
    const slop = getTouchSlop(e);

    if (dt > 40 && dt < 350 && dx <= slop && dy <= slop) {
      onDoubleClick(e);
      lastTapRef.current = { time: 0, x: 0, y: 0 };
    } else {
      lastTapRef.current = { time: now, x: e.clientX, y: e.clientY };
    }
  };

  return (
    <div
      onPointerDown={handleTitlebarPointerDown}
      onMouseDown={!isAppFrame ? onDragStart : undefined}
      onPointerUp={handlePointerUp}
      onDoubleClick={handleTitlebarDoubleClick}
      onContextMenu={handleContextMenu}
      {...hostDragAttrs}
      className={`flex items-center justify-between h-6 w-full bg-neutral-200 dark:bg-[#1a1a1a] select-none text-[11px] px-2 border-b border-neutral-300 dark:border-neutral-800 shrink-0 ${
        onDragStart && !isAppFrame
          ? "cursor-move active:cursor-grabbing touch-none hover:bg-neutral-300 dark:hover:bg-[#222]"
          : ""
      } transition-colors ${className}`}
      title={onDragStart ? "Drag to move (Double-tap/click to toggle)" : undefined}
    >
      <div className="flex items-center gap-1.5 min-w-0 flex-1 truncate font-medium text-neutral-600 dark:text-neutral-300 pointer-events-none">
        {panel.variant === "core" && <span className="w-1.5 h-1.5 rounded-full bg-sky-500 shrink-0" title="Core Panel" />}
        {panel.variant === "window" && <span className="w-1.5 h-1.5 rounded-full bg-neutral-400 dark:bg-neutral-500 shrink-0" title="Group Window" />}
        {panel.variant === "standard" && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500/70 shrink-0" title="Standard Panel" />}
        <span className="truncate">{panel.title}</span>
        {children}
      </div>

      {/* Window Controls (Priority #1: Titlebar Hogs Controls when active) */}
      <PanelControls
        panel={panel}
        host="titlebar"
        isFloating={isFloating}
        onClose={onClose}
        onToggleFullScreen={onToggleFullScreen}
        onPopout={onPopout}
        onUndock={onUndock}
        onToggleCollapse={onToggleCollapse}
        isCollapsed={isCollapsed}
      />
    </div>
  );
};

export default PanelTitlebar;
