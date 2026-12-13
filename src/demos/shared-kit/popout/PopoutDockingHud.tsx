import React from 'react';
import { Compass } from 'lucide-react';
import { ZoneType } from '../../../toolkit/types';

interface PopoutDockingHudProps {
  isDraggingGrip: boolean;
  activeDropZone: ZoneType | null;
}

export const PopoutDockingHud: React.FC<PopoutDockingHudProps> = ({
  isDraggingGrip,
  activeDropZone,
}) => {
  if (!isDraggingGrip) return null;

  return (
    <div className="absolute inset-0 z-40 pointer-events-none flex flex-col items-center justify-center bg-neutral-950/40 backdrop-blur-[1px] transition-all">
      <div
        className={`p-4 rounded-xl border shadow-2xl flex flex-col items-center gap-3 transition-all transform scale-100 ${
          activeDropZone
            ? 'bg-emerald-950/90 border-emerald-400/80 text-emerald-100 shadow-emerald-500/20'
            : 'bg-neutral-900/90 border-sky-500/60 text-sky-100 shadow-sky-500/20'
        }`}
      >
        <div className="flex items-center gap-2">
          <Compass
            size={20}
            className={`animate-spin ${activeDropZone ? 'text-emerald-400' : 'text-sky-400'}`}
            style={{ animationDuration: '4s' }}
          />
          <span className="text-xs font-bold uppercase tracking-wider">
            {activeDropZone ? `Ready to Dock: ${activeDropZone.toUpperCase()} ZONE` : 'Cross-Window Docking'}
          </span>
        </div>

        <div className="text-[11px] text-neutral-300 text-center max-w-[260px]">
          {activeDropZone ? (
            <span className="text-emerald-300 font-semibold">
              Release cursor to dock into {activeDropZone.toUpperCase()} zone of the main workspace.
            </span>
          ) : (
            <span>Drag over the main window or peripheral zones (Left, Right, Bottom, Center) to dock.</span>
          )}
        </div>

        <div className="flex items-center gap-3 text-[10px] text-neutral-400 border-t border-neutral-800 pt-2 w-full justify-center">
          <span>Release: Dock</span>
          <span>•</span>
          <span>ESC: Cancel</span>
        </div>
      </div>
    </div>
  );
};
