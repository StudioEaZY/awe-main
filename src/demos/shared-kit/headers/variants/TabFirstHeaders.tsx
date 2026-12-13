import React from 'react';
import { Panel } from '../../../../toolkit/types';
import { PanelHandle } from '../../../../toolkit/PanelHandle';
import { TabManager } from '../../../../toolkit/TabManager';
import { PanelDragEvent } from '../../../../toolkit/touchSlop';
import { PanelControls } from '../../../../toolkit/PanelControls';
import { handleGripPointerDown, getGripTooltip } from '../../../../toolkit/PanelHeaders';
import { getHostDragRegionAttributes } from '../../../../toolkit/platform';
import { Icon } from '../../iconRegistry';

// ============================================================================
// System 3 / Tab-First Option: Standard & Stacked Panel Header
// ============================================================================

export interface TabFirstDesktopHeaderProps {
  panel: Panel;
  onClose?: (id: string) => void;
  onToggleFullScreen?: (id: string) => void;
  onToggleCollapse?: (id: string) => void;
  onPopout?: (id: string, width?: number, height?: number) => void;
  onUndock?: (id?: string) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  onAddTab?: (id: string) => void;
  onSelectTab?: (tabId: string) => void;
  onDockDragStart?: (e: PanelDragEvent, panelOverride?: Panel) => void;
  onMoveDragStart?: (e: PanelDragEvent) => void;
  onArmDock?: (panel: Panel | null) => void;
  isArmed?: boolean;
  className?: string;
  isFloating?: boolean;
}

/**
 * TabFirstDesktopHeader (System 3 Production Preset: Tab-First Stacking & Latent Groups)
 * 
 * Philosophy:
 * - Tab-first: Every panel is inherently treated as a tabbed container.
 * - Header is primary and active from birth: tab strip sits prominently at the top.
 * - Handles are placed inline with the tab strip to facilitate tab dragging and stacking.
 * - Designed for rapid tab promotion, tab reordering, and multi-tab grouping.
 */
export const TabFirstDesktopHeader: React.FC<TabFirstDesktopHeaderProps> = ({
  panel,
  onClose,
  onToggleFullScreen,
  onToggleCollapse,
  onPopout,
  onUndock,
  onContextMenu,
  onAddTab,
  onSelectTab,
  onDockDragStart,
  onMoveDragStart,
  onArmDock,
  isArmed = false,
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
      {...getHostDragRegionAttributes(true)}
      onContextMenu={onContextMenu}
      className={`h-7 px-1 flex items-center justify-between bg-neutral-100 dark:bg-[#141414] border-b border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 select-none shrink-0 ${className}`}
    >
      {/* Left: Tab strip with active tab pills and inline drag handle */}
      <div className="flex items-center gap-1 min-w-0 overflow-x-auto no-scrollbar">
        {/* Grip Handle at start of tab strip */}
        <div
          onContextMenu={handleGripClick}
          className={`cursor-pointer transition-colors flex items-center shrink-0 pr-0.5 ${
            isArmed ? 'text-sky-500 bg-sky-500/20 ring-1 ring-sky-400 rounded animate-pulse' : 'hover:text-sky-500'
          }`}
          title={getGripTooltip(isArmed)}
        >
          <PanelHandle
            panel={panel}
            orientation="horizontal"
            explicitGripType={panel.state?.gripType || 'dots-2x3'}
            onDockDragStart={(e) => {
              if (onDockDragStart) {
                const dockWithPeel = (ev: any, override?: any) => {
                  const panelTabs = TabManager.getTabs(panel);
                  if (panelTabs.length > 1) {
                    const currentActiveId = TabManager.getActiveTabId(panel);
                    const activeTab = panelTabs.find((t) => t.id === currentActiveId) || panelTabs[0];
                    const peeled = TabManager.createPeeledTabPanel(panel, activeTab);
                    onDockDragStart(ev, peeled);
                  } else {
                    onDockDragStart(ev, override || panel);
                  }
                };
                handleGripPointerDown(e, panel, dockWithPeel, onMoveDragStart, onArmDock, isArmed);
              }
            }}
            onContextMenu={handleGripClick}
            className="p-1 hover:bg-neutral-200 dark:hover:bg-neutral-800 rounded"
          />
        </div>

        {/* Tab pills */}
        {tabs.map((tab: any) => {
          const isActive = tab.id === activeTabId;
          return (
            <div
              key={tab.id}
              onClick={() => onSelectTab?.(tab.id)}
              className={`flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer shrink-0 border ${
                isActive
                  ? 'bg-white dark:bg-neutral-800 text-sky-600 dark:text-sky-300 border-neutral-300 dark:border-neutral-700/80 shadow-sm'
                  : 'bg-transparent text-neutral-500 dark:text-neutral-400 border-transparent hover:bg-neutral-200 dark:hover:bg-neutral-850 hover:text-neutral-800 dark:hover:text-neutral-200'
              }`}
            >
              {tab.icon && <Icon name={tab.icon} size={11} className={isActive ? 'text-sky-500' : 'text-neutral-400 dark:text-neutral-500'} />}
              <span className="truncate max-w-[120px]">{tab.title}</span>
              {tabs.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onClose?.(tab.id);
                  }}
                  className="w-3.5 h-3.5 flex items-center justify-center rounded hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-400 hover:text-red-500"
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
          className="w-5 h-5 flex items-center justify-center rounded text-neutral-400 dark:text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 hover:bg-neutral-200 dark:hover:bg-neutral-800 transition-colors shrink-0"
        >
          <span className="text-xs leading-none">+</span>
        </button>
      </div>

      {/* Right: Window Controls - Header owns controls directly */}
      <PanelControls
        panel={panel.headerVariant === 'tab-first' ? panel : { ...panel, headerVariant: 'tab-first' }}
        host="header"
        isFloating={isFloating}
        onClose={onClose}
        onToggleFullScreen={onToggleFullScreen}
        onToggleCollapse={onToggleCollapse}
        onPopout={onPopout}
        onUndock={onUndock ? () => onUndock(panel.id) : undefined}
        buttonSize={11}
      />
    </div>
  );
};

export default TabFirstDesktopHeader;

