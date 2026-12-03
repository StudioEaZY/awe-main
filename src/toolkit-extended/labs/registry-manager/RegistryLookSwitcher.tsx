import React from 'react';
import { LayoutGrid, List, Sparkles } from 'lucide-react';
import { RegistryLook } from './types';

export interface RegistryLookSwitcherProps {
  activeLook: RegistryLook;
  onSelectLook: (look: RegistryLook) => void;
  shortcutPolicyName: 'standard' | 'scoped';
  onTogglePolicy: () => void;
}

/**
 * RegistryLookSwitcher
 * Header control bar hosting the 3 template visualizers (Grid/Customize, Classic, Studio)
 * and the live CommandRegistry shortcut resolution policy indicator.
 */
export const RegistryLookSwitcher: React.FC<RegistryLookSwitcherProps> = ({
  activeLook,
  onSelectLook,
  shortcutPolicyName,
  onTogglePolicy,
}) => {
  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center bg-[#151515] p-0.5 rounded border border-neutral-700/80 text-[11px]">
        <button
          type="button"
          onClick={() => onSelectLook('grid')}
          className={`px-2 py-0.5 rounded flex items-center gap-1.5 font-medium transition-all cursor-pointer ${
            activeLook === 'grid'
              ? 'bg-sky-600 text-white font-semibold shadow-xs'
              : 'text-neutral-400 hover:text-neutral-200'
          }`}
          title="Customize Toolbar, Tools & Panels"
        >
          <LayoutGrid size={12} />
          <span>Customize</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectLook('classic')}
          className={`px-2 py-0.5 rounded flex items-center gap-1.5 font-medium transition-all cursor-pointer ${
            activeLook === 'classic'
              ? 'bg-neutral-800 text-sky-400 font-semibold shadow-xs'
              : 'text-neutral-400 hover:text-neutral-200'
          }`}
          title="Classic Data Table"
        >
          <List size={12} />
          <span>Classic</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectLook('studio')}
          className={`px-2 py-0.5 rounded flex items-center gap-1.5 font-medium transition-all cursor-pointer ${
            activeLook === 'studio'
              ? 'bg-neutral-800 text-amber-400 font-semibold shadow-xs'
              : 'text-neutral-400 hover:text-neutral-200'
          }`}
          title="Studio Workstation"
        >
          <Sparkles size={12} />
          <span>Studio</span>
        </button>
      </div>

      <button
        type="button"
        onClick={onTogglePolicy}
        title={
          shortcutPolicyName === 'scoped'
            ? 'Active: Scoped Policy (multi-binding, focus hierarchy & tool cycling). Click to switch to Standard 1:1 Flat mapping.'
            : 'Active: Standard Policy (1:1 direct mapping with collision warnings). Click to switch to Scoped policy.'
        }
        className={`flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-mono border transition-all cursor-pointer ${
          shortcutPolicyName === 'scoped'
            ? 'bg-amber-950/40 border-amber-600/60 text-amber-300 hover:bg-amber-900/50'
            : 'bg-neutral-800/90 border-neutral-700 text-neutral-300 hover:bg-neutral-700'
        }`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${shortcutPolicyName === 'scoped' ? 'bg-amber-400 animate-pulse' : 'bg-sky-400'}`} />
        <span>Policy: {shortcutPolicyName.toUpperCase()}</span>
      </button>
    </div>
  );
};
