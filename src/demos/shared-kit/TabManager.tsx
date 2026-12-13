import React from 'react';
import { Panel } from '../../toolkit/types';
import { PanelHeader } from '../../toolkit/PanelHeader';
import { TabManager as CoreTabManager, TabItem } from '../../toolkit/TabManager';
import { Plus } from 'lucide-react';

export interface TabManagerProps {
  panel: Panel;
  position?: 'top' | 'bottom' | 'left' | 'right';
  className?: string;
  showAddButton?: boolean;
  onAddTab?: () => void;
  onSelectTab?: (tabId: string) => void;
  onCloseTab?: (tabId: string) => void;
  onReorderTabs?: (fromIndex: number, toIndex: number) => void;
  onUpdatePanel?: (panelId: string, updates: Partial<Panel>) => void;
}

/**
 * TabManager (Toolkit Extended)
 * 
 * High-level tab container and visual orchestrator.
 * Renders the list of tabbed panels/items within a leaf or panel,
 * providing direct drag-and-drop reordering, active tab switching,
 * tab close handlers, and configurable tab strip orientation (top, left, right, bottom).
 */
export const TabManager: React.FC<TabManagerProps> = ({
  panel,
  position = 'top',
  className = '',
  showAddButton = false,
  onAddTab,
  onSelectTab,
  onCloseTab,
  onReorderTabs,
  onUpdatePanel,
}) => {
  const tabs = CoreTabManager.getTabs(panel);
  const activeTabId = CoreTabManager.getActiveTabId(panel);
  const effectivePosition = position || panel.state?.tabPosition || 'top';
  const isVertical = effectivePosition === 'left' || effectivePosition === 'right';

  const handleSelect = (tabId: string) => {
    if (onSelectTab) {
      onSelectTab(tabId);
    } else {
      CoreTabManager.setActiveTab(panel, tabId, onUpdatePanel);
    }
  };

  const handleClose = (tabId: string) => {
    if (onCloseTab) {
      onCloseTab(tabId);
    } else {
      CoreTabManager.closeTab(panel, tabId, onUpdatePanel);
    }
  };

  const handleReorder = (fromIndex: number, toIndex: number) => {
    if (onReorderTabs) {
      onReorderTabs(fromIndex, toIndex);
    } else {
      CoreTabManager.reorder(panel, fromIndex, toIndex, onUpdatePanel);
    }
  };

  if (!panel.state?.isTab && tabs.length === 0) {
    return null;
  }

  return (
    <div
      className={`flex ${
        isVertical ? 'flex-col h-full w-auto' : 'flex-row items-center w-full'
      } bg-neutral-100/90 dark:bg-[#181818] border-neutral-200 dark:border-neutral-800 shrink-0 ${className}`}
    >
      <PanelHeader
        panel={panel}
        isTab={true}
        isActive={true}
        tabs={tabs}
        activeTabId={activeTabId}
        position={effectivePosition}
        onSelectTab={handleSelect}
        onCloseTab={handleClose}
        onReorderTabs={handleReorder}
        className="flex-1 min-w-0"
      >
        {showAddButton && (
          <button
            type="button"
            onClick={onAddTab}
            className="px-2 py-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 transition-colors cursor-pointer shrink-0"
            title="Add Tab"
          >
            <Plus size={11} />
          </button>
        )}
      </PanelHeader>
    </div>
  );
};

export default TabManager;
