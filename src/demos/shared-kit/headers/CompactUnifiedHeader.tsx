import React from 'react';
import { Panel } from '../../../toolkit/types';
import { PanelControls, ControlButtonId } from '../../../toolkit/PanelControls';
import { PanelHandle } from '../../../toolkit/PanelHandle';
import { togglePanelArm, handleGripPointerDown, getGripTooltip, triggerGripDockDrag } from '../../../toolkit/PanelHeaders';
import { useHeaderControls } from './useHeaderControls';

export interface CompactUnifiedHeaderProps {
  panel: Panel;
  isFloating?: boolean;
  isFocused?: boolean;
  controlFilter?: ControlButtonId[];
  onClose?: (id: string) => void;
  onToggleCollapse?: (id: string) => void;
  onToggleFullScreen?: (id: string) => void;
  onPopout?: (id: string, width?: number, height?: number) => void;
  onUndock?: () => void;
  onDockDragStart?: (e: any, panelOverride?: Panel) => void;
  onMoveDragStart?: (e: any) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  className?: string;
  onArmDock?: (panel: Panel | null) => void;
  isArmed?: boolean;
}

/**
 * CompactUnifiedHeader (Ready-to-use Extended Component)
 * Implements Preset 2: Compact / Unified.
 * Single 24px toolbar row hosting controls, title, and docking handle directly.
 * Floating OS titlebar is suppressed.
 */
export const CompactUnifiedHeader: React.FC<CompactUnifiedHeaderProps> = ({
  panel,
  isFloating = false,
  isFocused = false,
  controlFilter,
  onClose,
  onToggleCollapse,
  onToggleFullScreen,
  onPopout,
  onUndock,
  onDockDragStart,
  onMoveDragStart,
  onContextMenu,
  className = '',
  onArmDock,
  isArmed = false,
}) => {
  const { shouldRenderSubheaderControls, controlFilter: resolvedFilter } = useHeaderControls(panel, isFloating, {
    preset: 'compact',
  });

  return (
    <div
      onPointerDown={(e) => {
        const target = e.target as HTMLElement;
        if (target.closest(".window-control-btn")) return;
        if (target.closest('[data-dock-handle="true"]')) return;

        if (isArmed && onDockDragStart) {
          triggerGripDockDrag(e, panel, onDockDragStart);
          return;
        }
        if (isFloating) onMoveDragStart?.(e);
      }}
      onContextMenu={onContextMenu}
      className={`h-6 flex items-center justify-between px-1.5 gap-1 select-none border-b shrink-0 text-xs transition-colors ${
        isFloating ? 'cursor-move' : ''
      } ${
        isFocused
          ? 'bg-neutral-800 text-white border-neutral-700'
          : 'bg-[#222222] text-neutral-300 border-neutral-800'
      } ${className}`}
    >
      <div className="flex items-center gap-1.5 min-w-0 pointer-events-auto">
        <PanelHandle
          panel={panel}
          onDockDragStart={(e) => {
            if (onDockDragStart) {
              handleGripPointerDown(e, panel, onDockDragStart, onMoveDragStart, onArmDock, isArmed);
            }
          }}
          onContextMenu={onContextMenu}
          className={isArmed ? "!text-sky-400 bg-sky-500/20 ring-1 ring-sky-400 rounded animate-pulse" : ""}
          title={getGripTooltip(isArmed)}
        />
        <span className="font-medium text-[11px] truncate pointer-events-none">
          {panel.title}
        </span>
      </div>

      {/* Directly mounts Core's PanelControls, controlled cleanly by shouldRender */}
      <PanelControls
        panel={panel}
        host="subheader"
        shouldRender={shouldRenderSubheaderControls}
        controlFilter={controlFilter || resolvedFilter}
        isFloating={isFloating}
        onClose={onClose}
        onToggleCollapse={onToggleCollapse}
        onToggleFullScreen={onToggleFullScreen}
        onPopout={onPopout}
        onUndock={onUndock}
      />
    </div>
  );
};

export default CompactUnifiedHeader;
