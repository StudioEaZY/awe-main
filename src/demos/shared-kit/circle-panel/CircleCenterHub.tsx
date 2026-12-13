import React from 'react';
import { Panel } from '../../../toolkit/types';
import { PanelHandle } from '../../../toolkit/PanelHandle';
import { PanelDragEvent } from '../../../toolkit/touchSlop';
import { getHostDragRegionAttributes } from '../../../toolkit/platform';
import { useTouchHoldGesture, TouchSafeCloseButton } from '../touch-mode';

export interface CircleCenterHubProps {
  panel: Panel;
  hubSize?: number;
  onClose?: (id: string) => void;
  onDockDragStart?: (e: PanelDragEvent) => void;
  onMoveDragStart?: (e: PanelDragEvent) => void;
  onContextMenu?: (e: React.MouseEvent, panel: Panel) => void;
  touchMode?: boolean;
  centerContent?: React.ReactNode;
}

/**
 * CircleCenterHub (Variant 2: Center Hub Core)
 * The unified header controls and 2x3 grip handle live directly in the concentric center of the circle.
 * To move the radial panel or initiate docking, the user touches and drags this central hub.
 */
export const CircleCenterHub: React.FC<CircleCenterHubProps> = ({
  panel,
  hubSize = 56,
  onClose,
  onDockDragStart,
  onMoveDragStart,
  onContextMenu,
  touchMode = true,
  centerContent,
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
      style={{
        width: `${hubSize}px`,
        height: `${hubSize}px`,
      }}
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
      className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 rounded-full bg-neutral-900 border border-neutral-700/80 shadow-md flex flex-col items-center justify-center p-1 select-none pointer-events-auto transition-transform hover:scale-105 group cursor-move"
      title="Center Hub Handle: Drag to move (Hold grip 400ms to dock, Right-click for options)"
    >
      {/* 2x3 Grip Handle */}
      <div
        data-dock-handle="true"
        onPointerDown={effectiveDragHandler}
        className="cursor-move active:cursor-grabbing text-neutral-400 group-hover:text-sky-400 transition-colors flex items-center justify-center"
      >
        <PanelHandle
          panel={panel}
          orientation="horizontal"
          explicitGripType="dots-2x3"
          onDockDragStart={effectiveDragHandler}
          onContextMenu={(e) => onContextMenu?.(e, panel)}
          className="p-1 hover:bg-neutral-800 rounded-sm"
        />
      </div>

      {centerContent ? (
        centerContent
      ) : (
        <span className="text-[9px] font-mono text-neutral-400 uppercase tracking-tighter truncate max-w-[48px] pointer-events-none mt-0.5">
          {panel.title ? panel.title.slice(0, 6) : 'DIAL'}
        </span>
      )}

      {/* Optional small close button at bottom-right or corner if needed */}
      {onClose && (
        <div className="absolute -top-1 -right-1">
          <TouchSafeCloseButton
            panelId={panel.id}
            onClose={onClose}
            title="Close Dial"
            className="w-4 h-4 flex items-center justify-center rounded-full bg-neutral-800 border border-neutral-700 text-neutral-400 hover:text-red-400 hover:bg-neutral-700 transition-colors shadow-sm"
          />
        </div>
      )}
    </div>
  );
};

export default CircleCenterHub;
