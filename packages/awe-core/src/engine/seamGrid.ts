/**
 * @file engine/seamGrid.ts
 * @description SeamGrid: Non-Guillotine Rectangulation (Recursive Flat 2D Track-Grid / Mosaic Floorplan).
 * Pure, immutable-returning TypeScript core with:
 *   - Role-aware 5-zone (Core / OS-adaptive AppShell) vs 4-zone (Standard / Window) grids
 *   - Symmetric horizontal === vertical track insertion (flex split + fixed subheader preservation)
 *   - 7-step non-guillotine gap closure (Left/Right/Bottom/Top expand, Track-Band Collapse, 4-Pattern Pinwheel Collapse)
 *   - Divider Pushing (minSize cascade) across arbitrary adjacent flexible tracks
 *   - Mathematical tiling coverage verifier (`validateSeamGridTiling`)
 * ZERO React, Zustand, or DOM dependencies.
 */

import {
  CorePanelDescriptor,
  PanelSizingSpec,
  PanelVariant,
  Rect,
  SeamCell,
  SeamGrid,
  SeamInsertTarget,
  SeamTrack,
} from './types';

export const DEFAULT_SUBHEADER_PX = 32;
export const DEFAULT_MIN_TRACK_PX = 80;
export const DEFAULT_DEEP_COLLAPSE_RAIL_PX = 16;

let seamSeq = 1;
function nextSeamId(prefix: string): string {
  return `${prefix}-${seamSeq++}`;
}

interface MutableTrack {
  id: string;
  weight: number;
  fixedPx: number | null;
  minPx?: number;
  lockedIntrinsic?: boolean;
  discreteSizes?: readonly number[];
  activeDiscreteIdx?: number;
  ownerPanelId?: string;
  collapsed?: boolean;
  collapsedByPanelId?: string;
  restoredWeight?: number;
  restoredFixedPx?: number | null;
}

interface MutableCell {
  id: string;
  kind: 'subheader' | 'self-body' | 'panel';
  panelId?: string;
  c0: number;
  c1: number;
  r0: number;
  r1: number;
}

interface MutableGrid {
  colTracks: MutableTrack[];
  rowTracks: MutableTrack[];
  cells: MutableCell[];
}

export function cloneSeamGrid(grid: SeamGrid): MutableGrid {
  return {
    colTracks: grid.colTracks.map((t) => ({ ...t })),
    rowTracks: grid.rowTracks.map((t) => ({ ...t })),
    cells: grid.cells.map((c) => ({ ...c })),
  };
}

export function deepCloneSeamGrids(
  grids: Readonly<Record<string, SeamGrid>>
): Record<string, SeamGrid> {
  const out: Record<string, SeamGrid> = {};
  const keys = Object.keys(grids);
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    out[key] = cloneSeamGrid(grids[key]);
  }
  return out;
}

export interface DefaultSeamGridOptions {
  /** Overrides whether Row 0 includes a fixed-height subheader cell. */
  readonly hasSubheaderRow?: boolean;
  readonly subheaderPx?: number;
  readonly minTrackPx?: number;
}

/**
 * Creates the canonical default SeamGrid for a panel role:
 * - `core` & `app-frame` (when `hasSubheaderRow !== false`): 2-row grid (`subheader` fixedPx + `self-body`) -> 5 drop seams.
 * - `standard` & `window` (or `app-frame` on macOS/hidden menubar where `hasSubheaderRow === false`): 1x1 `self-body` -> 4 outer seams only.
 */
export function createDefaultSeamGrid(
  variant: PanelVariant = 'core',
  options: DefaultSeamGridOptions = {}
): SeamGrid {
  const defaultHasSubheader = variant === 'core' || variant === 'app-frame';
  const hasSubheaderRow = options.hasSubheaderRow ?? defaultHasSubheader;
  const subheaderPx = options.subheaderPx ?? DEFAULT_SUBHEADER_PX;
  const minTrackPx =
    options.minTrackPx ??
    (variant === 'standard' || variant === 'window' ? 0 : DEFAULT_MIN_TRACK_PX);

  if (hasSubheaderRow) {
    return {
      colTracks: [{ id: nextSeamId('col'), weight: 1, fixedPx: null, minPx: minTrackPx }],
      rowTracks: [
        { id: nextSeamId('row'), weight: 0, fixedPx: subheaderPx },
        { id: nextSeamId('row'), weight: 1, fixedPx: null, minPx: minTrackPx },
      ],
      cells: [
        { id: nextSeamId('cell'), kind: 'subheader', c0: 0, c1: 1, r0: 0, r1: 1 },
        { id: nextSeamId('cell'), kind: 'self-body', c0: 0, c1: 1, r0: 1, r1: 2 },
      ],
    };
  }

  return {
    colTracks: [{ id: nextSeamId('col'), weight: 1, fixedPx: null, minPx: minTrackPx }],
    rowTracks: [{ id: nextSeamId('row'), weight: 1, fixedPx: null, minPx: minTrackPx }],
    cells: [{ id: nextSeamId('cell'), kind: 'self-body', c0: 0, c1: 1, r0: 0, r1: 1 }],
  };
}

/**
 * Dynamically toggles the Row-0 fixed subheader cell on an existing SeamGrid
 * (e.g. live OS adaptivity when AppFrame switches between Windows/Linux in-window menu bar
 * and macOS global menu bar or hidden menu bar).
 */
export function setSeamGridSubheaderVisibility(
  grid: SeamGrid,
  visible: boolean,
  subheaderPx = DEFAULT_SUBHEADER_PX
): SeamGrid {
  const hasSub = grid.cells.some((c) => c.kind === 'subheader');
  if (visible === hasSub) return grid;

  const next = cloneSeamGrid(grid);

  if (!visible) {
    const subIdx = next.cells.findIndex((c) => c.kind === 'subheader');
    if (subIdx !== -1) {
      removeCellIndexMut(next, subIdx, subheaderPx);
    }
    return next;
  }

  // Prepend a fixed subheader row spanning all current columns at r = 0
  next.rowTracks.unshift({ id: nextSeamId('row'), weight: 0, fixedPx: subheaderPx });
  for (let i = 0; i < next.cells.length; i++) {
    next.cells[i].r0 += 1;
    next.cells[i].r1 += 1;
  }
  next.cells.unshift({
    id: nextSeamId('cell'),
    kind: 'subheader',
    c0: 0,
    c1: next.colTracks.length,
    r0: 0,
    r1: 1,
  });
  compactSeamGridMut(next, subheaderPx);
  return next;
}

/** Checks whether a set of intervals [a, b) covers [targetA, targetB) with zero gaps or overlaps. */
function coversIntervalExactly(intervals: Array<[number, number]>, targetA: number, targetB: number): boolean {
  if (intervals.length === 0) return false;
  const sorted = [...intervals].sort((x, y) => x[0] - y[0]);
  let cursor = targetA;
  for (let i = 0; i < sorted.length; i++) {
    const [a, b] = sorted[i];
    if (a !== cursor) return false;
    cursor = b;
  }
  return cursor === targetB;
}

/**
 * Compacts redundant/empty tracks so the 2D grid always remains minimal and canonical.
 */
function compactSeamGridMut(grid: MutableGrid, subheaderPx = DEFAULT_SUBHEADER_PX): void {
  // 1. Remove any completely unused columns
  for (let c = grid.colTracks.length - 1; c >= 0; c--) {
    const used = grid.cells.some((cell) => cell.c0 <= c && cell.c1 > c);
    if (!used && grid.colTracks.length > 1) {
      grid.colTracks.splice(c, 1);
      for (const cell of grid.cells) {
        if (cell.c0 > c) cell.c0--;
        if (cell.c1 > c) cell.c1--;
      }
    }
  }

  // 2. Remove any completely unused rows
  for (let r = grid.rowTracks.length - 1; r >= 0; r--) {
    const used = grid.cells.some((cell) => cell.r0 <= r && cell.r1 > r);
    if (!used && grid.rowTracks.length > 1) {
      grid.rowTracks.splice(r, 1);
      for (const cell of grid.cells) {
        if (cell.r0 > r) cell.r0--;
        if (cell.r1 > r) cell.r1--;
      }
    }
  }

  // 3. Merge adjacent flexible columns with no vertical border between them
  //    (Never merge across fixed/intrinsic/collapsed tracks)
  let merged = true;
  while (merged) {
    merged = false;
    for (let c = 0; c < grid.colTracks.length - 1; c++) {
      const t1 = grid.colTracks[c];
      const t2 = grid.colTracks[c + 1];
      if (
        t1.fixedPx !== null ||
        t2.fixedPx !== null ||
        t1.lockedIntrinsic ||
        t2.lockedIntrinsic ||
        t1.collapsed ||
        t2.collapsed
      ) {
        continue;
      }
      const seam = c + 1;
      const hasBorder = grid.cells.some((cell) => cell.c0 === seam || cell.c1 === seam);
      if (!hasBorder) {
        grid.colTracks[c].weight += grid.colTracks[c + 1].weight;
        grid.colTracks.splice(c + 1, 1);
        for (const cell of grid.cells) {
          if (cell.c0 > c) cell.c0--;
          if (cell.c1 > c) cell.c1--;
        }
        merged = true;
        break;
      }
    }
  }

  // 4. Preserve fixedPx on subheader rows, intrinsic standard rows, and collapsed rails
  for (let r = 0; r < grid.rowTracks.length; r++) {
    const t = grid.rowTracks[r];
    const hasSubInRow = grid.cells.some(
      (cell) => cell.kind === 'subheader' && cell.r0 === r && cell.r1 === r + 1
    );
    if (hasSubInRow) {
      t.fixedPx = subheaderPx;
      t.weight = 0;
    } else if (t.fixedPx !== null && !t.lockedIntrinsic && !t.collapsed) {
      t.fixedPx = null;
      t.weight = 0.35;
      t.minPx = t.minPx ?? DEFAULT_MIN_TRACK_PX;
    }
  }

  // 5. Merge adjacent unpinned flex rows with no horizontal border between them
  merged = true;
  while (merged) {
    merged = false;
    for (let r = 0; r < grid.rowTracks.length - 1; r++) {
      const t1 = grid.rowTracks[r];
      const t2 = grid.rowTracks[r + 1];
      if (
        t1.fixedPx !== null ||
        t2.fixedPx !== null ||
        t1.lockedIntrinsic ||
        t2.lockedIntrinsic ||
        t1.collapsed ||
        t2.collapsed
      ) {
        continue;
      }
      const seam = r + 1;
      const hasBorder = grid.cells.some((cell) => cell.r0 === seam || cell.r1 === seam);
      if (!hasBorder) {
        t1.weight += t2.weight;
        grid.rowTracks.splice(r + 1, 1);
        for (const cell of grid.cells) {
          if (cell.r0 > r) cell.r0--;
          if (cell.r1 > r) cell.r1--;
        }
        merged = true;
        break;
      }
    }
  }
}

