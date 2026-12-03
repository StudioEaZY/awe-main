import React, { useMemo, useState, useEffect } from 'react';
import { Panel, ZoneType } from './types';
import { PanelDragEvent } from './touchSlop';
import PanelWrapper from './PanelWrapper';
import FloatingWindow from './FloatingWindow';
import { EventBus } from './EventBus';
import { SpatialTracker } from './SpatialTracker';
import { WorkspaceContext, WorkspaceActionsContext } from './WorkspaceContext';
import { globalPanelRegistry } from './PanelRegistry';
import { globalCommandRegistry } from './CommandRegistry';
import EaZYZoning from './zoning/EaZYZoning';
import { ZoningComponentProps } from './zoning/types';

export interface WorkspaceLayoutProps {
  zoningMode?: string;
  zoningComponent?: React.ComponentType<ZoningComponentProps | any>;
  tabPosition?: 'top' | 'left' | 'right' | 'bottom';
  defaultTabPosition?: 'top' | 'left' | 'right' | 'bottom';
  panels: Panel[];
  leftWidth?: number;
  rightWidth?: number;
  bottomHeight?: number;
  draggedPanel: Panel | null;
  resizingZone?: 'left' | 'right' | 'bottom' | null;
  focusedPanelId: string | null;

  onStartResizing?: (e: PanelDragEvent, zone: 'left' | 'right' | 'bottom') => void;
  onPanelDragStart: (e: PanelDragEvent, panel: Panel) => void;
  onDropToZone: (zone: ZoneType) => void;
  onDockFloatingPanel: (id: string, zone: ZoneType) => void;
  onUndockPanel: (id: string, clientX?: number, clientY?: number, width?: number, height?: number) => void;
  onPopout?: (id: string, width?: number, height?: number) => void;
  onToggleFullScreen?: (id: string) => void;
  onToggleCollapse?: (id: string) => void;
  onFocusPanel: (id: string) => void;
  onUpdateFloatingPos: (id: string, updates: { x: number; y: number; width?: number; height?: number }) => void;
  onClosePanel: (id: string) => void;
  onCancelDock?: (reason?: string) => void;
  onArmDock?: (panel: Panel | null) => void;
  onUpdatePanel?: (id: string, updates: Partial<Panel>) => void;
  onPanelContextMenu?: (e: React.MouseEvent, panel: Panel) => void;
  eventBus?: EventBus;
  
  headerComponent?: React.ReactNode;
  footerComponent?: React.ReactNode;
  children?: React.ReactNode;
}

export default function WorkspaceLayout({
  zoningMode = 'eazy',
  zoningComponent: CustomZoningComponent,
  tabPosition,
  defaultTabPosition,
  eventBus: propEventBus,
  children,
  ...props
}: WorkspaceLayoutProps) {
  const [fallbackBus] = useState(() => new EventBus());
  const eventBus = propEventBus || fallbackBus;
  const [spatialTracker] = useState(() => new SpatialTracker(eventBus));
  
  const actions = useMemo(() => ({
    onStartResizing: props.onStartResizing || (() => {}),
    onPanelDragStart: props.onPanelDragStart,
    onDropToZone: props.onDropToZone,
    onDockFloatingPanel: props.onDockFloatingPanel,
    onUndockPanel: props.onUndockPanel,
    onPopout: props.onPopout,
    onToggleFullScreen: props.onToggleFullScreen,
    onToggleCollapse: props.onToggleCollapse,
    onUpdateFloatingPos: props.onUpdateFloatingPos,
    onClosePanel: props.onClosePanel,
    onCancelDock: props.onCancelDock,
    onArmDock: props.onArmDock || (props as any).handleArmDock,
    onUpdatePanel: props.onUpdatePanel,
    onPanelContextMenu: props.onPanelContextMenu,
  }), [
    props.onStartResizing,
    props.onPanelDragStart,
    props.onDropToZone,
    props.onDockFloatingPanel,
    props.onUndockPanel,
    props.onPopout,
    props.onToggleFullScreen,
    props.onToggleCollapse,
    props.onUpdateFloatingPos,
    props.onClosePanel,
    props.onCancelDock,
    props.onArmDock,
    (props as any).handleArmDock,
    props.onUpdatePanel,
    props.onPanelContextMenu,
  ]);

  const workspaceContextValue = useMemo(() => ({
    zoningMode,
    tabPosition: tabPosition || defaultTabPosition || 'top',
    eventBus,
    registry: globalPanelRegistry,
    spatialTracker,
    focusPanel: props.onFocusPanel,
    focusedPanelId: props.focusedPanelId,
    draggedPanel: props.draggedPanel,
    panels: props.panels,
    actions,
  }), [
    zoningMode,
    tabPosition,
    defaultTabPosition,
    eventBus,
    spatialTracker,
    props.onFocusPanel,
    props.focusedPanelId,
    props.draggedPanel,
    props.panels,
    actions,
  ]);

  useEffect(() => {
    globalCommandRegistry.setContextProvider(() => ({
      focusedPanelId: props.focusedPanelId || undefined,
      activePanelId: props.focusedPanelId || (props.panels[0]?.id),
      activePanel: props.panels.find((p) => p.id === props.focusedPanelId) || props.panels[0],
      panels: props.panels,
      draggedPanel: props.draggedPanel,
      zoningMode,
      actions: workspaceContextValue.actions,
    }));
  }, [props.focusedPanelId, props.panels, props.draggedPanel, zoningMode, workspaceContextValue.actions]);

  const floatingPanels = props.panels.filter((p) => p.zone === 'floating');
  const fullScreenPanel = props.panels.find(p => p.isFullScreen);

  return (
    <WorkspaceActionsContext.Provider value={actions}>
      <WorkspaceContext.Provider value={workspaceContextValue}>
        <div 
          className="font-sans select-none bg-neutral-100 dark:bg-[#121212]" 
          data-awe-resizing={Boolean(props.resizingZone)}
          data-awe-dragging={Boolean(props.draggedPanel)}
          style={{ display: 'flex', flexDirection: 'column', height: '100vh', width: '100vw', overflow: 'hidden', position: 'relative' }}
        >
          {fullScreenPanel && (
            <div className="absolute inset-0 z-[9000] bg-white dark:bg-[#151515] flex flex-col">
              <PanelWrapper
                panel={fullScreenPanel}
                onUndock={props.onUndockPanel}
                onPopout={props.onPopout}
                onClose={props.onClosePanel}
                onToggleFullScreen={props.onToggleFullScreen}
                onToggleCollapse={props.onToggleCollapse}
              />
            </div>
          )}

          {props.headerComponent}

          {CustomZoningComponent ? (
            <CustomZoningComponent {...props} />
          ) : children ? (
            children
          ) : (
            <EaZYZoning {...props} />
          )}

          {/* FLOATING WINDOWS */}
          {floatingPanels.map(p => (
            <FloatingWindow
              key={p.id}
              panel={p}
              onClose={props.onClosePanel}
              onUpdatePosition={props.onUpdateFloatingPos}
              onDock={props.onDockFloatingPanel}
              onToggleFullScreen={props.onToggleFullScreen}
              onToggleCollapse={props.onToggleCollapse}
              onPopout={props.onPopout}
              onDragStart={props.onPanelDragStart}
              onArmDock={props.onArmDock || (props as any).handleArmDock}
            />
          ))}

          {props.footerComponent}
        </div>
      </WorkspaceContext.Provider>
    </WorkspaceActionsContext.Provider>
  );
}
