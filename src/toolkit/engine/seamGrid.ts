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
  PanelVariant,
  Rect,
  SeamCell,
  SeamGrid,
  SeamInsertTarget,
  SeamTrack,
} from './types';

export const DEFAULT_SUBHEADER_PX = 32;
export const DEFAULT_MIN_TRACK_PX = 80;

let seamSeq = 1;
function nextSeamId(prefix: string): string {
  return `${prefix}-${seamSeq++}`;
}

interface MutableTrack {
  id: string;
  weight: number;
  fixedPx: number | null;
  minPx?: number;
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
  const minTrackPx = options.minTrackPx ?? DEFAULT_MIN_TRACK_PX;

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

  // 3. Merge adjacent columns with no vertical border between them
  let merged = true;
  while (merged) {
    merged = false;
    for (let c = 0; c < grid.colTracks.length - 1; c++) {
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

  // 4. Preserve fixedPx on subheader row strictly when a subheader cell spans that 1 row
  //    (Must run BEFORE merging adjacent borderless rows so a freed subheader track merges cleanly!)
  for (let r = 0; r < grid.rowTracks.length; r++) {
    const hasSubInRow = grid.cells.some(
      (cell) => cell.kind === 'subheader' && cell.r0 === r && cell.r1 === r + 1
    );
    if (hasSubInRow) {
      grid.rowTracks[r].fixedPx = subheaderPx;
      grid.rowTracks[r].weight = 0;
    } else if (grid.rowTracks[r].fixedPx !== null) {
      grid.rowTracks[r].fixedPx = null;
      grid.rowTracks[r].weight = 0.35;
      grid.rowTracks[r].minPx = grid.rowTracks[r].minPx ?? DEFAULT_MIN_TRACK_PX;
    }
  }

  // 5. Merge adjacent rows of same track type (flex/flex or fixed/fixed) with no horizontal border
  merged = true;
  while (merged) {
    merged = false;
    for (let r = 0; r < grid.rowTracks.length - 1; r++) {
      const t1 = grid.rowTracks[r];
      const t2 = grid.rowTracks[r + 1];
      if (Boolean(t1.fixedPx) !== Boolean(t2.fixedPx)) continue;
      const seam = r + 1;
      const hasBorder = grid.cells.some((cell) => cell.r0 === seam || cell.r1 === seam);
      if (!hasBorder) {
        if (t1.fixedPx !== null && t2.fixedPx !== null) t1.fixedPx += t2.fixedPx;
        else t1.weight += t2.weight;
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

function removeCellIndexMut(grid: MutableGrid, cellIdx: number, subheaderPx = DEFAULT_SUBHEADER_PX): void {
  const target = grid.cells.splice(cellIdx, 1)[0];
  if (!target) return;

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

  // 1. Expand Left neighbors rightward
  const leftNeighbors = grid.cells.filter((n) => n.c1 === c0 && n.r0 >= r0 && n.r1 <= r1);
  if (coversIntervalExactly(leftNeighbors.map((n) => [n.r0, n.r1]), r0, r1)) {
    leftNeighbors.forEach((n) => { n.c1 = c1; });
    filled = true;
  }

  // 2. Expand Right neighbors leftward
  if (!filled) {
    const rightNeighbors = grid.cells.filter((n) => n.c0 === c1 && n.r0 >= r0 && n.r1 <= r1);
    if (coversIntervalExactly(rightNeighbors.map((n) => [n.r0, n.r1]), r0, r1)) {
      rightNeighbors.forEach((n) => { n.c0 = c0; });
      filled = true;
    }
  }

  // 3. Expand Bottom neighbors upward (never stretch Subheader vertically)
  if (!filled) {
    const bottomNeighbors = grid.cells.filter(
      (n) => n.r0 === r1 && n.c0 >= c0 && n.c1 <= c1 && n.kind !== 'subheader'
    );
    if (coversIntervalExactly(bottomNeighbors.map((n) => [n.c0, n.c1]), c0, c1)) {
      bottomNeighbors.forEach((n) => { n.r0 = r0; });
      filled = true;
    }
  }

  // 4. Expand Top neighbors downward (never stretch Subheader vertically)
  if (!filled) {
    const topNeighbors = grid.cells.filter(
      (n) => n.r1 === r0 && n.c0 >= c0 && n.c1 <= c1 && n.kind !== 'subheader'
    );
    if (coversIntervalExactly(topNeighbors.map((n) => [n.c0, n.c1]), c0, c1)) {
      topNeighbors.forEach((n) => { n.r1 = r1; });
      filled = true;
    }
  }

  // 5. Collapse freed row/column track band
  if (!filled) {
    filled = tryTrackBandCollapse(grid, target);
  }

  // 6. Pinwheel pivot collapse if enclosed by overhanging cells on all 4 sides
  if (!filled) {
    filled = tryPinwheelCollapse(grid, target);
  }

  // 7. Safety net: replace hole with self-body so rectangular tiling NEVER breaks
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
 * SYMMETRIC 2D TRACK-GRID INSERTION (Horizontal === Vertical)
 * Inserts `panelId` along any grid line (`axis`, `lineIdx`, `side`) spanning `[startIdx, endIdx)`.
 */
export function insertPanelIntoSeamGrid(
  grid: SeamGrid,
  panelId: string,
  target: SeamInsertTarget,
  options?: { readonly splitFraction?: number; readonly subheaderPx?: number; readonly minTrackPx?: number }
): SeamGrid | null {
  if (grid.cells.some((c) => c.kind === 'panel' && c.panelId === panelId)) {
    return null;
  }

  const { axis, lineIdx, side, startIdx, endIdx } = target;
  const frac = Math.min(0.75, Math.max(0.15, options?.splitFraction ?? 0.32));
  const subheaderPx = options?.subheaderPx ?? DEFAULT_SUBHEADER_PX;
  const minTrackPx = options?.minTrackPx ?? DEFAULT_MIN_TRACK_PX;

  const next = cloneSeamGrid(grid);
  const isHorizLine = axis === 'horizontal';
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

  if (targetTrack.fixedPx === null) {
    // CASE A: Flexible track -> split targetTrack proportionally
    const origW = targetTrack.weight || 1;
    const newTrack: MutableTrack = {
      id: nextSeamId(isHorizLine ? 'row' : 'col'),
      weight: origW * frac,
      fixedPx: null,
      minPx: targetTrack.minPx ?? minTrackPx,
    };
    const remTrack: MutableTrack = {
      id: nextSeamId(isHorizLine ? 'row' : 'col'),
      weight: origW * (1 - frac),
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
      const totalFlex = tracks.reduce((sum, t) => sum + (t.fixedPx !== null ? 0 : t.weight), 0) || 1;
      const insIdx = lineIdx;
      const newTrack: MutableTrack = {
        id: nextSeamId(isHorizLine ? 'row' : 'col'),
        weight: totalFlex * 0.36,
        fixedPx: null,
        minPx: minTrackPx,
      };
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

  let absorbed = 0;

  if (deltaPx > 0) {
    // Pushing right / down: shrink flex tracks[nextFlexIdx .. n-1], grow tracks[prevFlexIdx]
    let remaining = deltaPx;
    for (let i = nextFlexIdx; i < n && remaining > 0.001; i++) {
      if (tracks[i].fixedPx !== null) continue;
      const minPx = tracks[i].minPx ?? defaultMinPx;
      const reclaimable = Math.max(0, px[i] - minPx);
      const take = Math.min(remaining, reclaimable);
      if (take > 0) {
        px[i] -= take;
        absorbed += take;
        remaining -= take;
      }
    }
    px[prevFlexIdx] += absorbed;
  } else {
    // Pushing left / up: shrink flex tracks[prevFlexIdx .. 0], grow tracks[nextFlexIdx]
    let remaining = -deltaPx;
    for (let i = prevFlexIdx; i >= 0 && remaining > 0.001; i--) {
      if (tracks[i].fixedPx !== null) continue;
      const minPx = tracks[i].minPx ?? defaultMinPx;
      const reclaimable = Math.max(0, px[i] - minPx);
      const take = Math.min(remaining, reclaimable);
      if (take > 0) {
        px[i] -= take;
        absorbed += take;
        remaining -= take;
      }
    }
    px[nextFlexIdx] += absorbed;
  }

  if (absorbed <= 0.001) return grid;

  // Convert back to normalized weights preserving totalFlexWeight
  for (let i = 0; i < n; i++) {
    if (tracks[i].fixedPx === null) {
      tracks[i].weight = Math.max(0.001, (px[i] / availFlexPx) * totalFlexWeight);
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
  const minTrackPx = options.minTrackPx ?? DEFAULT_MIN_TRACK_PX;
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
    }
    grid = next;
    for (let i = 1; i < center.length; i++) {
      const rStart = hasSubheaderRow ? 1 : 0;
      const inserted = insertPanelIntoSeamGrid(
        grid,
        center[i].id,
        { axis: 'vertical', lineIdx: grid.colTracks.length, side: 'right', startIdx: rStart, endIdx: grid.rowTracks.length },
        { splitFraction: 0.5, subheaderPx, minTrackPx }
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
        { splitFraction: 0.5, subheaderPx, minTrackPx }
      );
      if (inserted) grid = inserted;
    }
  }

  // Insert bottom panels spanning the center body columns (below subheader)
  for (let i = 0; i < bottom.length; i++) {
    const inserted = insertPanelIntoSeamGrid(
      grid,
      bottom[i].id,
      { axis: 'horizontal', lineIdx: grid.rowTracks.length, side: 'bottom', startIdx: 0, endIdx: grid.colTracks.length },
      { splitFraction: 0.26, subheaderPx, minTrackPx }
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
      { splitFraction: 0.22, subheaderPx, minTrackPx }
    );
    if (inserted) grid = inserted;
  }

  // Insert right panels (below subheader row if present)
  for (let i = 0; i < right.length; i++) {
    const inserted = insertPanelIntoSeamGrid(
      grid,
      right[i].id,
      { axis: 'vertical', lineIdx: grid.colTracks.length, side: 'right', startIdx: bodyRowStart, endIdx: grid.rowTracks.length },
      { splitFraction: 0.24, subheaderPx, minTrackPx }
    );
    if (inserted) grid = inserted;
  }

  // Insert top panels (under subheader if present, or at r=0)
  for (let i = 0; i < top.length; i++) {
    const inserted = insertPanelIntoSeamGrid(
      grid,
      top[i].id,
      { axis: 'horizontal', lineIdx: bodyRowStart, side: 'top', startIdx: 0, endIdx: grid.colTracks.length },
      { splitFraction: 0.22, subheaderPx, minTrackPx }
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
