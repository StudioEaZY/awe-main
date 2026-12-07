import React, { useState, useEffect, useRef } from 'react';
import { Activity, Server, Database, CheckCircle, Wifi, Lock } from 'lucide-react';
import { useWorkspace } from '../toolkit/WorkspaceContext';
import { StandardPanelShell } from '../toolkit-extended';

const STATUS_ROW_SIZE = { width: 420, height: 32 } as const;
const STATUS_COL_SIZE = { width: 48, height: 32 } as const;

/**
 * EngineStatusPanel (Standard Strip Panel Reference)
 *
 * Horizontal status strip locked to `row` orientation with a compact 32px height
 * and tiny minimum width (~48px). Content always stays centered and cleanly truncates
 * secondary badges at narrow widths without clipping.
 */
export default function EngineStatusPanel() {
  const { panels } = useWorkspace();
  const [uptime, setUptime] = useState(0);
  const [width, setWidth] = useState(420);
  const measureRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setInterval(() => setUptime((prev) => prev + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const el = measureRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (typeof w === 'number' && w > 0) setWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const formatUptime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}m ${s}s`;
  };

  return (
    <StandardPanelShell
      verticalSize={STATUS_COL_SIZE}
      horizontalSize={STATUS_ROW_SIZE}
      lockRow={true}
      centerContent={true}
      className="bg-neutral-900 border-t border-neutral-800"
    >
      <div
        ref={measureRef}
        className="w-full h-full px-2 bg-neutral-900 text-neutral-300 font-mono text-[10px] flex flex-row items-center justify-center gap-3 sm:gap-5 select-none overflow-hidden min-w-0"
      >
        <div className="flex items-center justify-center gap-1.5 text-emerald-400 font-semibold min-w-0 truncate">
          <Activity size={12} className="animate-pulse shrink-0" />
          <span className="truncate">{width < 92 ? 'ONLINE' : 'ENGINE_ONLINE'}</span>
        </div>

        {width >= 190 && (
          <div className="flex items-center gap-1.5 shrink-0" title={`UPTIME: ${formatUptime(uptime)}`}>
            <Server size={12} className="text-neutral-500" />
            <span>{width >= 260 ? `UPTIME: ${formatUptime(uptime)}` : formatUptime(uptime)}</span>
          </div>
        )}

        {width >= 290 && (
          <div className="flex items-center gap-1.5 shrink-0" title={`PANELS: ${panels?.length || 0}`}>
            <Database size={12} className="text-neutral-500" />
            <span>PANELS: {panels?.length || 0}</span>
          </div>
        )}

        {width >= 400 && (
          <div className="flex items-center gap-1.5 text-sky-400 shrink-0" title="Orientation locked to Row (-)">
            <Lock size={11} />
            <span className="text-[9px] uppercase tracking-wider text-sky-400/80">LOCKED [ROW]</span>
          </div>
        )}

        {width >= 500 && (
          <div className="flex items-center gap-1.5 text-emerald-400 shrink-0" title="SYNCED">
            <Wifi size={12} />
            <span>SYNCED</span>
          </div>
        )}

        {width >= 580 && (
          <div className="flex items-center gap-1.5 text-neutral-400 shrink-0" title="READY">
            <CheckCircle size={12} />
            <span>READY</span>
          </div>
        )}
      </div>
    </StandardPanelShell>
  );
}
