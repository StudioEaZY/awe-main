import React, { useMemo, useState, useEffect, useRef } from 'react';
import { Panel, ZoneType } from './types';
import { PanelDragEvent } from './touchSlop';
import PanelWrapper from './PanelWrapper';
import FloatingWindow from './FloatingWindow';
import { EventBus } from './EventBus';
import { SpatialTracker } from './SpatialTracker';
import { WorkspaceContext, WorkspaceActionsContext } from './WorkspaceContext';
import { globalPanelRegistry } from './PanelRegistry';
import { globalCommandRegistry } from './CommandRegistry';
import type {
  ContextualTabTarget,
  SeamDropPolicy,
  SeamGrid,
  SeamZone,
  ViewLifetimeMode,
  VisualizerDropResolution,
} from './engine/types';
import type { HoveredPanelTarget, LayoutEngineAdapter } from './engine/layoutEngineAdapter';
import { ViewLifetimeManager } from './engine/viewLifetimeManager';
import { PersistentViewHost } from './PersistentViewHost';
import { VisualizerOverlayHost } from './VisualizerOverlayHost';

export interface WorkspaceLayoutProps {
  zoningMode?: string;
  zoningComponent?: React.ComponentType<any>;
  tabPosition?: 'top' | 'left' | 'right' | 'bottom';
  defaultTabPosition?: 'top' | 'left' | 'right' | 'bottom';
  panels: Panel[];
  leftWidth?: number;
  rightWidth?: number;
  bottomHeight?: number;
  draggedPanel: Panel | null;
  resizingZone?: 'left' | 'right' | 'bottom' | null;
  focusedPanelId: string | null;
  layoutEngine?: LayoutEngineAdapter;
  activeProfileId?: string;
  seamGrids?: Readonly<Record<string, SeamGrid>>;
  containerLayouts?: Readonly<Record<string, unknown>>;
  computedSeamZones?: readonly SeamZone[];
  activeSeamZone?: SeamZone | null;
  hoveredPanelTarget?: HoveredPanelTarget | null;
  contextualTabTarget?: ContextualTabTarget | null;
  visualizerDropResolution?: VisualizerDropResolution | null;
  pointerPos?: { x: number; y: number } | null;
  dropPolicy?: SeamDropPolicy;
  spatialTracker?: SpatialTracker;
  lifetimeMode?: ViewLifetimeMode;

