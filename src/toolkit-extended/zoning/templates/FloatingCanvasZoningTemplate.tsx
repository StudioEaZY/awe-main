import React from 'react';
import { Panel } from '../../../toolkit/types';
import PanelWrapper from '../../../toolkit/PanelWrapper';
import { useWorkspace } from '../../../toolkit/WorkspaceContext';
import { ZoningComponentProps } from '../types';
import { Move, Compass, Pin } from 'lucide-react';

function isPinnedLeft(p: Panel): boolean {
  return p.zone === 'left' && !p.parentId;
}

function isPinnedRight(p: Panel): boolean {
  return p.zone === 'right' && !p.parentId;
}

function isCanvasCenter(p: Panel): boolean {
  return !p.parentId && p.zone !== 'left' && p.zone !== 'right' && p.zone !== 'floating';
}

/**
 * FloatingCanvasZoningTemplate: Spatial Unconstrained Canvas Recipe with Edge Docking Pins.
 * 
 * Perfect for Node-Graph Workspaces, Infinite Whiteboards (Figma/Miro style), and 
 * Creative Spatial Canvases with collapsible perimeter toolbars.
 */
export default function FloatingCanvasZoningTemplate(props: ZoningComponentProps) {
  const { actions } = useWorkspace();
  const panels = props.panels;

  const leftPinned = panels.filter(isPinnedLeft);
  const rightPinned = panels.filter(isPinnedRight);
  const centerPanels = panels.filter(isCanvasCenter);

  const onClosePanel = props.onClosePanel ?? actions.onClosePanel;
  const onUndockPanel = props.onUndockPanel ?? actions.onUndockPanel;
  const onPopout = props.onPopout ?? actions.onPopout;
  const onToggleFullScreen = props.onToggleFullScreen ?? actions.onToggleFullScreen;
  const onToggleCollapse = props.onToggleCollapse ?? actions.onToggleCollapse;
  const onPanelDragStart = props.onPanelDragStart ?? actions.onPanelDragStart;

  return (
    <div className="flex-1 w-full h-full relative flex bg-[#1a1a1e] overflow-hidden select-none">
      {/* Background Dot Grid */}
      <div 
        className="absolute inset-0 opacity-15 pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(circle, #ffffff 1px, transparent 1px)',
          backgroundSize: '24px 24px'
        }}
      />

      {/* Left Magnetic Pin Rail */}
      {leftPinned.length > 0 && (
        <div className="w-64 h-full bg-[#202024]/90 backdrop-blur-sm border-r border-neutral-700/60 z-20 flex flex-col shadow-2xl">
          <div className="h-7 px-3 flex items-center gap-1.5 border-b border-neutral-700/60 text-[10px] font-bold text-neutral-400">
            <Pin size={11} className="text-sky-400" />
            <span>PINNED PALETTES</span>
          </div>
          <div className="flex-1 flex flex-col overflow-y-auto">
            {leftPinned.map((p) => (
              <div key={p.id} className="min-h-[160px] border-b border-neutral-700/40 relative">
                <PanelWrapper
                  panel={p}
                  onClose={onClosePanel}
                  onUndock={onUndockPanel}
                  onPopout={onPopout}
                  onDragStart={onPanelDragStart}
                  onToggleFullScreen={onToggleFullScreen}
                  onToggleCollapse={onToggleCollapse}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Spatial Free-Form Center Stage */}
      <div className="flex-1 h-full relative overflow-hidden flex flex-col">
        {centerPanels.length > 0 ? (
          <div className="flex-1 flex flex-wrap p-4 gap-4 overflow-auto">
            {centerPanels.map((p) => (
              <div key={p.id} className="w-[360px] h-[280px] rounded-lg shadow-2xl border border-neutral-700/60 overflow-hidden relative">
                <PanelWrapper
                  panel={p}
                  onClose={onClosePanel}
                  onUndock={onUndockPanel}
                  onPopout={onPopout}
                  onDragStart={onPanelDragStart}
                  onToggleFullScreen={onToggleFullScreen}
                  onToggleCollapse={onToggleCollapse}
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-neutral-500">
            <Compass size={36} className="opacity-30 mb-2 text-sky-400" />
            <p className="font-semibold text-xs text-neutral-300">Infinite Spatial Canvas</p>
            <p className="text-[10px] mt-1 text-center max-w-[280px] text-neutral-500">
              Drag nodes onto the canvas or pin toolbars to perimeter magnetic rails.
            </p>
          </div>
        )}
      </div>

      {/* Right Magnetic Pin Rail */}
      {rightPinned.length > 0 && (
        <div className="w-64 h-full bg-[#202024]/90 backdrop-blur-sm border-l border-neutral-700/60 z-20 flex flex-col shadow-2xl">
          <div className="h-7 px-3 flex items-center gap-1.5 border-b border-neutral-700/60 text-[10px] font-bold text-neutral-400">
            <Pin size={11} className="text-sky-400" />
            <span>INSPECTOR RAILS</span>
          </div>
          <div className="flex-1 flex flex-col overflow-y-auto">
            {rightPinned.map((p) => (
              <div key={p.id} className="min-h-[160px] border-b border-neutral-700/40 relative">
                <PanelWrapper
                  panel={p}
                  onClose={onClosePanel}
                  onUndock={onUndockPanel}
                  onPopout={onPopout}
                  onDragStart={onPanelDragStart}
                  onToggleFullScreen={onToggleFullScreen}
                  onToggleCollapse={onToggleCollapse}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
