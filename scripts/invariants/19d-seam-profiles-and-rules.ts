import { it, suiteHeader, runIfDirect } from './harness';
import {
  CorePanelDescriptor,
  DEFAULT_SEAM_DROP_POLICY,
  SEAM_PROFILE_IDS,
  SEAM_RULE_IDS,
  SeamZoneRule,
  WorkspaceEngine,
  computeSeamTrackCoords,
  computeSeamZonesForRoot,
  createDefaultSeamProfiles,
  createIgnoreFull2PWhenSideBySideRule,
  getGlobalSeamProfileRegistry,
} from '../../src/toolkit/engine';
import type { SeamTrackCoords } from '../../src/toolkit/engine/seamZoneEngine';
import { createClassicIdeLayoutEngine } from '../../src/demos/shared-kit/engines';
import {
  resolveCompassPointerTarget,
  resolveFlexSplitPointerTarget,
} from '../../src/demos/shared-kit/visualizers';
import { TabManager } from '../../src/toolkit/TabManager';
import type { Panel } from '../../src/toolkit/types';

function makeTwoSideBySideWorkspace() {
  const panels: CorePanelDescriptor[] = [
    { id: 'app-root', type: 'app-frame', title: 'App', zone: 'center', variant: 'app-frame' },
    { id: 'left-p', type: 'explorer', title: 'Left', zone: 'left', variant: 'standard', parentId: 'app-root' },
    { id: 'right-p', type: 'canvas', title: 'Right', zone: 'center', variant: 'core', parentId: 'app-root' },
  ];
  const engine = new WorkspaceEngine(panels, { appFrameHasSubheader: true });
  return { panels, engine };
}

function solveZones(engine: WorkspaceEngine, rules?: readonly SeamZoneRule[]) {
  const snap = engine.getSnapshot();
  const root = snap.panels.find((p) => p.id === 'app-root')!;
  const grid = snap.seamGrids['app-root'];
  const coords = computeSeamTrackCoords(grid, { x: 0, y: 0, width: 1200, height: 800 });
  const coordsMap = new Map<string, SeamTrackCoords>([['app-root', coords]]);
  const byId = new Map(snap.panels.map((p) => [p.id, p]));
  return computeSeamZonesForRoot(root, 'app-root', 0, snap.seamGrids, coordsMap, byId, snap.panels, {
    minHeightThreshold: snap.dropPolicy.minHeightThreshold,
    rules: rules ?? engine.getEffectiveRules(),
    policy: snap.dropPolicy,
  });
}

