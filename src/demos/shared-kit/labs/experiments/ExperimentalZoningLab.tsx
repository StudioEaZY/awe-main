import React, { useState } from 'react';
import { Panel } from '../../../../toolkit/types';
import PanelWrapper from '../../../../toolkit/PanelWrapper';
import { useWorkspace } from '../../../../toolkit/WorkspaceContext';
import { FlaskConical, Sparkles, Wrench } from 'lucide-react';

/**
 * Filter function to select non-floating root-level panels.
 * Kept at module scope to avoid reallocations on render cycles.
 */
function isRootLayoutCandidate(panel: Panel): boolean {
  return !panel.parentId && panel.zone !== 'floating';
}

/**
 * ExperimentalZoningLab: Incubated zoning sandbox and experimental testbed.
 * 
 * Duplicated from Core EaZYZoning with added telemetry overlays, experimental
 * split inspectors, and rapid prototyping hooks for testing new layout features.
 * 
 * Extension Incubation Path: /src/toolkit-extended/experiments/
 */
export default function ExperimentalZoningLab(props: {
  panels: Panel[];
  onClosePanel?: (id: string) => void;
  onUndockPanel?: (id: string) => void;
  onToggleFullScreen?: (id: string) => void;
  onToggleCollapse?: (id: string) => void;
  onPopout?: (id: string) => void;
  onPanelDragStart?: (e: any, panel: Panel) => void;
}) {
  const { actions } = useWorkspace();
  const [labMode, setLabMode] = useState<'standard' | 'wireframe' | 'metrics'>('standard');
  const [showOverlay, setShowOverlay] = useState(false);

  const panels = props.panels;
  const rootPanels = panels.filter(isRootLayoutCandidate);

  return (
    <div className="flex-1 w-full h-full relative flex flex-col min-h-0 min-w-0 bg-neutral-900 text-neutral-100">
      {/* Experimental Testbed HUD Bar */}
      <div className="h-7 bg-amber-500/10 border-b border-amber-500/20 px-3 flex items-center justify-between text-[11px] select-none shrink-0">
        <div className="flex items-center gap-1.5 font-bold text-amber-400">
          <FlaskConical size={13} className="text-amber-400" />
          <span>EXPERIMENTAL ZONING LAB</span>
          <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 font-mono">SANDBOX</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowOverlay(prev => !prev)}
            className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors flex items-center gap-1 ${
              showOverlay
                ? 'bg-amber-500 text-black'
                : 'bg-neutral-800 text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Wrench size={10} />
            <span>{showOverlay ? 'Hide Lab Inspector' : 'Inspect Nodes'}</span>
          </button>

          <div className="flex items-center gap-1 bg-neutral-800/80 rounded p-0.5 border border-neutral-700/50">
            <button
              type="button"
              onClick={() => setLabMode('standard')}
              className={`px-1.5 py-0.2 rounded text-[9px] font-medium transition-colors ${
                labMode === 'standard' ? 'bg-amber-500/20 text-amber-300' : 'text-neutral-400'
              }`}
            >
              Standard
            </button>
            <button
              type="button"
              onClick={() => setLabMode('wireframe')}
              className={`px-1.5 py-0.2 rounded text-[9px] font-medium transition-colors ${
                labMode === 'wireframe' ? 'bg-amber-500/20 text-amber-300' : 'text-neutral-400'
              }`}
            >
              Wireframe
            </button>
            <button
              type="button"
              onClick={() => setLabMode('metrics')}
              className={`px-1.5 py-0.2 rounded text-[9px] font-medium transition-colors ${
                labMode === 'metrics' ? 'bg-amber-500/20 text-amber-300' : 'text-neutral-400'
              }`}
            >
              Metrics
            </button>
          </div>
        </div>
      </div>

      {/* Experimental Layout Canvas */}
      <div className={`flex-1 w-full h-full relative flex min-h-0 min-w-0 ${
        labMode === 'wireframe' ? 'ring-2 ring-amber-500/40 m-1 rounded bg-black/40' : ''
      }`}>
        {rootPanels.map((panel) => (
          <div key={panel.id} className="flex-1 w-full h-full relative min-h-0 min-w-0">
            <PanelWrapper
              panel={panel}
              onClose={props.onClosePanel ?? actions.onClosePanel}
              onUndock={props.onUndockPanel ?? actions.onUndockPanel}
              onToggleFullScreen={props.onToggleFullScreen ?? actions.onToggleFullScreen}
              onToggleCollapse={props.onToggleCollapse ?? actions.onToggleCollapse}
              onPopout={props.onPopout ?? actions.onPopout}
              onDragStart={panel.type === 'app-frame' ? undefined : (props.onPanelDragStart ?? actions.onPanelDragStart)}
            />
          </div>
        ))}

        {/* Floating Debug / Metrics HUD Overlay */}
        {showOverlay && (
          <div className="absolute top-3 right-3 z-50 bg-neutral-950/90 backdrop-blur-md border border-amber-500/40 rounded-lg p-3 text-xs shadow-2xl max-w-xs space-y-2 pointer-events-auto">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-1.5">
              <span className="font-bold text-amber-400 flex items-center gap-1">
                <Sparkles size={12} />
                Node Tree State
              </span>
              <span className="text-[10px] text-neutral-500 font-mono">{rootPanels.length} Roots</span>
            </div>

            <div className="space-y-1 font-mono text-[10px] text-neutral-300">
              {rootPanels.map((p) => (
                <div key={p.id} className="p-1 rounded bg-neutral-900 border border-neutral-800">
                  <div className="text-amber-300 font-bold">[{p.variant || 'standard'}] {p.id}</div>
                  <div className="text-neutral-400">zone: {p.zone} | title: "{p.title}"</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
