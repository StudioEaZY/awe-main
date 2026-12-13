import React, { useRef, useState, useEffect } from 'react';
import { Panel } from '../../../../toolkit/types';
import { PanelHandle, globalGripRegistry } from '../../../../toolkit/PanelHandle';
import { PanelHeader } from '../../../../toolkit/PanelHeader';
import { PanelSubheader } from '../../../../toolkit/PanelSubheader';
import { PanelTitlebar } from '../../../../toolkit/PanelTitlebar';
import { PanelControls } from '../../../../toolkit/PanelControls';
import { TabManager } from '../../../../toolkit/TabManager';
import { PanelDragEvent } from '../../../../toolkit/touchSlop';
import { handleGripPointerDown, getGripTooltip } from '../../../../toolkit/PanelHeaders';

// ============================================================================
// System 2 / Decoupled Option: Standard Panel Header
// ============================================================================

export interface DecoupledDesktopHeaderProps {
  panel: Panel;
  onClose?: (id: string) => void;
  onToggleFullScreen?: (id: string) => void;
  onToggleCollapse?: (id: string) => void;
  onPopout?: (id: string, width?: number, height?: number) => void;
  onUndock?: (id?: string) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  onUpdatePanel?: (id: string, updates: Partial<Panel>) => void;
  onDockDragStart?: (e: PanelDragEvent, panelOverride?: Panel) => void;
  onMoveDragStart?: (e: PanelDragEvent) => void;
  onArmDock?: (panel: Panel | null) => void;
  isArmed?: boolean;
  onSelectTab?: (tabId: string) => void;
  onCloseTab?: (tabId: string) => void;
  onReorderTabs?: (fromIndex: number, toIndex: number) => void;
  className?: string;
  isFloating?: boolean;
  isFocused?: boolean;
}

/**
 * DecoupledDesktopHeader (System 2 Production Preset: Classic Multi-Tier)
 * 
 * Implements the 4-tier decoupled architectural hierarchy:
 * 1. Titlebar: Top OS/window drag region & primary window controls when floating.
 * 2. Header: Reserved strictly for tabs (Tab strip rendered via PanelHeader).
 * 3. Subheader: Docking handle hotspot (PanelHandle) and contextual action bar.
 * 
 * Strict Invariants:
 * - Header ALWAYS precedes Subheader.
 * - Non-redundant cascade: Titlebar > Header > Subheader. When Titlebar renders the title,
 *   the Subheader never duplicates it.
 * - Docking handle supports left-click and right-click to trigger the context menu.
 */
