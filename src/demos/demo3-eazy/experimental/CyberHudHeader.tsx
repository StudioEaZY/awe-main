import React, { useState } from 'react';
import { HeaderProps, handleGripPointerDown, getGripTooltip, triggerGripDockDrag } from '../../../toolkit/PanelHeaders';
import { PanelHandle } from '../../../toolkit/PanelHandle';
import { PanelControls, ControlButtonId } from '../../../toolkit/PanelControls';
import { Activity, Zap, ShieldAlert } from 'lucide-react';

/**
 * CyberHudHeader (Experimental App-Level Header Variant)
 * 
 * PROOF OF EXTENSION BY APP DEVELOPERS:
 * This component lives strictly in the application layer (Demo 3),
 * completely outside of Toolkit Core and Toolkit Extended.
 * 
 * Norms it breaks that Core's blind structural rules normally reject:
 * 1. Floating Window without Titlebar: Suppresses the classic OS titlebar.
 * 2. Subheader Host on Floating Window: Mounts PanelControls on host="subheader"
 *    while floating, which Core's blind check would reject without shouldRender={true}.
 * 3. Custom Button Filter: Uses controlFilter to selectively render only ['close', 'fullscreen']
 *    or dynamically read panel.state.controlFilter.
 * 4. High-Tech HUD Styling: Glowing neon border, live telemetry ticker, and overdrive switch.
 */
export const CyberHudHeader: React.FC<HeaderProps> = ({
  panel,
  isFloating = false,
  isFocused = false,
  onMoveDragStart,
  onDockDragStart,
  onDoubleClick,
  onClose,
  onToggleFullScreen,
  onToggleCollapse,
  onContextMenu,
  className = '',
  onArmDock,
  isArmed = false,
}) => {
  const [overdrive, setOverdrive] = useState(false);

  // Dynamic filter from panel state, or default to close + fullscreen
  const activeFilter: ControlButtonId[] = panel.state?.controlFilter || ['close', 'fullscreen'];

  return (
    <div
      onContextMenu={onContextMenu}
      className={`select-none shrink-0 transition-all duration-200 ${
        isArmed
          ? 'ring-2 ring-cyan-400 shadow-[0_0_20px_rgba(6,182,212,0.8)] animate-pulse'
          : isFocused
          ? 'ring-1 ring-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.4)]'
          : ''
      } ${className}`}
    >
      {/* Cyber Glassmorphic Pill Header */}
      <div
        className="h-8 flex items-center justify-between px-2 gap-2 bg-neutral-950/95 border-b border-cyan-500/40 text-cyan-400 backdrop-blur-md"
        onPointerDown={(e) => {
          const target = e.target as HTMLElement;
          if (target.closest(".window-control-btn")) return;
          if (target.closest('[data-dock-handle="true"]')) return;

          if (isArmed) {
            triggerGripDockDrag(e, panel, onDockDragStart);
            return;
          }
          if (isFloating) onMoveDragStart?.(e);
        }}
        onDoubleClick={onDoubleClick}
      >
        {/* Left: Grip Handle + Telemetry Signal */}
        <div className="flex items-center gap-1.5 min-w-0">
          <div
            title={getGripTooltip(isArmed)}
            className={`flex items-center p-0.5 rounded border text-cyan-300 transition-colors ${
              isArmed ? 'bg-cyan-500/30 border-cyan-400 ring-1 ring-cyan-400' : 'bg-cyan-950/60 border-cyan-500/40 hover:bg-cyan-900/60'
            }`}
          >
            <PanelHandle
              panel={panel}
              orientation="horizontal"
              explicitGripType="hamburger"
              onDockDragStart={(e) => {
                handleGripPointerDown(e, panel, onDockDragStart, onMoveDragStart, onArmDock, isArmed);
              }}
              onContextMenu={onContextMenu}
            />
          </div>

          {/* Pulsing Status Core */}
          <div className="flex items-center gap-1 text-[10px] font-mono font-bold tracking-wider px-1.5 py-0.5 rounded bg-cyan-950/40 border border-cyan-500/30 text-cyan-300 shrink-0">
            <span className={`w-1.5 h-1.5 rounded-full ${overdrive ? 'bg-amber-400 animate-ping' : 'bg-cyan-400 animate-pulse'}`} />
            <span>{overdrive ? 'OVERDRIVE' : 'CYBER-HUD'}</span>
          </div>

          {/* Panel Title */}
          <span className="text-[11px] font-semibold text-neutral-200 truncate tracking-wide pointer-events-none">
            {panel.title}
          </span>
        </div>

        {/* Center: Live Signal / Ticker */}
        <div className="hidden sm:flex items-center gap-1.5 text-[9px] font-mono text-cyan-500/80 shrink-0">
          <Activity size={10} className="animate-pulse text-cyan-400" />
          <span>FREQ: 142.8MHz</span>
          <span className="text-cyan-700">|</span>
          <span>LAT: 0.4ms</span>
        </div>

        {/* Right: Overdrive Toggle + Window Control Buttons */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setOverdrive(!overdrive);
            }}
            title="Toggle Neural Overdrive Mode"
            className={`px-1.5 py-0.5 text-[9px] font-mono font-bold rounded transition-colors cursor-pointer flex items-center gap-0.5 border ${
              overdrive
                ? 'bg-amber-500 text-black border-amber-400'
                : 'bg-cyan-950/60 text-cyan-400 border-cyan-500/40 hover:bg-cyan-900/60'
            }`}
          >
            <Zap size={9} />
            <span>{overdrive ? 'BOOST: ON' : 'BOOST'}</span>
          </button>

          {/* 
            BYPASSING MECHANISM:
            Mounting PanelControls on host="subheader" while floating!
            - shouldRender={true}: Bypasses the blind structural check that would
              otherwise suppress subheader controls on floating panels.
            - controlFilter: Selectively renders ONLY the buttons declared by this
              variant or panel.state (defaults to ['close', 'fullscreen']).
          */}
          <PanelControls
            panel={panel}
            host="subheader"
            isFloating={isFloating}
            shouldRender={true}
            controlFilter={activeFilter}
            onClose={onClose}
            onToggleFullScreen={onToggleFullScreen}
            onToggleCollapse={onToggleCollapse}
            buttonSize={11}
            className="text-cyan-400 [&_.window-control-btn]:hover:bg-cyan-900/50 [&_.window-control-btn]:hover:text-cyan-200 [&_.window-control-btn:last-child]:hover:bg-red-600 [&_.window-control-btn:last-child]:hover:text-white"
          />
        </div>
      </div>
    </div>
  );
};

export default CyberHudHeader;
