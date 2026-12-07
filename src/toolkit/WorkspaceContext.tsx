import React, { createContext, useContext } from 'react';
import { EventBus } from './EventBus';
import { PanelRegistry } from './PanelRegistry';
import { SpatialTracker } from './SpatialTracker';
import { Panel, ZoneType } from './types';
import { PanelDragEvent } from './touchSlop';
import type {
  ContextualTabTarget,
  SeamDropPolicy,
  SeamGrid,
  SeamZone,
  SettledSize,
  SplitDirection,
  ViewLifetimeMode,
  VisualizerDropResolution,
} from './engine/types';
import type { HoveredPanelTarget, LayoutEngineAdapter } from './engine/layoutEngineAdapter';
import type { ViewLifetimeManager } from './engine/viewLifetimeManager';

export interface WorkspaceContextValue {
  zoningMode?: string;
  tabPosition?: 'top' | 'left' | 'right' | 'bottom';
  eventBus: EventBus;
  registry: PanelRegistry;
  spatialTracker: SpatialTracker;
  layoutEngine?: LayoutEngineAdapter;
  activeProfileId?: string;
  containerLayouts?: Readonly<Record<string, unknown>>;
  seamGrids?: Readonly<Record<string, SeamGrid>>;
  computedSeamZones?: readonly SeamZone[];
  activeSeamZone?: SeamZone | null;
  hoveredPanelTarget?: HoveredPanelTarget | null;
  contextualTabTarget?: ContextualTabTarget | null;
  visualizerDropResolution?: VisualizerDropResolution | null;
  pointerPos?: { x: number; y: number } | null;
  dropPolicy?: SeamDropPolicy;
  viewLifetimeManager?: ViewLifetimeManager;
  lifetimeMode?: ViewLifetimeMode;
  focusPanel: (id: string) => void;
  focusedPanelId: string | null;
  draggedPanel: Panel | null;
  panels: Panel[];
  actions: {
    onStartResizing: (e: PanelDragEvent, zone: 'left' | 'right' | 'bottom') => void;
    onPanelDragStart: (e: PanelDragEvent, panel: Panel) => void;
    onDropToZone: (zone: ZoneType) => void;
    onDockFloatingPanel: (id: string, zone: ZoneType) => void;
    onUndockPanel: (id: string, clientX?: number, clientY?: number, width?: number, height?: number) => void;
    onPopout?: (id: string, width?: number, height?: number) => void;
    onToggleFullScreen?: (id: string) => void;
    onToggleCollapse?: (id: string) => void;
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
  };
}

export type WorkspaceActions = WorkspaceContextValue['actions'];

export const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);
export const WorkspaceActionsContext = createContext<WorkspaceActions | null>(null);

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("Missing WorkspaceContext.Provider wrapper");
  return ctx;
}

export function useWorkspaceActions(): WorkspaceActions {
  const actions = useContext(WorkspaceActionsContext);
  if (actions) return actions;
  const ctx = useContext(WorkspaceContext);
  if (ctx?.actions) return ctx.actions;
  throw new Error("Missing WorkspaceContext.Provider or WorkspaceActionsContext.Provider wrapper");
}

export interface PanelContextValue {
  panelId: string;
  panelType: string;
  panel?: Panel;
  orientation: 'vertical' | 'horizontal' | 'row' | 'col';
  /** Passive orientation hint derived from SeamGrid edge/side. Panels opt in or ignore. */
  suggestedOrientation?: SplitDirection;
  /** Deferred size updated ONCE after seam drags, floating resizes, or animations settle. */
  settledSize?: SettledSize;
  publish: (type: string, payload?: any) => void;
  subscribe: (type: string, handler: (payload: any) => void) => () => void;
  isFocused: boolean;
  isCollapsed?: boolean;
  focus: () => void;
  toggleCollapse?: () => void;
  updateWindowSize?: (width?: number, height?: number) => void;
  onMoveDragStart?: (e: PanelDragEvent) => void;
}

export const PanelContext = createContext<PanelContextValue | null>(null);

export function usePanelContext() {
  const ctx = useContext(PanelContext);
  if (!ctx) throw new Error("Missing PanelContext.Provider: Component must be registered and rendered by WorkspaceLayout");
  return ctx;
}

/**
 * Convenience hook returning the panel's deferred settled dimensions `{ width, height }`,
 * avoiding mid-drag layout thrash for heavy WebGL, Canvas, chart, or code-editor views.
 */
export function useDeferredPanelSize(): SettledSize | undefined {
  const ctx = useContext(PanelContext);
  return ctx?.settledSize;
}
