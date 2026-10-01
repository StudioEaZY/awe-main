import React, { useState, useMemo } from 'react';
import { Smartphone, Sliders } from 'lucide-react';
import { SHORTCUTS_DATA } from './shortcutsData';
import { useTouchMode } from '../../toolkit-extended/touch-mode';

interface ShortcutsTabProps {
  searchQuery: string;
}

export default function ShortcutsTab({ searchQuery }: ShortcutsTabProps) {
  const [shortcutFilter, setShortcutFilter] = useState<'all' | 'global' | 'systems' | 'gestures'>('all');

  const {
    isTouchMode,
    isSimulatedTouch,
    holdDurationMs,
    toggleTouchMode,
    toggleSimulatedTouch,
    setHoldDurationMs,
  } = useTouchMode();

  const filteredShortcuts = useMemo(() => {
    return SHORTCUTS_DATA.filter((item) => {
      const matchesCat = shortcutFilter === 'all' || item.category === shortcutFilter;
      const matchesQuery = !searchQuery || 
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
        item.shortcut.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCat && matchesQuery;
    });
  }, [shortcutFilter, searchQuery]);

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
      {/* Sleek Inline Pointer & Touch Settings Bar */}
      <div className="p-3 bg-neutral-900/70 border border-neutral-800 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <Smartphone size={15} className="text-emerald-400 shrink-0" />
          <span className="font-semibold text-neutral-200">Touch Mode & Gating:</span>
          <span className="text-neutral-400 text-[11px]">400ms press-and-hold dock threshold with radial ring HUD</span>
        </div>

        <div className="flex items-center gap-2">
          {/* Touch Mode Toggle */}
          <button
            type="button"
            onClick={() => toggleTouchMode()}
            className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              isTouchMode
                ? 'bg-emerald-600 text-white'
                : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${isTouchMode ? 'bg-white' : 'bg-neutral-500'}`} />
            <span>{isTouchMode ? 'Touch Mode ON' : 'Touch Mode OFF'}</span>
          </button>

          {/* Touch Cursor Visualizer Toggle */}
          <button
            type="button"
            onClick={() => toggleSimulatedTouch()}
            className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              isSimulatedTouch
                ? 'bg-sky-600 text-white'
                : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
            }`}
            title="Simulate 32px touch disk + 8px slop on pointer mouse devices"
          >
            <Sliders size={12} />
            <span>{isSimulatedTouch ? 'Visualizer ON' : 'Visualizer OFF'}</span>
          </button>

          {/* Hold Duration Presets */}
          <div className="flex items-center gap-1 pl-2 border-l border-neutral-800 text-[11px] font-mono text-neutral-400">
            <span>Gate:</span>
            {([200, 400, 600] as const).map((ms) => (
              <button
                key={ms}
                type="button"
                onClick={() => setHoldDurationMs(ms)}
                className={`px-1.5 py-0.5 rounded transition-colors ${
                  holdDurationMs === ms
                    ? 'bg-sky-500/20 text-sky-400 font-bold border border-sky-500/40'
                    : 'hover:bg-neutral-800 text-neutral-400'
                }`}
              >
                {ms}ms
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center justify-between gap-4 select-none">
        <div className="flex items-center gap-1 bg-neutral-900/60 p-1 rounded-lg border border-neutral-800 text-xs">
          <button
            type="button"
            onClick={() => setShortcutFilter('all')}
            className={`px-2.5 py-1 rounded-md transition-colors ${
              shortcutFilter === 'all'
                ? 'bg-neutral-800 text-neutral-100 font-semibold'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            All ({SHORTCUTS_DATA.length})
          </button>
          <button
            type="button"
            onClick={() => setShortcutFilter('global')}
            className={`px-2.5 py-1 rounded-md transition-colors ${
              shortcutFilter === 'global'
                ? 'bg-neutral-800 text-neutral-100 font-semibold'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            Global Keystrokes
          </button>
          <button
            type="button"
            onClick={() => setShortcutFilter('systems')}
            className={`px-2.5 py-1 rounded-md transition-colors ${
              shortcutFilter === 'systems'
                ? 'bg-neutral-800 text-neutral-100 font-semibold'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            System Modes
          </button>
          <button
            type="button"
            onClick={() => setShortcutFilter('gestures')}
            className={`px-2.5 py-1 rounded-md transition-colors ${
              shortcutFilter === 'gestures'
                ? 'bg-neutral-800 text-neutral-100 font-semibold'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            Pointer Gestures
          </button>
        </div>

        <span className="text-[11px] font-mono text-neutral-500">
          {filteredShortcuts.length} results
        </span>
      </div>

      {/* High-Density Shortcut Table / List */}
      <div className="border border-neutral-800 rounded-lg overflow-hidden bg-neutral-900/40 divide-y divide-neutral-800/80">
        {filteredShortcuts.map((item) => (
          <div 
            key={item.id}
            className="group px-4 py-2.5 flex items-center justify-between gap-4 hover:bg-neutral-800/50 transition-colors text-xs"
          >
            {/* Left: Name & Category */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-neutral-200 group-hover:text-sky-300 transition-colors truncate">
                  {item.name}
                </span>
                <span className={`text-[9px] font-mono uppercase px-1.5 py-0.2 rounded ${
                  item.category === 'global' 
                    ? 'bg-sky-950/60 text-sky-400 border border-sky-800/50' 
                    : item.category === 'systems'
                    ? 'bg-amber-950/60 text-amber-400 border border-amber-800/50'
                    : 'bg-emerald-950/60 text-emerald-400 border border-emerald-800/50'
                }`}>
                  {item.category}
                </span>
              </div>
              <p className="text-[11px] text-neutral-400 truncate mt-0.5">
                {item.description}
              </p>
            </div>

            {/* Right: Keybind badge */}
            <div className="shrink-0 flex items-center gap-2">
              <kbd className="px-2 py-1 text-xs font-mono font-semibold bg-neutral-950 rounded border border-neutral-700/80 text-neutral-200 group-hover:border-sky-500/60 group-hover:text-sky-300 transition-colors shadow-sm">
                {item.shortcut}
              </kbd>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
