import React, { useState, useEffect } from 'react';
import { globalSystemRegistry, PanelSystemMode, SYSTEM_DEFINITIONS } from './SystemRegistry';

export interface SystemSwitcherProps {
  className?: string;
  compact?: boolean;
}

/**
 * SystemSwitcher (Toolkit Extended Labs)
 * Provides a clean segmented control for toggling between:
 * - System 1: Unified Desktop (EaZY) [Alt+1]
 * - System 2: Decoupled Multi-Tier [Alt+2]
 * - System 3: Tab-First Stacking [Alt+3]
 */
export const SystemSwitcher: React.FC<SystemSwitcherProps> = ({
  className = '',
  compact = false,
}) => {
  const [currentMode, setCurrentMode] = useState<PanelSystemMode>(() => globalSystemRegistry.getMode());

  useEffect(() => {
    return globalSystemRegistry.subscribe((mode) => {
      setCurrentMode(mode);
    });
  }, []);

  const handleSelect = (mode: PanelSystemMode) => {
    globalSystemRegistry.setMode(mode);
  };

  const systems: PanelSystemMode[] = ['system1', 'system2', 'system3'];

  return (
    <div
      className={`inline-flex items-center p-0.5 rounded-lg bg-neutral-100 dark:bg-neutral-800/90 border border-neutral-200 dark:border-neutral-700/60 select-none ${className}`}
      role="tablist"
      aria-label="Panel System Architecture"
    >
      {systems.map((sysKey) => {
        const def = SYSTEM_DEFINITIONS[sysKey];
        const isActive = currentMode === sysKey;

        return (
          <button
            key={sysKey}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => handleSelect(sysKey)}
            title={`${def.name} (${def.hotkey})\n${def.description}`}
            className={`cursor-pointer flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all duration-150 ${
              isActive
                ? 'bg-white dark:bg-neutral-900 text-sky-600 dark:text-sky-400 shadow-sm border border-neutral-200/80 dark:border-neutral-700/80 scale-[1.02]'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/40 dark:hover:bg-neutral-700/40'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-sky-500' : 'bg-neutral-400 dark:bg-neutral-600'}`} />
            <span>{compact ? def.shortName : def.name.split(':')[1]?.trim() || def.name}</span>
            <kbd className="hidden sm:inline-block ml-0.5 px-1 py-0.2 text-[9px] font-mono rounded bg-neutral-200/60 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400">
              {def.hotkey}
            </kbd>
          </button>
        );
      })}
    </div>
  );
};

export default SystemSwitcher;
