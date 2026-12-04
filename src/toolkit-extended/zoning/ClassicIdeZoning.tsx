import React from 'react';
import { Panel } from '../../toolkit/types';
import PanelWrapper from '../../toolkit/PanelWrapper';
import DropZoneOverlay from '../../toolkit/DropZoneOverlay';
import { useWorkspace } from '../../toolkit/WorkspaceContext';
import { ZoningComponentProps } from './types';
import { ShieldAlert } from 'lucide-react';

function filterTopPanels(p: Panel): boolean {
  return p.zone === 'top' && !p.parentId;
}

function filterLeftPanels(p: Panel): boolean {
  return p.zone === 'left' && !p.parentId;
}

function filterRightPanels(p: Panel): boolean {
  return p.zone === 'right' && !p.parentId;
}

function filterBottomPanels(p: Panel): boolean {
  return p.zone === 'bottom' && !p.parentId;
}

function filterCenterPanels(p: Panel): boolean {
  return p.zone === 'center' && !p.parentId;
}

/**
 * ClassicIdeZoning: Operational-grade peripheral layout.
 * Top rail, Left/Right sidebars, Bottom panel rack, and flexible Center Deck.
 */
export default function ClassicIdeZoning(props: ZoningComponentProps) {
  const { actions } = useWorkspace();
  const panels = props.panels;

  const topPanels = panels.filter(filterTopPanels);
  const leftPanels = panels.filter(filterLeftPanels);
  const rightPanels = panels.filter(filterRightPanels);
  const bottomPanels = panels.filter(filterBottomPanels);
  const centerPanels = panels.filter(filterCenterPanels);

  const leftWidth = props.leftWidth ?? 260;
  const rightWidth = props.rightWidth ?? 300;
  const bottomHeight = props.bottomHeight ?? 220;

  const onStartResizing = props.onStartResizing ?? actions.onStartResizing;
  const onPanelDragStart = props.onPanelDragStart ?? actions.onPanelDragStart;
  const onDropToZone = props.onDropToZone ?? actions.onDropToZone;
  const onUndockPanel = props.onUndockPanel ?? actions.onUndockPanel;
  const onPopout = props.onPopout ?? actions.onPopout;
  const onToggleFullScreen = props.onToggleFullScreen ?? actions.onToggleFullScreen;
  const onToggleCollapse = props.onToggleCollapse ?? actions.onToggleCollapse;
  const onClosePanel = props.onClosePanel ?? actions.onClosePanel;

  return (
    <>
      {props.draggedPanel && onDropToZone && (
        <DropZoneOverlay
          draggedPanelTitle={props.draggedPanel.title}
          onDropToZone={onDropToZone}
          onCancelDock={actions.onCancelDock}
        />
      )}

      <div className="flex-1 flex flex-col min-h-0 w-full relative">
        {/* TOP DOCK */}
        {topPanels.length > 0 && (
          <div className="bg-neutral-50 dark:bg-[#181818] border-b border-neutral-200 dark:border-neutral-800 w-full shrink-0 flex h-[150px] relative">
            {topPanels.map((p) => (
              <div key={p.id} className="flex-1 h-full min-w-0 border-r border-neutral-200 dark:border-neutral-800 last:border-r-0">
                <PanelWrapper
                  panel={p}
                  onUndock={onUndockPanel}
                  onPopout={onPopout}
                  onClose={onClosePanel}
                  onDragStart={onPanelDragStart}
                  onToggleFullScreen={onToggleFullScreen}
                  onToggleCollapse={onToggleCollapse}
                />
              </div>
            ))}
          </div>
        )}

      <div className="flex-1 flex min-h-0 w-full relative">
        {/* LEFT DOCK */}
        {leftPanels.length > 0 && leftWidth > 0 && (
          <div
            className="bg-neutral-50 dark:bg-[#181818] border-r border-neutral-200 dark:border-neutral-800 flex flex-col shrink-0 relative"
            style={{ width: `${leftWidth}px` }}
          >
            {leftPanels.map((p) => (
              <div key={p.id} className="flex-1 min-h-0 border-b border-neutral-200 dark:border-neutral-800">
                <PanelWrapper
                  panel={p}
                  onUndock={onUndockPanel}
                  onPopout={onPopout}
                  onClose={onClosePanel}
                  onDragStart={onPanelDragStart}
                  onToggleFullScreen={onToggleFullScreen}
                  onToggleCollapse={onToggleCollapse}
                />
              </div>
            ))}
            {onStartResizing && (
              <div
                onPointerDown={(e) => onStartResizing(e, 'left')}
                onMouseDown={(e) => onStartResizing(e, 'left')}
                className="hover:bg-sky-500/50 active:bg-sky-500 absolute top-0 bottom-0 right-0 w-1 cursor-col-resize z-10 bg-transparent touch-none"
              />
            )}
          </div>
        )}

        {/* CENTER DECK */}
        <div className="bg-neutral-100 dark:bg-[#131313] flex-1 min-w-0 flex flex-col relative">
          <div className="flex-1 min-h-0 flex flex-col">
            {/* Center Row */}
            <div className="flex-1 min-h-0 flex">
              {centerPanels.length > 0 ? (
                centerPanels.map((p) => (
                  <div key={p.id} className="flex-1 min-w-0 h-full border-r border-neutral-200 dark:border-neutral-800 last:border-r-0">
                    <PanelWrapper
                      panel={p}
                      onUndock={onUndockPanel}
                      onPopout={onPopout}
                      onClose={onClosePanel}
                      onDragStart={onPanelDragStart}
                      onToggleFullScreen={onToggleFullScreen}
                      onToggleCollapse={onToggleCollapse}
                    />
                  </div>
                ))
              ) : (
                <div className="flex-1 h-full flex flex-col items-center justify-center p-8 text-neutral-400 dark:text-neutral-500">
                  <ShieldAlert size={28} className="opacity-40 mb-2 text-sky-500" />
                  <p className="font-semibold text-xs text-neutral-600 dark:text-neutral-300">Central Deck Vacant</p>
                  <p className="text-[10px] mt-1 text-center max-w-[280px]">
                    Drag any active docked panel from the side rails and let it snap to the Center Region.
                  </p>
                </div>
              )}
            </div>

            {/* BOTTOM DOCK */}
            {bottomPanels.length > 0 && bottomHeight > 0 && (
              <div
                className="border-t bg-neutral-50 dark:bg-[#181818] border-neutral-200 dark:border-neutral-800 w-full shrink-0 flex relative"
                style={{ height: `${bottomHeight}px` }}
              >
                {onStartResizing && (
                  <div
                    onPointerDown={(e) => onStartResizing(e, 'bottom')}
                    onMouseDown={(e) => onStartResizing(e, 'bottom')}
                    className="hover:bg-sky-500/50 active:bg-sky-500 absolute top-0 left-0 right-0 h-1 cursor-row-resize z-10 bg-transparent touch-none"
                  />
                )}
                {bottomPanels.map((p) => (
                  <div key={p.id} className="flex-1 h-full min-w-0 border-r border-neutral-200 dark:border-neutral-800 last:border-r-0">
                    <PanelWrapper
                      panel={p}
                      onUndock={onUndockPanel}
                      onPopout={onPopout}
                      onClose={onClosePanel}
                      onDragStart={onPanelDragStart}
                      onToggleFullScreen={onToggleFullScreen}
                      onToggleCollapse={onToggleCollapse}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT DOCK */}
        {rightPanels.length > 0 && rightWidth > 0 && (
          <div
            className="bg-neutral-50 dark:bg-[#181818] border-l border-neutral-200 dark:border-neutral-800 flex flex-col shrink-0 relative"
            style={{ width: `${rightWidth}px` }}
          >
            {onStartResizing && (
              <div
                onPointerDown={(e) => onStartResizing(e, 'right')}
                onMouseDown={(e) => onStartResizing(e, 'right')}
                className="hover:bg-sky-500/50 active:bg-sky-500 absolute top-0 bottom-0 left-0 w-1 cursor-col-resize z-10 bg-transparent touch-none"
              />
            )}
            {rightPanels.map((p) => (
              <div key={p.id} className="flex-1 min-h-0 border-b border-neutral-200 dark:border-neutral-800">
                <PanelWrapper
                  panel={p}
                  onUndock={onUndockPanel}
                  onPopout={onPopout}
                  onClose={onClosePanel}
                  onDragStart={onPanelDragStart}
                  onToggleFullScreen={onToggleFullScreen}
                  onToggleCollapse={onToggleCollapse}
                />
              </div>
            ))}
          </div>
        )}
      </div>
      </div>
    </>
  );
}
