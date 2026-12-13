import React from 'react';
import { Panel } from '../../../toolkit/types';
import { PanelControls, ControlButtonId } from '../../../toolkit/PanelControls';
import { PanelHandle } from '../../../toolkit/PanelHandle';
import { PanelSubheader } from '../../../toolkit/PanelSubheader';
import { togglePanelArm, handleGripPointerDown, getGripTooltip } from '../../../toolkit/PanelHeaders';
import { useHeaderControls } from './useHeaderControls';

export interface StandardDesktopHeaderProps {
  panel: Panel;
  isFloating?: boolean;
  isFocused?: boolean;
  controlFilter?: ControlButtonId[];
  onClose?: (id: string) => void;
  onToggleCollapse?: (id: string) => void;
  onToggleFullScreen?: (id: string) => void;
  onPopout?: (id: string, width?: number, height?: number) => void;
  onUndock?: () => void;
  onDockDragStart?: (e: any) => void;
  onMoveDragStart?: (e: any) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  onArmDock?: (panel: Panel | null) => void;
  isArmed?: boolean;
  className?: string;
}

/**
 * StandardDesktopHeader (Ready-to-use Extended Component)
 * Implements Preset 1: Desktop Standard.
 * Subheader renders control buttons when docked; yields to Titlebar when floating.
 */
export const StandardDesktopHeader: React.FC<StandardDesktopHeaderProps> = ({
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
  onArmDock,
  isArmed = false,
  className = '',
}) => {
  const { shouldRenderSubheaderControls, controlFilter: resolvedFilter } = useHeaderControls(panel, isFloating, {
    preset: 'standard',
  });

  return (
    <div className={`flex flex-col w-full shrink-0 select-none ${className}`}>
      {/* Subheader: houses handle and docked control buttons */}
      <PanelSubheader
        panel={panel}
        className={`flex items-center justify-between px-2 py-1 text-xs border-b transition-colors ${
          isFocused
            ? 'bg-neutral-200 dark:bg-[#252525] border-neutral-300 dark:border-neutral-700'
            : 'bg-neutral-100 dark:bg-[#1e1e1e] border-neutral-200 dark:border-neutral-800'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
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
          <span className="font-semibold text-neutral-800 dark:text-neutral-200 truncate">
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
      </PanelSubheader>
    </div>
  );
};

export default StandardDesktopHeader;
