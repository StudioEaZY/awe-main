import React from 'react';
import { Panel } from '../../../toolkit/types';
import { PanelHandle } from '../../../toolkit/PanelHandle';
import { PanelDragEvent } from '../../../toolkit/touchSlop';
import { getHostDragRegionAttributes } from '../../../toolkit/platform';
import { useTouchHoldGesture, TouchSafeCloseButton } from '../touch-mode';

export interface CircleTopHeaderProps {
  panel: Panel;
  onClose?: (id: string) => void;
  onDockDragStart?: (e: PanelDragEvent) => void;
  onMoveDragStart?: (e: PanelDragEvent) => void;
  onContextMenu?: (e: React.MouseEvent, panel: Panel) => void;
  touchMode?: boolean;
}

/**
 * CircleTopHeader (Variant 1: Top Floating Satellite)
 * A compact unified pill header floating gracefully at the top of the circular HUD.
 * 
 * Overflow & Clipping Trap Mitigation:
 * Because this header is positioned above the circular body, the parent container
 * is strictly styled with `overflow-visible` so the top pill is never clipped by
 * the circle's border-radius or container boundaries.
 */
export const CircleTopHeader: React.FC<CircleTopHeaderProps> = ({
  panel,
  onClose,
  onDockDragStart,
  onMoveDragStart,
  onContextMenu,
  touchMode = true,
}) => {
  // Hook into touch hold gesture if touchMode is active
  const { handlePointerDown } = useTouchHoldGesture({
    panel,
    onDockDragStart: onDockDragStart || (() => {}),
    onMoveDragStart: onMoveDragStart || onDockDragStart || (() => {}),
    isTouchModeOverride: touchMode,
  });

  const effectiveDragHandler = onMoveDragStart ? handlePointerDown : onDockDragStart;

  return (
    <div
      data-move-handle="true"
      {...getHostDragRegionAttributes(true)}
      onPointerDown={(e) => {
        const target = e.target as HTMLElement;
        if (!target.closest('.window-control-btn') && !target.closest('[data-dock-handle="true"]')) {
          if (onMoveDragStart) {
            onMoveDragStart(e);
          }
        }
      }}
      onContextMenu={(e) => {
        if (onContextMenu) {
          e.preventDefault();
          e.stopPropagation();
          onContextMenu(e, panel);
        }
      }}
      className="absolute -top-7 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-neutral-900/95 border border-neutral-700/80 shadow-lg text-neutral-200 backdrop-blur-md select-none pointer-events-auto shrink-0 transition-transform hover:scale-[1.02] cursor-move"
      title="Header Handle: Drag anywhere to move window (Hold grip 400ms to dock, Right-click for options)"
    >
      {/* 2x3 Tactile Grip Handle */}
      <div
        data-dock-handle="true"
        onPointerDown={effectiveDragHandler}
        className="cursor-move active:cursor-grabbing text-neutral-400 hover:text-sky-400 flex items-center"
      >
        <PanelHandle
          panel={panel}
          orientation="horizontal"
          explicitGripType="dots-2x3"
          onDockDragStart={effectiveDragHandler}
          onContextMenu={(e) => onContextMenu?.(e, panel)}
          className="p-0.5 hover:bg-neutral-800 rounded-sm"
        />
      </div>

      {/* Title */}
      <span className="text-[11px] font-medium tracking-tight text-neutral-300 max-w-[100px] truncate pointer-events-none">
        {panel.title || 'Radial Dial'}
      </span>

      {/* Close button */}
      {onClose && (
        <TouchSafeCloseButton
          panelId={panel.id}
          onClose={onClose}
          title="Close Radial Dial"
          className="w-4 h-4 ml-0.5 flex items-center justify-center rounded-full text-neutral-400 hover:text-red-400 hover:bg-neutral-800 transition-colors"
        />
      )}
    </div>
  );
};

export default CircleTopHeader;
