import React from 'react';
import { it, suiteHeader, runIfDirect } from './harness';
import { IconRegistry } from '../../src/toolkit/IconRegistry';
import {
  PanelRegistry,
  definePanel,
} from '../../src/toolkit/PanelRegistry';
import {
  defineCorePanel,
  defineShapedPanel,
  defineStandardRailPanel,
  defineStandardStripPanel,
  defineWindowPanel,
} from '../../src/toolkit/PanelTemplates';
import {
  DEFAULT_DEEP_COLLAPSE_RAIL_PX,
  collapseSeamCell,
  computeSeamTrackCoords,
  computeWindowMinSize,
  createDefaultSeamGrid,
  expandSeamCell,
  hydrateSeamGridFromPanels,
  insertPanelIntoSeamGrid,
  removePanelFromSeamGrid,
  resizeSeamTrackWithCascade,
  resolvePanelTrackSpec,
  setSeamPanelFixedSize,
  stripSelfBodyIfPopulated,
  syncSharedIntrinsicTracks,
  validateSeamGridTiling,
} from '../../src/toolkit/engine/seamGrid';
import {
  WorkspaceEngine,
  reconcileSeamGrids,
} from '../../src/toolkit/engine/workspaceEngine';
import { computeSeamZonesForRoot } from '../../src/toolkit/engine/seamZoneEngine';
import { isProtectedAppFramePanel } from '../../src/toolkit/CommandRegistry';
import { CollapseManager } from '../../src/toolkit/CollapseManager';
import { ShapeRegistry } from '../../src/toolkit/ShapeRegistry';
import { isPointInPolygon, splineToSvgPath } from '../../src/toolkit/splineMath';
import { WorkspaceHistoryAdapter } from '../../src/demos/shared-kit/history/WorkspaceHistoryAdapter';
import { InterleavedHistoryCoordinator } from '../../src/demos/shared-kit/history/InterleavedHistoryCoordinator';
import * as AweCorePkg from '@awe/core';
import * as AweCoreEnginePkg from '@awe/core/engine';
import * as AweSharedKitPkg from '../../src/demos/shared-kit';
import type { Panel } from '../../src/toolkit/types';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) {
    throw new Error(msg);
  }
}

