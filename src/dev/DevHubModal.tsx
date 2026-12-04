import React, { useState, useEffect } from 'react';
import DocsViewer from './docs/DocsViewer';
import { 
  DevTab, 
  DevHubModalProps, 
  DevHubHeader, 
  ShortcutsTab, 
  EnvironmentsTab, 
  VisualizerDevToolsTab,
  StorageTab 
} from './hub';
import { globalPlatformRegistry, PlatformType } from '../toolkit/platform';

export type { DevTab };

/**
 * DevHubModal - Universal Developer Suite Modal
 * 
 * Modular orchestrator implementing Separation of Concerns (SoC):
 * - DevHubHeader: Top bar, OS/demo indicators, tab switcher, search input
 * - ShortcutsTab: Keystroke/gesture catalog, Android touch slop & gating controls
 * - EnvironmentsTab: Platform simulator, OS accents, panel systems, demo workspaces, zoning registry
 * - DocsViewer: Living architectural specifications & invariant guides
 * - StorageTab: LocalStorage layout inspector, JSON viewer, and memory purge utility
 */
export default function DevHubModal({
  isOpen,
  onClose,
  activeDemo,
  onSwitchDemo,
  initialTab = 'shortcuts',
}: DevHubModalProps) {
  const [activeTab, setActiveTab] = useState<DevTab>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [platformMode, setPlatformMode] = useState<PlatformType>(() => globalPlatformRegistry.getMode());

  useEffect(() => {
    return globalPlatformRegistry.subscribe((_, mode) => {
      setPlatformMode(mode);
    });
  }, []);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setSearchQuery('');
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[9000] bg-black/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-100">
      <div className="bg-neutral-950 border border-neutral-800 rounded-xl shadow-2xl flex flex-col w-[96vw] h-[92vh] max-w-6xl overflow-hidden text-neutral-200">
        
        {/* 1. Ultra-Clean Header & Segment Bar */}
        <DevHubHeader
          activeTab={activeTab}
          onTabChange={(tab) => {
            setActiveTab(tab);
            setSearchQuery('');
          }}
          activeDemo={activeDemo}
          platformMode={platformMode}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onClose={onClose}
        />

        {/* 2. Workspace Tabs */}
        <div className="flex-1 overflow-hidden flex flex-col bg-neutral-950">
          {activeTab === 'shortcuts' && (
            <ShortcutsTab searchQuery={searchQuery} />
          )}

          {activeTab === 'demos' && (
            <EnvironmentsTab
              activeDemo={activeDemo}
              onSwitchDemo={onSwitchDemo}
              onClose={onClose}
              searchQuery={searchQuery}
            />
          )}

          {activeTab === 'visualizer' && (
            <VisualizerDevToolsTab activeDemo={activeDemo} />
          )}

          {activeTab === 'docs' && (
            <div className="flex-1 w-full h-full min-h-0 overflow-hidden">
              <DocsViewer onClose={onClose} isStandalone={false} />
            </div>
          )}

          {activeTab === 'storage' && (
            <StorageTab searchQuery={searchQuery} />
          )}
        </div>

      </div>
    </div>
  );
}