export function compactSeamGrid(grid: SeamGrid, subheaderPx = DEFAULT_SUBHEADER_PX): SeamGrid {
  const next = cloneSeamGrid(grid);
  compactSeamGridMut(next, subheaderPx);
  return next;
}

/**
 * 4-pattern Pinwheel Hole Collapse:
 * When an interior hole is enclosed by overhanging cells on all 4 sides (non-guillotine pinwheel),
 * shrinks one overhang and expands the perpendicular neighbor so 100% rectangular tiling holds.
 */
function tryPinwheelCollapse(grid: MutableGrid, hole: MutableCell): boolean {
  const { c0, c1, r0, r1 } = hole;

  // Pattern 1: Shrink top overhang -> expand right neighbor left
  const rightCand = grid.cells.find(
    (n) => n.c0 === c1 && n.r1 === r1 && n.r0 < r0 && n.kind !== 'subheader'
  );
  if (rightCand) {
    const stripCells = grid.cells.filter(
      (n) => n.r0 >= rightCand.r0 && n.r1 <= r0 && n.c1 === c1 && n.c0 < c0
    );
    if (coversIntervalExactly(stripCells.map((n) => [n.r0, n.r1]), rightCand.r0, r0)) {
      stripCells.forEach((n) => { n.c1 = c0; });
      rightCand.c0 = c0;
      return true;
    }
  }

  // Pattern 2: Shrink bottom overhang -> expand left neighbor right
  const leftCand = grid.cells.find(
    (n) => n.c1 === c0 && n.r0 === r0 && n.r1 > r1 && n.kind !== 'subheader'
  );
  if (leftCand) {
    const stripCells = grid.cells.filter(
      (n) => n.r0 >= r1 && n.r1 <= leftCand.r1 && n.c0 === c0 && n.c1 > c1
    );
    if (coversIntervalExactly(stripCells.map((n) => [n.r0, n.r1]), r1, leftCand.r1)) {
      stripCells.forEach((n) => { n.c0 = c1; });
      leftCand.c1 = c1;
      return true;
    }
  }

  // Pattern 3: Shrink right overhang -> expand bottom neighbor up
  const botCand = grid.cells.find(
    (n) => n.r0 === r1 && n.c0 === c0 && n.c1 > c1 && n.kind !== 'subheader'
  );
  if (botCand) {
    const stripCells = grid.cells.filter(
      (n) => n.c0 >= c1 && n.c1 <= botCand.c1 && n.r1 === r1 && n.r0 < r0 && n.kind !== 'subheader'
    );
    if (coversIntervalExactly(stripCells.map((n) => [n.c0, n.c1]), c1, botCand.c1)) {
      stripCells.forEach((n) => { n.r1 = r0; });
      botCand.r0 = r0;
      return true;
    }
  }

  // Pattern 4: Shrink left overhang -> expand top neighbor down
  const topCand = grid.cells.find(
    (n) => n.r1 === r0 && n.c1 === c1 && n.c0 < c0 && n.kind !== 'subheader'
  );
  if (topCand) {
    const stripCells = grid.cells.filter(
      (n) => n.c0 >= topCand.c0 && n.c1 <= c0 && n.r0 === r0 && n.r1 > r1 && n.kind !== 'subheader'
    );
    if (coversIntervalExactly(stripCells.map((n) => [n.c0, n.c1]), topCand.c0, c0)) {
      stripCells.forEach((n) => { n.r0 = r1; });
      topCand.r1 = r1;
      return true;
    }
  }

  return false;
}

/**
 * Exact Track-Band Collapse:
 * Deletes freed row or column track bands when all remaining cells are outside or strictly span across them.
 */
function tryTrackBandCollapse(grid: MutableGrid, hole: MutableCell): boolean {
  const { c0, c1, r0, r1 } = hole;
  const dr = r1 - r0;
  const dc = c1 - c0;

  const hasNonSubheaderRemaining = grid.cells.some((n) => n.kind !== 'subheader');
  const canCollapseRows =
    hasNonSubheaderRemaining &&
    grid.rowTracks.length > dr &&
    grid.cells.every(
      (n) =>
        n.r1 <= r0 ||
        n.r0 >= r1 ||
        (n.r0 <= r0 && n.r1 >= r1 && n.r1 - n.r0 > dr)
    );

  if (canCollapseRows) {
    grid.rowTracks.splice(r0, dr);
    for (const n of grid.cells) {
      if (n.r0 >= r1) {
        n.r0 -= dr;
        n.r1 -= dr;
      } else if (n.r0 <= r0 && n.r1 >= r1) {
        n.r1 -= dr;
      }
    }
    return true;
  }

  const canCollapseCols =
    grid.colTracks.length > dc &&
    grid.cells.every(
      (n) =>
        n.c1 <= c0 ||
        n.c0 >= c1 ||
        (n.c0 <= c0 && n.c1 >= c1 && n.c1 - n.c0 > dc)
    );

  if (canCollapseCols) {
    grid.colTracks.splice(c0, dc);
    for (const n of grid.cells) {
      if (n.c0 >= c1) {
        n.c0 -= dc;
        n.c1 -= dc;
      } else if (n.c0 <= c0 && n.c1 >= c1) {
        n.c1 -= dc;
      }
    }
    return true;
  }

  return false;
}

function clearPanelTrackFlagsMut(grid: MutableGrid, panelId?: string): void {
  if (!panelId) return;
  for (const trackList of [grid.colTracks, grid.rowTracks]) {
    for (let i = 0; i < trackList.length; i++) {
      const t = trackList[i];
      if (t.collapsed && t.collapsedByPanelId === panelId) {
        t.collapsed = false;
        t.collapsedByPanelId = undefined;
        t.fixedPx = t.restoredFixedPx ?? null;
        t.weight = t.restoredWeight ?? (t.fixedPx === null ? 1 : 0);
        t.restoredFixedPx = undefined;
        t.restoredWeight = undefined;
      }
    }
  }
}

function canExpandCellsHorizontally(grid: MutableGrid, cells: readonly MutableCell[], allowLocked: boolean): boolean {
  if (allowLocked) return true;
  return cells.every((n) => {
    const t0 = grid.colTracks[n.c0];
    const t1 = grid.colTracks[n.c1 - 1];
    return !t0?.lockedIntrinsic && !t1?.lockedIntrinsic && t0?.fixedPx === null && t1?.fixedPx === null;
  });
}

function canExpandCellsVertically(grid: MutableGrid, cells: readonly MutableCell[], allowLocked: boolean): boolean {
  if (allowLocked) return true;
  return cells.every((n) => {
    const t0 = grid.rowTracks[n.r0];
    const t1 = grid.rowTracks[n.r1 - 1];
    return !t0?.lockedIntrinsic && !t1?.lockedIntrinsic && t0?.fixedPx === null && t1?.fixedPx === null;
  });
}

function removeCellIndexMut(grid: MutableGrid, cellIdx: number, subheaderPx = DEFAULT_SUBHEADER_PX): void {
  const target = grid.cells.splice(cellIdx, 1)[0];
  if (!target) return;

  clearPanelTrackFlagsMut(grid, target.panelId);

  // Empty-container invariant: removing the last docked panel must restore a valid
  // flexible self-body below any fixed Row-0 subheader (never collapse away the body row).
  if (target.kind === 'panel' && !grid.cells.some((c) => c.kind === 'panel')) {
    const hasSubheader = grid.cells.some((c) => c.kind === 'subheader');
    const minTrackPx = grid.colTracks[0]?.minPx ?? DEFAULT_MIN_TRACK_PX;
    grid.colTracks = [{ id: nextSeamId('col'), weight: 1, fixedPx: null, minPx: minTrackPx }];
    if (hasSubheader) {
      grid.rowTracks = [
        { id: nextSeamId('row'), weight: 0, fixedPx: subheaderPx },
        { id: nextSeamId('row'), weight: 1, fixedPx: null, minPx: minTrackPx },
      ];
      grid.cells = [
        { id: nextSeamId('cell'), kind: 'subheader', c0: 0, c1: 1, r0: 0, r1: 1 },
        { id: nextSeamId('cell'), kind: 'self-body', c0: 0, c1: 1, r0: 1, r1: 2 },
      ];
    } else {
      grid.rowTracks = [{ id: nextSeamId('row'), weight: 1, fixedPx: null, minPx: minTrackPx }];
      grid.cells = [{ id: nextSeamId('cell'), kind: 'self-body', c0: 0, c1: 1, r0: 0, r1: 1 }];
    }
    return;
  }

  const { c0, c1, r0, r1 } = target;
  let filled = false;

  const tryExpandNeighbors = (allowLocked: boolean): boolean => {
    const leftNeighbors = grid.cells.filter((n) => n.c1 === c0 && n.r0 >= r0 && n.r1 <= r1);
    if (
      coversIntervalExactly(leftNeighbors.map((n) => [n.r0, n.r1]), r0, r1) &&
      canExpandCellsHorizontally(grid, leftNeighbors, allowLocked)
    ) {
      leftNeighbors.forEach((n) => {
        n.c1 = c1;
        if (allowLocked && grid.colTracks[n.c0]?.lockedIntrinsic) {
          grid.colTracks[n.c0].lockedIntrinsic = false;
          grid.colTracks[n.c0].fixedPx = null;
          grid.colTracks[n.c0].weight = 1;
        }
      });
      return true;
    }

    const rightNeighbors = grid.cells.filter((n) => n.c0 === c1 && n.r0 >= r0 && n.r1 <= r1);
    if (
      coversIntervalExactly(rightNeighbors.map((n) => [n.r0, n.r1]), r0, r1) &&
      canExpandCellsHorizontally(grid, rightNeighbors, allowLocked)
    ) {
      rightNeighbors.forEach((n) => {
        n.c0 = c0;
        if (allowLocked && grid.colTracks[n.c1 - 1]?.lockedIntrinsic) {
          grid.colTracks[n.c1 - 1].lockedIntrinsic = false;
          grid.colTracks[n.c1 - 1].fixedPx = null;
          grid.colTracks[n.c1 - 1].weight = 1;
        }
      });
      return true;
    }

    const bottomNeighbors = grid.cells.filter(
      (n) => n.r0 === r1 && n.c0 >= c0 && n.c1 <= c1 && n.kind !== 'subheader'
    );
    if (
      coversIntervalExactly(bottomNeighbors.map((n) => [n.c0, n.c1]), c0, c1) &&
      canExpandCellsVertically(grid, bottomNeighbors, allowLocked)
    ) {
      bottomNeighbors.forEach((n) => {
        n.r0 = r0;
        if (allowLocked && grid.rowTracks[n.r1 - 1]?.lockedIntrinsic) {
          grid.rowTracks[n.r1 - 1].lockedIntrinsic = false;
          grid.rowTracks[n.r1 - 1].fixedPx = null;
          grid.rowTracks[n.r1 - 1].weight = 1;
        }
      });
      return true;
    }

    const topNeighbors = grid.cells.filter(
      (n) => n.r1 === r0 && n.c0 >= c0 && n.c1 <= c1 && n.kind !== 'subheader'
    );
    if (
      coversIntervalExactly(topNeighbors.map((n) => [n.c0, n.c1]), c0, c1) &&
      canExpandCellsVertically(grid, topNeighbors, allowLocked)
    ) {
      topNeighbors.forEach((n) => {
        n.r1 = r1;
        if (allowLocked && grid.rowTracks[n.r0]?.lockedIntrinsic) {
          grid.rowTracks[n.r0].lockedIntrinsic = false;
          grid.rowTracks[n.r0].fixedPx = null;
          grid.rowTracks[n.r0].weight = 1;
        }
      });
      return true;
    }

    return false;
  };

  // Prefer expanding flexible neighbors before touching lockedIntrinsic standard tracks
  filled = tryExpandNeighbors(false);

  // Collapse freed row/column track band (keeps lockedIntrinsic panels at exact width)
  if (!filled) {
    filled = tryTrackBandCollapse(grid, target);
  }

  // Pinwheel pivot collapse if enclosed by overhanging cells on all 4 sides
  if (!filled) {
    filled = tryPinwheelCollapse(grid, target);
  }

  // Fallback: expand remaining locked neighbor only if track-band/pinwheel could not close
  if (!filled) {
    filled = tryExpandNeighbors(true);
  }

  // Safety net: replace hole with self-body so rectangular tiling NEVER breaks
  if (!filled) {
    grid.cells.push({
      id: nextSeamId('cell'),
      kind: 'self-body',
      c0,
      c1,
      r0,
      r1,
    });
  }

  compactSeamGridMut(grid, subheaderPx);
}

