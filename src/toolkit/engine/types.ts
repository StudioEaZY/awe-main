/**
 * @file engine/types.ts
 * @description Framework-agnostic Core data contracts for AWE's headless SeamGrid engine.
 * ZERO React, Zustand, or UI library imports permitted inside src/toolkit/engine/.
 */

export type ZoneType = 'top' | 'left' | 'right' | 'bottom' | 'center' | 'floating';
export type PanelVariant = 'core' | 'standard' | 'window' | 'app-frame';
export type HeaderVariant = 'default' | 'unified' | 'app-shell' | 'app-frame' | 'custom' | 'none' | (string & {});

export type SplitDirection = 'row' | 'col';
export type SplitEdge = 'top' | 'bottom' | 'left' | 'right';

export type SeamAxis = 'horizontal' | 'vertical';
export type SeamSide = 'top' | 'bottom' | 'left' | 'right';
export type SeamCellKind = 'subheader' | 'self-body' | 'panel';
export type SeamSpanKind = 'full' | 'multi' | 'single' | 'flagged';

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface SettledSize {
  readonly width: number;
  readonly height: number;
}

export interface FloatingPosition {
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
}

export interface SeamTrack {
  readonly id: string;
  readonly weight: number;
  readonly fixedPx: number | null;
  /** Minimum pixel size enforced during Divider Pushing (minSize cascade). */
  readonly minPx?: number;
  /** True for intrinsic/discrete docked Standard panels whose track does not flex-stretch. */
  readonly lockedIntrinsic?: boolean;
  /** Discrete snapped track sizes (e.g. [46, 80] for 1-col / 2-col toolbars). */
  readonly discreteSizes?: readonly number[];
  readonly activeDiscreteIdx?: number;
  /** Panel ID that owns this intrinsic or collapsed track. */
  readonly ownerPanelId?: string;
  /** Deep Collapse state (docked track folded to slim rail, siblings absorb freed flex space). */
  readonly collapsed?: boolean;
  readonly collapsedByPanelId?: string;
  readonly restoredWeight?: number;
  readonly restoredFixedPx?: number | null;
}

export interface SeamCell {
  readonly id: string;
  readonly kind: SeamCellKind;
  /** Set when kind === 'panel'. */
  readonly panelId?: string;
  readonly c0: number;
  readonly c1: number;
  readonly r0: number;
  readonly r1: number;
}

export interface SeamGrid {
  readonly colTracks: readonly SeamTrack[];
  readonly rowTracks: readonly SeamTrack[];
  readonly cells: readonly SeamCell[];
}

export interface SeamInsertTarget {
  readonly axis: SeamAxis;
  readonly lineIdx: number;
  readonly side: SeamSide;
  readonly startIdx: number;
  readonly endIdx: number;
}

export interface SeamZone {
  readonly key: string;
  readonly seamSignature: string;
  readonly rootId: string;
  readonly rootZ: number;
  readonly hostPanelId: string;
  readonly hostPanelTitle: string;
  readonly treeDepth: number;
  readonly axis: SeamAxis;
  readonly lineIdx: number;
  readonly side: SeamSide;
  readonly isHorizEdge: boolean;
  readonly isBoundary: boolean;
  readonly isFullEdge: boolean;
  readonly targetIsFixed: boolean;
  readonly touchesPanel: boolean;
  readonly startIdx: number;
  readonly endIdx: number;
  readonly spanCount: number;
  readonly totalInRun: number;
  readonly cellNames: readonly string[];
  readonly label: string;
  readonly spanKind: SeamSpanKind;
  /** Passive orientation hint derived for free from `side` ('row' for top/bottom, 'col' for left/right). */
  readonly suggestedOrientation: SplitDirection;
  readonly axisPos: number;
  readonly spanStart: number;
  readonly spanEnd: number;
  readonly spanLen: number;
  readonly trackSize: number;
  readonly ringIndex: number;
  readonly rect: Rect;
  readonly ghostRect: Rect;
  readonly flagged: boolean;
  readonly flagReason: string | null;
  readonly trueHeight: number;
  /** Optional pill/label override supplied by a custom SeamZoneRule. */
  readonly badgeOverride?: string;
}

export type SeamRuleAction = 'allow' | 'omit' | 'flag';

export interface SeamRuleVerdict {
  readonly action: SeamRuleAction;
  readonly reason?: string;
  readonly badgeOverride?: string;
}

