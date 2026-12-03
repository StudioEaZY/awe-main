import React from 'react';
import { ArrowLeft, ArrowRight, ArrowDown, ArrowUp, Layout, Move, X } from 'lucide-react';
import { ZoneType } from './types';

interface DropZoneOverlayProps {
  draggedPanelTitle: string;
  onDropToZone: (zone: ZoneType) => void;
  onCancelDock?: (reason?: string) => void;
}

export default function DropZoneOverlay({
  draggedPanelTitle,
  onDropToZone,
  onCancelDock,
}: DropZoneOverlayProps) {
  const handleZoneCommit = (zone: ZoneType, e: React.SyntheticEvent) => {
    e.stopPropagation();
    onDropToZone(zone);
  };

  return (
    <div className="absolute inset-0 z-[9999] pointer-events-none flex items-center justify-center p-8 select-none">
      {/* Backdrop: Clicking on background cancels docking */}
      <div
        className="absolute inset-0 bg-neutral-900/20 dark:bg-black/30 transition-all pointer-events-auto cursor-default"
        onClick={(e) => {
          if (e.target === e.currentTarget && onCancelDock) {
            onCancelDock('backdrop-click');
          }
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          if (onCancelDock) onCancelDock('right-click');
        }}
      />

      {/* Floating Drag Indicator Badge */}
      <div className="bg-neutral-900/90 dark:bg-neutral-800 border border-neutral-700 text-white rounded-md shadow-2xl p-2.5 px-4 z-10 flex items-center gap-2.5 font-sans text-xs pointer-events-auto">
        <Move size={13} className="text-sky-400" />
        <div className="flex items-center gap-1.5">
          <span className="font-semibold text-neutral-400">Docking:</span>
          <span className="font-semibold text-neutral-100">{draggedPanelTitle}</span>
        </div>
        <span className="text-[10px] text-neutral-400 border-l border-neutral-700 pl-2">
          Tap zone or drag to dock • ESC to Cancel
        </span>
        {onCancelDock && (
          <button
            type="button"
            onClick={() => onCancelDock('badge-button')}
            className="p-1 hover:bg-neutral-700 text-neutral-400 hover:text-white rounded transition-colors cursor-pointer"
            title="Cancel docking"
          >
            <X size={12} />
          </button>
        )}
      </div>

      <div className="absolute inset-0 flex pointer-events-none">
        {/* Top Drop Target Zone */}
        <div
          onClick={(e) => handleZoneCommit('top', e)}
          onMouseUp={(e) => handleZoneCommit('top', e)}
          data-zone-pos="top"
          className="spatial-drop-zone absolute top-0 left-[15%] right-[15%] h-[15%] pointer-events-auto flex items-center justify-center transition-all bg-sky-500/0 hover:bg-sky-500/15 group border-b border-dashed border-sky-400/0 hover:border-sky-400/40 cursor-pointer"
        >
          <div className="px-3 py-1.5 bg-neutral-900/80 border border-sky-500/40 text-neutral-200 rounded shadow-md group-hover:scale-105 transition-transform flex items-center gap-1.5 pointer-events-none">
            <ArrowUp size={13} className="text-sky-400" />
            <span className="text-[10px] font-mono font-medium tracking-tight">Dock Top</span>
          </div>
        </div>

        {/* Left Drop Target Zone */}
        <div
          onClick={(e) => handleZoneCommit('left', e)}
          onMouseUp={(e) => handleZoneCommit('left', e)}
          data-zone-pos="left"
          className="spatial-drop-zone absolute left-0 top-0 bottom-0 w-[15%] pointer-events-auto flex items-center justify-center transition-all bg-sky-500/0 hover:bg-sky-500/15 group border-r border-dashed border-sky-400/0 hover:border-sky-400/40 cursor-pointer"
        >
          <div className="px-3 py-2 bg-neutral-900/80 border border-sky-500/40 text-neutral-200 rounded shadow-md group-hover:scale-105 transition-transform flex flex-col items-center gap-1 pointer-events-none">
            <ArrowLeft size={14} className="text-sky-400" />
            <span className="text-[10px] font-mono font-medium tracking-tight">Dock Left</span>
          </div>
        </div>

        {/* Right Drop Target Zone */}
        <div
          onClick={(e) => handleZoneCommit('right', e)}
          onMouseUp={(e) => handleZoneCommit('right', e)}
          data-zone-pos="right"
          className="spatial-drop-zone absolute right-0 top-0 bottom-0 w-[15%] pointer-events-auto flex items-center justify-center transition-all bg-sky-500/0 hover:bg-sky-500/15 group border-l border-dashed border-sky-400/0 hover:border-sky-400/40 cursor-pointer"
        >
          <div className="px-3 py-2 bg-neutral-900/80 border border-sky-500/40 text-neutral-200 rounded shadow-md group-hover:scale-105 transition-transform flex flex-col items-center gap-1 pointer-events-none">
            <ArrowRight size={14} className="text-sky-400" />
            <span className="text-[10px] font-mono font-medium tracking-tight">Dock Right</span>
          </div>
        </div>

        {/* Bottom Drop Target Zone */}
        <div
          onClick={(e) => handleZoneCommit('bottom', e)}
          onMouseUp={(e) => handleZoneCommit('bottom', e)}
          data-zone-pos="bottom"
          className="spatial-drop-zone absolute bottom-0 left-[15%] right-[15%] h-[15%] pointer-events-auto flex items-center justify-center transition-all bg-sky-500/0 hover:bg-sky-500/15 group border-t border-dashed border-sky-400/0 hover:border-sky-400/40 cursor-pointer"
        >
          <div className="px-3 py-1.5 bg-neutral-900/80 border border-sky-500/40 text-neutral-200 rounded shadow-md group-hover:scale-105 transition-transform flex items-center gap-1.5 pointer-events-none">
            <ArrowDown size={13} className="text-sky-400" />
            <span className="text-[10px] font-mono font-medium tracking-tight">Dock Bottom</span>
          </div>
        </div>

        {/* Center Main Target Zone */}
        <div
          onClick={(e) => handleZoneCommit('center', e)}
          onMouseUp={(e) => handleZoneCommit('center', e)}
          data-zone-pos="center"
          className="spatial-drop-zone absolute top-[15%] bottom-[15%] left-[15%] right-[15%] pointer-events-auto flex items-center justify-center transition-all bg-sky-500/0 hover:bg-sky-500/10 group border border-dashed border-sky-400/0 hover:border-sky-400/30 cursor-pointer"
        >
          <div className="px-4 py-2.5 bg-neutral-900/85 border border-sky-500/40 text-neutral-200 rounded shadow-md group-hover:scale-105 transition-transform flex flex-col items-center gap-1 text-center pointer-events-none">
            <Layout size={14} className="text-sky-400" />
            <span className="text-[10px] font-mono font-medium">Center Workspace</span>
          </div>
        </div>
      </div>
    </div>
  );
}