/**
 * Strips any stale `self-body` placeholder cells once a container (`window`, `app-frame`, `seam-cluster`)
 * has at least one docked child panel so empty dead columns never squish real Core/Standard children.
 */
export function stripSelfBodyIfPopulated(
  grid: SeamGrid,
  subheaderPx = DEFAULT_SUBHEADER_PX
): SeamGrid {
  if (!grid.cells.some((c) => c.kind === 'panel')) return grid;
  if (!grid.cells.some((c) => c.kind === 'self-body')) return grid;

  const next = cloneSeamGrid(grid);
  while (true) {
    const idx = next.cells.findIndex((c) => c.kind === 'self-body');
    if (idx === -1) break;
    removeCellIndexMut(next, idx, subheaderPx);
  }
  return next;
}

/**
 * Removes the cell hosting `panelId` from `grid`, closes the hole via the 7-step
 * non-guillotine algorithm, and compacts redundant tracks.
 */
export function removePanelFromSeamGrid(
  grid: SeamGrid,
  panelId: string,
  subheaderPx = DEFAULT_SUBHEADER_PX
): SeamGrid {
  const idx = grid.cells.findIndex((c) => c.kind === 'panel' && c.panelId === panelId);
  if (idx === -1) return grid;
  const next = cloneSeamGrid(grid);
  removeCellIndexMut(next, idx, subheaderPx);
  return next;
}

/**
 * Resolves docked track sizing laws from panel role + optional `PanelSizingSpec`:
 * - `standard`: zero forced 80px min; locks to exact intrinsic/discrete fixedPx unless `dockedSizing === 'flex'`.
 * - `core`: flexible (`fr`) with customizable/opt-out `minPx` (`minWidth === null` -> `0`).
 * - `window`: flexible hybrid container whose min size follows `computeWindowMinSize(...)`.
 */
export function resolvePanelTrackSpec(
  panel: CorePanelDescriptor | undefined,
  axis: 'col' | 'row',
  defaultCoreMinPx = DEFAULT_MIN_TRACK_PX
): {
  readonly fixedPx: number | null;
  readonly minPx: number;
  readonly lockedIntrinsic: boolean;
  readonly discreteSizes?: readonly number[];
  readonly activeDiscreteIdx?: number;
} {
  if (!panel) {
    return { fixedPx: null, minPx: defaultCoreMinPx, lockedIntrinsic: false };
  }
  const sizing = panel.state?.sizing as PanelSizingSpec | undefined;
  const variant = panel.variant ?? (panel.type === 'app-frame' ? 'app-frame' : 'standard');

  // Explicit user-locked Fixed Width / Fixed Height takes precedence on docked tracks
  if (variant !== 'app-frame') {
    if (axis === 'col' && panel.state?.fixedWidth === true) {
      const lockedW =
        typeof panel.state.fixedWidthPx === 'number' && panel.state.fixedWidthPx > 0
          ? Math.round(panel.state.fixedWidthPx)
          : typeof sizing?.minWidth === 'number' && sizing.minWidth > 0
            ? sizing.minWidth
            : 260;
      return { fixedPx: lockedW, minPx: lockedW, lockedIntrinsic: true };
    }
    if (axis === 'row' && panel.state?.fixedHeight === true) {
      const lockedH =
        typeof panel.state.fixedHeightPx === 'number' && panel.state.fixedHeightPx > 0
          ? Math.round(panel.state.fixedHeightPx)
          : typeof sizing?.minHeight === 'number' && sizing.minHeight > 0
            ? sizing.minHeight
            : 200;
      return { fixedPx: lockedH, minPx: lockedH, lockedIntrinsic: true };
    }
  }

  if (variant === 'core' || variant === 'app-frame') {
    const rawMin = axis === 'col' ? sizing?.minWidth : sizing?.minHeight;
    const minPx = rawMin === null ? 0 : typeof rawMin === 'number' ? rawMin : defaultCoreMinPx;
    return { fixedPx: null, minPx, lockedIntrinsic: false };
  }

  if (variant === 'window') {
    const rawMin = axis === 'col' ? sizing?.minWidth : sizing?.minHeight;
    const minPx = rawMin === null ? 0 : typeof rawMin === 'number' ? rawMin : 0;
    return { fixedPx: null, minPx, lockedIntrinsic: false };
  }

  // Standard panel docked sizing law (orientation-aware: row locks height, col locks width)
  if (sizing?.dockedSizing === 'flex') {
    const rawMin = axis === 'col' ? sizing?.minWidth : sizing?.minHeight;
    return { fixedPx: null, minPx: typeof rawMin === 'number' ? rawMin : 0, lockedIntrinsic: false };
  }

  const isRowOrientation = panel.state?.orientation === 'row' || panel.state?.orientation === 'horizontal';
  const mirrorAxes = !panel.state?.lockOrientation && sizing?.dockedSizing === 'intrinsic';
  const isNativeIntrinsicAxis = (isRowOrientation && axis === 'row') || (!isRowOrientation && axis === 'col');
  const discrete =
    axis === 'col'
      ? (sizing?.discreteWidths ?? (mirrorAxes && isNativeIntrinsicAxis ? sizing?.discreteHeights : undefined))
      : (sizing?.discreteHeights ?? (mirrorAxes && isNativeIntrinsicAxis ? sizing?.discreteWidths : undefined));
  const explicitMin =
    axis === 'col'
      ? (sizing?.minWidth ?? (mirrorAxes && isNativeIntrinsicAxis ? sizing?.minHeight : undefined))
      : (sizing?.minHeight ?? (mirrorAxes && isNativeIntrinsicAxis ? sizing?.minWidth : undefined));
  const crossMin = isRowOrientation
    ? (typeof sizing?.minWidth === 'number' ? sizing.minWidth : 48)
    : (typeof sizing?.minHeight === 'number' ? sizing.minHeight : 48);

  // Along the non-intrinsic cross-axis (width for horizontal bars, height for vertical tool rails),
  // remain flexible with a compact crossMin so siblings share remaining space smoothly.
  if (isRowOrientation && axis === 'col') {
    return { fixedPx: null, minPx: crossMin, lockedIntrinsic: false };
  }
  if (!isRowOrientation && axis === 'row') {
    if (discrete && discrete.length > 0) {
      const idx =
        typeof panel.state?.activeDiscreteIdx === 'number'
          ? Math.max(0, Math.min(discrete.length - 1, panel.state.activeDiscreteIdx))
          : 0;
      const px = discrete[idx];
      return {
        fixedPx: px,
        minPx: px,
        lockedIntrinsic: true,
        discreteSizes: discrete,
        activeDiscreteIdx: idx,
      };
    }
    return { fixedPx: null, minPx: crossMin, lockedIntrinsic: false };
  }

  if (discrete && discrete.length > 0) {
    const activeIdx =
      typeof panel.state?.activeDiscreteIdx === 'number'
        ? Math.max(0, Math.min(discrete.length - 1, panel.state.activeDiscreteIdx))
        : 0;
    const px = discrete[activeIdx];
    return {
      fixedPx: px,
      minPx: px,
      lockedIntrinsic: true,
      discreteSizes: discrete,
      activeDiscreteIdx: activeIdx,
    };
  }

  if (typeof explicitMin === 'number' && explicitMin > 0) {
    return {
      fixedPx: explicitMin,
      minPx: explicitMin,
      lockedIntrinsic: true,
    };
  }

  return { fixedPx: null, minPx: 0, lockedIntrinsic: false };
}

