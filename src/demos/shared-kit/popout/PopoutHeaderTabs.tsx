import React from 'react';
import { X, Plus } from 'lucide-react';
import { Panel } from '../../../toolkit/types';
import { PanelHeader } from '../../../toolkit/PanelHeader';

interface PopoutHeaderTabsProps {
  panel: Panel;
  activeTabId: string;
  onSelectTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onAddTab: () => void;
}

export const PopoutHeaderTabs: React.FC<PopoutHeaderTabsProps> = ({
  panel,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onAddTab,
}) => {
  const tabsList = panel.state?.tabs || [];
  if (!Array.isArray(tabsList) || tabsList.length === 0) {
    return null;
  }

  return (
    <PanelHeader
      panel={panel}
      className="shrink-0 h-7 bg-neutral-900/95 border-b border-neutral-800 flex items-center px-1"
    >
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar flex-1">
        {tabsList.map((tab: any) => {
          const isActive = tab.id === activeTabId;
          return (
            <button
              key={tab.id}
              onClick={() => onSelectTab(tab.id)}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-t transition-colors ${
                isActive
                  ? 'bg-neutral-800 text-sky-400 font-semibold border-b-2 border-sky-400'
                  : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800/50'
              }`}
            >
              <span className="truncate max-w-[120px]">{tab.title || tab.id}</span>
              {tabsList.length > 1 && (
                <span
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tab.id);
                  }}
                  className="p-0.5 rounded hover:bg-neutral-700 text-neutral-400 hover:text-white"
                >
                  <X size={10} />
                </span>
              )}
            </button>
          );
        })}
      </div>

      <button
        onClick={onAddTab}
        className="p-1 text-neutral-400 hover:text-neutral-100 hover:bg-neutral-800 rounded transition-colors mr-1"
        title="Add New Tab"
      >
        <Plus size={12} />
      </button>
    </PanelHeader>
  );
};
