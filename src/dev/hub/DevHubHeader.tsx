import React, { useEffect, useRef, useState } from 'react';
import { 
  X, 
  Keyboard, 
  Layout, 
  BookOpen, 
  Database, 
  Search,
  Radio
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
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const showSearchControl = activeTab !== 'docs' && activeTab !== 'visualizer';
  const isSearchExpanded = showSearchControl && (searchOpen || searchQuery.length > 0);

  useEffect(() => {
    if (searchOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [searchOpen]);

  useEffect(() => {
    if (!showSearchControl) {
      setSearchOpen(false);
    }
  }, [showSearchControl]);

  return (
    <header className="flex items-center justify-between px-4 py-2.5 border-b border-neutral-800 bg-neutral-900/90 select-none shrink-0 gap-3">
      {/* Brand & Active Demo */}
      <div className="flex items-center gap-2.5 shrink-0">
        <div className="flex items-center gap-1.5 font-bold text-xs tracking-wide text-neutral-100 whitespace-nowrap">
          <span className="w-2 h-2 rounded-full bg-sky-500 animate-pulse" />
          <span>AWE Dev Hub</span>
        </div>
        
        <div className="hidden lg:flex items-center gap-1 text-[11px] font-mono text-neutral-400 bg-neutral-950 px-2 py-0.5 rounded border border-neutral-800 whitespace-nowrap">
          <span className="text-neutral-500">Demo:</span>
          <span className="text-sky-400 font-semibold">{activeDemo}</span>
          <span className="text-neutral-600">|</span>
          <span className="text-neutral-500">OS:</span>
          <span className="text-emerald-400 uppercase font-semibold">{platformMode}</span>
        </div>
      </div>

      {/* Segmented Tab Navigation */}
      <nav className="flex items-center p-0.5 bg-neutral-950 border border-neutral-800 rounded-lg text-xs font-medium overflow-x-auto min-w-0">
        <button
          type="button"
          onClick={() => onTabChange('shortcuts')}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition-all whitespace-nowrap cursor-pointer ${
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
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition-all whitespace-nowrap cursor-pointer ${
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
          onClick={() => onTabChange('visualizer')}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'visualizer'
              ? 'bg-neutral-800 text-neutral-100 font-semibold shadow-sm'
              : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900/60'
          }`}
          title="Visualizer DevTools & Copy-Paste Inspector (Alt + Shift + V)"
        >
          <Radio size={13} className={activeTab === 'visualizer' ? 'text-sky-400' : ''} />
          <span>Viz Debug</span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange('docs')}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition-all whitespace-nowrap cursor-pointer ${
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
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition-all whitespace-nowrap cursor-pointer ${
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
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-md transition-all text-amber-400 hover:text-amber-300 hover:bg-amber-950/40 text-xs font-medium whitespace-nowrap"
          title="Open Architectural Deep Sweep Audit (<90% Confidence Rankings)"
        >
          <span className="font-mono text-xs">⚡</span>
          <span>Audit</span>
        </a>
      </nav>

      {/* Compact Icon Search & Close */}
      <div className="flex items-center gap-1.5 shrink-0">
        {showSearchControl && (
          isSearchExpanded ? (
            <div className="relative flex items-center">
              <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-500 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                onBlur={() => {
                  if (!searchQuery) setSearchOpen(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    onSearchChange('');
                    setSearchOpen(false);
                  }
                }}
                placeholder={`Search ${activeTab}...`}
                className="w-36 pl-7 pr-6 py-1 text-xs bg-neutral-950 border border-sky-500/60 rounded-md text-neutral-200 placeholder-neutral-500 focus:outline-none focus:border-sky-400 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onSearchChange('');
                    setSearchOpen(false);
                  }}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-200 cursor-pointer"
                  title="Clear search"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="p-1.5 rounded-md text-neutral-400 hover:text-sky-300 hover:bg-neutral-800/80 transition-colors cursor-pointer"
              title={`Search ${activeTab}...`}
            >
              <Search size={14} />
            </button>
          )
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
