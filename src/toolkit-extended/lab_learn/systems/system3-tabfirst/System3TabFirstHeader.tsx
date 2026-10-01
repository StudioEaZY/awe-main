import React from 'react';
import { Panel } from '../../../../toolkit/types';
import { PanelHandle } from '../../../../toolkit/PanelHandle';
import { TabManager } from '../../../../toolkit/TabManager';
import { PanelDragEvent } from '../../../../toolkit/touchSlop';
import { PanelControls } from '../../../../toolkit/PanelControls';
import { Icon } from '../../../iconRegistry';

export interface System3TabFirstHeaderProps {
  panel: Panel;
  onClose?: (id: string) => void;
  onToggleFullScreen?: (id: string) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  onAddTab?: (id: string) => void;
  onDockDragStart?: (e: PanelDragEvent, panelOverride?: Panel) => void;
  className?: string;
  isFloating?: boolean;
}

/**
 * System 3: Tab-First Stacking & Latent Groups (Groundwork: ~40% completed)
 * 
 * Philosophy:
 * - Tab-first: Every panel is inherently treated as a tabbed container.
 * - Header is primary and active from birth: tab pill/tab bar sits prominently at the top.
 * - Handles are placed inline with the tab strip to facilitate tab dragging and stacking.
 * - Designed for rapid tab promotion, tab reordering, and multi-tab grouping.
 */
export const System3TabFirstHeader: React.FC<System3TabFirstHeaderProps> = ({
  panel,
  onClose,
  onToggleFullScreen,
  onContextMenu,
  onAddTab,
  onDockDragStart,
  className = '',
  isFloating = false,
}) => {
  const tabs = panel.state?.tabs || [
    { id: panel.id, title: panel.title, icon: (panel as any).icon || panel.state?.icon || 'layers' },
  ];
  const activeTabId = panel.state?.activeTabId || panel.id;

  const handleGripClick = (e: React.MouseEvent) => {
    if (onContextMenu) {
      e.preventDefault();
      e.stopPropagation();
      onContextMenu(e);
    }
  };

  return (
    <div
      data-tauri-drag-region
      onContextMenu={onContextMenu}
      className={`h-7 px-1 flex items-center justify-between bg-[#141414] border-b border-neutral-800 text-neutral-300 select-none shrink-0 ${className}`}
    >
      {/* Left: Tab strip with active tab pills and inline drag handle */}
      <div className="flex items-center gap-1 min-w-0 overflow-x-auto no-scrollbar">
        {/* Grip Handle at start of tab strip */}
        <div
          onClick={handleGripClick}
          onContextMenu={handleGripClick}
          className="cursor-pointer hover:text-sky-400 transition-colors flex items-center shrink-0 pr-0.5"
          title="Tab Stack Handle: Drag to dock or stack"
        >
          <PanelHandle
            panel={panel}
            orientation="horizontal"
            explicitGripType="dots-2x3"
            onDockDragStart={(e) => {
              if (onDockDragStart) {
                const tabs = TabManager.getTabs(panel);
                if (tabs.length > 1) {
                  const activeTabId = TabManager.getActiveTabId(panel);
                  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
                  const peeled = TabManager.createPeeledTabPanel(panel, activeTab);
                  onDockDragStart(e, peeled);
                } else {
                  onDockDragStart(e, panel);
                }
              }
            }}
            className="p-1 hover:bg-neutral-800 rounded"
          />
        </div>

        {/* Tab pills */}
        {tabs.map((tab: any) => {
          const isActive = tab.id === activeTabId;
          return (
            <div
              key={tab.id}
              className={`flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer shrink-0 border ${
                isActive
                  ? 'bg-neutral-800 text-sky-300 border-neutral-700/80 shadow-sm'
                  : 'bg-transparent text-neutral-400 border-transparent hover:bg-neutral-850 hover:text-neutral-200'
              }`}
            >
              {tab.icon && <Icon name={tab.icon} size={11} className={isActive ? 'text-sky-400' : 'text-neutral-500'} />}
              <span className="truncate max-w-[120px]">{tab.title}</span>
              {tabs.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onClose?.(tab.id);
                  }}
                  className="w-3.5 h-3.5 flex items-center justify-center rounded hover:bg-neutral-700 text-neutral-400 hover:text-red-400"
                >
                  <Icon name="close" size={9} />
                </button>
              )}
            </div>
          );
        })}

        {/* Quick Add Tab (+) button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onAddTab?.(panel.id);
          }}
          title="Add Tab to Stack"
          className="w-5 h-5 flex items-center justify-center rounded text-neutral-500 hover:text-neutral-200 hover:bg-neutral-800 transition-colors shrink-0"
        >
          <span className="text-xs leading-none">+</span>
        </button>
      </div>

      {/* Right: Window Controls - Priority #3: Header owns controls when Titlebar and Subheader are absent */}
      <PanelControls
        panel={panel.headerVariant === 'tab-first' ? panel : { ...panel, headerVariant: 'tab-first' }}
        host="header"
        isFloating={isFloating}
        onClose={onClose}
        onToggleFullScreen={onToggleFullScreen}
        buttonSize={11}
      />
    </div>
  );
};

export default System3TabFirstHeader;
