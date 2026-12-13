import React from 'react';
import { Panel } from '../../../../../toolkit/types';
import { PanelHeader } from '../../../../../toolkit/PanelHeader';
import { PanelDragEvent } from '../../../../../toolkit/touchSlop';

export interface PanelTabStripProps {
  panels: Panel[];
  activePanelId: string;
  onSelectTab: (id: string) => void;
  onCloseTab?: (id: string) => void;
  onDragStartTab?: (e: PanelDragEvent, panel: Panel) => void;
  onReorderTabs?: (draggedId: string, targetId: string) => void;
  position?: 'top' | 'bottom' | 'left' | 'right';
  className?: string;
  showAddButton?: boolean;
  onAddTab?: () => void;
}

/**
 * Extension Incubation / Proposal: PanelTabStrip
 * 
 * Part of Toolkit Extended proposals (/src/toolkit-extended/proposals/tab-stacking/).
 * Renders an addressable, keyboard/mouse accessible strip of PanelHeaders (Tabs).
 * Enables stacking 2 or more panels together and rearranging them via drag.
 * Separated into Toolkit Extended to keep Baremetal Core pure.
 */
export const PanelTabStrip: React.FC<PanelTabStripProps> = ({
  panels,
  activePanelId,
  onSelectTab,
  onCloseTab,
  onDragStartTab,
  onReorderTabs,
  position = 'top',
  className = '',
  showAddButton = false,
  onAddTab,
}) => {
  const [dragOverTabId, setDragOverTabId] = React.useState<string | null>(null);

  const isVertical = position === 'left' || position === 'right';

  const handleDragOver = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    if (dragOverTabId !== targetId) {
      setDragOverTabId(targetId);
    }
  };

  const handleDrop = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    setDragOverTabId(null);
    const draggedId = e.dataTransfer.getData('text/plain');
    if (draggedId && draggedId !== targetId && onReorderTabs) {
      onReorderTabs(draggedId, targetId);
    }
  };

  return (
    <div
      role="tablist"
      aria-orientation={isVertical ? 'vertical' : 'horizontal'}
      className={`flex ${
        isVertical ? 'flex-col w-auto h-full border-r' : 'flex-row w-full h-7 border-b'
      } items-center bg-neutral-100/90 dark:bg-[#181818] border-neutral-200 dark:border-neutral-800 select-none overflow-x-auto overflow-y-hidden scrollbar-none shrink-0 ${className}`}
    >
      <div className={`flex ${isVertical ? 'flex-col' : 'flex-row'} items-center gap-0.5 min-w-0 flex-1`}>
        {panels.map((panel) => {
          const isActive = panel.id === activePanelId;
          const isOver = dragOverTabId === panel.id;

          return (
            <div
              key={panel.id}
              role="presentation"
              onDragOver={(e) => handleDragOver(e, panel.id)}
              onDragLeave={() => setDragOverTabId(null)}
              onDrop={(e) => handleDrop(e, panel.id)}
              className={`relative flex items-center transition-all ${
                isOver ? 'ring-2 ring-sky-500 rounded' : ''
              }`}
            >
              <PanelHeader
                panel={panel}
                isTab={true}
                isActive={isActive}
                onClick={() => onSelectTab(panel.id)}
                onClose={onCloseTab ? () => onCloseTab(panel.id) : undefined}
                onDragStart={onDragStartTab ? (e) => onDragStartTab(e, panel) : undefined}
                className="max-w-[160px] truncate"
              />
            </div>
          );
        })}
      </div>

      {showAddButton && onAddTab && (
        <button
          onClick={onAddTab}
          className="px-2 py-1 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 text-xs font-bold transition-colors cursor-pointer shrink-0"
          title="Add Tab"
        >
          +
        </button>
      )}
    </div>
  );
};