/**
 * Enforces role-accurate intrinsic track locking across a grid:
 * - Unlocks any `lockedIntrinsic` column/row shared with a `core`, `window`, `app-frame`, or `self-body` cell
 *   (e.g. docking Core above Standard in a `window` unlocks the shared column so Core is not clamped to 46px).
 * - Restores `lockedIntrinsic` on any single-span track occupied solely by an intrinsic `standard` panel
 *   (e.g. moving Core from top of Standard to its side restores Standard to 46px while Core fills remaining width).
 */
export function syncSharedIntrinsicTracks(
  grid: SeamGrid,
  panelsById: ReadonlyMap<string, CorePanelDescriptor>,
  defaultMinPx = DEFAULT_MIN_TRACK_PX
): SeamGrid {
  const next = cloneSeamGrid(grid);
  let dirty = false;

  const isFlexPanelCell = (cell: MutableCell, axis: 'col' | 'row'): boolean => {
    if (cell.kind !== 'panel' || !cell.panelId) return true;
    const child = panelsById.get(cell.panelId);
    if (!child) return true;
    if (axis === 'col' && child.state?.fixedWidth === true) return false;
    if (axis === 'row' && child.state?.fixedHeight === true) return false;
    return child.variant !== 'standard';
  };

  for (let c = 0; c < next.colTracks.length; c++) {
    const colTrack = next.colTracks[c];
    if (colTrack.collapsed) continue;

    const overlapping = next.cells.filter(
      (cell) => cell.kind !== 'subheader' && cell.c0 <= c && cell.c1 > c
    );
    if (overlapping.length === 0) continue;

    // Only unlock this track if an overlapping non-standard (Core/Window/self-body) cell
    // has ZERO flexible columns across its entire span [c0..c1) (e.g. Core docked above Standard in a Window).
    // A Core panel that merely straddles this column while owning other flex columns is NOT clamped.
    const trappedFlexOccupant = overlapping.some((cell) => {
      if (!isFlexPanelCell(cell, 'col')) return false;
      for (let k = cell.c0; k < cell.c1; k++) {
        if (next.colTracks[k]?.fixedPx === null) return false;
      }
      return true;
    });

    if (trappedFlexOccupant) {
      if (colTrack.fixedPx !== null || colTrack.lockedIntrinsic) {
        colTrack.fixedPx = null;
        colTrack.lockedIntrinsic = false;
        colTrack.discreteSizes = undefined;
        colTrack.activeDiscreteIdx = undefined;
        colTrack.ownerPanelId = undefined;
        colTrack.weight = colTrack.weight > 0 ? colTrack.weight : 1;
        colTrack.minPx = Math.max(colTrack.minPx ?? 0, defaultMinPx);
        dirty = true;
      }
      continue;
    }

    const contained = overlapping.filter((cell) => cell.c0 === c && cell.c1 === c + 1);
    if (
      contained.length === 1 &&
      contained[0].kind === 'panel' &&
      contained[0].panelId &&
      !overlapping.some((cell) => cell.id !== contained[0].id && isFlexPanelCell(cell, 'col') && cell.c1 - cell.c0 === 1)
    ) {
      const child = panelsById.get(contained[0].panelId);
      if (child && (child.variant === 'standard' || child.state?.fixedWidth === true || colTrack.ownerPanelId === child.id)) {
        const spec = resolvePanelTrackSpec(child, 'col', defaultMinPx);
        const wouldTrapFlex = overlapping.some((cell) => {
          if (cell.id === contained[0].id || !isFlexPanelCell(cell, 'col')) return false;
          for (let k = cell.c0; k < cell.c1; k++) {
            if (k !== c && next.colTracks[k]?.fixedPx === null) return false;
          }
          return true;
        });
        if (
          !wouldTrapFlex &&
          spec.lockedIntrinsic &&
          spec.fixedPx !== null &&
          (!colTrack.lockedIntrinsic || colTrack.ownerPanelId !== child.id || colTrack.fixedPx !== spec.fixedPx)
        ) {
          colTrack.weight = 0;
          colTrack.fixedPx = spec.fixedPx;
          colTrack.minPx = spec.minPx;
          colTrack.lockedIntrinsic = true;
          colTrack.discreteSizes = spec.discreteSizes;
          colTrack.activeDiscreteIdx = spec.activeDiscreteIdx;
          colTrack.ownerPanelId = child.id;
          dirty = true;
        } else if (
          !spec.lockedIntrinsic &&
          (colTrack.lockedIntrinsic || colTrack.fixedPx !== null)
        ) {
          colTrack.fixedPx = null;
          colTrack.lockedIntrinsic = false;
          colTrack.discreteSizes = undefined;
          colTrack.activeDiscreteIdx = undefined;
          colTrack.ownerPanelId = child.id;
          colTrack.weight = colTrack.weight > 0 ? colTrack.weight : 1;
          colTrack.minPx = spec.minPx;
          dirty = true;
        }
      }
    }
  }

  for (let r = 0; r < next.rowTracks.length; r++) {
    const rowTrack = next.rowTracks[r];
    if (rowTrack.collapsed) continue;
    const isSubheaderRow = next.cells.some(
      (cell) => cell.kind === 'subheader' && cell.r0 === r && cell.r1 === r + 1
    );
    if (isSubheaderRow) continue;

    const overlapping = next.cells.filter(
      (cell) => cell.kind !== 'subheader' && cell.r0 <= r && cell.r1 > r
    );
    if (overlapping.length === 0) continue;

    const trappedFlexOccupant = overlapping.some((cell) => {
      if (!isFlexPanelCell(cell, 'row')) return false;
      for (let k = cell.r0; k < cell.r1; k++) {
        if (next.rowTracks[k]?.fixedPx === null) return false;
      }
      return true;
    });

    if (trappedFlexOccupant) {
      if (rowTrack.fixedPx !== null || rowTrack.lockedIntrinsic) {
        rowTrack.fixedPx = null;
        rowTrack.lockedIntrinsic = false;
        rowTrack.discreteSizes = undefined;
        rowTrack.activeDiscreteIdx = undefined;
        rowTrack.ownerPanelId = undefined;
        rowTrack.weight = rowTrack.weight > 0 ? rowTrack.weight : 1;
        rowTrack.minPx = Math.max(rowTrack.minPx ?? 0, defaultMinPx);
        dirty = true;
      }
      continue;
    }

    const contained = overlapping.filter((cell) => cell.r0 === r && cell.r1 === r + 1);
    if (
      contained.length === 1 &&
      contained[0].kind === 'panel' &&
      contained[0].panelId &&
      !overlapping.some((cell) => cell.id !== contained[0].id && isFlexPanelCell(cell, 'row') && cell.r1 - cell.r0 === 1)
    ) {
      const child = panelsById.get(contained[0].panelId);
      if (child && (child.variant === 'standard' || child.state?.fixedHeight === true || rowTrack.ownerPanelId === child.id)) {
        const spec = resolvePanelTrackSpec(child, 'row', defaultMinPx);
        const wouldTrapFlex = overlapping.some((cell) => {
          if (cell.id === contained[0].id || !isFlexPanelCell(cell, 'row')) return false;
          for (let k = cell.r0; k < cell.r1; k++) {
            if (k !== r && next.rowTracks[k]?.fixedPx === null) return false;
          }
          return true;
        });
        if (
          !wouldTrapFlex &&
          spec.lockedIntrinsic &&
          spec.fixedPx !== null &&
          (!rowTrack.lockedIntrinsic || rowTrack.ownerPanelId !== child.id || rowTrack.fixedPx !== spec.fixedPx)
        ) {
          rowTrack.weight = 0;
          rowTrack.fixedPx = spec.fixedPx;
          rowTrack.minPx = spec.minPx;
          rowTrack.lockedIntrinsic = true;
          rowTrack.discreteSizes = spec.discreteSizes;
          rowTrack.activeDiscreteIdx = spec.activeDiscreteIdx;
          rowTrack.ownerPanelId = child.id;
          dirty = true;
        } else if (
          !spec.lockedIntrinsic &&
          (rowTrack.lockedIntrinsic || rowTrack.fixedPx !== null)
        ) {
          rowTrack.fixedPx = null;
          rowTrack.lockedIntrinsic = false;
          rowTrack.discreteSizes = undefined;
          rowTrack.activeDiscreteIdx = undefined;
          rowTrack.ownerPanelId = child.id;
          rowTrack.weight = rowTrack.weight > 0 ? rowTrack.weight : 1;
          rowTrack.minPx = spec.minPx;
          dirty = true;
        }
      }
    }
  }

  return dirty ? next : grid;
}

/**
 * SYMMETRIC 2D TRACK-GRID INSERTION (Horizontal === Vertical)
 * Inserts `panelId` along any grid line (`axis`, `lineIdx`, `side`) spanning `[startIdx, endIdx)`.
 */