export function runV2ArchitectureSuite() {
  suiteHeader(
    '20',
    'AWE v2 Architecture: Icon Tiers, Blueprints, Sizing Laws, Splines, Deep Collapse & Undo/Redo',
  );

  it('Tiered IconRegistry supports tier isolation, override cascading, and subscriber propagation', () => {
    const reg = new IconRegistry();
    const FallbackIcon: React.FC<any> = () => null;
    const CustomClose: React.FC<any> = () => null;
    const AppSave: React.FC<any> = () => null;

    reg.registerPack({
      controls: { close: FallbackIcon },
      app: { save: AppSave },
    });

    assert(reg.resolve('controls', 'close') === FallbackIcon, 'controls tier should resolve base close icon');
    assert(reg.resolve('app', 'save') === AppSave, 'app tier should resolve save icon');
    assert(reg.resolve('controls', 'save') === null, 'tier lookup must stay isolated to target tier');

    let notifyCount = 0;
    const unsub = reg.subscribe(() => {
      notifyCount++;
    });

    const vBefore = reg.getVersion();
    reg.override('controls', 'close', CustomClose);
    assert(reg.getVersion() === vBefore + 1, 'override should bump version');
    assert(notifyCount === 1, 'override should notify subscribers');
    assert(reg.resolve('controls', 'close') === CustomClose, 'override should win in controls tier');
    assert(reg.resolveAny('close') === CustomClose, 'resolveAny should resolve tier override');

    reg.clearOverrides();
    assert(reg.resolve('controls', 'close') === FallbackIcon, 'clearOverrides should restore original icon');
    unsub();
  });

  it('definePanel() and createPanelInstance() propagate blueprint sizing, shape, tabs, handle, and collapse defaults', () => {
    const reg = new PanelRegistry();
    const DummyComp: React.FC<any> = () => null;

    const blueprint = definePanel({
      type: 'custom-tools',
      title: 'Tools Shelf',
      component: DummyComp,
      variant: 'standard',
      sizing: {
        defaultFloatingSize: { width: 46, height: 420 },
        dockedSizing: 'intrinsic',
        discreteWidths: [46, 80],
        minWidth: 46,
      },
      shape: {
        id: 'hexagon',
        dockedBehavior: 'revert-to-variant',
      },
      tabs: { defaultPosition: 'left' },
      handle: { defaultLocation: 'left', gripType: 'dots-2x20' },
      collapse: { defaultMode: 'line', deepCollapse: true },
      controls: null,
    });

    assert(blueprint.category === 'standard', 'definePanel must mirror variant to category');
    assert(blueprint.sizing?.dockedSizing === 'intrinsic', 'standard panel sizing must default dockedSizing to intrinsic');

    reg.register(blueprint);
    const sizingSpec = reg.getSizing('custom-tools');
    assert(sizingSpec?.discreteWidths?.[0] === 46 && sizingSpec?.discreteWidths?.[1] === 80, 'getSizing must return discrete steps');

    const inst = reg.createPanelInstance('custom-tools', { id: 'tools-1' });
    assert(inst.variant === 'standard', 'instance inherits variant');
    assert(inst.state?.shape === 'hexagon', 'instance inherits shape id');
    assert(inst.state?.tabPosition === 'left', 'instance inherits default tabPosition');
    assert(inst.state?.handleLocation === 'left', 'instance inherits default handleLocation');
    assert(inst.state?.gripType === 'dots-2x20', 'instance inherits gripType');
    assert(inst.state?.controlFilter === null, 'Zero-Cost Opt-Out null controlFilter must propagate');
    assert(inst.state?.deepCollapseEnabled === true, 'instance inherits deepCollapse flag');
  });

  it('Enforces Role-Accurate Docked Sizing Laws: discrete Standard intrinsic vs custom Core flex vs hybrid Window min solver', () => {
    const toolsPanel: Panel = {
      id: 'tools-1',
      title: 'Tools',
      type: 'toolbar',
      variant: 'standard',
      zone: 'left',
      state: {
        sizing: {
          dockedSizing: 'intrinsic',
          discreteWidths: [46, 80],
          minWidth: 46,
        },
      },
    };
    const coreStage: Panel = {
      id: 'stage-1',
      title: 'Canvas Stage',
      type: 'canvas',
      variant: 'core',
      zone: 'center',
      state: {
        sizing: {
          dockedSizing: 'flex',
          minWidth: null,
        },
      },
    };

    // Core flex panel allows custom 0px min opt-out; discrete Standard locks exact 46px with 0 forced 80px min
    const stdSpec = resolvePanelTrackSpec(toolsPanel, 'col');
    assert(stdSpec.lockedIntrinsic === true && stdSpec.fixedPx === 46, 'Standard discrete panel must lock at 46px (not forced 80px)');
    assert(stdSpec.discreteSizes?.[1] === 80, 'Standard discrete panel must keep discrete step list');

    const coreSpec = resolvePanelTrackSpec(coreStage, 'col');
    assert(coreSpec.fixedPx === null && coreSpec.minPx === 0, 'Core panel with explicit minPx=0 must honor 0 min');

    // Dock into SeamGrid and snap Standard discrete size from 46 -> 80
    let grid = createDefaultSeamGrid('app-frame', { hasSubheaderRow: false });
    const withTools = insertPanelIntoSeamGrid(
      grid,
      toolsPanel.id,
      { axis: 'vertical', lineIdx: 0, side: 'left', startIdx: 0, endIdx: 1 },
      { panelDescriptor: toolsPanel },
    );
    assert(withTools !== null, 'insertPanelIntoSeamGrid must accept discrete Standard panel');
    grid = withTools;

    assert(grid.colTracks[0].fixedPx === 46 && grid.colTracks[0].lockedIntrinsic === true, 'Docked column track must lock at 46px');
    const snapped = setSeamPanelFixedSize(grid, toolsPanel.id, 80);
    assert(snapped.colTracks[0].fixedPx === 80, 'setSeamPanelFixedSize must update docked track to 80px');
    assert(snapped.colTracks[0].activeDiscreteIdx === 1, 'setSeamPanelFixedSize must update activeDiscreteIdx to 1');

    // Window containing ONLY standard children exposes empty-canvas expansion flags
    let winGrid = createDefaultSeamGrid('window', { hasSubheaderRow: false });
    const winWithTools = insertPanelIntoSeamGrid(
      winGrid,
      toolsPanel.id,
      { axis: 'vertical', lineIdx: 0, side: 'left', startIdx: 0, endIdx: 1 },
      { panelDescriptor: toolsPanel },
    );
    assert(winWithTools !== null, 'Window container grid must accept Standard child');
    const winMin = computeWindowMinSize(winWithTools, [toolsPanel]);
    assert(winMin.hasOnlyStandard === true, 'Window holding only standard panels must flag hasOnlyStandard');
    assert(winMin.minWidth >= 46, 'Window minWidth must encompass docked children');
  });

  it('Deep Collapse folds docked SeamGrid track to 16px rail and expandSeamCell restores exact weights', () => {
    let grid = createDefaultSeamGrid('app-frame', { hasSubheaderRow: true });
    const ins = insertPanelIntoSeamGrid(
      grid,
      'left-panel',
      { axis: 'vertical', lineIdx: 0, side: 'left', startIdx: 1, endIdx: 2 },
      { splitFraction: 0.25 },
    );
    assert(ins !== null, 'insertPanelIntoSeamGrid must succeed');
    grid = ins;

    const origWeight = grid.colTracks[0].weight;
    const origFixed = grid.colTracks[0].fixedPx;

    const folded = collapseSeamCell(grid, 'left-panel', 'vertical');
    assertValidTiling(folded, 'deep collapse');
    assert(folded.colTracks[0].collapsed === true, 'collapsed track flag must be true');
    assert(
      folded.colTracks[0].fixedPx === DEFAULT_DEEP_COLLAPSE_RAIL_PX,
      `deep collapse must fold track to ${DEFAULT_DEEP_COLLAPSE_RAIL_PX}px`,
    );
    assert(folded.colTracks[0].weight === 0, 'collapsed track weight must become 0 so siblings expand');

    const restored = expandSeamCell(folded, 'left-panel');
    assertValidTiling(restored, 'deep expand');
    assert(restored.colTracks[0].collapsed === false, 'expanded track must clear collapsed flag');
    assert(restored.colTracks[0].weight === origWeight, 'expanded track must restore exact prior weight');
    assert(restored.colTracks[0].fixedPx === origFixed, 'expanded track must restore exact prior fixedPx');
  });

  it('Tab-strip-aware CollapseManager resolves 4-side collapse axis and deep-collapse dimensions', () => {
    const tabbedLeft: Panel = {
      id: 'tabbed-l',
      title: 'Side Tabs',
      type: 'inspector',
      variant: 'core',
      zone: 'center',
      state: {
        isTab: true,
        tabPosition: 'left',
        tabs: [
          { id: 't1', title: 'A', type: 'inspector' },
          { id: 't2', title: 'B', type: 'inspector' },
        ],
      },
    };
    assert(
      CollapseManager.resolveCollapseAxis(tabbedLeft) === 'vertical',
      'Left tab strip on Core panel must resolve vertical fold axis',
    );

    const tabbedBottom: Panel = {
      ...tabbedLeft,
      id: 'tabbed-b',
      state: { ...tabbedLeft.state, tabPosition: 'bottom' },
    };
    assert(
      CollapseManager.resolveCollapseAxis(tabbedBottom) === 'horizontal',
      'Bottom tab strip on Core panel must resolve horizontal fold axis',
    );

    const windowRightHandle: Panel = {
      id: 'win-r',
      title: 'Right-Handle Window',
      type: 'window',
      variant: 'window',
      zone: 'center',
      state: { handleLocation: 'right' },
    };
    assert(
      CollapseManager.resolveCollapseAxis(windowRightHandle) === 'vertical',
      'Window panel with right handleLocation must resolve vertical fold axis',
    );

    const stripCollapsed = CollapseManager.collapse(tabbedLeft, 'tab-strip');
    const stripDims = CollapseManager.getDimensions(stripCollapsed, { width: 300, height: 400 });
    assert(stripDims.width === 28 && stripDims.height === 400, 'Left tab-strip collapse must preserve height and shrink width to 28px');

    const deepCollapsed = CollapseManager.deepCollapse(tabbedLeft);
    const deepDims = CollapseManager.getDimensions(deepCollapsed, { width: 300, height: 400 });
    assert(deepDims.width === 16 && deepDims.height === 400, 'Deep vertical collapse must fold width to 16px rail');
  });

  it('ShapeRegistry and splineMath support arbitrary polygons, splines, and point hit-testing', () => {
    const reg = new ShapeRegistry();
    const hexPoints = [
      [0.5, 0.0],
      [0.95, 0.25],
      [0.95, 0.75],
      [0.5, 1.0],
      [0.05, 0.75],
      [0.05, 0.25],
    ] as const;

    reg.register({
      id: 'hex-test',
      name: 'Hexagon Test',
      defaultDockedBehavior: 'revert-to-variant',
      getGeometry: () => ({
        kind: 'clip-path',
        value: 'polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)',
      }),
      containsPoint: (x, y, rect) =>
        isPointInPolygon(
          x,
          y,
          hexPoints.map(([nx, ny]) => [nx * rect.width, ny * rect.height] as const),
        ),
    });

    const dockPanel: Panel = {
      id: 'p-hex',
      title: 'Hex',
      type: 'tools',
      variant: 'standard',
      zone: 'left',
      state: { shape: 'hex-test' },
    };

    assert(reg.shouldUseCustomShapeLayout(dockPanel, true) === true, 'Floating hex must use custom shape layout');
    assert(reg.shouldUseCustomShapeLayout(dockPanel, false) === false, 'Docked hex defaults to revert-to-variant');

    const adapter = reg.resolve(dockPanel);
    const rect = { x: 0, y: 0, width: 100, height: 100 };
    assert(adapter.containsPoint?.(50, 50, rect) === true, 'Center point must be inside hexagon');
    assert(adapter.containsPoint?.(2, 2, rect) === false, 'Top-left corner outside hexagon must fail hit-test');

    const svgPath = splineToSvgPath(hexPoints, rect, true, 0.5);
    assert(svgPath.startsWith('M ') && svgPath.includes('C ') && svgPath.endsWith('Z'), 'splineToSvgPath must generate valid closed cubic Bezier SVG path');
  });

  it('WorkspaceHistoryAdapter enforces Zero-Cost Opt-Out, ignores focus zIndex, coalesces gestures, and records body changes', () => {
    // 1. Zero-Cost Opt-Out
    const disabled = new WorkspaceHistoryAdapter({ enabled: false });
    disabled.seedBaseline({ panels: [], containerLayouts: {} });
    disabled.recordTransition(
      'noop',
      { panels: [], containerLayouts: {} },
      { panels: [{ id: 'a', title: 'A', type: 't', variant: 'standard', zone: 'floating' }], containerLayouts: {} },
    );
    assert(!disabled.canUndo() && disabled.getUndoStack().length === 0, 'Disabled history adapter must push zero transactions');

    // 2. Active adapter: zIndex filtering + gesture coalescing + body changes
    let livePanels: Panel[] = [
      {
        id: 'win-1',
        title: 'Palette',
        type: 'tools',
        variant: 'standard',
        zone: 'floating',
        floatingPos: { x: 10, y: 20, width: 200, height: 200, zIndex: 500 },
      },
    ];
    let liveLayouts: Record<string, unknown> = { 'app-frame': { version: 1 } };

    const adapter = new WorkspaceHistoryAdapter({
      enabled: true,
      maxDepth: 50,
      captureSnapshot: () => ({ panels: livePanels, containerLayouts: liveLayouts }),
      applySnapshot: (snap) => {
        livePanels = snap.panels;
        liveLayouts = snap.containerLayouts;
      },
    });

    adapter.seedBaseline({ panels: livePanels, containerLayouts: liveLayouts });

    // Pure focus zIndex shift must NOT record undo entry
    livePanels = [
      { ...livePanels[0], floatingPos: { x: 10, y: 20, width: 200, height: 200, zIndex: 601 } },
    ];
    const pushedOnFocus = adapter.syncState({ panels: livePanels, containerLayouts: liveLayouts }, 'Focus');
    assert(pushedOnFocus === false && !adapter.canUndo(), 'zIndex-only focus update must not pollute undo stack');

    // Coalesce multi-frame drag into 1 transaction
    adapter.beginGesture('Drag Window');
    livePanels = [{ ...livePanels[0], floatingPos: { x: 50, y: 60, width: 200, height: 200, zIndex: 601 } }];
    adapter.syncState({ panels: livePanels, containerLayouts: liveLayouts });
    livePanels = [{ ...livePanels[0], floatingPos: { x: 120, y: 140, width: 200, height: 200, zIndex: 601 } }];
    const committed = adapter.commitGesture({ panels: livePanels, containerLayouts: liveLayouts });
    assert(committed === true && adapter.getUndoStack().length === 1, 'Multi-frame gesture must coalesce into 1 transaction');

    // Undo restores exact pre-gesture position (x=10, y=20) and Redo restores (x=120, y=140)
    const getPos = () => livePanels[0].floatingPos;
    adapter.undo();
    assert(getPos()?.x === 10 && getPos()?.y === 20, 'Undo must restore pre-gesture coordinates');
    adapter.redo();
    assert(getPos()?.x === 120 && getPos()?.y === 140, 'Redo must restore post-gesture coordinates');

    // Deep body customization change shares unified undo/redo stack
    let columns: number = 1;
    const getColumns = () => columns;
    adapter.recordBodyChange({
      panelId: 'win-1',
      description: 'Toggle 2-Column Tools',
      before: 1,
      after: 2,
      apply: (val) => {
        columns = val;
      },
    });
    columns = 2;
    assert(adapter.getUndoStack().length === 2, 'recordBodyChange must push onto shared undo stack');
    adapter.undo();
    assert(getColumns() === 1, 'Undo of body change must restore value 1');
    adapter.redo();
    assert(getColumns() === 2, 'Redo of body change must restore value 2');
  });

  it('Canonical panel templates and orientation-aware Standard Sizing Laws keep rails, status strips, and Windows well-formed', () => {
    const Dummy: React.FC<any> = () => null;
    const coreBp = defineCorePanel({ type: 'vp', title: 'Viewport', component: Dummy });
    const railBp = defineStandardRailPanel({ type: 'tools', title: 'Tools', component: Dummy, discreteWidths: [46, 80] });
    const stripBp = defineStandardStripPanel({ type: 'status', title: 'Status', component: Dummy, height: 32, minWidth: 48 });
    const winBp = defineWindowPanel({ type: 'win', title: 'Group', component: Dummy });
    const shapedBp = defineShapedPanel({ type: 'hex', title: 'Hex', component: Dummy, shapeId: 'hexagon' });

    assert(coreBp.variant === 'core' && coreBp.sizing?.dockedSizing === 'flex', 'defineCorePanel sets flex core');
    assert(railBp.variant === 'standard' && railBp.sizing?.discreteWidths?.[0] === 46, 'defineStandardRailPanel sets intrinsic discrete widths');
    assert(stripBp.defaultState?.orientation === 'row' && stripBp.defaultState?.lockOrientation === true, 'defineStandardStripPanel locks row orientation');
    assert(winBp.variant === 'window' && winBp.sizing?.dockedSizing === 'hybrid', 'defineWindowPanel sets hybrid window role');
    assert(shapedBp.shape?.id === 'hexagon' && shapedBp.shape?.dockedBehavior === 'revert-to-variant', 'defineShapedPanel configures shape adapter');

    // Orientation-aware track spec for horizontal status strip
    const statusPanel: Panel = {
      id: 'status-1',
      title: 'Status',
      type: 'status',
      variant: 'standard',
      zone: 'bottom',
      state: { orientation: 'row', lockOrientation: true, sizing: stripBp.sizing },
    };
    const rowSpec = resolvePanelTrackSpec(statusPanel, 'row');
    const colSpec = resolvePanelTrackSpec(statusPanel, 'col');
    assert(rowSpec.lockedIntrinsic === true && rowSpec.fixedPx === 32, 'Horizontal strip locks row height to 32px');
    assert(colSpec.fixedPx === null && colSpec.minPx === 48, 'Horizontal strip remains flex horizontally down to 48px minWidth');

    // Window holding Core + Standard heals stale self-body cells and keeps Core filling slack
    const winPanel: Panel = { id: 'win-1', title: 'Window', type: 'win', variant: 'window', zone: 'floating' };
    const toolsChild: Panel = {
      id: 'tools-c',
      title: 'Tools',
      type: 'tools',
      variant: 'standard',
      parentId: 'win-1',
      zone: 'left',
      state: { sizing: railBp.sizing },
    };
    const coreChild: Panel = {
      id: 'core-c',
      title: 'Canvas',
      type: 'vp',
      variant: 'core',
      parentId: 'win-1',
      zone: 'center',
      state: { sizing: coreBp.sizing },
    };

    const reconciled = reconcileSeamGrids([winPanel, toolsChild, coreChild]);
    const wg = reconciled['win-1'];
    assertValidTiling(wg, 'reconciled window');
    assert(!wg.cells.some((c) => c.kind === 'self-body'), 'Populated window must strip stale self-body cells');
    assert(wg.colTracks.some((t) => t.fixedPx === 46 && t.lockedIntrinsic), 'Window must lock Standard rail child to 46px');
    assert(wg.colTracks.some((t) => t.fixedPx === null && t.weight > 0), 'Window must keep Core child flexible');

    // Closing Core panel beside locked Standard rail must NOT stretch Standard rail into flex space
    const afterCoreRemoved = removePanelFromSeamGrid(wg, 'core-c');
    assertValidTiling(afterCoreRemoved, 'remove core beside intrinsic rail');

    // Perpendicular collapse fallback: bottom-docked panel in single-col multi-row grid folds horizontally even if vertical preferred
    let vertGrid = createDefaultSeamGrid('app-frame', { hasSubheaderRow: false });
    const insBot = insertPanelIntoSeamGrid(
      vertGrid,
      'bot-bar',
      { axis: 'horizontal', lineIdx: 1, side: 'bottom', startIdx: 0, endIdx: 1 },
      { panelDescriptor: { id: 'bot-bar', title: 'Bot', type: 't', variant: 'core', zone: 'bottom' } },
    );
    assert(insBot !== null, 'bottom insert succeeds');
    const foldedAlt = collapseSeamCell(insBot, 'bot-bar', 'vertical', 16);
    assert(foldedAlt.rowTracks.some((t) => t.collapsed && t.fixedPx === 16), 'collapseSeamCell must fall back to foldable axis when sole col track cannot fold');

    const stripped = stripSelfBodyIfPopulated(wg);
    assert(!stripped.cells.some((c) => c.kind === 'self-body'), 'stripSelfBodyIfPopulated must eliminate self-body');
  });

  it('window Standard-first -> Core-top unlocks shared track; Core-side restores Standard 46px with weight >= 1', () => {
    const winPanel: Panel = { id: 'win-mix', title: 'Mixed Window', type: 'window', zone: 'floating', variant: 'window' };
    const toolsPanel: Panel = {
      id: 'tools-mix',
      title: 'Tools',
      type: 'toolbar',
      zone: 'center',
      parentId: 'win-mix',
      variant: 'standard',
      state: { sizing: { dockedSizing: 'intrinsic', minWidth: 46, discreteWidths: [46, 80] } },
    };
    const corePanel: Panel = {
      id: 'core-mix',
      title: 'Scene',
      type: 'layers',
      zone: 'floating',
      variant: 'core',
    };

    const engine = new WorkspaceEngine([winPanel, toolsPanel, corePanel]);
    const initialWinGrid = engine.getSeamGrid('win-mix')!;
    assert(initialWinGrid.colTracks[0].fixedPx === 46, 'Solo Standard inside window starts locked to 46px');

    const topZones = computeSeamZonesForRoot(
      winPanel,
      winPanel.id,
      600,
      engine.getAllSeamGrids(),
      new Map([[winPanel.id, { gridRect: { x: 0, y: 0, width: 400, height: 400 }, colPos: [0, 46], rowPos: [0, 400] }]]),
      new Map([winPanel, toolsPanel, corePanel].map((p) => [p.id, p])),
      [winPanel, toolsPanel, corePanel],
      { draggedPanel: corePanel }
    );
    const topEdge = topZones.find((z) => z.hostPanelId === 'win-mix' && z.side === 'top')!;
    assert(Boolean(topEdge), 'Expected top zone on Mixed Window');

    const afterTop = engine.dockPanelIntoSeamZone(corePanel, topEdge)!;
    const gridAfterTop = afterTop.seamGrids['win-mix'];
    assertValidTiling(gridAfterTop, 'window-std-first-core-top');
    assert(gridAfterTop.colTracks[0].fixedPx === null, 'Core docked above Standard must unlock shared col to flex (never clamped to 46px)');
    assert(gridAfterTop.colTracks[0].weight >= 1, 'Unlocked shared col must have full weight >= 1');

    // Now simulate moving Core from top to side (re-dock right of Standard)
    const floated = engine.floatPanel('core-mix', { x: 500, y: 100, width: 300, height: 300, zIndex: 620 })!;
    assert(floated.seamGrids['win-mix'].colTracks[0].fixedPx === 46, 'Removing Core restores solo Standard to 46px');

    const rightZones = computeSeamZonesForRoot(
      winPanel,
      winPanel.id,
      600,
      floated.seamGrids,
      new Map([[winPanel.id, { gridRect: { x: 0, y: 0, width: 400, height: 400 }, colPos: [0, 46], rowPos: [0, 400] }]]),
      new Map(floated.panels.map((p) => [p.id, p])),
      floated.panels,
      { draggedPanel: floated.panels.find((p) => p.id === 'core-mix')! }
    );
    const rightEdge = rightZones.find((z) => z.hostPanelId === 'win-mix' && z.side === 'right')!;
    const afterSide = engine.dockPanelIntoSeamZone(floated.panels.find((p) => p.id === 'core-mix')!, rightEdge)!;
    const gridAfterSide = afterSide.seamGrids['win-mix'];
    assertValidTiling(gridAfterSide, 'window-std-first-core-side');
    assert(gridAfterSide.colTracks[0].fixedPx === 46, 'Side-by-side Standard must hold exact 46px');
    assert(gridAfterSide.colTracks[1].fixedPx === null && gridAfterSide.colTracks[1].weight >= 1, 'Side Core must receive weight >= 1 (no void)');
  });

  it('Topology-aware Deep Collapse protects split-column siblings and preserves AppShell 32px subheader on 1P top dock/undock', () => {
    const root: Panel = { id: 'app-root', title: 'AWE', type: 'app-frame', zone: 'center' };
    const explorer: Panel = { id: 'exp', parentId: 'app-root', title: 'Explorer', type: 'explorer', zone: 'left', variant: 'core' };
    const canvas: Panel = { id: 'vp', parentId: 'app-root', title: 'Canvas', type: 'viewport', zone: 'center', variant: 'core' };
    const propTop: Panel = { id: 'prop-top', parentId: 'app-root', title: 'Layers', type: 'layers', zone: 'right', variant: 'core' };
    const propBot: Panel = { id: 'prop-bot', parentId: 'app-root', title: 'Inspector', type: 'properties', zone: 'right', variant: 'core' };

    let appGrid = hydrateSeamGridFromPanels('app-frame', [explorer, canvas, propTop], {
      hasSubheaderRow: true,
      hideOriginalContent: true,
    });
    // Dock propBot below propTop at 1P bottom of col 2
    appGrid = insertPanelIntoSeamGrid(
      appGrid,
      'prop-bot',
      { axis: 'horizontal', lineIdx: 2, side: 'bottom', startIdx: 2, endIdx: 3 },
      { panelDescriptor: propBot, hostPanelDescriptor: root }
    )!;
    assertValidTiling(appGrid, 'split-right-col');

    assert(CollapseManager.resolveCollapseAxis(canvas) === 'horizontal', 'Floating/unconstrained center canvas should default to horizontal collapse');
    assert(
      CollapseManager.resolveCollapseAxis(propBot, appGrid) === 'horizontal',
      'Split right column panel sharing col[2] must resolve horizontal collapse axis'
    );

    // Even if caller requests vertical, collapseSeamCell must fall back to row track so prop-top is not crushed
    const collapsedBot = collapseSeamCell(appGrid, 'prop-bot', 'vertical', 16);
    assert(collapsedBot.colTracks[2].collapsed !== true, 'Shared col[2] must NOT fold when sibling shares it');
    assert(collapsedBot.rowTracks[2].collapsed === true && collapsedBot.rowTracks[2].fixedPx === 16, 'Row[2] must fold to 16px rail');

    // Removing 1P top panel keeps Row 0 subheader strictly r0:0..1 at 32px
    const topDoc = insertPanelIntoSeamGrid(
      appGrid,
      'tmp-top',
      { axis: 'horizontal', lineIdx: 1, side: 'top', startIdx: 2, endIdx: 3 },
      { panelDescriptor: { id: 'tmp-top', title: 'Tmp', type: 'layers', zone: 'top', variant: 'core' }, hostPanelDescriptor: root }
    )!;
    const afterRemoveTop = removePanelFromSeamGrid(topDoc, 'tmp-top');
    assertValidTiling(afterRemoveTop, 'remove-1p-top');
    const subCell = afterRemoveTop.cells.find((c) => c.kind === 'subheader')!;
    assert(subCell.r0 === 0 && subCell.r1 === 1, 'Subheader must remain strictly in Row 0..1');
    assert(afterRemoveTop.rowTracks[0].fixedPx === 32, 'Subheader Row 0 must stay fixed at 32px');
  });

  it('Ban inward Core-in-Core docking by default while allowing Standard/Window into Core and protecting app-frame', () => {
    const appFrameByType: Panel = { id: 'app-root', title: 'App', type: 'app-frame', zone: 'center' };
    const appFrameByVariant: Panel = { id: 'app-v', title: 'AppV', type: 'custom-shell', variant: 'app-frame', zone: 'center' };
    const optedInFrame: Panel = { id: 'app-opt', title: 'AppOpt', type: 'app-frame', zone: 'center', state: { allowAppFrameActions: true } };
    assert(isProtectedAppFramePanel(appFrameByType), 'app-frame by type must be protected');
    assert(isProtectedAppFramePanel(appFrameByVariant), 'app-frame by variant must be protected');
    assert(!isProtectedAppFramePanel(optedInFrame), 'Opt-in allowAppFrameActions unlocks app-frame');

    const coreA: Panel = { id: 'core-a', title: 'CoreA', type: 'viewport', zone: 'center', parentId: 'app-root', variant: 'core' };
    const coreB: Panel = { id: 'core-b', title: 'CoreB', type: 'layers', zone: 'floating', variant: 'core' };
    const stdPanel: Panel = { id: 'std-flex', title: 'FlexStd', type: 'cyber', zone: 'floating', variant: 'standard' };
    const engine = new WorkspaceEngine([appFrameByType, coreA, coreB, stdPanel]);

    const coords = new Map([
      ['app-root', { gridRect: { x: 0, y: 0, width: 1000, height: 700 }, colPos: [0, 1000], rowPos: [0, 32, 700] }],
      ['core-a', { gridRect: { x: 0, y: 32, width: 1000, height: 668 }, colPos: [0, 1000], rowPos: [32, 64, 700] }],
    ]);
    const pMap = new Map([appFrameByType, coreA, coreB, stdPanel].map((p) => [p.id, p]));

    const zonesForCore = computeSeamZonesForRoot(appFrameByType, 'app-root', 0, engine.getAllSeamGrids(), coords, pMap, [appFrameByType, coreA, coreB, stdPanel], { draggedPanel: coreB });
    assert(!zonesForCore.some((z) => z.hostPanelId === 'core-a'), 'allowCoreInCore=false must omit inward zones on Core host when dragging Core');

    const zonesForStd = computeSeamZonesForRoot(appFrameByType, 'app-root', 0, engine.getAllSeamGrids(), coords, pMap, [appFrameByType, coreA, coreB, stdPanel], { draggedPanel: stdPanel });
    assert(zonesForStd.some((z) => z.hostPanelId === 'core-a'), 'Standard panels must still receive inward drop zones inside Core');

    const stdRightInCore = zonesForStd.find((z) => z.hostPanelId === 'core-a' && z.side === 'right')!;
    const afterStdInCore = engine.dockPanelIntoSeamZone(stdPanel, stdRightInCore)!;
    const coreGrid = afterStdInCore.seamGrids['core-a'];
    assertValidTiling(coreGrid, 'std-docked-in-core');
    assert(coreGrid.colTracks[1].weight >= 0.44 && (coreGrid.colTracks[1].minPx ?? 0) >= 140, 'Flexible Standard panel docked into Core gets comfortable >=44% weight and >=140px minPx');
  });

  it('Disjoint Seam Crossing keeps independent column splits decoupled during resize and preserves intrinsic row strips', () => {
    const root: Panel = { id: 'app-root', title: 'AWE', type: 'app-frame', zone: 'center' };
    const explorer: Panel = { id: 'exp', parentId: 'app-root', title: 'Explorer', type: 'explorer', zone: 'left', variant: 'core' };
    const canvas: Panel = { id: 'vp', parentId: 'app-root', title: 'Canvas', type: 'viewport', zone: 'center', variant: 'core' };
    const prop: Panel = { id: 'prop', parentId: 'app-root', title: 'Prop', type: 'properties', zone: 'right', variant: 'core' };
    const cyber: Panel = { id: 'cyber', parentId: 'app-root', title: 'Cyber', type: 'cyber', zone: 'bottom', variant: 'standard' };
    const bottomCanvas: Panel = { id: 'bot-vp', parentId: 'app-root', title: 'BotVP', type: 'layers', zone: 'bottom', variant: 'core' };
    const statusStrip: Panel = {
      id: 'status',
      parentId: 'app-root',
      title: 'Status',
      type: 'engine-status',
      zone: 'bottom',
      variant: 'standard',
      state: { orientation: 'row', sizing: { dockedSizing: 'intrinsic', minHeight: 32, discreteHeights: [32] } },
    };

    let grid = hydrateSeamGridFromPanels('app-frame', [explorer, canvas, prop], {
      hasSubheaderRow: true,
      hideOriginalContent: true,
    });
    // Dock cyber at 1P bottom of Property Inspector (col 2)
    grid = insertPanelIntoSeamGrid(
      grid,
      'cyber',
      { axis: 'horizontal', lineIdx: 2, side: 'bottom', startIdx: 2, endIdx: 3 },
      { panelDescriptor: cyber, hostPanelDescriptor: root }
    )!;
    // Dock Engine Status (fixed 32px) at 1P bottom of Canvas (col 1) -> Explorer straddling Row 3 must NOT unlock 32px
    const gridWithStatus = insertPanelIntoSeamGrid(
      grid,
      'status',
      { axis: 'horizontal', lineIdx: 3, side: 'bottom', startIdx: 1, endIdx: 2 },
      { panelDescriptor: statusStrip, hostPanelDescriptor: root }
    )!;
    const syncedStatus = syncSharedIntrinsicTracks(
      gridWithStatus,
      new Map([explorer, canvas, prop, cyber, statusStrip].map((p) => [p.id, p]))
    );
    assert(syncedStatus.rowTracks[3].fixedPx === 32, 'Straddling Explorer Core panel must NOT unlock 32px Engine Status row');

    // Now test two flexible bottom panes (cyber in col 2, bot-vp in col 1) crossing seams in both directions
    let flexGrid = insertPanelIntoSeamGrid(
      grid,
      'bot-vp',
      { axis: 'horizontal', lineIdx: 3, side: 'bottom', startIdx: 1, endIdx: 2 },
      { panelDescriptor: bottomCanvas, hostPanelDescriptor: root }
    )!;
    assertValidTiling(flexGrid, 'disjoint-bottom-panes');

    const measureCellH = (g: typeof flexGrid, pid: string) => {
      const c = computeSeamTrackCoords(g, { x: 0, y: 0, width: 1000, height: 832 });
      const cell = g.cells.find((x) => x.panelId === pid)!;
      return c.rowPos[cell.r1] - c.rowPos[cell.r0];
    };

    const propH0 = measureCellH(flexGrid, 'prop');
    const cyberH0 = measureCellH(flexGrid, 'cyber');
    const botH0 = measureCellH(flexGrid, 'bot-vp');

    // Drag bot-vp's top seam (r=3) UP by 300px — right past cyber's top seam (r=2)!
    const afterUp = resizeSeamTrackWithCascade(flexGrid, 'row', 3, -300, 832, 80);
    assertValidTiling(afterUp, 'after-disjoint-cross-up');
    const propH1 = measureCellH(afterUp, 'prop');
    const cyberH1 = measureCellH(afterUp, 'cyber');
    const botH1 = measureCellH(afterUp, 'bot-vp');

    assert(Math.abs(propH1 - propH0) < 0.5, `Resizing col 1 must NOT affect col 2 Prop height (${propH0} -> ${propH1})`);
    assert(Math.abs(cyberH1 - cyberH0) < 0.5, `Resizing col 1 must NOT affect col 2 Cyber height (${cyberH0} -> ${cyberH1})`);
    assert(botH1 > botH0 + 250, `bot-vp in col 1 should grow past cyber seam (${botH0} -> ${botH1})`);
  });

  it('InterleavedHistoryCoordinator enforces Layout->Doc 15s warn, redo stream-through, and Doc->Layout gate', () => {
    let fakeNow = 1_000;
    const makePair = (initialDoc: number, initialLayout: number) => {
      let docUndo = initialDoc;
      let docRedo = 0;
      let layUndo = initialLayout;
      let layRedo = 0;
      const coord = new InterleavedHistoryCoordinator({
        now: () => fakeNow,
        sessionTimeoutMs: 15_000,
        documentAdapter: {
          canUndo: () => docUndo > 0,
          canRedo: () => docRedo > 0,
          undo: () => { docUndo--; docRedo++; },
          redo: () => { docRedo--; docUndo++; },
        },
        layoutAdapter: {
          canUndo: () => layUndo > 0,
          canRedo: () => layRedo > 0,
          undo: () => { layUndo--; layRedo++; },
          redo: () => { layRedo--; layUndo++; },
        },
      });
      return {
        coord,
        getCounts: () => ({ docUndo, docRedo, layUndo, layRedo }),
        pushDoc: (n: number) => { for (let i = 0; i < n; i++) { docUndo++; docRedo = 0; coord.recordDocumentChange(); } },
        pushLay: (n: number) => { for (let i = 0; i < n; i++) { layUndo++; layRedo = 0; coord.recordLayoutChange(); } },
      };
    };

    // Scenario 1: [5 doc, 1 layout]
    const s1 = makePair(0, 0);
    s1.pushDoc(5);
    s1.pushLay(1);
    assert(s1.coord.requestUndo().performed === 'layout', 'Ex1 1st undo reverts layout without warning');
    const warn1 = s1.coord.requestUndo();
    assert(warn1.performed === 'none' && warn1.prompted === 'layout-to-document-hint', 'Ex1 2nd undo warns before crossing into document');
    assert(s1.getCounts().docUndo === 5, 'Document stack untouched on warning press');
    assert(s1.coord.requestUndo().performed === 'document', 'Ex1 3rd undo within 15s proceeds into document');
    assert(s1.coord.requestRedo().performed === 'document', 'Redo streams straight through document without warning');
    assert(s1.coord.requestRedo().performed === 'layout', 'Redo streams straight through layout without warning');

    // Scenario 2: [15 layout, 30 doc, 15 layout, 7 doc] -> Branch A (Ctrl+Z skips layout)
    const s2a = makePair(0, 0);
    s2a.pushLay(15); s2a.pushDoc(30); s2a.pushLay(15); s2a.pushDoc(7);
    for (let i = 0; i < 7; i++) assert(s2a.coord.requestUndo().performed === 'document', 'Undoes 7 recent doc changes');
    const gateA = s2a.coord.requestUndo();
    assert(gateA.performed === 'none' && gateA.prompted === 'document-to-layout-gate', '8th undo triggers Doc->Layout gate');
    assert(s2a.coord.getPrompt()?.layoutRunCount === 15, 'Gate reports 15 layout changes');
    const skipA = s2a.coord.requestUndo();
    assert(skipA.performed === 'document' && skipA.skippedLayoutRun === true, 'Ctrl+Z at gate skips buried layout and continues document undo');
    assert(s2a.getCounts().docUndo === 29 && s2a.getCounts().layUndo === 30, 'Skipped layout run remains untouched while doc #30 undone');

    // Scenario 2 Branch B: ↑/↓ (enterLayout: true) enters layout, then normal Ctrl+Z finishes layout run, then exit hint
    const s2b = makePair(0, 0);
    s2b.pushLay(15); s2b.pushDoc(30); s2b.pushLay(15); s2b.pushDoc(7);
    for (let i = 0; i < 7; i++) s2b.coord.requestUndo();
    assert(s2b.coord.requestUndo().prompted === 'document-to-layout-gate', 'Gate fires on 8th undo');
    assert(s2b.coord.requestUndo({ enterLayout: true }).performed === 'layout', 'Arrow/Click enters layout run');
    for (let i = 0; i < 14; i++) assert(s2b.coord.requestUndo().performed === 'layout', 'Normal Ctrl+Z works for remaining 14 layout undos');
    const exitHint = s2b.coord.requestUndo();
    assert(exitHint.performed === 'none' && exitHint.prompted === 'layout-to-document-hint', 'End of entered layout run shows simple hint for document');
    assert(s2b.coord.requestUndo().performed === 'document', 'Next Ctrl+Z proceeds cleanly into the 30 document changes');

    // Scenario 3: [15 layout, 30 doc, 15 layout, 7 doc, 7 layout]
    const s3 = makePair(0, 0);
    s3.pushLay(15); s3.pushDoc(30); s3.pushLay(15); s3.pushDoc(7); s3.pushLay(7);
    for (let i = 0; i < 7; i++) assert(s3.coord.requestUndo().performed === 'layout', 'Trailing 7 layout undos run without warning');
    assert(s3.coord.requestUndo().prompted === 'layout-to-document-hint', '8th undo warns entering document');
    for (let i = 0; i < 7; i++) assert(s3.coord.requestUndo().performed === 'document', 'Undoes 7 document changes');
    assert(s3.coord.requestUndo().prompted === 'document-to-layout-gate', 'Hitting buried 15 layout run shows Doc->Layout gate');
  });

  it('Package entry points @awe/core, @awe/core/engine, and shared-kit resolve cleanly', () => {
    assert(typeof AweCorePkg.definePanel === 'function', '@awe/core exports definePanel');
    assert(typeof AweCorePkg.InterleavedHistoryCoordinator === 'function', '@awe/core exports InterleavedHistoryCoordinator');
    assert(typeof AweCorePkg.WorkspaceController === 'function', '@awe/core exports WorkspaceController');
    assert(typeof AweCoreEnginePkg.WorkspaceEngine === 'function', '@awe/core/engine exports WorkspaceEngine');
    assert(typeof AweSharedKitPkg.createStandardWorkspace === 'function', 'shared-kit exports createStandardWorkspace');
  });
}

function assertValidTiling(grid: ReturnType<typeof createDefaultSeamGrid>, label: string) {
  const res = validateSeamGridTiling(grid);
  if (!res.valid) {
    throw new Error(`[${label}] Invalid SeamGrid tiling: ${res.error}`);
  }
}

runIfDirect(import.meta.url, runV2ArchitectureSuite);
