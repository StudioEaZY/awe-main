import React from 'react';
import { 
  X, 
  Keyboard, 
  Layout, 
  BookOpen, 
  Database, 
  Search 
} from 'lucide-react';
import { DevTab } from './types';
import { PlatformType } from '../../toolkit/platform';

interface DevHubHeaderProps {
  activeTab: DevTab;
  onTabChange: (tab: DevTab) => void;
  activeDemo: string;
  platformMode: PlatformType;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onClose: () => void;
}

export default function DevHubHeader({
  activeTab,
  onTabChange,
  activeDemo,
  platformMode,
  searchQuery,
  onSearchChange,
  onClose,
}: DevHubHeaderProps) {
  return (
    <header className="flex items-center justify-between px-4 py-2.5 border-b border-neutral-800 bg-neutral-900/90 select-none shrink-0 gap-4">
      {/* Brand & Active Demo */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1.5 font-bold text-xs tracking-wide text-neutral-100">
          <span className="w-2 h-2 rounded-full bg-sky-500 animate-pulse" />
          <span>AWE Dev Hub</span>
        </div>
        
        <div className="hidden sm:flex items-center gap-1 text-[11px] font-mono text-neutral-400 bg-neutral-950 px-2 py-0.5 rounded border border-neutral-800">
          <span className="text-neutral-500">Demo:</span>
          <span className="text-sky-400 font-semibold">{activeDemo}</span>
          <span className="text-neutral-600">|</span>
          <span className="text-neutral-500">OS:</span>
          <span className="text-emerald-400 uppercase font-semibold">{platformMode}</span>
        </div>
      </div>

      {/* Segmented Tab Navigation */}
      <nav className="flex items-center p-0.5 bg-neutral-950 border border-neutral-800 rounded-lg text-xs font-medium">
        <button
          type="button"
          onClick={() => onTabChange('shortcuts')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-all ${
            activeTab === 'shortcuts'
              ? 'bg-neutral-800 text-neutral-100 font-semibold shadow-sm'
              : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900/60'
          }`}
        >
          <Keyboard size={13} className={activeTab === 'shortcuts' ? 'text-sky-400' : ''} />
          <span>Shortcuts</span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange('demos')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-all ${
            activeTab === 'demos'
              ? 'bg-neutral-800 text-neutral-100 font-semibold shadow-sm'
              : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900/60'
          }`}
        >
          <Layout size={13} className={activeTab === 'demos' ? 'text-sky-400' : ''} />
          <span>Environments</span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange('docs')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-all ${
            activeTab === 'docs'
              ? 'bg-neutral-800 text-neutral-100 font-semibold shadow-sm'
              : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900/60'
          }`}
        >
          <BookOpen size={13} className={activeTab === 'docs' ? 'text-sky-400' : ''} />
          <span>Docs</span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange('storage')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-all ${
            activeTab === 'storage'
              ? 'bg-neutral-800 text-neutral-100 font-semibold shadow-sm'
              : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900/60'
          }`}
        >
          <Database size={13} className={activeTab === 'storage' ? 'text-sky-400' : ''} />
          <span>Storage</span>
        </button>

        <a
          href="/deepsweep-audit.html"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-all text-amber-400 hover:text-amber-300 hover:bg-amber-950/40 text-xs font-medium"
          title="Open Architectural Deep Sweep Audit (<90% Confidence Rankings)"
        >
          <span className="font-mono text-xs">⚡</span>
          <span>Audit Report</span>
        </a>
      </nav>

      {/* Quick Search & Close */}
      <div className="flex items-center gap-2">
        {activeTab !== 'docs' && (
          <div className="relative hidden md:block">
            <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={`Search ${activeTab}...`}
              className="w-36 lg:w-48 pl-7 pr-2.5 py-1 text-xs bg-neutral-950 border border-neutral-800 rounded-md text-neutral-200 placeholder-neutral-500 focus:outline-none focus:border-sky-500 transition-colors"
            />
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-md text-neutral-400 hover:text-white hover:bg-red-500 transition-colors cursor-pointer"
          title="Close Dev Hub (Esc)"
        >
          <X size={16} />
        </button>
      </div>
    </header>
  );
}