export function insertPanelIntoSeamGrid(
  grid: SeamGrid,
  panelId: string,
  target: SeamInsertTarget,
  options?: {
    readonly splitFraction?: number;
    readonly subheaderPx?: number;
    readonly minTrackPx?: number;
    readonly panelDescriptor?: CorePanelDescriptor;
    readonly hostPanelDescriptor?: CorePanelDescriptor;
  }
): SeamGrid | null {
  if (grid.cells.some((c) => c.kind === 'panel' && c.panelId === panelId)) {
    return null;
  }

  const { axis, lineIdx, side, startIdx, endIdx } = target;
  const subheaderPx = options?.subheaderPx ?? DEFAULT_SUBHEADER_PX;
  const minTrackPx = options?.minTrackPx ?? DEFAULT_MIN_TRACK_PX;

  const next = cloneSeamGrid(grid);
  const isHorizLine = axis === 'horizontal';
  const effectivePanelDescriptor =
    options?.panelDescriptor?.variant === 'standard' && !options.panelDescriptor.state?.lockOrientation
      ? {
          ...options.panelDescriptor,
          state: {
            ...options.panelDescriptor.state,
            orientation: isHorizLine ? ('row' as const) : ('col' as const),
          },
        }
      : options?.panelDescriptor;
  const trackSpec = resolvePanelTrackSpec(
    effectivePanelDescriptor,
    isHorizLine ? 'row' : 'col',
    minTrackPx
  );
  const isIntrinsicStd =
    options?.panelDescriptor?.variant === 'standard' &&
    (options.panelDescriptor.state?.sizing as PanelSizingSpec | undefined)?.dockedSizing === 'intrinsic';
  const isStdInCore =
    options?.hostPanelDescriptor?.variant === 'core' &&
    options?.panelDescriptor?.variant === 'standard' &&
    trackSpec.fixedPx === null;
  const baseFrac = options?.splitFraction ?? (isStdInCore ? 0.44 : 0.32);
  const frac = Math.min(0.75, Math.max(0.15, isStdInCore ? Math.max(0.44, baseFrac) : baseFrac));
  const tracks = isHorizLine ? next.rowTracks : next.colTracks;
  const isLowSide = side === 'top' || side === 'left';

  const getMain0 = (cell: MutableCell) => (isHorizLine ? cell.r0 : cell.c0);
  const getMain1 = (cell: MutableCell) => (isHorizLine ? cell.r1 : cell.c1);
  const setMain0 = (cell: MutableCell, v: number) => {
    if (isHorizLine) cell.r0 = v;
    else cell.c0 = v;
  };
  const setMain1 = (cell: MutableCell, v: number) => {
    if (isHorizLine) cell.r1 = v;
    else cell.c1 = v;
  };
  const getCross0 = (cell: MutableCell) => (isHorizLine ? cell.c0 : cell.r0);
  const getCross1 = (cell: MutableCell) => (isHorizLine ? cell.c1 : cell.r1);
  const overlapsCross = (cell: MutableCell) =>
    Math.min(getCross1(cell), endIdx) > Math.max(getCross0(cell), startIdx);

  const targetTrackIdx = isLowSide ? lineIdx : lineIdx - 1;
  const targetTrack = tracks[targetTrackIdx];
  if (!targetTrack) return null;

  let newMain0: number;
  let newMain1: number;

  const resolvedFlexMinPx =
    isStdInCore && !isIntrinsicStd
      ? Math.max(trackSpec.minPx, isHorizLine ? 100 : 140)
      : options?.panelDescriptor
        ? trackSpec.minPx
        : minTrackPx;

  const makeInsertedTrack = (flexWeight: number, fallbackMin: number): MutableTrack =>
    trackSpec.fixedPx !== null
      ? {
          id: nextSeamId(isHorizLine ? 'row' : 'col'),
          weight: 0,
          fixedPx: trackSpec.fixedPx,
          minPx: trackSpec.minPx,
          lockedIntrinsic: trackSpec.lockedIntrinsic,
          discreteSizes: trackSpec.discreteSizes,
          activeDiscreteIdx: trackSpec.activeDiscreteIdx,
          ownerPanelId: panelId,
        }
      : {
          id: nextSeamId(isHorizLine ? 'row' : 'col'),
          weight: flexWeight,
          fixedPx: null,
          minPx: options?.panelDescriptor ? resolvedFlexMinPx : fallbackMin,
          ownerPanelId: panelId,
        };

  if (targetTrack.fixedPx === null) {
    // CASE A: Flexible track -> split proportionally (or insert intrinsic track preserving full flex weight)
    const origW = targetTrack.weight || 1;
    const isFixedNew = trackSpec.fixedPx !== null;
    const newTrack = makeInsertedTrack(origW * frac, targetTrack.minPx ?? minTrackPx);
    const remTrack: MutableTrack = {
      ...targetTrack,
      id: nextSeamId(isHorizLine ? 'row' : 'col'),
      weight: isFixedNew ? origW : origW * (1 - frac),
      fixedPx: null,
      minPx: targetTrack.minPx ?? minTrackPx,
    };

    if (isLowSide) {
      tracks.splice(targetTrackIdx, 1, newTrack, remTrack);
      newMain0 = targetTrackIdx;
      newMain1 = targetTrackIdx + 1;

      for (const cell of next.cells) {
        const m0 = getMain0(cell);
        const m1 = getMain1(cell);
        if (m0 > targetTrackIdx) {
          setMain0(cell, m0 + 1);
          setMain1(cell, m1 + 1);
        } else if (m1 > targetTrackIdx) {
          if (m0 === lineIdx && overlapsCross(cell)) {
            setMain0(cell, m0 + 1);
            setMain1(cell, m1 + 1);
          } else {
            setMain1(cell, m1 + 1);
          }
        }
      }
    } else {
      tracks.splice(targetTrackIdx, 1, remTrack, newTrack);
      newMain0 = targetTrackIdx + 1;
      newMain1 = targetTrackIdx + 2;

      for (const cell of next.cells) {
        const m0 = getMain0(cell);
        const m1 = getMain1(cell);
        if (m0 > targetTrackIdx) {
          setMain0(cell, m0 + 1);
          setMain1(cell, m1 + 1);
        } else if (m1 > targetTrackIdx) {
          if (m1 === lineIdx && overlapsCross(cell)) {
            // Stays in remTrack
          } else {
            setMain1(cell, m1 + 1);
          }
        }
      }
    }
  } else {
    // CASE B: Fixed-size track (e.g. 32px Subheader row)
    const spanTouchingCells = next.cells.filter(
      (cell) =>
        (isLowSide ? getMain0(cell) === lineIdx : getMain1(cell) === lineIdx) &&
        overlapsCross(cell)
    );
    const nextFlexTrack = isLowSide ? tracks[lineIdx + 1] : null;
    const allSpanPastFixed =
      isLowSide &&
      Boolean(nextFlexTrack) &&
      nextFlexTrack!.fixedPx === null &&
      spanTouchingCells.length > 0 &&
      spanTouchingCells.every(
        (cell) => cell.kind !== 'subheader' && getMain1(cell) > lineIdx + 1
      );

    if (allSpanPastFixed && nextFlexTrack) {
      // Sub-case B1: Docking on top of tall cell(s) beside a fixed subheader row
      const flexIdx = lineIdx + 1;
      const origW = nextFlexTrack.weight || 1;
      const topFlex: MutableTrack = {
        id: nextSeamId(isHorizLine ? 'row' : 'col'),
        weight: origW * frac,
        fixedPx: null,
        minPx: nextFlexTrack.minPx ?? minTrackPx,
      };
      const remFlex: MutableTrack = {
        id: nextSeamId(isHorizLine ? 'row' : 'col'),
        weight: origW * (1 - frac),
        fixedPx: null,
        minPx: nextFlexTrack.minPx ?? minTrackPx,
      };
      tracks.splice(flexIdx, 1, topFlex, remFlex);

      newMain0 = lineIdx;
      newMain1 = flexIdx + 1;

      for (const cell of next.cells) {
        const m0 = getMain0(cell);
        const m1 = getMain1(cell);
        if (m0 > flexIdx) {
          setMain0(cell, m0 + 1);
          setMain1(cell, m1 + 1);
        } else if (m1 > flexIdx) {
          if (m0 === lineIdx && overlapsCross(cell)) {
            setMain0(cell, flexIdx + 1);
            setMain1(cell, m1 + 1);
          } else {
            setMain1(cell, m1 + 1);
          }
        }
      }
    } else {
      // Sub-case B2: Never crush fixed subheader -> insert fresh flexible track at lineIdx
      const rawFlex = tracks.reduce((sum, t) => sum + (t.fixedPx !== null ? 0 : t.weight), 0);
      const insIdx = lineIdx;
      const newTrack = makeInsertedTrack(rawFlex === 0 ? 1 : rawFlex * 0.36, minTrackPx);
      tracks.splice(insIdx, 0, newTrack);
      newMain0 = insIdx;
      newMain1 = insIdx + 1;

      for (const cell of next.cells) {
        const m0 = getMain0(cell);
        const m1 = getMain1(cell);

        if (m0 < insIdx && m1 > insIdx) {
          setMain1(cell, m1 + 1);
        } else if (m0 >= insIdx) {
          if (isLowSide && m0 === insIdx && !overlapsCross(cell)) {
            setMain1(cell, m1 + 1);
          } else {
            setMain0(cell, m0 + 1);
            setMain1(cell, m1 + 1);
          }
        } else if (m1 === insIdx && !isLowSide && !overlapsCross(cell)) {
          setMain1(cell, m1 + 1);
        }
      }
    }
  }

  const newCell: MutableCell = isHorizLine
    ? { id: nextSeamId('cell'), kind: 'panel', panelId, c0: startIdx, c1: endIdx, r0: newMain0, r1: newMain1 }
    : { id: nextSeamId('cell'), kind: 'panel', panelId, c0: newMain0, c1: newMain1, r0: startIdx, r1: endIdx };

  next.cells.push(newCell);
  compactSeamGridMut(next, subheaderPx);
  return next;
}

/**
 * DIVIDER PUSHING (`minSize` CASCADE):
 * Drags interior seam `seamIdx` (between track `seamIdx - 1` and `seamIdx`) by `deltaPx`.
 * When the immediate neighbor hits its `minPx`, surplus pixels cascade into downstream
 * flexible tracks along the axis rather than hard-stopping. Fixed tracks (`fixedPx !== null`)
 * are never crushed.
 */