  onStartResizing?: (e: PanelDragEvent, zone: 'left' | 'right' | 'bottom') => void;
  onPanelDragStart: (e: PanelDragEvent, panel: Panel) => void;
  onDropToZone: (zone: ZoneType) => void;
  onDockFloatingPanel: (id: string, zone: ZoneType) => void;
  onUndockPanel: (id: string, clientX?: number, clientY?: number, width?: number, height?: number) => void;
  onPopout?: (id: string, width?: number, height?: number) => void;
  onToggleFullScreen?: (id: string) => void;
  onToggleCollapse?: (id: string, opts?: { deep?: boolean }) => void;
  onFocusPanel: (id: string) => void;
  onUpdateFloatingPos: (id: string, updates: { x: number; y: number; width?: number; height?: number }) => void;
  onClosePanel: (id: string) => void;
  onCancelDock?: (reason?: string) => void;
  onArmDock?: (panel: Panel | null) => void;
  onUpdatePanel?: (id: string, updates: Partial<Panel>) => void;
  onPanelContextMenu?: (e: React.MouseEvent, panel: Panel) => void;
  onResizeSeamTrack?: (
    containerId: string,
    trackType: 'col' | 'row',
    seamIdx: number,
    deltaPx: number,
    totalAxisPx: number
  ) => void;
  onSetDockedPanelSize?: (panelId: string, widthPx?: number, heightPx?: number) => void;
  onCommitSeamZone?: (zone: SeamZone) => void;
  onCommitTabStack?: (targetPanelId: string) => void;
  onSetAppFrameSubheaderVisible?: (visible: boolean) => void;
  onSetDropPolicy?: (updates: Partial<SeamDropPolicy>) => void;
  onSetProfile?: (profileId: string) => void;
  onPromoteToGroupWindow?: (panelIds: string[], title?: string) => void;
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
  spatialTracker: propSpatialTracker,
  lifetimeMode = 'geometry-overlay',
  children,
  ...props
}: WorkspaceLayoutProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [fallbackBus] = useState(() => new EventBus());
  const eventBus = propEventBus || fallbackBus;
  const [fallbackSpatialTracker] = useState(() => new SpatialTracker(eventBus));
  const spatialTracker = propSpatialTracker || fallbackSpatialTracker;
  const [viewLifetimeManager] = useState(() => new ViewLifetimeManager(lifetimeMode));

  useEffect(() => {
    viewLifetimeManager.setMode(lifetimeMode);
  }, [lifetimeMode, viewLifetimeManager]);

  useEffect(() => {
    viewLifetimeManager.setRootElement(rootRef.current);
    const onResize = () => viewLifetimeManager.scheduleSync();
    window.addEventListener('resize', onResize);
    const unsubSpatial = eventBus.subscribe('SPATIAL_GEOMETRY_UPDATED', () => {
      viewLifetimeManager.scheduleSync();
    });
    return () => {
      window.removeEventListener('resize', onResize);
      unsubSpatial();
      viewLifetimeManager.dispose();
    };
  }, [eventBus, viewLifetimeManager]);
  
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
    onResizeSeamTrack: props.onResizeSeamTrack,
    onSetDockedPanelSize: props.onSetDockedPanelSize,
    onCommitSeamZone: props.onCommitSeamZone,
    onCommitTabStack: props.onCommitTabStack,
    onSetAppFrameSubheaderVisible: props.onSetAppFrameSubheaderVisible,
    onSetDropPolicy: props.onSetDropPolicy,
    onSetProfile: props.onSetProfile,
    onPromoteToGroupWindow: props.onPromoteToGroupWindow,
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
    props.onResizeSeamTrack,
    props.onSetDockedPanelSize,
    props.onCommitSeamZone,
    props.onCommitTabStack,
    props.onSetAppFrameSubheaderVisible,
    props.onSetDropPolicy,
    props.onSetProfile,
    props.onPromoteToGroupWindow,
  ]);

  const workspaceContextValue = useMemo(() => ({
    zoningMode,
    tabPosition: tabPosition || defaultTabPosition || 'top',
    eventBus,
    registry: globalPanelRegistry,
    spatialTracker,
    layoutEngine: props.layoutEngine,
    activeProfileId: props.activeProfileId,
    containerLayouts: props.containerLayouts ?? props.seamGrids,
    seamGrids: props.seamGrids,
    computedSeamZones: props.computedSeamZones,
    activeSeamZone: props.activeSeamZone,
    hoveredPanelTarget: props.hoveredPanelTarget,
    contextualTabTarget: props.contextualTabTarget,
    visualizerDropResolution: props.visualizerDropResolution,
    pointerPos: props.pointerPos,
    dropPolicy: props.dropPolicy,
    viewLifetimeManager,
    lifetimeMode,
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
    props.layoutEngine,
    props.activeProfileId,
    props.containerLayouts,
    props.seamGrids,
    props.computedSeamZones,
    props.activeSeamZone,
    props.hoveredPanelTarget,
    props.contextualTabTarget,
    props.visualizerDropResolution,
    props.pointerPos,
    props.dropPolicy,
    viewLifetimeManager,
    lifetimeMode,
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
  const appFrame = props.panels.find((p) => p.type === 'app-frame' || p.variant === 'app-frame');
  const rootPanels = appFrame
    ? [appFrame]
    : props.panels.filter((p) => !p.parentId && p.zone !== 'floating');

  const engineRoot =
    !CustomZoningComponent && !children && props.layoutEngine?.renderRoot
      ? (props.layoutEngine.renderRoot({
          containerId: appFrame?.id ?? '__workspace-root__',
          panel: (appFrame ?? { id: '__workspace-root__', title: 'Workspace', type: 'app-frame', variant: 'app-frame', zone: 'center' }) as any,
          panels: props.panels,
          childPanels: rootPanels,
          hideOriginalContent: true,
          hasSubheaderRow: false,
          callbacks: {
            onClose: props.onClosePanel,
            onUndock: props.onUndockPanel,
            onToggleFullScreen: props.onToggleFullScreen,
            onToggleCollapse: props.onToggleCollapse,
            onPopout: props.onPopout,
            onDragStart: props.onPanelDragStart,
          },
        }) as React.ReactNode)
      : null;

  return (
    <WorkspaceActionsContext.Provider value={actions}>
      <WorkspaceContext.Provider value={workspaceContextValue}>
        <div 
          ref={rootRef}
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
          ) : engineRoot ? (
            engineRoot
          ) : (
            <div className="flex-1 w-full h-full relative flex min-h-0 min-w-0">
              {rootPanels.map((panel) => (
                <div key={panel.id} className="awe-leaf flex-1 w-full h-full relative min-h-0 min-w-0">
                  <PanelWrapper
                    panel={panel}
                    onClose={props.onClosePanel}
                    onUndock={props.onUndockPanel}
                    onToggleFullScreen={props.onToggleFullScreen}
                    onToggleCollapse={props.onToggleCollapse}
                    onPopout={props.onPopout}
                    onDragStart={panel.type === 'app-frame' || panel.variant === 'app-frame' ? undefined : props.onPanelDragStart}
                  />
                </div>
              ))}
            </div>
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

          {/* DECOUPLED PERSISTENT VIEW LIFETIME HOST (geometry-overlay / portal-pool) */}
          <PersistentViewHost />

          {/* PLUGGABLE MULTI-VISUALIZER DRAG HUD */}
          <VisualizerOverlayHost />

          {props.footerComponent}
        </div>
      </WorkspaceContext.Provider>
    </WorkspaceActionsContext.Provider>
  );
}
