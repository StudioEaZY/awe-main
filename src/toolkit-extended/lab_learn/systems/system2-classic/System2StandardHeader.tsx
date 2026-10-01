import React, { useRef, useState, useEffect } from 'react';
import { Panel } from '../../../../toolkit/types';
import { PanelHandle } from '../../../../toolkit/PanelHandle';
import { TabManager } from '../../../../toolkit/TabManager';
import { PanelDragEvent } from '../../../../toolkit/touchSlop';
import { PanelControls } from '../../../../toolkit/PanelControls';
import { Icon } from '../../../iconRegistry';

export interface System2StandardHeaderProps {
  panel: Panel;
  onClose?: (id: string) => void;
  onToggleFullScreen?: (id: string) => void;
  onToggleCollapse?: (id: string) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  onUpdatePanel?: (id: string, updates: Partial<Panel>) => void;
  onDockDragStart?: (e: PanelDragEvent, panelOverride?: Panel) => void;
  className?: string;
  isFloating?: boolean;
}

/**
 * System 2: Decoupled Multi-Tier Standard Panel Header (NO Unified Header)
 * 
 * Rules:
 * - Floating: Distinct Classic Titlebar (Panel Title + Window Controls) + Subheader (Handle & optional secondary tools).
 * - Docked: Titlebar is suppressed; Subheader carries the handle.
 * - Strict non-redundant title/control cascade: Header (tabs) > Titlebar > Subheader.
 *   If Title is displayed in Titlebar, it is never duplicated in Subheader.
 * - Grip handle supports Left-Click and Right-Click to open Context Menu.
 */
export const System2StandardHeader: React.FC<System2StandardHeaderProps> = ({
  panel,
  onClose,
  onToggleFullScreen,
  onToggleCollapse,
  onContextMenu,
  onDockDragStart,
  className = '',
  isFloating = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(240);

  useEffect(() => {
    if (!containerRef.current || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry && entry.contentRect.width > 0) {
        setContainerWidth(entry.contentRect.width);
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const isTabbed = Boolean(panel.state?.isTab || panel.state?.tabs?.length > 1);
  const showTitlebar = isFloating && !isTabbed;

  // Title headroom calculation for Titlebar:
  // Account for control buttons + margins
  const titlebarButtonsWidth = (onToggleFullScreen ? 22 : 0) + (onClose ? 22 : 0) + 16;
  const canShowTitlebarTitle = containerWidth - titlebarButtonsWidth > 50;

  const handleGripClick = (e: React.MouseEvent) => {
    if (onContextMenu) {
      e.preventDefault();
      e.stopPropagation();
      onContextMenu(e);
    }
  };

  return (
    <div ref={containerRef} className={`flex flex-col shrink-0 select-none ${className}`}>
      {/* Subheader Strip (Docked or Floating Sub-tier, Priority #2) */}
      <div
        onContextMenu={onContextMenu}
        className="h-5 px-1.5 flex items-center justify-between bg-neutral-850 border-b border-neutral-800 text-neutral-400"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <div
            onClick={handleGripClick}
            onContextMenu={handleGripClick}
            className="cursor-pointer hover:text-sky-400 transition-colors flex items-center"
            title="Grip: Drag to dock / Click for Window Menu"
          >
            <PanelHandle
              panel={panel}
              orientation="horizontal"
              explicitGripType={panel.state?.gripType || 'dots-2x3'}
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
              className="p-0.5 hover:bg-neutral-800 rounded"
            />
          </div>

          {/* Only show title in subheader if titlebar is absent and not tabbed */}
          {!isFloating && !isTabbed && containerWidth > 110 && (
            <span className="text-[10px] font-medium text-neutral-300 truncate">
              {panel.title}
            </span>
          )}
        </div>

        {/* Priority #2: Controls cascade to Subheader when Titlebar is absent */}
        <PanelControls
          panel={panel}
          host="subheader"
          isFloating={isFloating}
          onClose={onClose}
          onToggleCollapse={onToggleCollapse}
          onToggleFullScreen={onToggleFullScreen}
          buttonSize={10}
        />
      </div>
    </div>
  );
};

export default System2StandardHeader;
