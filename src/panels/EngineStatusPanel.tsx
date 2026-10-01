import React, { useState, useEffect } from 'react';
import { Activity, Server, Database, CheckCircle, Wifi, Lock } from 'lucide-react';
import { useWorkspace, usePanelContext } from '../toolkit/WorkspaceContext';

/**
 * EngineStatusPanel (Standard Panel - Orientation Locked Row Reference)
 * 
 * Living reference implementation of a Standard Panel that does not adapt to vertical layout.
 * It is strictly designed as a horizontal status strip (row `-`).
 * Uses `state.lockOrientation: true` to prevent peripheral docking or layout signals
 * from flipping its orientation, proving that content layout is completely under developer control.
 */
export default function EngineStatusPanel() {
  const { panels } = useWorkspace();
  const { panel } = usePanelContext();

  const [uptime, setUptime] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setUptime(prev => prev + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const formatUptime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}m ${s}s`;
  };

  return (
    <div className="w-full h-full py-1 px-3 bg-neutral-900 border-t border-neutral-800 text-neutral-300 font-mono text-[10px] flex flex-row items-center justify-between select-none">
      <div className="flex flex-row items-center gap-6 min-w-0">
        <div className="flex items-center gap-1.5 text-emerald-400 font-semibold shrink-0">
          <Activity size={12} className="animate-pulse" />
          <span>ENGINE_ONLINE</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0" title={`UPTIME: ${formatUptime(uptime)}`}>
          <Server size={12} className="text-neutral-500" />
          <span>UPTIME: {formatUptime(uptime)}</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0" title={`PANELS: ${panels?.length || 0}`}>
          <Database size={12} className="text-neutral-500" />
          <span>PANELS: {panels?.length || 0}</span>
        </div>
      </div>
      <div className="flex flex-row items-center gap-6 shrink-0">
        <div className="flex items-center gap-1.5 text-sky-400" title="Orientation locked to Row (-)">
          <Lock size={11} />
          <span className="text-[9px] uppercase tracking-wider text-sky-400/80">LOCKED [ROW]</span>
        </div>
        <div className="flex items-center gap-1.5 text-emerald-400" title="SYNCED">
          <Wifi size={12} />
          <span>SYNCED</span>
        </div>
        <div className="flex items-center gap-1.5 text-neutral-400" title="READY">
          <CheckCircle size={12} />
          <span>READY</span>
        </div>
      </div>
    </div>
  );
}

