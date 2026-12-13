import React, { useState } from "react";
import { PanelHandle, PanelHandleProps } from "../../toolkit/PanelHandle";
import { PanelContextMenu, ContextMenuActions, ContextMenuItem } from "./PanelContextMenu";
import { PanelDragEvent } from "../../toolkit/touchSlop";
import { useTouchHoldGesture } from "./touch-mode";

export interface ExtendedPanelHandleProps extends Omit<PanelHandleProps, "onContextMenu"> {
  actions: ContextMenuActions;
  customMenuItems?: ContextMenuItem[];
  onMoveDragStart?: (e: PanelDragEvent) => void;
}

/**
 * ExtendedPanelHandle (Toolkit Extended)
 * Reusable drop-in docking handle for Toolkit Extended.
 * Wraps the baremetal PanelHandle with rich context menu support and
 * Touch Mode 400ms press-and-hold docking gating when onMoveDragStart is provided.
 */
export const ExtendedPanelHandle: React.FC<ExtendedPanelHandleProps> = ({
  panel,
  actions,
  customMenuItems,
  onDockDragStart,
  onMoveDragStart,
  orientation,
  className,
  title = "Drag to dock (Right-click for options)",
  children,
}) => {
  const [menuPos, setMenuPos] = useState<{ x: number; y: number } | null>(null);

  // If onMoveDragStart is provided, hook into Touch Mode 400ms hold gating
  const { handlePointerDown: handleTouchGatedDragStart } = useTouchHoldGesture({
    panel,
    onDockDragStart: onDockDragStart ?? (() => {}),
    onMoveDragStart: onMoveDragStart || onDockDragStart,
  });

  const effectiveDragStart = onMoveDragStart ? handleTouchGatedDragStart : onDockDragStart;

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setMenuPos({ x: e.clientX, y: e.clientY });
  };

  return (
    <>
      <PanelHandle
        panel={panel}
        onDockDragStart={effectiveDragStart}
        onContextMenu={handleContextMenu}
        orientation={orientation}
        className={className}
        title={title}
      >
        {children}
      </PanelHandle>

      {menuPos && (
        <PanelContextMenu
          panel={panel}
          x={menuPos.x}
          y={menuPos.y}
          actions={actions}
          onCloseMenu={() => setMenuPos(null)}
          customItems={customMenuItems}
        />
      )}
    </>
  );
};

export default ExtendedPanelHandle;
