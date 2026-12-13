/**
 * @file GlobalMenuBar.tsx
 * @description Decoupled top-of-screen permanent system menu bar.
 * 
 * DESIGN PRINCIPLE:
 * On macOS and desktop environments with a global application menu bar,
 * application windows do NOT house their own "File, Edit, View" bar inside the window.
 * Instead, menus live at the top of the display viewport.
 * 
 * ZIG-FIRST DESIGN:
 * 1. Explicit Lifecycle: Subscribes cleanly to clock ticks with single interval.
 * 2. Pure Event Delegation: Menu actions route directly through CommandRegistry 2.0.
 * 3. Zero Coupling: Can be mounted or unmounted without touching the workspace layout state.
 */

import React, { useState, useEffect } from 'react';
import { Package, Plus, Sliders, RotateCcw, Clock, Sparkles } from 'lucide-react';
import { globalCommandRegistry } from '../../../toolkit/CommandRegistry';

export interface GlobalMenuBarProps {
  readonly appTitle?: string;
  readonly onOpenExtensions?: () => void;
  readonly onOpenPanelCreator?: () => void;
}

export default function GlobalMenuBar({
  appTitle = 'AWE Studio',
  onOpenExtensions,
  onOpenPanelCreator,
}: GlobalMenuBarProps) {
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [timeString, setTimeString] = useState<string>(() => {
    const now = new Date();
    return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  });

  // 1. Clock interval (10s refresh rate, explicit cleanup)
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setTimeString(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  // 2. Close active dropdown when clicking outside
  useEffect(() => {
    if (!activeMenu) return;
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-global-menu-item]')) {
        setActiveMenu(null);
      }
    };
    window.addEventListener('mousedown', handleOutsideClick);
    return () => window.removeEventListener('mousedown', handleOutsideClick);
  }, [activeMenu]);

  const handleMenuClick = (menu: string) => {
    setActiveMenu(prev => prev === menu ? null : menu);
  };

  const handleExecuteAction = (action: string) => {
    setActiveMenu(null);
    if (action === 'reset-layout') {
      globalCommandRegistry.execute('awe.layout.reset');
    } else if (action === 'registry-manager') {
      globalCommandRegistry.execute('awe.workspace.registry-manager');
    } else if (action === 'extensions') {
      if (onOpenExtensions) onOpenExtensions();
      else window.dispatchEvent(new CustomEvent('awe:open-plugin-manager'));
    } else if (action === 'add-panels') {
      if (onOpenPanelCreator) onOpenPanelCreator();
      else window.dispatchEvent(new CustomEvent('awe:open-panel-creator'));
    }
  };

  return (
    <nav 
      aria-label="Global System Menu Bar"
      className="relative z-[1000] h-7 w-full bg-neutral-900/95 dark:bg-[#111111]/95 backdrop-blur-md border-b border-neutral-800 text-[11px] font-sans text-neutral-300 flex items-center justify-between px-3 select-none shrink-0 shadow-sm"
    >
      {/* LEFT: System Apple/AWE Icon + Active App Name + Menus */}
      <div className="flex items-center gap-1">
        {/* System Icon */}
        <div 
          className="px-2 py-0.5 rounded hover:bg-neutral-800/80 cursor-pointer flex items-center justify-center text-sky-400 font-bold"
          title="AWE System"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="12 2 2 7 12 12 22 7 12 2" />
            <polyline points="2 17 12 22 22 17" />
            <polyline points="2 12 12 17 22 12" />
          </svg>
        </div>

        {/* Application Name (Bold in macOS convention) */}
        <div className="px-2 py-0.5 font-bold text-neutral-100 rounded hover:bg-neutral-800/80 cursor-pointer">
          {appTitle}
        </div>

        {/* File Menu */}
        <div className="relative" data-global-menu-item>
          <button
            type="button"
            onClick={() => handleMenuClick('file')}
            className={`px-2 py-0.5 rounded transition-colors ${activeMenu === 'file' ? 'bg-sky-600 text-white' : 'hover:bg-neutral-800/80 text-neutral-300'}`}
          >
            File
          </button>
          {activeMenu === 'file' && (
            <div className="absolute top-full left-0 mt-0.5 w-48 bg-neutral-900 border border-neutral-700/80 rounded-md shadow-2xl py-1 z-[1050] text-[11px] text-neutral-200">
              <button 
                type="button"
                onClick={() => handleExecuteAction('add-panels')}
                className="w-full px-3 py-1.5 text-left hover:bg-sky-600 hover:text-white flex items-center justify-between"
              >
                <span>Add Panels...</span>
                <span className="text-[10px] text-neutral-400">Alt+Shift+P</span>
              </button>
            </div>
          )}
        </div>

        {/* Edit Menu */}
        <div className="relative" data-global-menu-item>
          <button
            type="button"
            onClick={() => handleMenuClick('edit')}
            className={`px-2 py-0.5 rounded transition-colors ${activeMenu === 'edit' ? 'bg-sky-600 text-white' : 'hover:bg-neutral-800/80 text-neutral-300'}`}
          >
            Edit
          </button>
          {activeMenu === 'edit' && (
            <div className="absolute top-full left-0 mt-0.5 w-48 bg-neutral-900 border border-neutral-700/80 rounded-md shadow-2xl py-1 z-[1050] text-[11px] text-neutral-200">
              <button 
                type="button"
                onClick={() => handleExecuteAction('extensions')}
                className="w-full px-3 py-1.5 text-left hover:bg-sky-600 hover:text-white flex items-center justify-between"
              >
                <span>Extensions & Plugins...</span>
                <span className="text-[10px] text-neutral-400">Shift+F10</span>
              </button>
            </div>
          )}
        </div>

        {/* Layout Menu */}
        <div className="relative" data-global-menu-item>
          <button
            type="button"
            onClick={() => handleMenuClick('layout')}
            className={`px-2 py-0.5 rounded transition-colors ${activeMenu === 'layout' ? 'bg-sky-600 text-white' : 'hover:bg-neutral-800/80 text-neutral-300'}`}
          >
            Layout
          </button>
          {activeMenu === 'layout' && (
            <div className="absolute top-full left-0 mt-0.5 w-52 bg-neutral-900 border border-neutral-700/80 rounded-md shadow-2xl py-1 z-[1050] text-[11px] text-neutral-200">
              <button 
                type="button"
                onClick={() => handleExecuteAction('reset-layout')}
                className="w-full px-3 py-1.5 text-left hover:bg-sky-600 hover:text-white flex items-center justify-between"
              >
                <span>Reset to Engine Default</span>
                <span className="text-[10px] text-neutral-400">Ctrl+Alt+R</span>
              </button>
            </div>
          )}
        </div>

        {/* Window Menu */}
        <div className="relative" data-global-menu-item>
          <button
            type="button"
            onClick={() => handleMenuClick('window')}
            className={`px-2 py-0.5 rounded transition-colors ${activeMenu === 'window' ? 'bg-sky-600 text-white' : 'hover:bg-neutral-800/80 text-neutral-300'}`}
          >
            Window
          </button>
          {activeMenu === 'window' && (
            <div className="absolute top-full left-0 mt-0.5 w-52 bg-neutral-900 border border-neutral-700/80 rounded-md shadow-2xl py-1 z-[1050] text-[11px] text-neutral-200">
              <button 
                type="button"
                onClick={() => handleExecuteAction('registry-manager')}
                className="w-full px-3 py-1.5 text-left hover:bg-sky-600 hover:text-white flex items-center justify-between"
              >
                <span>Registry Manager...</span>
                <span className="text-[10px] text-neutral-400">Shift+F12</span>
              </button>
            </div>
          )}
        </div>

        {/* Help Menu */}
        <div className="relative" data-global-menu-item>
          <button
            type="button"
            onClick={() => handleMenuClick('help')}
            className={`px-2 py-0.5 rounded transition-colors ${activeMenu === 'help' ? 'bg-sky-600 text-white' : 'hover:bg-neutral-800/80 text-neutral-300'}`}
          >
            Help
          </button>
          {activeMenu === 'help' && (
            <div className="absolute top-full left-0 mt-0.5 w-48 bg-neutral-900 border border-neutral-700/80 rounded-md shadow-2xl py-1 z-[1050] text-[11px] text-neutral-200">
              <a 
                href="/docs.html"
                target="_blank"
                rel="noreferrer"
                className="block px-3 py-1.5 text-left hover:bg-sky-600 hover:text-white"
              >
                Documentation (Wiki)
              </a>
              <a 
                href="/app-frame-explainer.html"
                target="_blank"
                rel="noreferrer"
                className="block px-3 py-1.5 text-left hover:bg-sky-600 hover:text-white"
              >
                App-Frame Guide
              </a>
            </div>
          )}
        </div>
      </div>

      {/* RIGHT: Quick Action Badges + System Tray + Clock */}
      <div className="flex items-center gap-3">
        {/* Quick action triggers */}
        <button
          type="button"
          onClick={() => handleExecuteAction('extensions')}
          className="flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-neutral-800 text-neutral-400 hover:text-neutral-200 transition-colors"
          title="Extensions & Plugins (Shift+F10)"
        >
          <Package size={11} />
          <span className="hidden sm:inline">Extensions</span>
        </button>

        <button
          type="button"
          onClick={() => handleExecuteAction('add-panels')}
          className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-950/80 hover:bg-sky-900/80 border border-sky-800/60 text-sky-300 font-bold transition-colors"
          title="Add Panels (Alt+Shift+P)"
        >
          <Plus size={11} strokeWidth={3} />
          <span className="hidden sm:inline">Add Panels</span>
        </button>

        {/* System Indicator */}
        <span className="w-px h-3.5 bg-neutral-800" />

        {/* Live Clock */}
        <div className="flex items-center gap-1 text-[10px] font-mono text-neutral-400 px-1">
          <span>{timeString}</span>
        </div>
      </div>
    </nav>
  );
}