export interface SeamRuleContext {
  readonly hostPanel: CorePanelDescriptor;
  readonly hostGrid: SeamGrid;
  readonly hostGridRect: Rect;
  readonly colPos: readonly number[];
  readonly rowPos: readonly number[];
  readonly draggedPanel: CorePanelDescriptor | null;
  readonly policy: SeamDropPolicy;
  readonly treeDepth: number;
  readonly axis: SeamAxis;
  readonly lineIdx: number;
  readonly side: SeamSide;
  readonly isHorizEdge: boolean;
  readonly isBoundary: boolean;
  readonly isFullEdge: boolean;
  readonly startIdx: number;
  readonly endIdx: number;
  readonly spanCount: number;
  readonly spanStart: number;
  readonly spanEnd: number;
  readonly spanLen: number;
  readonly trackSize: number;
  readonly subCells: readonly SeamCell[];
  readonly touchesSubheaderOnly: boolean;
  readonly touchesPanel: boolean;
}

/**
 * Composable pure predicate controlling whether a candidate SeamZone is allowed,
 * omitted from emission, or flagged (e.g. Low-H warning).
 */
export interface SeamZoneRule {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  evaluate(ctx: SeamRuleContext): SeamRuleVerdict | null | undefined;
}

/**
 * Declarative behavior profile running directly on SeamGrid.
 */
export interface SeamBehaviorProfile {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly tags?: readonly string[];
  readonly rules: readonly SeamZoneRule[];
  readonly dropPolicyOverrides?: Partial<SeamDropPolicy>;
  readonly allowFloatingClusters?: boolean;
  readonly preferredVisualizerId?: string;
}

/**
 * Developer-configurable docking & tab-stacking policy.
 * Gives full control over empty-space auto-float vs origin-cancel, tab stack triggers,
 * low-height thresholds, floating peer clusters, and composable SeamZoneRules.
 */
export interface SeamDropPolicy {
  readonly emptySpaceBehavior: 'auto-float' | 'cancel-to-origin';
  readonly tabStackTrigger: 'header-strip' | 'center-body' | 'both' | 'disabled';
  readonly minHeightThreshold: number;
  readonly allowFlaggedZones: boolean;
  /** Whether a Core panel can dock inward into another Core panel's body (default: false — splits parent container instead). */
  readonly allowCoreInCore?: boolean;
  readonly profileId?: string;
  readonly allowFloatingClusters?: boolean;
  readonly disabledRuleIds?: readonly string[];
  readonly extraRules?: readonly SeamZoneRule[];
}

export const DEFAULT_SEAM_DROP_POLICY: SeamDropPolicy = {
  emptySpaceBehavior: 'auto-float',
  tabStackTrigger: 'header-strip',
  minHeightThreshold: 64,
  allowFlaggedZones: false,
  allowCoreInCore: false,
  profileId: 'seam-mosaic',
  allowFloatingClusters: true,
  disabledRuleIds: [],
  extraRules: [],
};

export function getPassiveOrientationFromSide(side: SeamSide): SplitDirection {
  return side === 'top' || side === 'bottom' ? 'row' : 'col';
}

/**
 * Pure framework-agnostic panel descriptor.
 * UI adapters (React, Svelte, Vue, vanilla DOM) extend this with framework-specific slots.
 */
export interface CorePanelDescriptor {
  id: string;
  type: string;
  title: string;
  zone: ZoneType;
  variant?: PanelVariant;
  headerVariant?: HeaderVariant;
  parentId?: string;
  childrenIds?: string[];
  /** Optional SeamGrid directly attached to this panel for persistence/hydration. */
  seamGrid?: SeamGrid;
  floatingPos?: FloatingPosition;
  isCollapsed?: boolean;
  collapseMode?: 'header-only' | 'icon-only' | 'line' | 'tab-strip' | 'radial-hub' | 'hidden' | 'custom';
  collapsedSize?: number;
  isFullScreen?: boolean;
  state?: Record<string, any>;
  customContent?: string;
}

export interface CoreLayout {
  id: string;
  name: string;
  panels: CorePanelDescriptor[];
  leftWidth: number;
  rightWidth: number;
  bottomHeight: number;
  isSystem?: boolean;
}

export interface WorkspaceEvent {
  type: string;
  payload?: any;
  sourcePanelId?: string;
}

export type EventHandler = (event: WorkspaceEvent) => void;

export type ViewLifetimeMode = 'geometry-overlay' | 'portal-pool';

