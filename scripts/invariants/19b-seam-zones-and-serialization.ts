import { it, suiteHeader, runIfDirect } from './harness';
import {
  CorePanelDescriptor,
  WorkspaceEngine,
  computeSeamTrackCoords,
  computeSeamZonesForRoot,
  deserializeSeamWorkspace,
  getConcentricEdgeLadder,
  hitTestSeamZones,
  insertPanelIntoSeamGrid,
  validateSeamGridTiling,
  validateSeamWorkspaceDocument,
} from '../../src/toolkit/engine';
import { SeamTrackCoords } from '../../src/toolkit/engine/seamZoneEngine';

export function runSeamZonesAndSerializationSuite() {
  suiteHeader('19b', 'SeamGrid 3-Pass Concentric 1P/2P/3P+ Zones, Floating Clusters & Single-JSON Serialization');

  it('Generates concentric 3P, 2P (left & right cross-wall pairs), and 1P zones with zero overlaps on the 3-Col Demo layout', () => {
    const panels: CorePanelDescriptor[] = [
      { id: 'app-shell', type: 'app-frame', title: 'App Shell', zone: 'center', variant: 'app-frame' },
      { id: 'panel-workspace', type: 'canvas', title: 'Workspace', zone: 'right', variant: 'core', parentId: 'app-shell' },
      { id: 'panel-tools', type: 'toolbar', title: 'Tool Palette', zone: 'left', variant: 'standard', parentId: 'app-shell' },
    ];

    const engine = new WorkspaceEngine(panels, { appFrameHasSubheader: true });
    // Build exact 3-Col Demo topology: Tools full-height left (r0..2), Subheader (c1..3, r0..1), Body (c1, r1..2), Workspace (c2, r1..2)
    let shellGrid = engine.getSeamGrid('app-shell')!;
    // Start clean from default app-frame 5-zone grid
    const freshEngine = new WorkspaceEngine([panels[0]], { appFrameHasSubheader: true });
    shellGrid = freshEngine.getSeamGrid('app-shell')!;
    shellGrid = insertPanelIntoSeamGrid(shellGrid, 'panel-workspace', {
      axis: 'vertical',
      lineIdx: 1,
      side: 'right',
      startIdx: 1,
      endIdx: 2,
    })!;
    shellGrid = insertPanelIntoSeamGrid(shellGrid, 'panel-tools', {
      axis: 'vertical',
      lineIdx: 0,
      side: 'left',
      startIdx: 0,
      endIdx: 2,
    })!;

    const gridsMap = {
      'app-shell': shellGrid,
      'panel-workspace': engine.getSeamGrid('panel-workspace')!,
      'panel-tools': engine.getSeamGrid('panel-tools')!,
    };

    const shellCoords = computeSeamTrackCoords(shellGrid, { x: 0, y: 0, width: 1200, height: 800 });
    const coordsMap = new Map<string, SeamTrackCoords>([['app-shell', shellCoords]]);
    const panelsById = new Map(panels.map((p) => [p.id, p]));

    const zones = computeSeamZonesForRoot(
      panels[0],
      'app-shell',
      0,
      gridsMap,
      coordsMap,
      panelsById,
      panels,
      { minHeightThreshold: 64 }
    );

    const bottomShellZones = zones.filter((z) => z.hostPanelId === 'app-shell' && z.side === 'bottom' && z.isBoundary);
    const has3P = bottomShellZones.some((z) => z.spanCount === 3 && z.spanKind === 'full');
    const twoPZones = bottomShellZones.filter((z) => z.spanCount === 2 && z.spanKind === 'multi');
    const onePZones = bottomShellZones.filter((z) => z.spanCount === 1 && z.spanKind === 'single');

    if (!has3P || twoPZones.length !== 2 || onePZones.length !== 3) {
      throw new Error(
        `Expected 3-Col bottom edge to emit 1x3P, 2x2P, and 3x1P zones; got 3P=${has3P}, 2P=${twoPZones.length}, 1P=${onePZones.length}`
      );
    }

    // Verify concentric stacking produces ZERO vertical overlap between 3P, 2P, and 1P rings on the bottom edge
    const first3P = bottomShellZones.find((z) => z.spanCount === 3)!;
    const ladder = getConcentricEdgeLadder(first3P, zones);
    if (ladder.length < 3) {
      throw new Error(`Expected >= 3 concentric rings in bottom edge ladder, got ${ladder.length}`);
    }
    for (let i = 0; i < ladder.length - 1; i++) {
      const outer = ladder[i].rect;
      const inner = ladder[i + 1].rect;
      if (inner.y + inner.height > outer.y) {
        throw new Error(`Concentric bands overlapped on bottom edge: ring ${i} and ring ${i + 1}`);
      }
    }

    // Verify subheader flank is auto-flagged as LOW-H (< 64px)
    const flaggedSubheaderZones = zones.filter((z) => z.flagged && z.trueHeight < 64);
    if (flaggedSubheaderZones.length === 0) {
      throw new Error('Expected subheader vertical flank zones to be auto-flagged LOW-H');
    }

    // Verify hitTest returns exact zone inside band and null in open center space (auto-float!)
    const hit3P = hitTestSeamZones(first3P.rect.x + first3P.rect.width / 2, first3P.rect.y + 2, zones);
    if (!hit3P || hit3P.key !== first3P.key) {
      throw new Error('hitTestSeamZones failed to hit exact 3P bottom band');
    }
    const openSpaceHit = hitTestSeamZones(600, 400, zones);
    if (openSpaceHit !== null) {
      throw new Error(`Expected open center space to return null (auto-float), got: ${openSpaceHit.label}`);
    }
  });

  it('Solves Panel A + Panel B -> Move Panel A to Panel C cleanly for BOTH floating clusters and docked AppFrame peers', () => {
    // Case 1: Floating Panel A + Dock Panel B to A's side -> Move Panel A away -> Panel B auto-dissolves to standalone floating!
    const floatingPanels: CorePanelDescriptor[] = [
      { id: 'app-root', type: 'app-frame', title: 'App', zone: 'center', variant: 'app-frame' },
      { id: 'panel-a', type: 'notes', title: 'Panel A', zone: 'floating', variant: 'standard', floatingPos: { x: 100, y: 100, width: 300, height: 240, zIndex: 601 } },
      { id: 'panel-b', type: 'console', title: 'Panel B', zone: 'floating', variant: 'standard', floatingPos: { x: 420, y: 100, width: 280, height: 240, zIndex: 602 } },
      { id: 'panel-c', type: 'stage', title: 'Panel C', zone: 'center', variant: 'core', parentId: 'app-root' },
    ];
    const engine = new WorkspaceEngine(floatingPanels, { appFrameHasSubheader: false });

    const gridA = engine.getSeamGrid('panel-a')!;
    const coordsA = computeSeamTrackCoords(gridA, { x: 100, y: 100, width: 300, height: 240 });
    const zonesA = computeSeamZonesForRoot(
      floatingPanels[1],
      'panel-a',
      601,
      engine.getAllSeamGrids(),
      new Map([['panel-a', coordsA]]),
      new Map(floatingPanels.map((p) => [p.id, p])),
      floatingPanels
    );
    const rightOfA = zonesA.find((z) => z.hostPanelId === 'panel-a' && z.side === 'right' && z.isBoundary)!;
    if (!rightOfA) throw new Error('Expected right boundary zone on floating Panel A');

    // Dock Panel B to right of floating Panel A -> wraps { A, B } in transient Floating SeamCluster
    const dockedAB = engine.dockPanelIntoSeamZone(floatingPanels[2], rightOfA);
    if (!dockedAB) throw new Error('Expected Panel B to dock beside floating Panel A');
    const cluster = dockedAB.panels.find((p) => p.state?.isSeamCluster);
    if (!cluster) throw new Error('Expected transient Floating SeamCluster wrapping Panel A + Panel B');

    // Now drag Panel A (the "original" panel) away and dock onto Panel C inside AppFrame!
    const shellGrid = engine.getSeamGrid('app-root')!;
    const coordsShell = computeSeamTrackCoords(shellGrid, { x: 0, y: 0, width: 1200, height: 800 });
    const shellZones = computeSeamZonesForRoot(
      dockedAB.panels.find((p) => p.id === 'app-root')!,
      'app-root',
      0,
      engine.getAllSeamGrids(),
      new Map([['app-root', coordsShell]]),
      new Map(dockedAB.panels.map((p) => [p.id, p])),
      dockedAB.panels
    );
    const leftOfC = shellZones.find((z) => z.hostPanelId === 'app-root' && z.side === 'left')!;
    const movedA = engine.dockPanelIntoSeamZone(
      dockedAB.panels.find((p) => p.id === 'panel-a')!,
      leftOfC
    );
    if (!movedA) throw new Error('Expected Panel A to move and dock onto AppFrame beside Panel C');

    // Verify cluster auto-dissolved and Panel B is now standalone floating!
    if (movedA.panels.some((p) => p.state?.isSeamCluster)) {
      throw new Error('Floating SeamCluster must auto-dissolve when only 1 panel (Panel B) remains');
    }
    const panelB = movedA.panels.find((p) => p.id === 'panel-b');
    if (!panelB || panelB.zone !== 'floating' || panelB.parentId !== undefined) {
      throw new Error('Panel B must automatically resolve to standalone floating after Panel A leaves');
    }

    // Case 2: Extract Panel A from AppFrame -> Panel C remains docked cleanly in AppFrame with valid tiling!
    const floatedA = engine.floatPanel('panel-a', { x: 200, y: 200, width: 300, height: 240, zIndex: 610 });
    if (!floatedA) throw new Error('Expected floatPanel to succeed for Panel A');
    const checkShell = validateSeamGridTiling(floatedA.seamGrids['app-root']);
    if (!checkShell.valid) throw new Error(`AppFrame tiling broke after extracting A: ${checkShell.error}`);
    const panelC = floatedA.panels.find((p) => p.id === 'panel-c');
    if (!panelC || panelC.parentId !== 'app-root') {
      throw new Error('Panel C must stay docked in AppFrame when peer Panel A is extracted');
    }
  });

  it('Serializes and restores complete workspace state as Single-JSON SeamWorkspaceDocument v2 and rejects corrupted tilings', () => {
    const panels: CorePanelDescriptor[] = [
      { id: 'app-root', type: 'app-frame', title: 'App', zone: 'center', variant: 'app-frame' },
      { id: 'left-p', type: 'explorer', title: 'Explorer', zone: 'left', variant: 'core', parentId: 'app-root' },
      { id: 'stage-p', type: 'canvas', title: 'Stage', zone: 'center', variant: 'core', parentId: 'app-root' },
      { id: 'float-p', type: 'notes', title: 'Notes', zone: 'floating', variant: 'standard', floatingPos: { x: 90, y: 120, width: 310, height: 220, zIndex: 605 } },
    ];
    const engine = new WorkspaceEngine(panels, { appFrameHasSubheader: true });
    // Resize track so custom weights are preserved across JSON round-trip
    engine.resizeSeamTrack('app-root', 'col', 1, 140, 1000, 80);
    const beforeWeights = engine.getSeamGrid('app-root')!.colTracks.map((t) => t.weight);

    const doc = engine.serializeDocument('custom-layout', 'dark');
    const check = validateSeamWorkspaceDocument(doc);
    if (!check.valid) throw new Error(`Serialized document failed validation: ${check.error}`);

    const rawJson = JSON.stringify(doc);
    const restoredEngine = new WorkspaceEngine();
    const restored = restoredEngine.restoreFromDocument(rawJson);
    if (!restored) throw new Error('Failed to restore valid SeamWorkspaceDocument v2');

    const afterWeights = restoredEngine.getSeamGrid('app-root')!.colTracks.map((t) => t.weight);
    if (Math.abs(beforeWeights[0] - afterWeights[0]) > 1e-6) {
      throw new Error('Track weights did not survive Single-JSON round-trip');
    }

    // Corrupted/overlapping grid must be rejected
    const corrupted = deserializeSeamWorkspace({
      version: 2,
      activeLayoutId: 'bad',
      panels: [],
      seamGrids: {
        broken: {
          colTracks: [{ id: 'c0', weight: 1, fixedPx: null }],
          rowTracks: [{ id: 'r0', weight: 1, fixedPx: null }],
          cells: [
            { id: 'a', kind: 'self-body', c0: 0, c1: 1, r0: 0, r1: 1 },
            { id: 'b', kind: 'self-body', c0: 0, c1: 1, r0: 0, r1: 1 },
          ],
        },
      },
    });
    if (corrupted !== null) {
      throw new Error('deserializeSeamWorkspace must reject overlapping/corrupted SeamGrid documents');
    }
  });

  it('Eliminates false LOW-H flags on empty AppFrame and supports duplicate-free docked-to-docked redocking', () => {
    const panels: CorePanelDescriptor[] = [
      { id: 'app-root', type: 'app-frame', title: 'App', zone: 'center', variant: 'app-frame' },
      { id: 'explorer', type: 'explorer', title: 'Explorer', zone: 'left', variant: 'standard', parentId: 'app-root' },
      { id: 'stage', type: 'canvas', title: 'Stage', zone: 'center', variant: 'core', parentId: 'app-root' },
      { id: 'properties', type: 'properties', title: 'Properties', zone: 'right', variant: 'standard', parentId: 'app-root' },
    ];
    const engine = new WorkspaceEngine(panels, { appFrameHasSubheader: true });

    // 1. Strip ALL panels out of AppFrame
    engine.floatPanel('explorer', { x: 40, y: 80, width: 280, height: 220, zIndex: 601 });
    engine.floatPanel('stage', { x: 80, y: 120, width: 280, height: 220, zIndex: 602 });
    engine.floatPanel('properties', { x: 120, y: 160, width: 280, height: 220, zIndex: 603 });

    const emptyShellGrid = engine.getSeamGrid('app-root')!;
    const emptyCheck = validateSeamGridTiling(emptyShellGrid);
    if (!emptyCheck.valid) {
      throw new Error(`Stripped empty AppFrame invalid tiling: ${emptyCheck.error}`);
    }

    const coords933 = computeSeamTrackCoords(emptyShellGrid, { x: 0, y: 0, width: 1200, height: 933 });
    const snap = engine.getSnapshot();
    const emptyZones = computeSeamZonesForRoot(
      snap.panels.find((p) => p.id === 'app-root')!,
      'app-root',
      0,
      snap.seamGrids,
      new Map([['app-root', coords933]]),
      new Map(snap.panels.map((p) => [p.id, p])),
      snap.panels,
      { minHeightThreshold: 64 }
    );

    // Zero false LOW-H flags on tall 901px body cells
    const falseFlag = emptyZones.find((z) => z.flagged && z.trueHeight >= 64);
    if (falseFlag) {
      throw new Error(`False LOW-H zone detected on tall cell (${falseFlag.trueHeight}px): ${falseFlag.flagReason}`);
    }

    // Must expose top-above-subheader, top-below-subheader, bottom, left, right zones!
    const validZones = emptyZones.filter((z) => !z.flagged);
    const hasLeft = validZones.some((z) => z.side === 'left' && z.spanCount === 1);
    const hasRight = validZones.some((z) => z.side === 'right' && z.spanCount === 1);
    const hasBottom = validZones.some((z) => z.side === 'bottom');
    const topZones = validZones.filter((z) => z.side === 'top');
    if (!hasLeft || !hasRight || !hasBottom || topZones.length < 2) {
      throw new Error(
        `Empty AppFrame must expose top-above, top-below, left, right, bottom zones; got top=${topZones.length}, L=${hasLeft}, R=${hasRight}, B=${hasBottom}`
      );
    }

    // Redocking explorer into empty AppFrame left body replaces placeholder self-body cleanly
    const leftBodyZone = validZones.find((z) => z.side === 'left' && z.spanCount === 1)!;
    const redockedFirst = engine.dockPanelIntoSeamZone(
      snap.panels.find((p) => p.id === 'explorer')!,
      leftBodyZone
    );
    if (!redockedFirst || redockedFirst.seamGrids['app-root'].cells.some((c) => c.kind === 'self-body')) {
      throw new Error('Docking first panel into empty AppFrame body must replace placeholder self-body cleanly');
    }

    // 2. Duplicate protection & docked-to-docked redocking
    engine.reset(panels);
    const fullSnap = engine.getSnapshot();
    const rootGrid = fullSnap.seamGrids['app-root'];
    const rootCoords = computeSeamTrackCoords(rootGrid, { x: 0, y: 0, width: 1200, height: 800 });
    const fullZones = computeSeamZonesForRoot(
      fullSnap.panels.find((p) => p.id === 'app-root')!,
      'app-root',
      0,
      fullSnap.seamGrids,
      new Map([['app-root', rootCoords]]),
      new Map(fullSnap.panels.map((p) => [p.id, p])),
      fullSnap.panels
    );
    // Pick right boundary of properties (whose lineIdx=3 shrinks to 2 after explorer removal!)
    const rightOfProps = fullZones.find((z) => z.side === 'right' && z.isBoundary && z.spanCount === 1 && z.cellNames.includes('Properties'))!;
    if (!rightOfProps) throw new Error('Expected right boundary zone touching Properties');

    const explorerPanel = fullSnap.panels.find((p) => p.id === 'explorer')!;
    const movedRight = engine.dockPanelIntoSeamZone(explorerPanel, rightOfProps);
    if (!movedRight) {
      throw new Error('Docked-to-docked redocking (explorer -> right of properties) must succeed');
    }

    // Repeating same dock call must not create duplicate cells anywhere
    const afterRedock = engine.dockPanelIntoSeamZone(
      movedRight.panels.find((p) => p.id === 'explorer')!,
      rightOfProps
    );
    if (!afterRedock) throw new Error('Repeated dockPanelIntoSeamZone should idempotently keep tiling valid');
    const expCells = afterRedock.seamGrids['app-root'].cells.filter((c) => c.panelId === 'explorer');
    if (expCells.length !== 1) {
      throw new Error(`Expected exactly 1 cell for explorer after dock, got ${expCells.length}`);
    }
    const checkAfter = validateSeamGridTiling(afterRedock.seamGrids['app-root']);
    if (!checkAfter.valid) {
      throw new Error(`Invalid tiling after docked-to-docked redock: ${checkAfter.error}`);
    }
  });
}

runIfDirect(import.meta.url, runSeamZonesAndSerializationSuite);
