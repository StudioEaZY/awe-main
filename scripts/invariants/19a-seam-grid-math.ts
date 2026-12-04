import { it, suiteHeader, runIfDirect } from './harness';
import { SeamGrid } from '../../src/toolkit/engine/types';
import {
  createDefaultSeamGrid,
  hydrateSeamGridFromPanels,
  insertPanelIntoSeamGrid,
  removePanelFromSeamGrid,
  resizeSeamTrackWithCascade,
  setSeamGridSubheaderVisibility,
  validateSeamGridTiling,
} from '../../src/toolkit/engine/seamGrid';

function assertValidTiling(grid: SeamGrid, label: string) {
  const res = validateSeamGridTiling(grid);
  if (!res.valid) {
    throw new Error(`[${label}] Invalid SeamGrid tiling: ${res.error}`);
  }
}

export function runSeamGridMathSuite() {
  suiteHeader('19a', 'SeamGrid 2D Track-Grid Math, Pinwheel Collapse & Divider Pushing');

  it('Enforces role-aware 5-zone (core/app-frame) vs 4-zone (standard/window) default grids & live OS subheader toggle', () => {
    const coreGrid = createDefaultSeamGrid('core');
    assertValidTiling(coreGrid, 'core default');
    if (coreGrid.rowTracks.length !== 2 || !coreGrid.cells.some((c) => c.kind === 'subheader')) {
      throw new Error('Core panel must start with Row-0 fixed subheader + self-body (5-zone model)');
    }

    const stdGrid = createDefaultSeamGrid('standard');
    assertValidTiling(stdGrid, 'standard default');
    if (stdGrid.rowTracks.length !== 1 || stdGrid.cells.some((c) => c.kind === 'subheader')) {
      throw new Error('Standard panel must start as 1x1 self-body with NO under-subheader row (4-zone model)');
    }

    const winGrid = createDefaultSeamGrid('window');
    assertValidTiling(winGrid, 'window default');
    if (winGrid.rowTracks.length !== 1 || winGrid.cells.some((c) => c.kind === 'subheader')) {
      throw new Error('Window panel must start as 1x1 self-body with NO under-subheader row (4-zone model)');
    }

    // AppFrame OS adaptivity: Windows (in-window menubar = 5 zones) -> macOS (global menubar = 4 zones) -> back
    let shellGrid = createDefaultSeamGrid('app-frame', { hasSubheaderRow: true });
    assertValidTiling(shellGrid, 'app-frame windows');
    shellGrid = setSeamGridSubheaderVisibility(shellGrid, false);
    assertValidTiling(shellGrid, 'app-frame macos');
    if (shellGrid.cells.some((c) => c.kind === 'subheader') || shellGrid.rowTracks.length !== 1) {
      throw new Error('Hiding app-frame subheader (macOS/hidden) must collapse the Row-0 fixed track cleanly');
    }
    shellGrid = setSeamGridSubheaderVisibility(shellGrid, true);
    assertValidTiling(shellGrid, 'app-frame restored windows');
    if (!shellGrid.cells.some((c) => c.kind === 'subheader') || shellGrid.rowTracks[0].fixedPx !== 32) {
      throw new Error('Restoring app-frame subheader must reinstate the 32px fixed Row-0 track');
    }
  });

  it('Performs symmetric 2D insertion across full edges, partial cross-wall spans, and fixed subheader rows without crushing 32px subheader', () => {
    let grid = createDefaultSeamGrid('app-frame', { hasSubheaderRow: true });

    // 1. Dock Workspace to right of self-body only (cut-off height: r1..2)
    grid = insertPanelIntoSeamGrid(grid, 'workspace', {
      axis: 'vertical',
      lineIdx: 1,
      side: 'right',
      startIdx: 1,
      endIdx: 2,
    })!;
    assertValidTiling(grid, 'after workspace right');

    // 2. Dock Tool Palette full-height on left (r0..2, beside BOTH subheader and body!)
    grid = insertPanelIntoSeamGrid(grid, 'tools', {
      axis: 'vertical',
      lineIdx: 0,
      side: 'left',
      startIdx: 0,
      endIdx: 2,
    })!;
    assertValidTiling(grid, 'after full-height tools left');

    // 3. Dock Console across 2P (Tools + Body, c0..2) on bottom edge — crossing the vertical wall!
    grid = insertPanelIntoSeamGrid(grid, 'console', {
      axis: 'horizontal',
      lineIdx: 2,
      side: 'bottom',
      startIdx: 0,
      endIdx: 2,
    })!;
    assertValidTiling(grid, 'after 2P cross-wall console bottom');

    // Verify subheader row stayed fixed at 32px
    const subCell = grid.cells.find((c) => c.kind === 'subheader');
    if (!subCell || grid.rowTracks[subCell.r0].fixedPx !== 32) {
      throw new Error('Fixed 32px subheader row must never be crushed by cross-wall insertions');
    }

    // 4. Dock Banner ABOVE the fixed subheader (Case B2: inserts fresh flex row above r0)
    grid = insertPanelIntoSeamGrid(grid, 'banner', {
      axis: 'horizontal',
      lineIdx: 0,
      side: 'top',
      startIdx: 0,
      endIdx: grid.colTracks.length,
    })!;
    assertValidTiling(grid, 'after banner above fixed subheader');

    // Verify resizing seam r=1 (between flex banner row 0 and fixed 32px subheader row 1)
    // cascades smoothly into flex body rows below while keeping the fixed 32px subheader intact
    const preResizeBannerW = grid.rowTracks[0].weight;
    const resizedAboveSub = resizeSeamTrackWithCascade(grid, 'row', 1, 60, 800, 80);
    if (resizedAboveSub.rowTracks[0].weight <= preResizeBannerW) {
      throw new Error('Expected banner docked above fixed 32px subheader to resize smoothly via cascade');
    }
    if (resizedAboveSub.rowTracks[1].fixedPx !== 32) {
      throw new Error('Fixed 32px subheader must remain locked at 32px during resize cascade');
    }

    // Remove banner -> Track-Band Collapse must cleanly remove the added row without duplicating self-body
    grid = removePanelFromSeamGrid(grid, 'banner');
    assertValidTiling(grid, 'after removing banner via track-band collapse');
    const selfBodyCount = grid.cells.filter((c) => c.kind === 'self-body').length;
    if (selfBodyCount !== 1) {
      throw new Error(`Expected exactly 1 self-body after track-band collapse, got ${selfBodyCount}`);
    }
  });

  it('Closes true 5-cell non-guillotine pinwheel holes cleanly while preserving 100% rectangular tiling', () => {
    // Construct a classic 3x3 pinwheel:
    // Top:    c[0..2), r[0..1)
    // Right:  c[2..3), r[0..2)
    // Bottom: c[1..3), r[2..3)
    // Left:   c[0..1), r[1..3)
    // Center: c[1..2), r[1..2)  <-- enclosed by overhangs on all 4 sides!
    const pinwheel: SeamGrid = {
      colTracks: [
        { id: 'c0', weight: 1, fixedPx: null },
        { id: 'c1', weight: 1, fixedPx: null },
        { id: 'c2', weight: 1, fixedPx: null },
      ],
      rowTracks: [
        { id: 'r0', weight: 1, fixedPx: null },
        { id: 'r1', weight: 1, fixedPx: null },
        { id: 'r2', weight: 1, fixedPx: null },
      ],
      cells: [
        { id: 'top', kind: 'panel', panelId: 'p-top', c0: 0, c1: 2, r0: 0, r1: 1 },
        { id: 'right', kind: 'panel', panelId: 'p-right', c0: 2, c1: 3, r0: 0, r1: 2 },
        { id: 'bottom', kind: 'panel', panelId: 'p-bottom', c0: 1, c1: 3, r0: 2, r1: 3 },
        { id: 'left', kind: 'panel', panelId: 'p-left', c0: 0, c1: 1, r0: 1, r1: 3 },
        { id: 'center', kind: 'panel', panelId: 'p-center', c0: 1, c1: 2, r0: 1, r1: 2 },
      ],
    };
    assertValidTiling(pinwheel, 'initial pinwheel');

    const collapsed = removePanelFromSeamGrid(pinwheel, 'p-center');
    assertValidTiling(collapsed, 'post pinwheel collapse');
    if (collapsed.cells.some((c) => c.kind === 'self-body')) {
      throw new Error('Pinwheel collapse should pivot overhanging neighbors instead of falling back to self-body');
    }
    if (collapsed.cells.length !== 4) {
      throw new Error(`Expected 4 cells after removing pinwheel center, got ${collapsed.cells.length}`);
    }
  });

  it('Implements Divider Pushing (minSize cascade) across multiple flexible tracks without crushing fixed tracks', () => {
    // 4 equal columns across 1000px = 250px each, minPx = 100px each
    const grid: SeamGrid = {
      colTracks: [
        { id: 'c0', weight: 1, fixedPx: null, minPx: 100 },
        { id: 'c1', weight: 1, fixedPx: null, minPx: 100 },
        { id: 'c2', weight: 1, fixedPx: null, minPx: 100 },
        { id: 'c3', weight: 1, fixedPx: null, minPx: 100 },
      ],
      rowTracks: [{ id: 'r0', weight: 1, fixedPx: null, minPx: 80 }],
      cells: [
        { id: 'a', kind: 'panel', panelId: 'a', c0: 0, c1: 1, r0: 0, r1: 1 },
        { id: 'b', kind: 'panel', panelId: 'b', c0: 1, c1: 2, r0: 0, r1: 1 },
        { id: 'c', kind: 'panel', panelId: 'c', c0: 2, c1: 3, r0: 0, r1: 1 },
        { id: 'd', kind: 'panel', panelId: 'd', c0: 3, c1: 4, r0: 0, r1: 1 },
      ],
    };

    // Drag seam 1 (between c0 and c1) rightward by +350px:
    // c1 gives 150px (250 -> 100), c2 gives 150px (250 -> 100), c3 gives 50px (250 -> 200) -> c0 grows 250 -> 600px!
    const pushed = resizeSeamTrackWithCascade(grid, 'col', 1, 350, 1000, 100);
    const totalW = pushed.colTracks.reduce((s, t) => s + t.weight, 0);
    const px = pushed.colTracks.map((t) => Math.round((t.weight / totalW) * 1000));

    if (px[0] !== 600 || px[1] !== 100 || px[2] !== 100 || px[3] !== 200) {
      throw new Error(`Expected Divider Pushing cascade [600, 100, 100, 200], got [${px.join(', ')}]`);
    }

    // Pushing even further (+500px) must clamp cleanly at [700, 100, 100, 100]
    const maxed = resizeSeamTrackWithCascade(pushed, 'col', 1, 500, 1000, 100);
    const maxW = maxed.colTracks.reduce((s, t) => s + t.weight, 0);
    const maxPx = maxed.colTracks.map((t) => Math.round((t.weight / maxW) * 1000));
    if (maxPx[0] !== 700 || maxPx[1] !== 100 || maxPx[2] !== 100 || maxPx[3] !== 100) {
      throw new Error(`Expected cascade clamp [700, 100, 100, 100], got [${maxPx.join(', ')}]`);
    }
  });

  it('Hydrates legacy left/center/right/bottom layout presets cleanly into valid SeamGrids', () => {
    const hydrated = hydrateSeamGridFromPanels(
      'app-frame',
      [
        { id: 'exp', type: 'explorer', title: 'Explorer', zone: 'left', parentId: 'app-root' },
        { id: 'stage', type: 'canvas', title: 'Stage', zone: 'center', variant: 'core', parentId: 'app-root' },
        { id: 'props', type: 'properties', title: 'Properties', zone: 'right', parentId: 'app-root' },
        { id: 'status', type: 'status', title: 'Status', zone: 'bottom', parentId: 'app-root' },
      ],
      { hasSubheaderRow: true, hideOriginalContent: true }
    );
    assertValidTiling(hydrated, 'hydrated app-frame preset');
    const panelIds = hydrated.cells.filter((c) => c.kind === 'panel').map((c) => c.panelId);
    if (panelIds.length !== 4 || !panelIds.includes('exp') || !panelIds.includes('stage')) {
      throw new Error(`Expected 4 hydrated panel cells, got: ${panelIds.join(', ')}`);
    }
  });

  it('Prevents duplicate panelId cells and restores 5-zone [subheader + self-body] when all panels are stripped from AppFrame', () => {
    let grid = createDefaultSeamGrid('app-frame', { hasSubheaderRow: true });
    grid = insertPanelIntoSeamGrid(grid, 'explorer', {
      axis: 'vertical',
      lineIdx: 0,
      side: 'left',
      startIdx: 1,
      endIdx: 2,
    })!;
    assertValidTiling(grid, 'after explorer insert');

    // Attempt duplicate insertion of same panelId -> must return null
    const dupAttempt = insertPanelIntoSeamGrid(grid, 'explorer', {
      axis: 'vertical',
      lineIdx: grid.colTracks.length,
      side: 'right',
      startIdx: 1,
      endIdx: 2,
    });
    if (dupAttempt !== null) {
      throw new Error('insertPanelIntoSeamGrid must reject duplicate panelId insertions in the same grid');
    }

    // Remove the last panel -> empty AppFrame must retain 32px Row-0 subheader + 1fr flexible self-body
    grid = removePanelFromSeamGrid(grid, 'explorer');
    assertValidTiling(grid, 'after stripping last panel from app-frame');
    if (grid.rowTracks.length !== 2 || grid.rowTracks[0].fixedPx !== 32 || grid.rowTracks[1].fixedPx !== null) {
      throw new Error(`Empty app-frame must preserve [32px fixed subheader, 1fr self-body], got ${JSON.stringify(grid.rowTracks)}`);
    }
    if (!grid.cells.some((c) => c.kind === 'subheader') || !grid.cells.some((c) => c.kind === 'self-body')) {
      throw new Error('Empty app-frame must contain both subheader and self-body cells');
    }
  });
}

runIfDirect(import.meta.url, runSeamGridMathSuite);
