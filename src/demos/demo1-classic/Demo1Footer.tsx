import React from 'react';

interface Demo1FooterProps {
  panelsCount: number;
}

export function Demo1Footer({ panelsCount }: Demo1FooterProps) {
  return (
    <footer className="px-3 py-1.5 border-t text-[10px] select-none font-mono flex flex-col sm:flex-row sm:items-center justify-between gap-1 shrink-0 bg-neutral-50 dark:bg-[#161616] border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-[#555] font-semibold">
      <div className="flex items-center gap-2">
        <span className="flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0 animate-ping" />
          <span>Engine Status: Nominal (Classic Mode)</span>
        </span>
        <span>•</span>
        <span>Active Panels: {panelsCount}</span>
      </div>
    </footer>
  );
}