export const DecoupledDesktopHeader: React.FC<DecoupledDesktopHeaderProps> = ({
  panel,
  onClose,
  onToggleFullScreen,
  onToggleCollapse,
  onPopout,
  onUndock,
  onContextMenu,
  onDockDragStart,
  onMoveDragStart,
  onArmDock,
  isArmed = false,
  onSelectTab,
  onCloseTab,
  onReorderTabs,
  className = '',
  isFloating = false,
  isFocused = false,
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

  const isTabbed = Boolean(panel.state?.isTab || (panel.state?.tabs && panel.state.tabs.length > 1));
  const showTitlebar = isFloating && !panel.state?.suppressTitlebar;

  const handleGripClick = (e: React.MouseEvent) => {
    if (onContextMenu) {
      e.preventDefault();
      e.stopPropagation();
      onContextMenu(e);
    }
  };


  return (
    <div ref={containerRef} className={`flex flex-col shrink-0 select-none w-full ${className}`}>
      {/* 1. Titlebar Tier: OS Drag + Controls (Floating only) */}
      {showTitlebar && (
        <PanelTitlebar
          panel={panel}
          isFloating={true}
          onDragStart={onMoveDragStart}
          onClose={onClose}
          onUndock={onUndock ? () => onUndock(panel.id) : undefined}
          onToggleFullScreen={onToggleFullScreen}
          onPopout={onPopout}
          onToggleCollapse={onToggleCollapse}
          isCollapsed={panel.isCollapsed}
          onContextMenu={onContextMenu}
        />
      )}

      {/* 2. Header Tier: Reserved STRICTLY for Tabs (Always before Subheader) */}
      {isTabbed && (
        <div className="flex items-center w-full bg-neutral-100/90 dark:bg-[#181818] border-b border-neutral-200 dark:border-neutral-800 shrink-0">
          <PanelHeader
            panel={panel}
            isTab={true}
            isActive={true}
            position={panel.state?.tabPosition || 'top'}
            onClose={onClose}
            onSelectTab={onSelectTab}
            onCloseTab={onCloseTab}
            onReorderTabs={onReorderTabs}
            onContextMenu={onContextMenu}
            className="px-2 py-0.5 text-[11px] h-6 flex-1 truncate"
          />
        </div>
      )}

      {/* 3. Subheader Tier: Docking Handle + Contextual Tools + Docked Controls */}
      <PanelSubheader
        panel={panel}
        className={`h-5 px-1.5 flex items-center justify-between border-b transition-colors ${
          isFocused
            ? 'bg-neutral-200/90 dark:bg-neutral-800/90 border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200'
            : 'bg-neutral-100/90 dark:bg-[#141414] border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <div
            onContextMenu={handleGripClick}
            className={`transition-colors flex items-center ${
              isArmed ? 'text-sky-400 bg-sky-500/20 ring-1 ring-sky-400 rounded animate-pulse' : 'hover:text-sky-400'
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
                    const tabs = TabManager.getTabs(panel);
                    if (tabs.length > 1) {
                      const activeTabId = TabManager.getActiveTabId(panel);
                      const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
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
              className="p-0.5 hover:bg-neutral-200 dark:hover:bg-neutral-800 rounded"
            />
          </div>

          {/* Title Cascade: Only render title in subheader when docked and not tabbed */}
          {!isFloating && !isTabbed && containerWidth > 90 && (
            <span className="text-[10px] font-semibold text-neutral-700 dark:text-neutral-300 truncate">
              {panel.title}
            </span>
          )}
        </div>

        {/* Priority #2: Controls cascade to Subheader when docked (Titlebar absent) */}
        {!showTitlebar && (
          <PanelControls
            panel={panel}
            host="subheader"
            isFloating={isFloating}
            onClose={onClose}
            onToggleCollapse={onToggleCollapse}
            onToggleFullScreen={onToggleFullScreen}
            onPopout={onPopout}
            onUndock={onUndock ? () => onUndock(panel.id) : undefined}
            buttonSize={10}
          />
        )}
      </PanelSubheader>
    </div>
  );
};

// ============================================================================
// System 2 / Decoupled Option: Core Panel Header
// ============================================================================

export interface DecoupledCoreHeaderProps {
  panel: Panel;
  onClose?: (id: string) => void;
  onToggleFullScreen?: (id: string) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  onDockDragStart?: (e: PanelDragEvent, panelOverride?: Panel) => void;
  onMoveDragStart?: (e: PanelDragEvent) => void;
  onArmDock?: (panel: Panel | null) => void;
  isArmed?: boolean;
  className?: string;
  isFloating?: boolean;
}

export const DecoupledCoreHeader: React.FC<DecoupledCoreHeaderProps> = ({
  panel,
  onClose,
  onToggleFullScreen,
  onContextMenu,
  onDockDragStart,
  onMoveDragStart,
  onArmDock,
  isArmed = false,
  className = '',
  isFloating = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(300);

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

  const handleGripClick = (e: React.MouseEvent) => {
    if (onContextMenu) {
      e.preventDefault();
      e.stopPropagation();
      onContextMenu(e);
    }
  };

  return (
    <div ref={containerRef} className={`flex flex-col shrink-0 select-none ${className}`}>
      <div
        onContextMenu={onContextMenu}
        className="h-5 px-1.5 flex items-center justify-between bg-neutral-850 border-b border-neutral-800 text-neutral-400"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <div
            onContextMenu={handleGripClick}
            className={`transition-colors flex items-center ${
              isArmed ? 'text-sky-400 bg-sky-500/20 ring-1 ring-sky-400 rounded animate-pulse' : 'hover:text-sky-400'
            }`}
            title={getGripTooltip(isArmed)}
          >
            <PanelHandle
              panel={panel}
              orientation="horizontal"
              explicitGripType={panel.state?.gripType || globalGripRegistry.resolveGripId(panel)}
              onDockDragStart={(e) => {
                if (onDockDragStart) {
                  handleGripPointerDown(e, panel, onDockDragStart, onMoveDragStart, onArmDock, isArmed);
                }
              }}
              onContextMenu={handleGripClick}
              className="p-0.5 hover:bg-neutral-800 rounded"
            />
          </div>

          {!isFloating && !isTabbed && containerWidth > 120 && (
            <span className="text-[10px] font-medium text-neutral-400 truncate">
              {panel.title}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-wider">
            Viewport
          </span>
          <PanelControls
            panel={panel}
            host="subheader"
            isFloating={isFloating}
            onClose={onClose}
            onToggleFullScreen={onToggleFullScreen}
            buttonSize={10}
          />
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// System 2 / Decoupled Option: Window Group Header
// ============================================================================

export interface DecoupledWindowHeaderProps {
  panel: Panel;
  onClose?: (id: string) => void;
  onToggleFullScreen?: (id: string) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  onDockDragStart?: (e: PanelDragEvent, panelOverride?: Panel) => void;
  onMoveDragStart?: (e: PanelDragEvent) => void;
  onArmDock?: (panel: Panel | null) => void;
  isArmed?: boolean;
  className?: string;
  isFloating?: boolean;
}

export const DecoupledWindowHeader: React.FC<DecoupledWindowHeaderProps> = ({
  panel,
  onContextMenu,
  onDockDragStart,
  onMoveDragStart,
  onArmDock,
  isArmed = false,
  className = '',
}) => {
  const handleGripClick = (e: React.MouseEvent) => {
    if (onContextMenu) {
      e.preventDefault();
      e.stopPropagation();
      onContextMenu(e);
    }
  };

  const handleLocation = panel.state?.handleLocation || 'top';

  return (
    <div className={`flex flex-col shrink-0 select-none ${className}`}>
      <div
        onContextMenu={onContextMenu}
        className={`h-4.5 w-full flex items-center justify-center bg-neutral-850 hover:bg-sky-950/40 border-b border-neutral-800 text-neutral-400 hover:text-sky-300 transition-colors select-none ${
          isArmed ? 'bg-sky-500/10 text-sky-400' : ''
        }`}
        title={getGripTooltip(isArmed)}
      >
        <PanelHandle
          panel={panel}
          orientation={handleLocation === 'left' || handleLocation === 'right' ? 'vertical' : 'horizontal'}
          explicitGripType="full-width"
          onDockDragStart={(e) => {
            if (onDockDragStart) {
              handleGripPointerDown(e, panel, onDockDragStart, onMoveDragStart, onArmDock, isArmed);
            }
          }}
          onContextMenu={handleGripClick}
          className="w-full flex justify-center py-0.5"
        />
      </div>
    </div>
  );
};

export default DecoupledDesktopHeader;