export function resizeSeamTrackWithCascade(
  grid: SeamGrid,
  trackType: 'col' | 'row',
  seamIdx: number,
  deltaPx: number,
  totalAxisPx: number,
  defaultMinPx = DEFAULT_MIN_TRACK_PX
): SeamGrid {
  if (Math.abs(deltaPx) < 0.01 || totalAxisPx <= 0) return grid;

  const next = cloneSeamGrid(grid);
  const tracks = trackType === 'col' ? next.colTracks : next.rowTracks;
  const n = tracks.length;
  if (seamIdx <= 0 || seamIdx >= n) return grid;

  // 0. Check if an immediately adjacent track has discrete intrinsic steps (e.g. Photoshop Tools 46px <-> 80px)
  const leftTrack = tracks[seamIdx - 1];
  const rightTrack = tracks[seamIdx];
  const discreteTargetIdx =
    leftTrack.lockedIntrinsic && leftTrack.discreteSizes && leftTrack.discreteSizes.length > 1
      ? seamIdx - 1
      : rightTrack.lockedIntrinsic && rightTrack.discreteSizes && rightTrack.discreteSizes.length > 1
        ? seamIdx
        : -1;

  if (discreteTargetIdx !== -1 && Math.abs(deltaPx) >= 12) {
    const t = tracks[discreteTargetIdx];
    const sizes = t.discreteSizes!;
    const curPx = t.fixedPx ?? sizes[0];
    let curIdx = sizes.indexOf(curPx);
    if (curIdx === -1) curIdx = 0;
    const isLeftSide = discreteTargetIdx === seamIdx - 1;
    const stepDir = isLeftSide ? (deltaPx > 0 ? 1 : -1) : (deltaPx < 0 ? 1 : -1);
    const nextIdx = Math.max(0, Math.min(sizes.length - 1, curIdx + stepDir));
    if (nextIdx !== curIdx) {
      t.fixedPx = sizes[nextIdx];
      t.minPx = sizes[nextIdx];
      t.activeDiscreteIdx = nextIdx;
      return next;
    }
    return grid;
  }

  // Locate nearest flexible tracks on BOTH sides of the seam so panels docked above/beside
  // a fixed 32px subheader remain smoothly resizable while the fixed track rides rigidly.
  let prevFlexIdx = -1;
  for (let i = seamIdx - 1; i >= 0; i--) {
    if (tracks[i].fixedPx === null) {
      prevFlexIdx = i;
      break;
    }
  }
  let nextFlexIdx = -1;
  for (let i = seamIdx; i < n; i++) {
    if (tracks[i].fixedPx === null) {
      nextFlexIdx = i;
      break;
    }
  }
  if (prevFlexIdx < 0 || nextFlexIdx < 0) return grid;

  let totalFixedPx = 0;
  let totalFlexWeight = 0;
  for (let i = 0; i < n; i++) {
    if (tracks[i].fixedPx !== null) totalFixedPx += tracks[i].fixedPx!;
    else totalFlexWeight += tracks[i].weight > 0 ? tracks[i].weight : 1;
  }

  const availFlexPx = totalAxisPx - totalFixedPx;
  if (availFlexPx <= 1 || totalFlexWeight <= 0) return grid;

  const px: number[] = new Array(n);
  for (let i = 0; i < n; i++) {
    if (tracks[i].fixedPx !== null) {
      px[i] = tracks[i].fixedPx!;
    } else {
      const w = tracks[i].weight > 0 ? tracks[i].weight : 1;
      px[i] = (w / totalFlexWeight) * availFlexPx;
    }
  }

  const isCol = trackType === 'col';
  const getM0 = (cell: MutableCell) => (isCol ? cell.c0 : cell.r0);
  const getM1 = (cell: MutableCell) => (isCol ? cell.c1 : cell.r1);
  const setM0 = (cell: MutableCell, v: number) => {
    if (isCol) cell.c0 = v;
    else cell.r0 = v;
  };
  const setM1 = (cell: MutableCell, v: number) => {
    if (isCol) cell.c1 = v;
    else cell.r1 = v;
  };

  const hasContainedCell = (trackIdx: number): boolean =>
    next.cells.some((cell) => getM0(cell) === trackIdx && getM1(cell) === trackIdx + 1);

  const cellSpanPx = (cell: MutableCell): number => {
    let sum = 0;
    for (let k = getM0(cell); k < getM1(cell); k++) sum += px[k];
    return sum;
  };

  const cellMinPx = (cell: MutableCell): number => {
    if (cell.kind === 'subheader') return tracks[getM0(cell)]?.fixedPx ?? DEFAULT_SUBHEADER_PX;
    let best = 0;
    let hasTrackMin = false;
    for (let k = getM0(cell); k < getM1(cell); k++) {
      const t = tracks[k];
      if (t?.fixedPx !== null && t?.fixedPx !== undefined) {
        best = Math.max(best, t.fixedPx);
        hasTrackMin = true;
      } else if (t?.minPx !== undefined) {
        best = Math.max(best, t.minPx);
        hasTrackMin = true;
      }
    }
    return hasTrackMin ? best : defaultMinPx;
  };

  /**
   * Computes how much `px[shrinkIdx]` can shrink while `px[growIdx]` grows by the same amount
   * without violating any cell's minimum size. Cells that span BOTH `shrinkIdx` and `growIdx`
   * have constant total size (`-d + d = 0`) and impose zero restriction.
   */
  const maxShrinkTransfer = (shrinkIdx: number, growIdx: number): number => {
    let limit = px[shrinkIdx];
    if (limit <= 0) return 0;
    for (let j = 0; j < next.cells.length; j++) {
      const cell = next.cells[j];
      const m0 = getM0(cell);
      const m1 = getM1(cell);
      const containsShrink = m0 <= shrinkIdx && m1 > shrinkIdx;
      const containsGrow = m0 <= growIdx && m1 > growIdx;
      if (containsShrink && !containsGrow) {
        const slack = Math.max(0, cellSpanPx(cell) - cellMinPx(cell));
        if (slack < limit) limit = slack;
      }
    }
    return Math.max(0, limit);
  };

  let absorbed = 0;
  let curSeam = seamIdx;
  let swappedAny = false;

  if (deltaPx > 0) {
    // Pushing right / down
    let remaining = deltaPx;
    let guard = 0;
    while (remaining > 0.001 && guard++ < n + 2) {
      // Disjoint Seam Crossing: if track `curSeam` is a phantom overlap band (zero strictly
      // contained cells), shrink it to 0 without affecting straddling siblings, then swap
      // across the disjoint seam `curSeam + 1` so independent panes never push each other.
      if (
        curSeam < n &&
        curSeam - 1 >= 0 &&
        tracks[curSeam].fixedPx === null &&
        tracks[curSeam - 1].fixedPx === null &&
        !hasContainedCell(curSeam)
      ) {
        const take = Math.min(remaining, maxShrinkTransfer(curSeam, curSeam - 1));
        if (take > 0) {
          px[curSeam] -= take;
          px[curSeam - 1] += take;
          absorbed += take;
          remaining -= take;
        }
        if (px[curSeam] <= 0.01 && remaining > 0.001 && curSeam + 1 < n) {
          const a = curSeam;
          const b = curSeam + 1;
          for (let j = 0; j < next.cells.length; j++) {
            const cell = next.cells[j];
            const m0 = getM0(cell);
            const m1 = getM1(cell);
            if (m0 === a) setM0(cell, b);
            else if (m0 === b) setM0(cell, a);
            if (m1 === a) setM1(cell, b);
            else if (m1 === b) setM1(cell, a);
          }
          curSeam = b;
          swappedAny = true;
          continue;
        }
        if (take <= 0.001) break;
        continue;
      }

      // Standard Divider Pushing cascade from `curSeam` onward
      let localPrev = -1;
      for (let i = curSeam - 1; i >= 0; i--) {
        if (tracks[i].fixedPx === null) {
          localPrev = i;
          break;
        }
      }
      let localNext = -1;
      for (let i = curSeam; i < n; i++) {
        if (tracks[i].fixedPx === null) {
          localNext = i;
          break;
        }
      }
      if (localPrev < 0 || localNext < 0) break;

      let stepAbsorbed = 0;
      for (let i = localNext; i < n && remaining > 0.001; i++) {
        if (tracks[i].fixedPx !== null) continue;
        const reclaimable = hasContainedCell(i)
          ? maxShrinkTransfer(i, localPrev)
          : maxShrinkTransfer(i, localPrev);
        const take = Math.min(remaining, reclaimable);
        if (take > 0) {
          px[i] -= take;
          stepAbsorbed += take;
          remaining -= take;
        }
      }
      px[localPrev] += stepAbsorbed;
      absorbed += stepAbsorbed;
      if (stepAbsorbed <= 0.001) break;
    }
  } else {
    // Pushing left / up
    let remaining = -deltaPx;
    let guard = 0;
    while (remaining > 0.001 && guard++ < n + 2) {
      // Disjoint Seam Crossing: if track `curSeam - 1` is a phantom overlap band (zero strictly
      // contained cells), shrink it to 0 and swap across disjoint seam `curSeam - 1`.
      if (
        curSeam - 1 >= 0 &&
        curSeam < n &&
        tracks[curSeam - 1].fixedPx === null &&
        tracks[curSeam].fixedPx === null &&
        !hasContainedCell(curSeam - 1)
      ) {
        const take = Math.min(remaining, maxShrinkTransfer(curSeam - 1, curSeam));
        if (take > 0) {
          px[curSeam - 1] -= take;
          px[curSeam] += take;
          absorbed += take;
          remaining -= take;
        }
        if (px[curSeam - 1] <= 0.01 && remaining > 0.001 && curSeam - 1 > 0) {
          const a = curSeam - 1;
          const b = curSeam;
          for (let j = 0; j < next.cells.length; j++) {
            const cell = next.cells[j];
            const m0 = getM0(cell);
            const m1 = getM1(cell);
            if (m0 === a) setM0(cell, b);
            else if (m0 === b) setM0(cell, a);
            if (m1 === a) setM1(cell, b);
            else if (m1 === b) setM1(cell, a);
          }
          curSeam = a;
          swappedAny = true;
          continue;
        }
        if (take <= 0.001) break;
        continue;
      }

      // Standard Divider Pushing cascade from `curSeam - 1` backward
      let localPrev = -1;
      for (let i = curSeam - 1; i >= 0; i--) {
        if (tracks[i].fixedPx === null) {
          localPrev = i;
          break;
        }
      }
      let localNext = -1;
      for (let i = curSeam; i < n; i++) {
        if (tracks[i].fixedPx === null) {
          localNext = i;
          break;
        }
      }
      if (localPrev < 0 || localNext < 0) break;

      let stepAbsorbed = 0;
      for (let i = localPrev; i >= 0 && remaining > 0.001; i--) {
        if (tracks[i].fixedPx !== null) continue;
        const reclaimable = maxShrinkTransfer(i, localNext);
        const take = Math.min(remaining, reclaimable);
        if (take > 0) {
          px[i] -= take;
          stepAbsorbed += take;
          remaining -= take;
        }
      }
      px[localNext] += stepAbsorbed;
      absorbed += stepAbsorbed;
      if (stepAbsorbed <= 0.001) break;
    }
  }

  if (absorbed <= 0.001 && !swappedAny) return grid;

  // Convert back to normalized weights preserving totalFlexWeight
  for (let i = 0; i < n; i++) {
    if (tracks[i].fixedPx === null) {
      tracks[i].weight = Math.max(0.0001, (px[i] / availFlexPx) * totalFlexWeight);
    }
  }

  return next;
}

/**
 * Pure geometric track position solver (used by headless tests and non-DOM hosts).
 */
