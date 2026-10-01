import React from 'react';
import { Panel } from '../../toolkit/types';
import { PanelControls } from '../../toolkit/PanelControls';
import { PanelHandle } from '../../toolkit/PanelHandle';
import { useHeaderControls } from './useHeaderControls';

export interface CompactUnifiedHeaderProps {
  panel: Panel;
  isFloating?: boolean;
  isFocused?: boolean;
  onClose?: (id: string) => void;
  onToggleCollapse?: (id: string) => void;
  onToggleFullScreen?: (id: string) => void;
  onPopout?: (id: string, width?: number, height?: number) => void;
  onUndock?: () => void;
  onDockDragStart?: (e: any) => void;
  onMoveDragStart?: (e: any) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  className?: string;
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
  onClose,
  onToggleCollapse,
  onToggleFullScreen,
  onPopout,
  onUndock,
  onDockDragStart,
  onMoveDragStart,
  onContextMenu,
  className = '',
}) => {
  const { shouldRenderSubheaderControls } = useHeaderControls(panel, isFloating, {
    preset: 'compact',
  });

  return (
    <div
      onPointerDown={isFloating ? onMoveDragStart : undefined}
      onMouseDown={isFloating ? onMoveDragStart : undefined}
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
          onDockDragStart={onDockDragStart}
          onContextMenu={onContextMenu}
          title="Drag to dock"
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
