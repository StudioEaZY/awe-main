import React from 'react';
import { Panel } from './types';
import { PanelHeaderComponent } from './PanelHeaders';
import { PanelBody } from './PanelBody';
import PanelWrapper from './PanelWrapper';
import { useWorkspaceActions } from './WorkspaceContext';
import { TabManager, reorderTabArray } from './TabManager';
import { PanelDragEvent } from './touchSlop';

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
  onClose: (id: string) => void;
  onUndock: (id: string, clientX?: number, clientY?: number, width?: number, height?: number) => void;
  onToggleFullScreen?: (id: string) => void;
  onToggleCollapse?: (id: string) => void;
  onPopout?: (id: string, width?: number, height?: number) => void;
  onDragStart?: (e: PanelDragEvent, panel: Panel) => void;
  onDoubleClick?: (e: PanelDragEvent) => void;
}

/**
 * Baremetal PanelNestedContainer Primitive
 * Renders spatial sub-docking regions (top, left, center, right, bottom)
 * and child panels nested inside a parent container.
 */
export const PanelNestedContainer: React.FC<PanelNestedContainerProps> = ({
  panel,
  category,
  childPanels,
  draggedPanel,
  hideOriginalContent,
  headerLayout,
  isFloating,
  isFocused,
  Component,
  children,
  onClose,
  onUndock,
  onToggleFullScreen,
  onToggleCollapse,
  onPopout,
  onDragStart,
  onDoubleClick,
}) => {
  const leftChildren: Panel[] = [];
  const rightChildren: Panel[] = [];
  const topChildren: Panel[] = [];
  const bottomChildren: Panel[] = [];
  const centerChildren: Panel[] = [];
  for (let i = 0; i < childPanels.length; i++) {
    const p = childPanels[i];
    if (p.zone === 'left') leftChildren.push(p);
    else if (p.zone === 'right') rightChildren.push(p);
    else if (p.zone === 'top') topChildren.push(p);
    else if (p.zone === 'bottom') bottomChildren.push(p);
    else if (p.zone === 'center') centerChildren.push(p);
  }

  const actions = useWorkspaceActions();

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

  return (
    <div className="flex-1 w-full h-full relative flex flex-col group z-0">
      {/* Spatial Targets for inner docking */}
      {draggedPanel && draggedPanel.id !== panel.id && (
        <div className="absolute inset-0 pointer-events-none z-[100]">
          <div
            className="absolute top-0 left-0 right-0 h-4 bg-sky-500/0 hover:bg-sky-500/20 pointer-events-auto transition-colors z-[100] spatial-drop-zone"
            data-zone-id={panel.id}
            data-zone-pos="top"
          />
          <div
            className="absolute bottom-0 left-0 right-0 h-4 bg-sky-500/0 hover:bg-sky-500/20 pointer-events-auto transition-colors z-[100] spatial-drop-zone"
            data-zone-id={panel.id}
            data-zone-pos="bottom"
          />
          <div
            className="absolute top-0 bottom-0 left-0 w-4 bg-sky-500/0 hover:bg-sky-500/20 pointer-events-auto transition-colors z-[100] spatial-drop-zone"
            data-zone-id={panel.id}
            data-zone-pos="left"
          />
          <div
            className="absolute top-0 bottom-0 right-0 w-4 bg-sky-500/0 hover:bg-sky-500/20 pointer-events-auto transition-colors z-[100] spatial-drop-zone"
            data-zone-id={panel.id}
            data-zone-pos="right"
          />
        </div>
      )}

      <div className="flex flex-1 min-h-0 min-w-0 pointer-events-auto relative z-10 w-full h-full flex-col">
        {/* Top Children */}
        {topChildren.length > 0 && (
          <div className="flex flex-col border-b border-neutral-200 dark:border-neutral-800 shrink-0">
            {topChildren.map((p) => (
              <div
                key={p.id}
                className="awe-leaf min-h-0 min-w-0 border-b border-neutral-200 dark:border-neutral-800 last:border-b-0"
              >
                <PanelWrapper
                  panel={p}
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
        )}

        <div className="flex flex-1 min-h-0 min-w-0 flex-row">
          {/* Left Children */}
          {leftChildren.length > 0 && (
            <div className="flex flex-col border-r border-neutral-200 dark:border-neutral-800 shrink-0">
              {leftChildren.map((p) => (
                <div
                  key={p.id}
                  className="awe-leaf min-h-0 min-w-0 flex-1 border-b border-neutral-200 dark:border-neutral-800 last:border-b-0"
                >
                  <PanelWrapper
                    panel={p}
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
          )}

          {/* Center Area */}
          <div className="flex-1 min-w-0 min-h-0 relative flex flex-col group">
            <div className="flex flex-1 min-h-0 min-w-0 flex-row">
              {!hideOriginalContent && (
                <div
                  className={`awe-leaf flex-1 min-w-0 min-h-0 h-full flex ${
                    category === 'standard' && panel.variant !== 'core' && panel.variant !== 'window' && panel.state?.orientation === 'row'
                      ? 'flex-row'
                      : 'flex-col'
                  } ${category === 'standard' ? 'border border-neutral-200 dark:border-neutral-800' : ''}`}
                >
                  {category === 'standard' && (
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
                  <div className="flex-1 min-w-0 min-h-0 relative">
                    <PanelBody panel={panel} Component={Component}>
                      {children}
                    </PanelBody>
                  </div>
                </div>
              )}
              {centerChildren.map((p) => (
                <div key={p.id} className="awe-leaf flex-1 min-w-0 min-h-0 h-full">
                  <PanelWrapper
                    panel={p}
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
            {draggedPanel && draggedPanel.id !== panel.id && centerChildren.length === 0 && (
              <div
                className="absolute inset-0 pointer-events-auto transition-colors z-[100] spatial-drop-zone hover:bg-sky-500/20"
                data-zone-id={panel.id}
                data-zone-pos="center"
              />
            )}
          </div>

          {/* Right Children */}
          {rightChildren.length > 0 && (
            <div className="flex flex-col border-l border-neutral-200 dark:border-neutral-800 shrink-0">
              {rightChildren.map((p) => (
                <div
                  key={p.id}
                  className="awe-leaf min-h-0 min-w-0 flex-1 border-b border-neutral-200 dark:border-neutral-800 last:border-b-0"
                >
                  <PanelWrapper
                    panel={p}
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
          )}
        </div>

        {/* Bottom Children */}
        {bottomChildren.length > 0 && (
          <div className="flex flex-col border-t border-neutral-200 dark:border-neutral-800 shrink-0">
            {bottomChildren.map((p) => (
              <div
                key={p.id}
                className="awe-leaf min-h-0 min-w-0 border-b border-neutral-200 dark:border-neutral-800 last:border-b-0"
              >
                <PanelWrapper
                  panel={p}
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
        )}
      </div>
    </div>
  );
};

export default PanelNestedContainer;