export function computeSeamTrackCoords(
  grid: SeamGrid,
  gridRect: Rect
): { readonly gridRect: Rect; readonly colPos: number[]; readonly rowPos: number[] } {
  const computeAxis = (tracks: readonly SeamTrack[], start: number, totalSize: number): number[] => {
    let totalFixed = 0;
    let totalFlex = 0;
    for (let i = 0; i < tracks.length; i++) {
      if (tracks[i].fixedPx !== null) totalFixed += tracks[i].fixedPx!;
      else totalFlex += tracks[i].weight > 0 ? tracks[i].weight : 1;
    }
    const availFlex = Math.max(0, totalSize - totalFixed);
    const pos: number[] = [start];
    let cursor = start;
    for (let i = 0; i < tracks.length; i++) {
      const size =
        tracks[i].fixedPx !== null
          ? tracks[i].fixedPx!
          : totalFlex > 0
            ? ((tracks[i].weight > 0 ? tracks[i].weight : 1) / totalFlex) * availFlex
            : availFlex / Math.max(1, tracks.length);
      cursor += size;
      pos.push(i === tracks.length - 1 ? start + totalSize : cursor);
    }
    return pos;
  };

  return {
    gridRect,
    colPos: computeAxis(grid.colTracks, gridRect.x, gridRect.width),
    rowPos: computeAxis(grid.rowTracks, gridRect.y, gridRect.height),
  };
}

/**
 * Mathematical tiling invariant verifier:
 * Guarantees every unit cell (c, r) in [0..cols) x [0..rows) is covered by EXACTLY one SeamCell
 * with zero gaps, zero overlaps, and valid in-bounds indices.
 */
export function validateSeamGridTiling(grid: SeamGrid): { valid: boolean; error?: string } {
  const cols = grid.colTracks.length;
  const rows = grid.rowTracks.length;
  if (cols < 1 || rows < 1) {
    return { valid: false, error: `Invalid track counts: cols=${cols}, rows=${rows}` };
  }

  const counts: number[][] = Array.from({ length: rows }, () => new Array(cols).fill(0));

  for (const cell of grid.cells) {
    if (
      cell.c0 < 0 ||
      cell.c1 > cols ||
      cell.c0 >= cell.c1 ||
      cell.r0 < 0 ||
      cell.r1 > rows ||
      cell.r0 >= cell.r1
    ) {
      return {
        valid: false,
        error: `Out-of-bounds cell ${cell.id}: c[${cell.c0}..${cell.c1}) r[${cell.r0}..${cell.r1}) in ${cols}x${rows}`,
      };
    }

    for (let r = cell.r0; r < cell.r1; r++) {
      for (let c = cell.c0; c < cell.c1; c++) {
        counts[r][c] += 1;
        if (counts[r][c] > 1) {
          return { valid: false, error: `Overlap detected at (c=${c}, r=${r}) via cell ${cell.id}` };
        }
      }
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (counts[r][c] !== 1) {
        return { valid: false, error: `Uncovered gap detected at (c=${c}, r=${r})` };
      }
    }
  }

  return { valid: true };
}

export function collectSeamGridPanelIds(grid: SeamGrid | null | undefined): string[] {
  if (!grid) return [];
  const ids: string[] = [];
  for (let i = 0; i < grid.cells.length; i++) {
    const cell = grid.cells[i];
    if (cell.kind === 'panel' && cell.panelId) {
      ids.push(cell.panelId);
    }
  }
  return ids;
}

/**
 * Hydrates a canonical SeamGrid from legacy zone-bucketed child panels (`top`, `left`, `center`, `right`, `bottom`).
 */
export function hydrateSeamGridFromPanels(
  variant: PanelVariant,
  dockedChildren: readonly CorePanelDescriptor[],
  options: DefaultSeamGridOptions & { readonly hideOriginalContent?: boolean } = {}
): SeamGrid {
  const defaultHasSubheader = variant === 'core' || variant === 'app-frame';
  const hasSubheaderRow = options.hasSubheaderRow ?? defaultHasSubheader;
  const subheaderPx = options.subheaderPx ?? DEFAULT_SUBHEADER_PX;
  const minTrackPx =
    options.minTrackPx ??
    (variant === 'standard' || variant === 'window' ? 0 : DEFAULT_MIN_TRACK_PX);
  const hideSelf = options.hideOriginalContent ?? (variant === 'app-frame' || variant === 'window');

  const top: CorePanelDescriptor[] = [];
  const left: CorePanelDescriptor[] = [];
  const center: CorePanelDescriptor[] = [];
  const right: CorePanelDescriptor[] = [];
  const bottom: CorePanelDescriptor[] = [];

  for (let i = 0; i < dockedChildren.length; i++) {
    const c = dockedChildren[i];
    if (c.zone === 'floating') continue;
    if (c.zone === 'top') top.push(c);
    else if (c.zone === 'left') left.push(c);
    else if (c.zone === 'right') right.push(c);
    else if (c.zone === 'bottom') bottom.push(c);
    else center.push(c);
  }

  // If no docked children at all, return standard default grid
  if (top.length === 0 && left.length === 0 && center.length === 0 && right.length === 0 && bottom.length === 0) {
    return createDefaultSeamGrid(variant, { hasSubheaderRow, subheaderPx, minTrackPx });
  }

  // Build base grid: optionally Row 0 subheader, then body area
  let grid: SeamGrid = createDefaultSeamGrid(variant, { hasSubheaderRow, subheaderPx, minTrackPx });

  // Place primary center panels (replacing self-body when hideSelf is true, or splitting beside self-body)
  if (hideSelf && center.length > 0) {
    const next = cloneSeamGrid(grid);
    const selfIdx = next.cells.findIndex((c) => c.kind === 'self-body');
    if (selfIdx !== -1) {
      next.cells[selfIdx] = {
        ...next.cells[selfIdx],
        kind: 'panel',
        panelId: center[0].id,
      };
      const colSpec = resolvePanelTrackSpec(center[0], 'col', minTrackPx);
      if (colSpec.fixedPx !== null && next.colTracks[next.cells[selfIdx].c0]) {
        next.colTracks[next.cells[selfIdx].c0] = {
          ...next.colTracks[next.cells[selfIdx].c0],
          weight: 0,
          fixedPx: colSpec.fixedPx,
          minPx: colSpec.minPx,
          lockedIntrinsic: colSpec.lockedIntrinsic,
          discreteSizes: colSpec.discreteSizes,
          activeDiscreteIdx: colSpec.activeDiscreteIdx,
          ownerPanelId: center[0].id,
        };
      }
      const rowSpec = resolvePanelTrackSpec(center[0], 'row', minTrackPx);
      if (rowSpec.fixedPx !== null && next.rowTracks[next.cells[selfIdx].r0]) {
        next.rowTracks[next.cells[selfIdx].r0] = {
          ...next.rowTracks[next.cells[selfIdx].r0],
          weight: 0,
          fixedPx: rowSpec.fixedPx,
          minPx: rowSpec.minPx,
          lockedIntrinsic: rowSpec.lockedIntrinsic,
          discreteSizes: rowSpec.discreteSizes,
          activeDiscreteIdx: rowSpec.activeDiscreteIdx,
          ownerPanelId: center[0].id,
        };
      }
    }
    grid = next;
    for (let i = 1; i < center.length; i++) {
      const rStart = hasSubheaderRow ? 1 : 0;
      const inserted = insertPanelIntoSeamGrid(
        grid,
        center[i].id,
        { axis: 'vertical', lineIdx: grid.colTracks.length, side: 'right', startIdx: rStart, endIdx: grid.rowTracks.length },
        { splitFraction: 0.5, subheaderPx, minTrackPx, panelDescriptor: center[i] }
      );
      if (inserted) grid = inserted;
    }
  } else if (!hideSelf && center.length > 0) {
    for (let i = 0; i < center.length; i++) {
      const rStart = hasSubheaderRow ? 1 : 0;
      const inserted = insertPanelIntoSeamGrid(
        grid,
        center[i].id,
        { axis: 'vertical', lineIdx: grid.colTracks.length, side: 'right', startIdx: rStart, endIdx: grid.rowTracks.length },
        { splitFraction: 0.5, subheaderPx, minTrackPx, panelDescriptor: center[i] }
      );
      if (inserted) grid = inserted;
    }
  }

  // Hydrate bottom panels
  for (let i = 0; i < bottom.length; i++) {
    const inserted = insertPanelIntoSeamGrid(
      grid,
      bottom[i].id,
      { axis: 'horizontal', lineIdx: grid.rowTracks.length, side: 'bottom', startIdx: 0, endIdx: grid.colTracks.length },
      { splitFraction: 0.26, subheaderPx, minTrackPx, panelDescriptor: bottom[i] }
    );
    if (inserted) grid = inserted;
  }

  // Insert left panels (below subheader row if present)
  const bodyRowStart = hasSubheaderRow ? 1 : 0;
  for (let i = 0; i < left.length; i++) {
    const inserted = insertPanelIntoSeamGrid(
      grid,
      left[i].id,
      { axis: 'vertical', lineIdx: 0, side: 'left', startIdx: bodyRowStart, endIdx: grid.rowTracks.length },
      { splitFraction: 0.22, subheaderPx, minTrackPx, panelDescriptor: left[i] }
    );
    if (inserted) grid = inserted;
  }

  // Insert right panels (below subheader row if present)
  for (let i = 0; i < right.length; i++) {
    const inserted = insertPanelIntoSeamGrid(
      grid,
      right[i].id,
      { axis: 'vertical', lineIdx: grid.colTracks.length, side: 'right', startIdx: bodyRowStart, endIdx: grid.rowTracks.length },
      { splitFraction: 0.24, subheaderPx, minTrackPx, panelDescriptor: right[i] }
    );
    if (inserted) grid = inserted;
  }

  // Insert top panels (under subheader if present, or at r=0)
  for (let i = 0; i < top.length; i++) {
    const inserted = insertPanelIntoSeamGrid(
      grid,
      top[i].id,
      { axis: 'horizontal', lineIdx: bodyRowStart, side: 'top', startIdx: 0, endIdx: grid.colTracks.length },
      { splitFraction: 0.22, subheaderPx, minTrackPx, panelDescriptor: top[i] }
    );
    if (inserted) grid = inserted;
  }

  // If hideSelf was true and center was empty, remove any leftover placeholder self-body cell if other panels exist
  if (hideSelf && center.length === 0 && grid.cells.some((c) => c.kind === 'panel')) {
    const next = cloneSeamGrid(grid);
    const selfIdx = next.cells.findIndex((c) => c.kind === 'self-body');
    if (selfIdx !== -1) {
      removeCellIndexMut(next, selfIdx, subheaderPx);
    }
    grid = next;
  }

  return compactSeamGrid(grid, subheaderPx);
}

