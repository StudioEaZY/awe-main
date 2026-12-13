import React from 'react';
import { Panel } from '../../../toolkit/types';
import { PanelHandle } from '../../../toolkit/PanelHandle';

export interface RadialDialCollapseProps {
  panel: Panel;
  onRestore: () => void;
  onDockDragStart?: (e: any) => void;
  className?: string;
}

/**
 * RadialDialCollapse (Toolkit Extended)
 * Variant iii: Radial Dial and Circle Panel collapse templates.
 *
 * Templates:
 * 1. Center Hub ('center'): Collapses outer peripheral petals down to the central circular hub (64px).
 * 2. Floating Top Pill ('top'): Collapses to compact floating pill header with grip handle.
 * 3. Frameless Node ('frameless'): Collapses to minimal 28px ambient trigger node with glowing hover ring.
 */
export const RadialDialCollapse: React.FC<RadialDialCollapseProps> = ({
  panel,
  onRestore,
  onDockDragStart,
  className = '',
}) => {
  const placement = panel.state?.headerPlacement || 'center';

  if (placement === 'top') {
    return (
      <div
        className={`flex items-center justify-between px-2 py-1 bg-white/95 dark:bg-[#181818]/95 backdrop-blur-md rounded-full shadow-lg border border-neutral-200 dark:border-neutral-700 cursor-pointer select-none transition-transform hover:scale-105 ${className}`}
        onClick={onRestore}
        title={`Click to expand ${panel.title || 'Dial'}`}
      >
        <PanelHandle
          panel={panel}
          onDockDragStart={onDockDragStart}
          orientation="horizontal"
          className="!px-1"
        />
        <span className="text-[10px] font-medium text-neutral-700 dark:text-neutral-300 ml-1 truncate">
          {panel.title}
        </span>
      </div>
    );
  }

  if (placement === 'frameless') {
    return (
      <div
        onClick={onRestore}
        title={`Click to expand ${panel.title || 'Dial'}`}
        className={`w-7 h-7 rounded-full bg-sky-500/90 hover:bg-sky-400 text-white shadow-md flex items-center justify-center cursor-pointer transition-all hover:scale-110 active:scale-95 ${className}`}
      >
        <div className="w-2 h-2 rounded-full bg-white animate-pulse" />
      </div>
    );
  }

  // Default 'center' hub template
  return (
    <div
      onClick={onRestore}
      title={`Click to expand ${panel.title || 'Radial Dial'}`}
      className={`w-16 h-16 rounded-full bg-white/95 dark:bg-[#1c1c1c]/95 backdrop-blur-md border border-neutral-200 dark:border-neutral-700 shadow-xl flex flex-col items-center justify-center cursor-pointer select-none group hover:border-sky-500 transition-all hover:scale-105 active:scale-95 ${className}`}
    >
      <div className="text-neutral-400 group-hover:text-sky-500 transition-colors">
        <PanelHandle
          panel={panel}
          onDockDragStart={onDockDragStart}
          orientation="horizontal"
          className="!px-1 !py-0.5 pointer-events-none"
        />
      </div>
      <span className="text-[9px] font-semibold text-neutral-600 dark:text-neutral-300 tracking-tight mt-0.5">
        EXPAND
      </span>
    </div>
  );
};

export default RadialDialCollapse;
