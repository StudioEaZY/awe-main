import React, { useState, useEffect } from 'react';
import { usePanelContext, useWorkspace } from '../../../toolkit/WorkspaceContext';
import { ControlButtonId } from '../../../toolkit/PanelControls';
import { Activity, Cpu, Radio, Shield, Terminal } from 'lucide-react';

/**
 * CyberHudPanel (Experimental Body Component)
 * 
 * Demonstrates:
 * 1. Futuristic holographic diagnostic UI.
 * 2. Interactive runtime manipulation of panel.state.controlFilter,
 *    allowing the user to see header controls adapt on the fly!
 */
export const CyberHudPanel: React.FC = () => {
  const panelContext = usePanelContext();
  const workspace = useWorkspace();
  const panel = panelContext?.panel;

  const [tick, setTick] = useState(0);
  const [activeFilterMode, setActiveFilterMode] = useState<'minimal' | 'hud' | 'full'>('hud');

  // Simulated live telemetry stream
  useEffect(() => {
    const timer = setInterval(() => {
      setTick((t) => (t + 1) % 100);
    }, 120);
    return () => clearInterval(timer);
  }, []);

  const handleSetFilter = (mode: 'minimal' | 'hud' | 'full') => {
    setActiveFilterMode(mode);
    if (!panel) return;

    let nextFilter: ControlButtonId[];
    if (mode === 'minimal') {
      nextFilter = ['close'];
    } else if (mode === 'hud') {
      nextFilter = ['close', 'fullscreen'];
    } else {
      nextFilter = ['close', 'fullscreen', 'collapse'];
    }

    panelContext.publish?.('DEMO_LOG', {
      message: `CyberHUD: Switched header controlFilter to [${nextFilter.join(', ')}]`,
      type: 'info',
    });

    if (workspace.actions.onUpdatePanel) {
      workspace.actions.onUpdatePanel(panel.id, {
        state: {
          ...panel.state,
          controlFilter: nextFilter,
        },
      });
    }
  };

  const quantumFlux = Math.sin(tick * 0.15) * 40 + 50;
  const neuralLoad = Math.cos(tick * 0.1) * 30 + 60;

  return (
    <div className="h-full w-full bg-[#070b10] text-cyan-300 font-mono p-3 flex flex-col gap-2.5 overflow-y-auto select-none">
      {/* Header Info Banner */}
      <div className="flex items-center justify-between p-2 rounded bg-cyan-950/40 border border-cyan-500/30 text-[10px]">
        <div className="flex items-center gap-1.5">
          <Radio size={12} className="text-cyan-400 animate-pulse" />
          <span className="font-bold text-neutral-100">NEURAL TELEMETRY LINK</span>
        </div>
        <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-900/60 text-cyan-200 border border-cyan-400/40">
          STATUS: SYNCHRONIZED
        </span>
      </div>

      {/* Live Graph & Metrics */}
      <div className="grid grid-cols-2 gap-2 text-[10px]">
        <div className="p-2 rounded bg-black/60 border border-cyan-900/60 flex flex-col gap-1">
          <div className="flex items-center justify-between text-neutral-400">
            <span>QUANTUM FLUX</span>
            <Activity size={10} className="text-cyan-400" />
          </div>
          <div className="text-base font-bold text-cyan-300 tracking-tight">
            {quantumFlux.toFixed(1)} <span className="text-[9px] text-neutral-500">qHz</span>
          </div>
          <div className="w-full bg-neutral-900 h-1 rounded overflow-hidden">
            <div
              className="bg-gradient-to-r from-cyan-500 to-emerald-400 h-full transition-all duration-100"
              style={{ width: `${quantumFlux}%` }}
            />
          </div>
        </div>

        <div className="p-2 rounded bg-black/60 border border-cyan-900/60 flex flex-col gap-1">
          <div className="flex items-center justify-between text-neutral-400">
            <span>NEURAL LOAD</span>
            <Cpu size={10} className="text-emerald-400" />
          </div>
          <div className="text-base font-bold text-emerald-300 tracking-tight">
            {neuralLoad.toFixed(1)} <span className="text-[9px] text-neutral-500">%</span>
          </div>
          <div className="w-full bg-neutral-900 h-1 rounded overflow-hidden">
            <div
              className="bg-gradient-to-r from-emerald-500 to-amber-400 h-full transition-all duration-100"
              style={{ width: `${neuralLoad}%` }}
            />
          </div>
        </div>
      </div>

      {/* Proof of Dynamic Control Filter Feature */}
      <div className="p-2.5 rounded bg-cyan-950/30 border border-cyan-500/40 flex flex-col gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-cyan-200">
          <Terminal size={12} className="text-cyan-400" />
          <span>LIVE HEADER CONTROL FILTER SWITCHER</span>
        </div>
        <p className="text-[9px] text-neutral-400 leading-relaxed">
          Prove that third-party application developers can dynamically dictate which buttons appear in the custom header at runtime:
        </p>
        <div className="flex items-center gap-1.5 pt-0.5">
          <button
            type="button"
            onClick={() => handleSetFilter('minimal')}
            className={`flex-1 py-1 text-[10px] font-bold rounded border transition-colors cursor-pointer ${
              activeFilterMode === 'minimal'
                ? 'bg-cyan-500 text-black border-cyan-300'
                : 'bg-black/60 text-cyan-400 border-cyan-900 hover:border-cyan-500'
            }`}
          >
            [Close Only]
          </button>
          <button
            type="button"
            onClick={() => handleSetFilter('hud')}
            className={`flex-1 py-1 text-[10px] font-bold rounded border transition-colors cursor-pointer ${
              activeFilterMode === 'hud'
                ? 'bg-cyan-500 text-black border-cyan-300'
                : 'bg-black/60 text-cyan-400 border-cyan-900 hover:border-cyan-500'
            }`}
          >
            [Close + Max]
          </button>
          <button
            type="button"
            onClick={() => handleSetFilter('full')}
            className={`flex-1 py-1 text-[10px] font-bold rounded border transition-colors cursor-pointer ${
              activeFilterMode === 'full'
                ? 'bg-cyan-500 text-black border-cyan-300'
                : 'bg-black/60 text-cyan-400 border-cyan-900 hover:border-cyan-500'
            }`}
          >
            [Close+Max+Col]
          </button>
        </div>
      </div>

      {/* Terminal log output */}
      <div className="flex-1 min-h-[60px] p-2 rounded bg-black/80 border border-neutral-900 text-[9px] text-neutral-400 font-mono overflow-hidden flex flex-col justify-end">
        <div>&gt; AWE Core bypass verified: [shouldRender=true]</div>
        <div>&gt; Structural subheader override: [controlHost='subheader']</div>
        <div>&gt; Active filter mode: [{activeFilterMode.toUpperCase()}]</div>
        <div className="text-cyan-400 font-bold">&gt; Ready for spatial interaction.</div>
      </div>
    </div>
  );
};

export default CyberHudPanel;
