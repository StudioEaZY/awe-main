import React, { createContext, useContext } from 'react';
import { EventBus } from './EventBus';
import { PanelRegistry } from './PanelRegistry';
import { SpatialTracker } from './SpatialTracker';

import { Panel, ZoneType } from './types';

import { PanelDragEvent } from './touchSlop';

export interface WorkspaceContextValue {
  zoningMode?: string;
  tabPosition?: 'top' | 'left' | 'right' | 'bottom';
  eventBus: EventBus;
  registry: PanelRegistry;
  spatialTracker: SpatialTracker;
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
