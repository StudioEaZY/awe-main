import React from 'react';
import { Panel } from './types';
import { PanelHeaderComponent } from './PanelHeaders';
import { PanelBody } from './PanelBody';
import { useWorkspace } from './WorkspaceContext';
import { TabManager, reorderTabArray } from './TabManager';
import { PanelDragEvent } from './touchSlop';
import PanelWrapper from './PanelWrapper';

export interface PanelNestedContainerProps {
  panel: Panel;
  category?: string;
  childPanels: Panel[];
  draggedPanel: Panel | null;
  hideOriginalContent: boolean;
  headerLayout: 'row' | 'col';
  isFloating: boolean;
  isFocused: boolean;
  Component?: React.ComponentType<any> | React.ReactNode;
  children?: React.ReactNode;
  renderSubheaderCell?: () => React.ReactNode;
  onClose: (id: string) => void;
  onUndock: (id: string, clientX?: number, clientY?: number, width?: number, height?: number) => void;
  onToggleFullScreen?: (id: string) => void;
  onToggleCollapse?: (id: string, opts?: { deep?: boolean }) => void;
  onPopout?: (id: string, width?: number, height?: number) => void;
  onDragStart?: (e: PanelDragEvent, panel: Panel) => void;
  onDoubleClick?: (e: PanelDragEvent) => void;
}

/**
 * Baremetal PanelNestedContainer Primitive
 * Renders recursive SeamGrid 2D track-grid layouts for any container panel.
 */
export const PanelNestedContainer: React.FC<PanelNestedContainerProps> = ({
  panel,
  category,
  childPanels,
  hideOriginalContent,
  isFloating,
  isFocused,
  Component,
  children,
  renderSubheaderCell,
  onClose,
  onUndock,
  onToggleFullScreen,
  onToggleCollapse,
  onPopout,
  onDragStart,
  onDoubleClick,
}) => {
  const { panels, actions, layoutEngine } = useWorkspace();

  const handleSelectTab = (tabId: string) => {
    actions.onUpdatePanel?.(panel.id, {
      state: {
        ...panel.state,
        activeTabId: tabId,
      },
    });
  };

  const handleCloseTab = (tabId: string) => {
    const tabs = TabManager.getTabs(panel);
    const filtered = tabs.filter((t) => t.id !== tabId);
    const nextActive = panel.state?.activeTabId === tabId ? (filtered[0]?.id || '') : panel.state?.activeTabId;
    actions.onUpdatePanel?.(panel.id, {
      state: {
        ...panel.state,
        tabs: filtered,
        activeTabId: nextActive,
        isTab: filtered.length > 0,
      },
    });
  };

  const handleReorderTabs = (fromIndex: number, toIndex: number) => {
    const tabs = TabManager.getTabs(panel);
    const reordered = reorderTabArray(tabs, fromIndex, toIndex);
    actions.onUpdatePanel?.(panel.id, {
      state: {
        ...panel.state,
        tabs: reordered,
      },
    });
  };

  const handleStartDrag = (e: PanelDragEvent) => {
    if (onDragStart) {
      onDragStart(e, panel);
    }
  };

  const hasSubheaderRow =
    Boolean(renderSubheaderCell) || panel.variant === 'core' || panel.variant === 'app-frame';

  const renderSelfBody = !hideOriginalContent
    ? () => (
        <div
          className={`awe-leaf flex-1 min-w-0 min-h-0 w-full h-full flex ${
            category === 'standard' &&
            panel.variant !== 'core' &&
            panel.variant !== 'window' &&
            panel.state?.orientation === 'row'
              ? 'flex-row'
              : 'flex-col'
          }`}
        >
          {category === 'standard' && !renderSubheaderCell && childPanels.length > 0 && (
            <div
              className={`flex shrink-0 ${
                panel.variant !== 'core' && panel.variant !== 'window' && panel.state?.orientation === 'row'
                  ? 'border-r border-neutral-200 dark:border-neutral-800 w-5'
                  : 'border-b border-neutral-200 dark:border-neutral-800'
              }`}
            >
              <PanelHeaderComponent
                panel={panel}
                isFloating={isFloating}
                isCollapsed={false}
                isFocused={isFocused}
                onMoveDragStart={handleStartDrag}
                onDockDragStart={handleStartDrag}
                onDoubleClick={onDoubleClick}
                onUndock={() => onUndock(panel.id)}
                onToggleFullScreen={onToggleFullScreen}
                onPopout={onPopout}
                toggleCollapse={() => onToggleCollapse && onToggleCollapse(panel.id)}
                onClose={onClose}
                onSelectTab={handleSelectTab}
                onCloseTab={handleCloseTab}
                onReorderTabs={handleReorderTabs}
                headerLayout={
                  panel.variant !== 'core' && panel.variant !== 'window' && panel.state?.orientation === 'row'
                    ? 'row'
                    : 'col'
                }
              />
            </div>
          )}
          <div className="flex-1 min-w-0 min-h-0 relative flex flex-col">
            <PanelBody panel={panel} Component={Component} isFloating={isFloating}>
              {children}
            </PanelBody>
          </div>
        </div>
      )
    : undefined;

  if (layoutEngine?.renderContainer) {
    const rendered = layoutEngine.renderContainer({
      containerId: panel.id,
      panel,
      panels,
      childPanels,
      hideOriginalContent,
      hasSubheaderRow,
      renderSubheaderCell,
      renderSelfBodyCell: renderSelfBody,
      callbacks: {
        onClose,
        onUndock,
        onToggleFullScreen,
        onToggleCollapse,
        onPopout,
        onDragStart,
      },
    });
    if (rendered !== null && rendered !== undefined) {
      return (
        <div className="flex-1 w-full h-full relative flex flex-col min-h-0 min-w-0">
          {rendered as React.ReactNode}
        </div>
      );
    }
  }

  return (
    <div className="flex-1 w-full h-full relative flex flex-col min-h-0 min-w-0 gap-1">
      {renderSubheaderCell && (
        <div className="h-8 shrink-0 w-full">{renderSubheaderCell()}</div>
      )}
      {renderSelfBody && (
        <div className="flex-1 min-h-0 min-w-0 flex flex-col">{renderSelfBody()}</div>
      )}
      {childPanels.map((child) => (
        <div key={child.id} className="flex-1 min-h-0 min-w-0 flex flex-col">
          <PanelWrapper
            panel={child}
            onClose={onClose}
            onUndock={onUndock}
            onToggleFullScreen={onToggleFullScreen}
            onToggleCollapse={onToggleCollapse}
            onPopout={onPopout}
            onDragStart={onDragStart}
          />
        </div>
      ))}
    </div>
  );
};

export default PanelNestedContainer;