/**
 * Updates an intrinsic/fixed track size for a docked panel (e.g. toggling Photoshop Tools
 * between 1-column 46px and 2-column 80px while docked).
 */
export function setSeamPanelFixedSize(
  grid: SeamGrid,
  panelId: string,
  widthPx?: number,
  heightPx?: number
): SeamGrid {
  const cell = grid.cells.find((c) => c.kind === 'panel' && c.panelId === panelId);
  if (!cell) return grid;

  const next = cloneSeamGrid(grid);
  let changed = false;

  if (typeof widthPx === 'number' && widthPx > 0 && cell.c1 - cell.c0 === 1) {
    const track = next.colTracks[cell.c0];
    if (track && track.lockedIntrinsic) {
      if (track.fixedPx !== widthPx) {
        track.fixedPx = widthPx;
        track.minPx = widthPx;
        if (track.discreteSizes) {
          const idx = track.discreteSizes.indexOf(widthPx);
          if (idx !== -1) track.activeDiscreteIdx = idx;
        }
        changed = true;
      }
    }
  }

  if (typeof heightPx === 'number' && heightPx > 0 && cell.r1 - cell.r0 === 1) {
    const track = next.rowTracks[cell.r0];
    if (track && track.lockedIntrinsic) {
      if (track.fixedPx !== heightPx) {
        track.fixedPx = heightPx;
        track.minPx = heightPx;
        if (track.discreteSizes) {
          const idx = track.discreteSizes.indexOf(heightPx);
          if (idx !== -1) track.activeDiscreteIdx = idx;
        }
        changed = true;
      }
    }
  }

  return changed ? next : grid;
}

export interface WindowMinSizeResult {
  readonly minWidth: number;
  readonly minHeight: number;
  readonly hasOnlyCore: boolean;
  readonly hasOnlyStandard: boolean;
  readonly hasEmptyCanvasCol: boolean;
  readonly hasEmptyCanvasRow: boolean;
}

/**
 * Solves the hybrid minimum bounding size & empty-canvas semantics of a docked `window` container:
 * - Only `core` children -> zero empty canvas spacing; core children fill 100%.
 * - Only `standard` children -> children hold exact intrinsic sizes; expanding window reveals empty body canvas.
 * - Mixed (`core` + `standard`) -> `standard` holds exact intrinsic sizes; `core` fills remaining space.
 */
export function computeWindowMinSize(
  windowGrid: SeamGrid | undefined,
  childPanels: readonly CorePanelDescriptor[],
  allGrids?: Readonly<Record<string, SeamGrid>>
): WindowMinSizeResult {
  if (!windowGrid || childPanels.length === 0) {
    return {
      minWidth: DEFAULT_MIN_TRACK_PX,
      minHeight: DEFAULT_MIN_TRACK_PX,
      hasOnlyCore: false,
      hasOnlyStandard: false,
      hasEmptyCanvasCol: false,
      hasEmptyCanvasRow: false,
    };
  }

  let coreCount = 0;
  let stdCount = 0;
  for (let i = 0; i < childPanels.length; i++) {
    const v = childPanels[i].variant;
    if (v === 'standard') stdCount++;
    else coreCount++;
  }

  const colMinForTrack = (c: number): number => {
    const tr = windowGrid.colTracks[c];
    if (!tr) return 0;
    if (tr.fixedPx !== null) return tr.fixedPx;
    let best = tr.minPx ?? 0;
    for (const cell of windowGrid.cells) {
      if (cell.kind === 'panel' && cell.panelId && cell.c0 === c && cell.c1 === c + 1) {
        const child = childPanels.find((p) => p.id === cell.panelId);
        if (child?.variant === 'window' && allGrids?.[child.id]) {
          const grandChildren = childPanels;
          const nested = computeWindowMinSize(allGrids[child.id], grandChildren, allGrids);
          best = Math.max(best, nested.minWidth);
        } else {
          const spec = resolvePanelTrackSpec(child, 'col');
          best = Math.max(best, spec.fixedPx ?? spec.minPx);
        }
      }
    }
    return best;
  };

  const rowMinForTrack = (r: number): number => {
    const tr = windowGrid.rowTracks[r];
    if (!tr) return 0;
    if (tr.fixedPx !== null) return tr.fixedPx;
    let best = tr.minPx ?? 0;
    for (const cell of windowGrid.cells) {
      if (cell.kind === 'panel' && cell.panelId && cell.r0 === r && cell.r1 === r + 1) {
        const child = childPanels.find((p) => p.id === cell.panelId);
        const spec = resolvePanelTrackSpec(child, 'row');
        best = Math.max(best, spec.fixedPx ?? spec.minPx);
      }
    }
    return best;
  };

  let minWidth = 0;
  let allColsFixed = true;
  for (let c = 0; c < windowGrid.colTracks.length; c++) {
    if (windowGrid.colTracks[c].fixedPx === null) allColsFixed = false;
    minWidth += colMinForTrack(c);
  }

  let minHeight = 0;
  let allRowsFixed = true;
  for (let r = 0; r < windowGrid.rowTracks.length; r++) {
    if (windowGrid.rowTracks[r].fixedPx === null) allRowsFixed = false;
    minHeight += rowMinForTrack(r);
  }

  return {
    minWidth: Math.max(32, minWidth),
    minHeight: Math.max(32, minHeight),
    hasOnlyCore: coreCount > 0 && stdCount === 0,
    hasOnlyStandard: stdCount > 0 && coreCount === 0,
    hasEmptyCanvasCol: stdCount > 0 && coreCount === 0 && allColsFixed,
    hasEmptyCanvasRow: stdCount > 0 && coreCount === 0 && allRowsFixed,
  };
}

/**
 * Deep Collapsing (Docked Track Fold):
 * Converts the track hosting `panelId` along `axis` into a slim fixed rail (`railPx`),
 * saving its prior weight/fixedPx so sibling flex tracks expand cleanly to fill freed space.
 */
export function collapseSeamCell(
  grid: SeamGrid,
  panelId: string,
  axis: 'horizontal' | 'vertical',
  railPx = DEFAULT_DEEP_COLLAPSE_RAIL_PX
): SeamGrid {
  const cell = grid.cells.find((c) => c.kind === 'panel' && c.panelId === panelId);
  if (!cell) return grid;

  const next = cloneSeamGrid(grid);
  const tryCollapseAxis = (targetAxis: 'horizontal' | 'vertical'): boolean => {
    const tracks = targetAxis === 'horizontal' ? next.rowTracks : next.colTracks;
    const idx = targetAxis === 'horizontal' ? cell.r0 : cell.c0;
    const spanEnd = targetAxis === 'horizontal' ? cell.r1 : cell.c1;
    if (spanEnd - idx !== 1) return false;
    const track = tracks[idx];
    if (!track || track.collapsed) return false;
    // Never fold the sole remaining track in an axis without siblings
    if (tracks.length <= 1) return false;
    // Never fold an axis when another non-subheader panel shares the exact same track
    // (e.g. a split right sidebar shares col[2]; each half must fold horizontally instead of crushing its neighbor)
    const hasSharedTrackSibling = next.cells.some((other) => {
      if (other.id === cell.id || other.kind === 'subheader') return false;
      return targetAxis === 'horizontal'
        ? other.r0 === idx && other.r1 === idx + 1
        : other.c0 === idx && other.c1 === idx + 1;
    });
    if (hasSharedTrackSibling) return false;

    track.restoredWeight = track.weight;
    track.restoredFixedPx = track.fixedPx;
    track.weight = 0;
    track.fixedPx = railPx;
    track.collapsed = true;
    track.collapsedByPanelId = panelId;
    return true;
  };

  if (tryCollapseAxis(axis)) return next;
  const altAxis: 'horizontal' | 'vertical' = axis === 'horizontal' ? 'vertical' : 'horizontal';
  if (tryCollapseAxis(altAxis)) return next;

  return grid;
}

/**
 * Restores exact prior weights/fixedPx when expanding a Deep-Collapsed docked track.
 */
export function expandSeamCell(grid: SeamGrid, panelId: string): SeamGrid {
  const next = cloneSeamGrid(grid);
  let changed = false;

  for (const trackList of [next.colTracks, next.rowTracks]) {
    for (let i = 0; i < trackList.length; i++) {
      const t = trackList[i];
      if (t.collapsed && t.collapsedByPanelId === panelId) {
        t.fixedPx = t.restoredFixedPx ?? null;
        t.weight = t.restoredWeight ?? (t.fixedPx === null ? 1 : 0);
        t.collapsed = false;
        t.collapsedByPanelId = undefined;
        t.restoredWeight = undefined;
        t.restoredFixedPx = undefined;
        changed = true;
      }
    }
  }

  return changed ? next : grid;
}

/**
 * Non-destructive Fullscreen SeamGrid projection:
 * Keeps AppFrame's Row-0 subheader, the fullscreen target panel (and its ancestors/window children),
 * and any docked panel tagged `state.visibleInFocusMode === true` in their exact docked slots,
 * while temporarily suppressing all other docked panels so the target fills all remaining space.
 * The stored SeamGrid is NEVER mutated — exiting fullscreen restores every split 100% intact.
 */
export function projectFullscreenSeamGrid(
  grid: SeamGrid,
  panelsById: ReadonlyMap<string, CorePanelDescriptor>,
  fullscreenPanelId: string
): SeamGrid {
  const keepIds = new Set<string>();

  const addWithAncestors = (id: string) => {
    let cur: string | undefined = id;
    let guard = 0;
    while (cur && guard++ < 32) {
      keepIds.add(cur);
      const p = panelsById.get(cur);
      cur = p?.parentId;
    }
  };

  addWithAncestors(fullscreenPanelId);
  for (const p of panelsById.values()) {
    if (p.state?.visibleInFocusMode === true) {
      addWithAncestors(p.id);
    }
  }

  // Only project if this grid actually contains the fullscreen panel or its ancestor
  const hasTarget = grid.cells.some(
    (c) => c.kind === 'panel' && c.panelId && keepIds.has(c.panelId)
  );
  if (!hasTarget) return grid;

  let projected: SeamGrid = cloneSeamGrid(grid);
  const toSuppress = grid.cells
    .filter((c) => c.kind === 'panel' && c.panelId && !keepIds.has(c.panelId))
    .map((c) => c.panelId!);

  for (const panelId of toSuppress) {
    projected = removePanelFromSeamGrid(projected, panelId);
  }

  return projected;
}
