import React from 'react';
import { 
  ArrowLeft, 
  ArrowRight, 
  ArrowDown, 
  ArrowUp, 
  Layout, 
  Move 
} from 'lucide-react';
import { Panel, ZoneType } from '../../../toolkit/types';
import { PanelHandle } from '../../../toolkit/PanelHandle';
import { PanelDragEvent } from '../../../toolkit/touchSlop';

interface PopoutGripFeedbackBarProps {
  panel: Panel;
  isDraggingGrip: boolean;
  activeDropZone: ZoneType | null;
  onGripPointerDown: (e: PanelDragEvent) => void;
  onContextMenu: (e: React.MouseEvent) => void;
}

export const PopoutGripFeedbackBar: React.FC<PopoutGripFeedbackBarProps> = ({
  panel,
  isDraggingGrip,
  activeDropZone,
  onGripPointerDown,
  onContextMenu,
}) => {
  return (
    <div
      className={`shrink-0 transition-all duration-200 border-b flex flex-col items-center justify-center py-1 px-3 ${
        isDraggingGrip
          ? activeDropZone
            ? 'bg-gradient-to-r from-emerald-950/90 via-emerald-900/70 to-emerald-950/90 border-emerald-400/80 text-emerald-200 shadow-inner'
            : 'bg-gradient-to-r from-sky-950/90 via-sky-900/70 to-sky-950/90 border-sky-400/70 text-sky-200 shadow-inner'
          : 'bg-neutral-850 border-neutral-800 hover:bg-neutral-800/80'
      }`}
    >
      <PanelHandle
        panel={panel}
        onDockDragStart={onGripPointerDown}
        onContextMenu={onContextMenu}
        title="Drag to dock back into main window (Double-click to restore)"
        className={`w-full h-4.5 transition-all cursor-grab active:cursor-grabbing rounded ${
          isDraggingGrip
            ? activeDropZone
              ? 'bg-emerald-500/30 text-emerald-300 ring-1 ring-emerald-400/60'
              : 'bg-sky-500/30 text-sky-300 ring-1 ring-sky-400/50 animate-pulse'
            : 'hover:bg-sky-950/40 hover:text-sky-400'
        }`}
      />

      {/* Live Tactile Docking Feedback Bar */}
      {isDraggingGrip && (
        <div className="flex items-center justify-between w-full mt-1 px-1 text-[10px] select-none">
          <div className="flex items-center gap-1.5 font-medium">
            <span
              className={`w-2 h-2 rounded-full ${
                activeDropZone ? 'bg-emerald-400 animate-ping' : 'bg-sky-400 animate-pulse'
              }`}
            />
            {activeDropZone ? (
              <span className="text-emerald-300 font-semibold tracking-wide flex items-center gap-1">
                {activeDropZone === 'left' && <ArrowLeft size={11} />}
                {activeDropZone === 'right' && <ArrowRight size={11} />}
                {activeDropZone === 'top' && <ArrowUp size={11} />}
                {activeDropZone === 'bottom' && <ArrowDown size={11} />}
                {activeDropZone === 'center' && <Layout size={11} />}
                DOCK TARGET: {activeDropZone.toUpperCase()} ZONE
              </span>
            ) : (
              <span className="text-sky-300 flex items-center gap-1">
                <Move size={11} />
                DRAGGING • Move cursor over workspace zones
              </span>
            )}
          </div>
          <span className="text-[9px] text-neutral-400">
            {activeDropZone ? 'Release mouse to dock' : 'ESC to cancel'}
          </span>
        </div>
      )}
    </div>
  );
};