export interface ViewSlotRecord {
  readonly viewId: string;
  readonly panelId: string;
  readonly element: HTMLElement;
  readonly rect: Rect;
  readonly visible: boolean;
  readonly zIndex: number;
  readonly isFloating: boolean;
  readonly depth: number;
  readonly suggestedOrientation?: SplitDirection;
}

export interface ContextualTabTarget {
  readonly panelId: string;
  readonly panelTitle: string;
  readonly hotspotKind: 'tab-strip' | 'panel-handle';
  readonly hotspotRect: Rect;
  readonly panelRect: Rect;
  readonly isAlreadyTabbed: boolean;
}

export interface VisualizerDropResolution {
  readonly kind: 'zone' | 'tab-stack' | 'none';
  readonly zone?: SeamZone | null;
  readonly targetPanelId?: string;
}

export interface VisualizerDescriptor {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly experimental?: boolean;
  /** Higher priority renders above lower priority within the Drag HUD tier (800-899). */
  readonly priority?: number;
  /** Opaque framework renderer reference. */
  readonly renderer: unknown;
  /**
   * Optional decoupled interactive pointer target resolver.
   * Allows visualizers (Compass, FlexSplit, custom overlays) to project pointer coordinates onto
   * SeamZones or tab stacks without tying visualizers to a specific spatial profile or engine.
   */
  readonly resolvePointerTarget?: (ctx: {
    readonly pointerPos: { readonly x: number; readonly y: number };
    readonly zones: readonly SeamZone[];
    readonly hoveredPanelTarget: {
      readonly panelId: string;
      readonly title: string;
      readonly rect: Rect;
      readonly canTabStack: boolean;
    } | null;
    readonly dropPolicy: SeamDropPolicy;
    readonly engineHitZone: SeamZone | null;
  }) => VisualizerDropResolution | null;
}

export interface SeamWorkspaceDocument {
  readonly version: 2;
  readonly activeLayoutId: string;
  readonly theme?: 'light' | 'dark';
  readonly panels: readonly CorePanelDescriptor[];
  readonly seamGrids: Readonly<Record<string, SeamGrid>>;
}

export interface PanelSizingSpec {
  /** Core: customizable min (null = opt-out). Standard: exact intrinsic min width. */
  readonly minWidth?: number | null;
  readonly minHeight?: number | null;
  readonly maxWidth?: number | null;
  readonly maxHeight?: number | null;
  /** Discrete intrinsic widths (e.g. Photoshop Tools: [46, 80] for 1-col / 2-col). */
  readonly discreteWidths?: readonly number[];
  readonly discreteHeights?: readonly number[];
  readonly defaultFloatingSize?: { readonly width: number; readonly height: number };
  /** Standard defaults to 'intrinsic' when docked; Core defaults to 'flex'; Window defaults to 'hybrid'. */
  readonly dockedSizing?: 'intrinsic' | 'flex' | 'hybrid';
}

export interface PanelShapeSpec {
  readonly id: string;
  readonly dockedBehavior?: 'revert-to-variant' | 'preserve-shape';
  readonly params?: Readonly<Record<string, unknown>>;
}

export interface PanelCollapseSpec {
  readonly defaultMode?: CorePanelDescriptor['collapseMode'];
  readonly deepCollapse?: boolean;
  readonly tabStackMode?: 'keep-strip' | 'collapse-all';
}

export interface CorePanelBlueprint {
  readonly type: string;
  readonly title: string;
  readonly description?: string;
  readonly icon?: string;
  readonly variant: PanelVariant;
  readonly headerVariant?: HeaderVariant;
  readonly source?: 'developer' | 'user' | 'system' | (string & {});
  readonly tags?: string[];
  readonly isUserEditable?: boolean;
  readonly sizing?: PanelSizingSpec;
  readonly shape?: PanelShapeSpec;
  readonly collapse?: PanelCollapseSpec;
  readonly tabs?: { readonly defaultPosition?: 'top' | 'bottom' | 'left' | 'right' };
  readonly handle?: {
    readonly defaultLocation?: 'top' | 'bottom' | 'left' | 'right';
    readonly gripType?: string;
  };
  readonly controls?: readonly ('fullscreen' | 'popout' | 'undock' | 'dock' | 'collapse' | 'close')[] | null;
  readonly defaultState?: Readonly<Record<string, any>>;
  readonly metadata?: Readonly<Record<string, any>>;
}