export function runSeamProfilesAndRulesSuite() {
  suiteHeader('19d', 'SeamGrid Spatial Profiles, Composable Rules & Zero-SeamGrid Custom Engine');

  it('Ships all 5 SeamGrid spatial rule profiles via zero-side-effect factory & lazy registry', () => {
    const defaults = createDefaultSeamProfiles();
    const ids = defaults.map((p) => p.id);
    const expected = [
      SEAM_PROFILE_IDS.SEAM_MOSAIC,
      SEAM_PROFILE_IDS.GUILLOTINE_COMPASS,
      SEAM_PROFILE_IDS.STRICT_GUILLOTINE,
      SEAM_PROFILE_IDS.ALTERNATING_BSP,
      SEAM_PROFILE_IDS.STATIC_GRID,
    ];
    for (const req of expected) {
      if (!ids.includes(req)) {
        throw new Error(`Missing shipped profile "${req}" in createDefaultSeamProfiles()`);
      }
    }
    const reg = getGlobalSeamProfileRegistry();
    if (reg.getAll().length < 5) {
      throw new Error('Global seam profile registry must populate at least 5 default profiles');
    }
  });

  it('Ignore FULL-2P rule omits FULL boundary span across 2 side-by-side panels while preserving 1P splits', () => {
    const { engine } = makeTwoSideBySideWorkspace();

    const defaultZones = solveZones(engine);
    const hasBottomFull2PDefault = defaultZones.some(
      (z) => z.side === 'bottom' && z.isFullEdge && z.spanCount === 2
    );
    if (!hasBottomFull2PDefault) {
      throw new Error('Default mosaic profile must emit FULL-2P bottom edge across 2 side-by-side panels');
    }

    engine.setDropPolicy({ extraRules: [createIgnoreFull2PWhenSideBySideRule()] });
    const filteredZones = solveZones(engine);
    const stillHasBottomFull2P = filteredZones.some(
      (z) => z.side === 'bottom' && z.isFullEdge && z.spanCount === 2 && !z.flagged
    );
    if (stillHasBottomFull2P) {
      throw new Error('Ignore FULL-2P rule failed to omit FULL-2P bottom span across 2 side-by-side panels');
    }
    const hasOnePSplit = filteredZones.some((z) => z.side === 'bottom' && z.spanCount === 1);
    if (!hasOnePSplit) {
      throw new Error('Ignore FULL-2P rule must keep individual 1P bottom splits intact');
    }
  });

  it('Guillotine profile eliminates interior cross-wall spans while keeping 1P + outer FULL edges', () => {
    const panels: CorePanelDescriptor[] = [
      { id: 'app-root', type: 'app-frame', title: 'App', zone: 'center', variant: 'app-frame' },
      { id: 'p1', type: 'explorer', title: 'P1', zone: 'left', variant: 'standard', parentId: 'app-root' },
      { id: 'p2', type: 'canvas', title: 'P2', zone: 'center', variant: 'core', parentId: 'app-root' },
      { id: 'p3', type: 'properties', title: 'P3', zone: 'right', variant: 'standard', parentId: 'app-root' },
    ];
    const engine = new WorkspaceEngine(panels, {
      appFrameHasSubheader: true,
      profileId: SEAM_PROFILE_IDS.STRICT_GUILLOTINE,
    });
    const zones = solveZones(engine);
    const interiorCrossWall = zones.find((z) => z.spanCount > 1 && !z.isFullEdge);
    if (interiorCrossWall) {
      throw new Error(`Strict guillotine must omit interior cross-wall multi-cell span, found: ${interiorCrossWall.label}`);
    }
    const hasFull = zones.some((z) => z.isFullEdge && z.spanCount === 3);
    const has1P = zones.some((z) => z.spanCount === 1);
    if (!hasFull || !has1P) {
      throw new Error('Strict guillotine must keep 1P splits and outer FULL root edges');
    }
  });

  it('Alternating H/V BSP enforces vertical-only splits on wide cells and horizontal-only on tall cells', () => {
    const panels: CorePanelDescriptor[] = [
      { id: 'app-root', type: 'app-frame', title: 'App', zone: 'center', variant: 'app-frame' },
    ];
    const engine = new WorkspaceEngine(panels, {
      appFrameHasSubheader: false,
      profileId: SEAM_PROFILE_IDS.ALTERNATING_BSP,
    });

    // Empty 1200x800 wide cell -> only vertical (left/right) seams allowed
    const wideZones = solveZones(engine);
    if (wideZones.length === 0 || wideZones.some((z) => z.isHorizEdge)) {
      throw new Error('Wide 1200x800 cell in alternating-bsp must emit ONLY vertical (Left/Right) seams');
    }

    // Tall grid 400x900 -> only horizontal (top/bottom) seams allowed
    const snap = engine.getSnapshot();
    const tallCoords = computeSeamTrackCoords(snap.seamGrids['app-root'], { x: 0, y: 0, width: 400, height: 900 });
    const tallZones = computeSeamZonesForRoot(
      snap.panels[0],
      'app-root',
      0,
      snap.seamGrids,
      new Map([['app-root', tallCoords]]),
      new Map([[snap.panels[0].id, snap.panels[0]]]),
      snap.panels,
      { rules: engine.getEffectiveRules(), policy: snap.dropPolicy }
    );
    if (tallZones.length === 0 || tallZones.some((z) => !z.isHorizEdge)) {
      throw new Error('Tall 400x900 cell in alternating-bsp must emit ONLY horizontal (Top/Bottom) seams');
    }
  });

  it('Static 2x2 Grid caps columns and flexible body rows while ignoring fixed 32px subheader rows', () => {
    const panels: CorePanelDescriptor[] = [
      { id: 'app-root', type: 'app-frame', title: 'App', zone: 'center', variant: 'app-frame' },
      { id: 'c1', type: 'explorer', title: 'C1', zone: 'left', variant: 'standard', parentId: 'app-root' },
      { id: 'c2', type: 'canvas', title: 'C2', zone: 'center', variant: 'core', parentId: 'app-root' },
    ];
    const engine = new WorkspaceEngine(panels, {
      appFrameHasSubheader: true,
      profileId: SEAM_PROFILE_IDS.STATIC_GRID,
    });

    // Currently 2 cols x 1 flex body row (+ 1 fixed 32px subheader row):
    // Vertical seams must be omitted (maxCols=2 reached), horizontal seams MUST still be allowed (1 < 2 body rows)!
    const zones = solveZones(engine);
    const hasVert = zones.some((z) => !z.isHorizEdge);
    const hasHoriz = zones.some((z) => z.isHorizEdge);
    if (hasVert) {
      throw new Error('Static 2x2 grid must omit vertical split seams once 2 columns are occupied');
    }
    if (!hasHoriz) {
      throw new Error('Static 2x2 grid must NOT count fixed 32px subheader row toward maxRows=2 body row cap');
    }

    // Add a bottom panel -> now 2 cols x 2 flex body rows -> all new split seams omitted!
    const bottomZone = zones.find((z) => z.side === 'bottom')!;
    const dockedBottom = engine.dockPanelIntoSeamZone(
      { id: 'bot', type: 'console', title: 'Bottom', zone: 'floating', variant: 'standard' },
      bottomZone
    );
    if (!dockedBottom) throw new Error('Expected bottom row dock to succeed inside 2x2 grid');
    const cappedZones = solveZones(engine);
    if (cappedZones.length !== 0) {
      throw new Error(`Expected 0 split seams once 2x2 static grid is full, got ${cappedZones.length}`);
    }
  });

  it('Supports per-panel custom SeamZoneRule arrays and disabledRuleIds overrides', () => {
    const noLeftRule: SeamZoneRule = {
      id: 'custom.no-left',
      name: 'No Left Drops',
      evaluate(ctx) {
        return ctx.side === 'left' ? { action: 'omit', reason: 'Per-panel no-left policy' } : null;
      },
    };
    const panels: CorePanelDescriptor[] = [
      {
        id: 'app-root',
        type: 'app-frame',
        title: 'App',
        zone: 'center',
        variant: 'app-frame',
        state: { seamRules: [noLeftRule] },
      },
    ];
    const engine = new WorkspaceEngine(panels, { appFrameHasSubheader: true });
    const zones = solveZones(engine);
    if (zones.some((z) => z.side === 'left')) {
      throw new Error('Per-panel hostPanel.state.seamRules failed to omit left seams');
    }

    // Also test disabledRuleIds suppressing Low-H rule
    engine.setDropPolicy({ disabledRuleIds: [SEAM_RULE_IDS.LOW_HEIGHT] });
    const unflaggedZones = solveZones(engine);
    if (unflaggedZones.some((z) => z.flagged)) {
      throw new Error('disabledRuleIds failed to disable awe.rule.low-height');
    }
  });

  it('Standalone zero-SeamGrid ClassicIDE engine drives LayoutEngineAdapter cleanly', () => {
    const panels: CorePanelDescriptor[] = [
      { id: 'app-root', type: 'app-frame', title: 'App', zone: 'center', variant: 'app-frame' },
      { id: 'nav', type: 'explorer', title: 'Nav', zone: 'left', variant: 'standard', parentId: 'app-root' },
      { id: 'floating-tool', type: 'toolbar', title: 'Tool', zone: 'floating', variant: 'standard', floatingPos: { x: 200, y: 200, width: 240, height: 200, zIndex: 601 } },
    ];
    const classic = createClassicIdeLayoutEngine({ leftWidth: 260, bottomHeight: 160 });
    classic.syncPanels(panels);

    const targets = classic.computeDropTargets({
      panels,
      excludePanelId: 'floating-tool',
      draggedPanel: panels[2],
      measureContainer: (id) => (id === 'app-root' ? { x: 0, y: 0, width: 1200, height: 800 } : null),
    });

    if (targets.length !== 4) {
      throw new Error(`Expected 4 peripheral rail targets from ClassicIDE, got ${targets.length}`);
    }

    const bottomTarget = targets.find((t) => t.side === 'bottom')!;
    const hit = classic.hitTestDropTarget(
      bottomTarget.rect.x + bottomTarget.rect.width / 2,
      bottomTarget.rect.y + bottomTarget.rect.height / 2,
      targets,
      []
    );
    if (!hit || hit.side !== 'bottom') {
      throw new Error('ClassicIDE hitTestDropTarget failed to resolve bottom rail');
    }

    const docked = classic.dockIntoTarget(panels[2], hit, panels);
    const updatedTool = docked?.panels.find((p) => p.id === 'floating-tool');
    if (!updatedTool || updatedTool.zone !== 'bottom' || updatedTool.parentId !== 'app-root') {
      throw new Error('ClassicIDE dockIntoTarget failed to dock panel into bottom rail');
    }

    const floated = classic.floatPanel('floating-tool', { x: 100, y: 100, width: 240, height: 200, zIndex: 605 }, docked!.panels);
    const floatedTool = floated?.panels.find((p) => p.id === 'floating-tool');
    if (!floatedTool || floatedTool.zone !== 'floating' || floatedTool.parentId !== undefined) {
      throw new Error('ClassicIDE floatPanel failed to detach panel cleanly');
    }
  });

  it('Enforces symmetric flex-vs-flex interior seams on BOTH sides regardless of panel width and uniform 4-side protected Core panel body zones', () => {
    const panels: CorePanelDescriptor[] = [
      { id: 'app-root', type: 'app-frame', title: 'App', zone: 'center', variant: 'app-frame' },
      { id: 'explorer', type: 'explorer', title: 'Explorer', zone: 'left', variant: 'core', parentId: 'app-root' },
      { id: 'viewport', type: 'canvas', title: 'Viewport', zone: 'center', variant: 'core', parentId: 'app-root' },
      { id: 'inspector', type: 'inspector', title: 'Inspector', zone: 'right', variant: 'core', parentId: 'app-root' },
    ];
    const engine = new WorkspaceEngine(panels, { appFrameHasSubheader: true });
    const grids = engine.getAllSeamGrids();
    const shellGrid = grids['app-root'];
    // Make viewport much wider than explorer and inspector (matching real 3-col demo widths)
    const weightedShell = {
      ...shellGrid,
      colTracks: shellGrid.colTracks.map((t, idx) => ({
        ...t,
        weight: idx === 1 ? 6 : 2,
      })),
    };
    const gridsMap = { ...grids, 'app-root': weightedShell };
    const shellCoords = computeSeamTrackCoords(weightedShell, { x: 0, y: 0, width: 1000, height: 800 });
    const coordsMap = new Map<string, SeamTrackCoords>([['app-root', shellCoords]]);
    for (const childId of ['explorer', 'viewport', 'inspector']) {
      const cell = weightedShell.cells.find((c) => c.panelId === childId)!;
      const rect = {
        x: shellCoords.colPos[cell.c0],
        y: shellCoords.rowPos[cell.r0],
        width: shellCoords.colPos[cell.c1] - shellCoords.colPos[cell.c0],
        height: shellCoords.rowPos[cell.r1] - shellCoords.rowPos[cell.r0],
      };
      coordsMap.set(childId, computeSeamTrackCoords((gridsMap as Record<string, any>)[childId], rect));
    }

    const zones = computeSeamZonesForRoot(
      panels[0],
      'app-root',
      0,
      gridsMap,
      coordsMap,
      new Map(panels.map((p) => [p.id, p])),
      panels,
      { rules: engine.getEffectiveRules() }
    );

    // 1. Flex-vs-flex interior seam c=1 MUST emit BOTH explorer-right AND viewport-left in app-root
    const hasExplorerRight = zones.some(
      (z) => z.hostPanelId === 'app-root' && z.axis === 'vertical' && z.lineIdx === 1 && z.side === 'right'
    );
    const hasViewportLeft = zones.some(
      (z) => z.hostPanelId === 'app-root' && z.axis === 'vertical' && z.lineIdx === 1 && z.side === 'left'
    );
    const hasInspectorLeft = zones.some(
      (z) => z.hostPanelId === 'app-root' && z.axis === 'vertical' && z.lineIdx === 2 && z.side === 'left'
    );
    if (!hasExplorerRight || !hasViewportLeft || !hasInspectorLeft) {
      throw new Error(
        `Expected symmetric flex-vs-flex interior seams on BOTH sides (explorerRight=${hasExplorerRight}, viewportLeft=${hasViewportLeft}, inspectorLeft=${hasInspectorLeft})`
      );
    }

    // 2. Every docked Core panel must protect its Row-0 subheader and emit identical 4-side `single` Body zones
    for (const childId of ['explorer', 'viewport', 'inspector']) {
      const childZones = zones.filter((z) => z.hostPanelId === childId);
      const touchesSub = childZones.some((z) => z.cellNames.some((n) => n.includes('Subheader')));
      if (touchesSub) {
        throw new Error(`Docked Core panel "${childId}" must not emit subheader-splitting zones by default`);
      }
      const sides = new Set(childZones.map((z) => z.side));
      if (childZones.length !== 4 || sides.size !== 4) {
        throw new Error(`Expected exactly 4 symmetric Body zones (T/B/L/R) on "${childId}", got ${childZones.length}`);
      }
      if (childZones.some((z) => z.spanKind !== 'single' || z.isFullEdge)) {
        throw new Error(
          `All 4 sides of single-cell docked Core panel "${childId}" must classify identically as single (1P)`
        );
      }
    }
  });

  it('Compass visualizer resolver turns 5-way rose buttons (N/S/E/W/Center) into real drop & tab targets', () => {
    const panels: CorePanelDescriptor[] = [
      { id: 'app-root', type: 'app-frame', title: 'App', zone: 'center', variant: 'app-frame' },
      { id: 'explorer', type: 'explorer', title: 'Explorer', zone: 'left', variant: 'core', parentId: 'app-root' },
      { id: 'viewport', type: 'canvas', title: 'Viewport', zone: 'center', variant: 'core', parentId: 'app-root' },
    ];
    const engine = new WorkspaceEngine(panels, { appFrameHasSubheader: true });
    engine.setProfile(SEAM_PROFILE_IDS.GUILLOTINE_COMPASS);
    const zones = solveZones(engine, engine.getEffectiveRules());

    const hoveredViewport = {
      panelId: 'viewport',
      title: 'Viewport',
      rect: { x: 500, y: 32, width: 500, height: 768 },
      canTabStack: true,
    };
    const cx = 750;
    const cy = 416;

    // North rose button (offset -36 y) -> resolves a 'top' zone on Viewport
    const north = resolveCompassPointerTarget({
      pointerPos: { x: cx, y: cy - 36 },
      zones,
      hoveredPanelTarget: hoveredViewport,
      dropPolicy: engine.getDropPolicy(),
      engineHitZone: null,
    });
    if (!north || north.kind !== 'zone' || north.zone?.side !== 'top') {
      throw new Error(`Expected Compass North button to resolve a top SeamZone, got ${JSON.stringify(north)}`);
    }

    // West rose button (offset -36 x) -> resolves a 'left' zone on Viewport
    const west = resolveCompassPointerTarget({
      pointerPos: { x: cx - 36, y: cy },
      zones,
      hoveredPanelTarget: hoveredViewport,
      dropPolicy: engine.getDropPolicy(),
      engineHitZone: null,
    });
    if (!west || west.kind !== 'zone' || west.zone?.side !== 'left') {
      throw new Error(`Expected Compass West button to resolve a left SeamZone, got ${JSON.stringify(west)}`);
    }

    // Center rose button -> resolves tab-stack into Viewport
    const center = resolveCompassPointerTarget({
      pointerPos: { x: cx, y: cy },
      zones,
      hoveredPanelTarget: hoveredViewport,
      dropPolicy: engine.getDropPolicy(),
      engineHitZone: null,
    });
    if (!center || center.kind !== 'tab-stack' || center.targetPanelId !== 'viewport') {
      throw new Error(`Expected Compass Center button to resolve tab-stack for viewport, got ${JSON.stringify(center)}`);
    }

    // Far outside compass radius (not over paddles) -> returns null so edge hit-testing runs normally
    const outside = resolveCompassPointerTarget({
      pointerPos: { x: 600, y: 200 },
      zones,
      hoveredPanelTarget: hoveredViewport,
      dropPolicy: engine.getDropPolicy(),
      engineHitZone: null,
    });
    if (outside !== null) {
      throw new Error('Expected pointer outside compass buttons to yield (null) to normal seam hit-testing');
    }
  });

  it('FlexSplit visualizer resolver projects outer-30% edges onto Alternating H/V BSP longest-edge splits', () => {
    const panels: CorePanelDescriptor[] = [
      { id: 'app-root', type: 'app-frame', title: 'App', zone: 'center', variant: 'app-frame' },
      { id: 'wide-stage', type: 'canvas', title: 'Wide Stage', zone: 'center', variant: 'core', parentId: 'app-root' },
    ];
    const engine = new WorkspaceEngine(panels, { appFrameHasSubheader: true });
    engine.setProfile(SEAM_PROFILE_IDS.ALTERNATING_BSP);

    // Wide cell (1000 x 568 flex area) -> Alternating BSP emits LEFT/RIGHT only
    const snap = engine.getSnapshot();
    const root = snap.panels.find((p) => p.id === 'app-root')!;
    const grid = snap.seamGrids['app-root'];
    const coords = computeSeamTrackCoords(grid, { x: 0, y: 0, width: 1000, height: 600 });
    const zones = computeSeamZonesForRoot(
      root,
      'app-root',
      0,
      snap.seamGrids,
      new Map([['app-root', coords]]),
      new Map(snap.panels.map((p) => [p.id, p])),
      snap.panels,
      { rules: engine.getEffectiveRules(), policy: engine.getDropPolicy() }
    );

    const hoveredWide = {
      panelId: 'wide-stage',
      title: 'Wide Stage',
      rect: { x: 0, y: 32, width: 1000, height: 568 },
      canTabStack: true,
    };

    // Hovering left 15% of wide cell -> projects directly onto 'left' SeamZone
    const leftProj = resolveFlexSplitPointerTarget({
      pointerPos: { x: 100, y: 300 },
      zones,
      hoveredPanelTarget: hoveredWide,
      dropPolicy: DEFAULT_SEAM_DROP_POLICY,
      engineHitZone: null,
    });
    if (!leftProj || leftProj.kind !== 'zone' || leftProj.zone?.side !== 'left') {
      throw new Error(`Expected FlexSplit left-edge projection to hit BSP left zone, got ${JSON.stringify(leftProj)}`);
    }

    // Hovering top 10% of wide cell -> top is omitted by BSP on wide cells, so it does NOT falsely hit top
    const topAttempt = resolveFlexSplitPointerTarget({
      pointerPos: { x: 500, y: 50 },
      zones,
      hoveredPanelTarget: hoveredWide,
      dropPolicy: { ...DEFAULT_SEAM_DROP_POLICY, tabStackTrigger: 'header-strip' },
      engineHitZone: null,
    });
    if (topAttempt !== null) {
      throw new Error(`Expected wide-cell top edge to remain omitted under Alternating BSP, got ${JSON.stringify(topAttempt)}`);
    }
  });

  it('TabManager permanently remembers autoPromotedTabStrip and reverts on close or float, while preserving manual stacks', () => {
    const makeStackedPanel = (overrides: {
      zone: Panel['zone'];
      parentId?: string;
      stackSource: 'auto' | 'manual';
      autoPromotedTabStrip: boolean;
    }): Panel => ({
      id: 'exp',
      type: 'explorer',
      title: 'Explorer',
      zone: overrides.zone,
      variant: 'core',
      parentId: overrides.parentId,
      floatingPos:
        overrides.zone === 'floating'
          ? { x: 100, y: 100, width: 300, height: 240, zIndex: 601 }
          : undefined,
      state: {
        isTab: true,
        isAutoStack: overrides.stackSource === 'auto',
        autoPromotedTabStrip: overrides.autoPromotedTabStrip,
        stackSource: overrides.stackSource,
        activeTabId: 'exp',
        tabs: [
          { id: 'exp', title: 'Explorer', type: 'explorer', variant: 'core' },
          { id: 'tools', title: 'Tools', type: 'toolbar', variant: 'standard' },
        ],
      },
    });

    const autoPromotedDocked = makeStackedPanel({
      zone: 'left',
      parentId: 'app-root',
      stackSource: 'auto',
      autoPromotedTabStrip: true,
    });

    // 1. Close second tab while docked -> keeps tab strip cleanly while setting pendingAutoResolveOnFloat
    let closedUpdate: Partial<Panel> | undefined;
    TabManager.closeTab(autoPromotedDocked, 'tools', (_id, updates) => {
      closedUpdate = updates;
    });
    const afterCloseDocked: Panel = { ...autoPromotedDocked, ...closedUpdate };
    if (!afterCloseDocked.state?.pendingAutoResolveOnFloat || !afterCloseDocked.state?.autoPromotedTabStrip) {
      throw new Error('Expected docked auto-promoted 1-tab panel to retain auto-revert memory (pendingAutoResolveOnFloat)');
    }

    // 2. Float that docked 1-tab panel later -> automatically strips tab chrome back to a regular panel!
    const revertedOnFloat = TabManager.resolveSingleTabStackIfFloating(afterCloseDocked);
    if (revertedOnFloat.state?.isTab || revertedOnFloat.state?.tabs || revertedOnFloat.state?.autoPromotedTabStrip) {
      throw new Error('Expected autoPromotedTabStrip panel to revert to non-tabbed panel on float');
    }

    // 3. Close second tab when ALREADY floating -> reverts immediately to regular panel
    const autoPromotedFloating = makeStackedPanel({
      zone: 'floating',
      stackSource: 'auto',
      autoPromotedTabStrip: true,
    });
    let floatCloseUpdate: Partial<Panel> | undefined;
    TabManager.closeTab(autoPromotedFloating, 'tools', (_id, updates) => {
      floatCloseUpdate = updates;
    });
    if (floatCloseUpdate?.state?.isTab || floatCloseUpdate?.state?.tabs) {
      throw new Error('Expected floating auto-promoted panel closing down to 1 tab to immediately lose its tab strip');
    }

    // 4. Manual stack retains tab strip even after closing down to 1 tab while floating
    const manualFloating = makeStackedPanel({
      zone: 'floating',
      stackSource: 'manual',
      autoPromotedTabStrip: false,
    });
    let manualUpdate: Partial<Panel> | undefined;
    TabManager.closeTab(manualFloating, 'tools', (_id, updates) => {
      manualUpdate = updates;
    });
    if (!manualUpdate?.state?.isTab || (manualUpdate?.state?.tabs?.length ?? 0) !== 1) {
      throw new Error('Expected manual tab stack to preserve its 1-tab strip when closing a tab while floating');
    }
  });
}

runIfDirect(import.meta.url, runSeamProfilesAndRulesSuite);
