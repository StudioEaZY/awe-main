/**
 * @file engine/layoutEngineAdapter.ts
 * @description Engine-agnostic LayoutEngineAdapter interface for AWE.
 * Decouples WorkspaceLayout, useWorkspaceState, PanelWrapper, FloatingWindow,
 * PanelNestedContainer, and AppFrame from any specific layout engine implementation
 * (enabling 100% tree-shaking of SeamGrid when custom engines are injected).
 * ZERO React, Zustand, UI library, or SeamGrid algorithm imports.
 */

import type {
  CorePanelDescriptor,
  FloatingPosition,
  Rect,
  SeamDropPolicy,
  SeamWorkspaceDocument,
  SeamZone,
} from './types';

export interface EngineFloatingRootRect {
  readonly panelId: string;
  readonly zIndex: number;
  readonly rect: Rect;
}

export interface HoveredPanelTarget {
  readonly panelId: string;
  readonly title: string;
  readonly rect: Rect;
  readonly canTabStack: boolean;
}

export interface LayoutEngineState {
  readonly panels: readonly CorePanelDescriptor[];
  readonly containerLayouts: Readonly<Record<string, unknown>>;
  readonly activeDropTarget: SeamZone | null;
  readonly computedDropTargets: readonly SeamZone[];
  readonly dropPolicy: SeamDropPolicy;
  readonly activeProfileId: string;
}

export interface LayoutContainerRenderCallbacks {
  readonly onClose: (id: string) => void;
  readonly onUndock: (
    id: string,
    clientX?: number,
    clientY?: number,
    width?: number,
    height?: number
  ) => void;
  readonly onToggleFullScreen?: (id: string) => void;
  readonly onToggleCollapse?: (id: string, opts?: { deep?: boolean }) => void;
  readonly onPopout?: (id: string, width?: number, height?: number) => void;
  readonly onDragStart?: (e: any, panel: CorePanelDescriptor) => void;
}

export interface LayoutContainerRenderProps {
  readonly containerId: string;
  readonly panel: CorePanelDescriptor;
  readonly panels: readonly CorePanelDescriptor[];
  readonly childPanels: readonly CorePanelDescriptor[];
  readonly hideOriginalContent: boolean;
  readonly hasSubheaderRow: boolean;
  readonly renderSubheaderCell?: () => any;
  readonly renderSelfBodyCell?: () => any;
  readonly callbacks: LayoutContainerRenderCallbacks;
}

export interface ComputeDropTargetsParams {
  readonly panels: readonly CorePanelDescriptor[];
  readonly excludePanelId: string | null;
  readonly draggedPanel: CorePanelDescriptor | null;
  readonly measureContainer: (panelId: string) => Rect | null;
  readonly measureGridTracks?: (
    panelId: string,
    containerLayout: unknown
  ) => { readonly gridRect: Rect; readonly colPos: readonly number[]; readonly rowPos: readonly number[] } | null;
}

export interface LayoutEngineMutationResult {
  readonly panels: CorePanelDescriptor[];
  readonly containerLayouts: Record<string, unknown>;
}

/**
 * Pure adapter contract that any docking engine (SeamGrid, Classic IDE, user-built custom)
 * implements to drive AWE's shell, persistent views, and pluggable visualizers.
 */
export interface LayoutEngineAdapter {
  readonly id: string;
  readonly name: string;

  getState(): LayoutEngineState;
  syncPanels(panels: readonly CorePanelDescriptor[]): Record<string, unknown>;
  reset(
    panels: readonly CorePanelDescriptor[],
    containerLayoutsSnapshot?: Readonly<Record<string, unknown>>
  ): Record<string, unknown>;
  captureContainerLayouts(): Record<string, unknown>;

  computeDropTargets(params: ComputeDropTargetsParams): SeamZone[];
  hitTestDropTarget(
    px: number,
    py: number,
    zones: readonly SeamZone[],
    floatingRootRects?: readonly EngineFloatingRootRect[]
  ): SeamZone | null;

  dockIntoTarget(
    draggedPanel: CorePanelDescriptor,
    target: SeamZone,
    currentPanels: readonly CorePanelDescriptor[]
  ): LayoutEngineMutationResult | null;

  floatPanel(
    panelId: string,
    floatingPos: FloatingPosition,
    currentPanels: readonly CorePanelDescriptor[]
  ): LayoutEngineMutationResult | null;

  extractPanel(
    panelId: string,
    currentPanels: readonly CorePanelDescriptor[]
  ): LayoutEngineMutationResult;

  resizeTrack?(
    containerId: string,
    trackType: 'col' | 'row',
    seamIdx: number,
    deltaPx: number,
    totalAxisPx: number
  ): unknown | null;

  setDockedPanelSize?(panelId: string, widthPx?: number, heightPx?: number): Record<string, unknown> | null;

  setDockedPanelCollapsed?(
    panelId: string,
    collapsed: boolean,
    axis: 'horizontal' | 'vertical',
    railPx?: number
  ): Record<string, unknown> | null;

  setAppFrameSubheaderVisible?(visible: boolean): Record<string, unknown>;

  getDropPolicy(): SeamDropPolicy;
  setDropPolicy(updates: Partial<SeamDropPolicy>): SeamDropPolicy;

  getActiveProfileId?(): string;
  setProfile?(profileId: string): {
    readonly profileId: string;
    readonly dropPolicy: SeamDropPolicy;
    readonly preferredVisualizerId?: string;
  } | null;

  promoteToGroupWindow?(
    panelIds: readonly string[],
    groupId: string,
    title?: string
  ): LayoutEngineMutationResult | null;

  serializeDocument?(activeLayoutId: string, theme?: 'light' | 'dark'): SeamWorkspaceDocument | null;
  restoreFromDocument?(raw: string | unknown): SeamWorkspaceDocument | null;

  setActiveDropTarget?(zone: SeamZone | null): void;
  setComputedDropTargets?(zones: readonly SeamZone[]): void;

  /** Optional root workspace renderer when no app-frame panel is present or engine owns the full canvas. */
  readonly renderRoot?: (props: LayoutContainerRenderProps) => any;
  /** Optional UI renderer delegated to by AppFrame, PanelWrapper, FloatingWindow, and PanelNestedContainer. */
  readonly renderContainer?: (props: LayoutContainerRenderProps) => any;
  /** Default visualizer IDs activated automatically when this engine mounts. */
  readonly defaultVisualizerIds?: readonly string[];
  /** Optional resolver mapping a spatial profileId to its preferred visualizer IDs. */
  readonly getPreferredVisualizerIds?: (profileId: string) => readonly string[];
}
