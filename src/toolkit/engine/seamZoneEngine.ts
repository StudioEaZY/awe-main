/**
 * @file engine/seamZoneEngine.ts
 * @description Zero-Cheat Contiguous-Span 2D Grid Zone Engine.
 * Implements the 3-pass concentric zone generator:
 *   - Pass 0: Walks every horizontal & vertical grid line, emits all contiguous [i..j] spans (1P, 2P, 3P+, FULL)
 *   - Pass 1: Interior seam deduplication by geometric equivalence score
 *   - Pass 2: Concentric 1D interval sweep per direction (FULL -> 3P -> 2P -> 1P -> nested child) with zero overlap
 *   - Pass 3: Corner trimming for intersecting horizontal/vertical bands
 * ZERO React, Zustand, or DOM dependencies.
 */

import {
  CorePanelDescriptor,
  DEFAULT_SEAM_DROP_POLICY,
  Rect,
  SeamAxis,
  SeamCell,
  SeamDropPolicy,
  SeamGrid,
  SeamSide,
  SeamSpanKind,
  SeamZone,
  SeamZoneRule,
  getPassiveOrientationFromSide,
} from './types';
import type { HoveredPanelTarget } from './layoutEngineAdapter';
import { collectSeamGridPanelIds } from './seamGrid';
import {
  createLowHeightRule,
  createProtectPanelSubheaderRule,
  evaluateSeamRules,
} from './seamRules';

export interface SeamTrackCoords {
  readonly gridRect: Rect;
  readonly colPos: readonly number[];
  readonly rowPos: readonly number[];
}

export interface SeamZoneComputeOptions {
  readonly minHeightThreshold?: number;
  readonly excludePanelId?: string | null;
  readonly rules?: readonly SeamZoneRule[];
  readonly draggedPanel?: CorePanelDescriptor | null;
  readonly policy?: SeamDropPolicy;
}

export interface FloatingRootRect {
  readonly panelId: string;
  readonly zIndex: number;
  readonly rect: Rect;
}

function getCellLabel(
  cell: SeamCell,
  hostPanel: CorePanelDescriptor,
  panelsById: ReadonlyMap<string, CorePanelDescriptor>
): string {
  if (cell.kind === 'panel' && cell.panelId) {
    return panelsById.get(cell.panelId)?.title || cell.panelId;
  }
  if (cell.kind === 'subheader') return `${hostPanel.title} Subheader`;
  return `${hostPanel.title} Body`;
}

function splitIntoContiguousRuns(
  cells: readonly SeamCell[],
  getCross0: (c: SeamCell) => number,
  getCross1: (c: SeamCell) => number
): SeamCell[][] {
  if (cells.length === 0) return [];
  const sorted = [...cells].sort((a, b) => getCross0(a) - getCross0(b));
  const runs: SeamCell[][] = [[sorted[0]]];
  for (let i = 1; i < sorted.length; i++) {
    const currentRun = runs[runs.length - 1];
    const prev = currentRun[currentRun.length - 1];
    if (getCross0(sorted[i]) === getCross1(prev)) {
      currentRun.push(sorted[i]);
    } else {
      runs.push([sorted[i]]);
    }
  }
  return runs;
}

/**
 * Cycle guard: returns true if `candidateId` is `ancestorId` itself or nested inside `ancestorId`'s SeamGrid tree.
 */
export function isDescendantInSeamGrids(
  seamGrids: Readonly<Record<string, SeamGrid>>,
  panels: readonly CorePanelDescriptor[],
  ancestorId: string,
  candidateId: string
): boolean {
  if (ancestorId === candidateId) return true;

  const visited = new Set<string>([ancestorId]);
  const queue: string[] = [ancestorId];

  while (queue.length > 0) {
    const current = queue.shift()!;
    const grid = seamGrids[current];
    if (grid) {
      const childIds = collectSeamGridPanelIds(grid);
      for (let i = 0; i < childIds.length; i++) {
        const cid = childIds[i];
        if (cid === candidateId) return true;
        if (!visited.has(cid)) {
          visited.add(cid);
          queue.push(cid);
        }
      }
    }
  }

  // Also check parentId upward chain for legacy safety
  const byId = new Map<string, CorePanelDescriptor>();
  for (let i = 0; i < panels.length; i++) byId.set(panels[i].id, panels[i]);
  let cursor = byId.get(candidateId);
  let guard = 0;
  while (cursor?.parentId && guard < 128) {
    if (cursor.parentId === ancestorId) return true;
    cursor = byId.get(cursor.parentId);
    guard++;
  }

  return false;
}

interface RawSeamZone extends Omit<SeamZone, 'ringIndex' | 'rect'> {
  readonly limitMin: number;
  readonly limitMax: number;
}

/**
 * Computes all concentric 1P / 2P / 3P+ / FULL / LOW-H zones for a single root panel tree
 * (either `app-frame` or a floating root / Floating SeamCluster).
 */
export function computeSeamZonesForRoot(
  rootPanel: CorePanelDescriptor,
  rootId: string,
  rootZ: number,
  seamGrids: Readonly<Record<string, SeamGrid>>,
  coordsByPanelId: ReadonlyMap<string, SeamTrackCoords>,
  panelsById: ReadonlyMap<string, CorePanelDescriptor>,
  allPanels: readonly CorePanelDescriptor[],
  options: SeamZoneComputeOptions = {}
): SeamZone[] {
  const minHeightThreshold = options.minHeightThreshold ?? 64;
  const excludePanelId = options.excludePanelId ?? null;
  const effectivePolicy: SeamDropPolicy = options.policy ?? {
    ...DEFAULT_SEAM_DROP_POLICY,
    minHeightThreshold,
  };
  const effectiveRules: readonly SeamZoneRule[] =
    options.rules ?? [createProtectPanelSubheaderRule(), createLowHeightRule(minHeightThreshold)];
  const rawZones: RawSeamZone[] = [];

  const walkPanelGrid = (panel: CorePanelDescriptor, treeDepth: number) => {
    if (!panel) return;
    if (excludePanelId && isDescendantInSeamGrids(seamGrids, allPanels, excludePanelId, panel.id)) {
      return;
    }

    const grid = seamGrids[panel.id];
    const coords = coordsByPanelId.get(panel.id);
    if (!grid || !coords) return;

    const { gridRect, colPos, rowPos } = coords;
    if (gridRect.width < 32 || gridRect.height < 24) return;

    const numCols = grid.colTracks.length;
    const numRows = grid.rowTracks.length;
    const hasProtectedSubheader =
      panel.variant !== 'app-frame' &&
      grid.rowTracks[0]?.fixedPx !== null &&
      grid.cells.some((c) => c.kind === 'subheader' && c.r0 === 0 && c.r1 === 1);
    const bodyRowStart = hasProtectedSubheader ? 1 : 0;

    const emitLineSide = (axis: SeamAxis, lineIdx: number, side: SeamSide) => {
      const isHorizLine = axis === 'horizontal';
      const isLowSide = side === 'top' || side === 'left';
      const tracks = isHorizLine ? grid.rowTracks : grid.colTracks;
      const mainPos = isHorizLine ? rowPos : colPos;
      const crossPos = isHorizLine ? colPos : rowPos;
      const maxMain = isHorizLine ? numRows : numCols;
      const maxCross = isHorizLine ? numCols : numRows;

      const targetTrackIdx = isLowSide ? lineIdx : lineIdx - 1;
      const targetTrack = tracks[targetTrackIdx];
      if (!targetTrack) return;

      const getMain0 = (c: SeamCell) => (isHorizLine ? c.r0 : c.c0);
      const getMain1 = (c: SeamCell) => (isHorizLine ? c.r1 : c.c1);
      const getCross0 = (c: SeamCell) => (isHorizLine ? c.c0 : c.r0);
      const getCross1 = (c: SeamCell) => (isHorizLine ? c.c1 : c.r1);

      const touching = grid.cells.filter((cell) =>
        isLowSide ? getMain0(cell) === lineIdx : getMain1(cell) === lineIdx
      );
      if (touching.length === 0) return;

      const runs = splitIntoContiguousRuns(touching, getCross0, getCross1);
      const isRawBoundary = isLowSide ? lineIdx === 0 : lineIdx === maxMain;
      const isBodyBoundary = isHorizLine
        ? isLowSide
          ? lineIdx === bodyRowStart
          : lineIdx === maxMain
        : isRawBoundary;
      const isBoundary = isRawBoundary || isBodyBoundary;
      const crossMin = isHorizLine ? 0 : bodyRowStart;
      const axisPos = mainPos[lineIdx];
      const trackSize = Math.abs(mainPos[targetTrackIdx + 1] - mainPos[targetTrackIdx]);
      const limitMin = isHorizLine ? gridRect.y : gridRect.x;
      const limitMax = isHorizLine ? gridRect.y + gridRect.height : gridRect.x + gridRect.width;

      for (const run of runs) {
        for (let i = 0; i < run.length; i++) {
          for (let j = i; j < run.length; j++) {
            const subCells = run.slice(i, j + 1);
            const startIdx = getCross0(subCells[0]);
            const endIdx = getCross1(subCells[subCells.length - 1]);
            const spanCount = subCells.length;
            const spanStart = crossPos[startIdx];
            const spanEnd = crossPos[endIdx];
            const spanLen = spanEnd - spanStart;
            if (spanLen < 12) continue;

            const isFullBodySpan = isBodyBoundary && startIdx === crossMin && endIdx === maxCross;
            // On nested child panels (treeDepth >= 1), a 1-cell body edge classifies uniformly as
            // `single` (1P) across all 4 sides; multi-cell full edges classify as `full` (NP FULL).
            // On root containers (treeDepth === 0), all full outer boundaries classify as `full`.
            const isFullEdge =
              treeDepth === 0 ? isFullBodySpan : spanCount > 1 && isFullBodySpan;
            const cellNames = subCells.map((c) => getCellLabel(c, panel, panelsById));

            let ghostRect: Rect;
            if (isHorizLine) {
              const ghostH =
                targetTrack.fixedPx !== null
                  ? Math.max(40, Math.round(gridRect.height * 0.26))
                  : Math.max(26, Math.round(trackSize * 0.32));
              ghostRect = {
                x: spanStart,
                y: isLowSide ? axisPos : axisPos - ghostH,
                width: spanLen,
                height: ghostH,
              };
            } else {
              const ghostW = Math.max(28, Math.round(trackSize * 0.32));
              ghostRect = {
                x: isLowSide ? axisPos : axisPos - ghostW,
                y: spanStart,
                width: ghostW,
                height: spanLen,
              };
            }

            const isVerticalEdge = !isHorizLine;
            const touchesPanel = subCells.some((c) => c.kind === 'panel');
            const touchesSubheaderOnly = subCells.every((c) => c.kind === 'subheader');

            const verdict = evaluateSeamRules(effectiveRules, {
              hostPanel: panel,
              hostGrid: grid,
              hostGridRect: gridRect,
              colPos,
              rowPos,
              draggedPanel: options.draggedPanel ?? null,
              policy: effectivePolicy,
              treeDepth,
              axis,
              lineIdx,
              side,
              isHorizEdge: isHorizLine,
              isBoundary,
              isFullEdge,
              startIdx,
              endIdx,
              spanCount,
              spanStart,
              spanEnd,
              spanLen,
              trackSize,
              subCells,
              touchesSubheaderOnly,
              touchesPanel,
            });
            if (verdict.action === 'omit') {
              continue;
            }

            const flagged = verdict.action === 'flag';
            const flagReason = flagged
              ? verdict.reason ?? `Low height (${Math.round(spanLen)}px < ${minHeightThreshold}px min)`
              : null;

            const spanKind: SeamSpanKind = flagged
              ? 'flagged'
              : isFullEdge
                ? 'full'
                : spanCount > 1
                  ? 'multi'
                  : 'single';

            const shortDesc =
              spanCount === 1 ? cellNames[0] : `${spanCount} cells (${cellNames.join(' + ')})`;

            rawZones.push({
              key: `${panel.id}::${axis}::${lineIdx}::${side}::${startIdx}-${endIdx}`,
              seamSignature: `${panel.id}::${axis}::${lineIdx}::${startIdx}-${endIdx}`,
              rootId,
              rootZ,
              hostPanelId: panel.id,
              hostPanelTitle: panel.title,
              treeDepth,
              axis,
              lineIdx,
              side,
              isHorizEdge: isHorizLine,
              isBoundary,
              isFullEdge,
              targetIsFixed: targetTrack.fixedPx !== null,
              touchesPanel,
              startIdx,
              endIdx,
              spanCount,
              totalInRun: run.length,
              cellNames,
              label: `${panel.title} · ${shortDesc}`,
              spanKind,
              suggestedOrientation: getPassiveOrientationFromSide(side),
              axisPos,
              spanStart,
              spanEnd,
              spanLen,
              trackSize,
              limitMin,
              limitMax,
              ghostRect,
              flagged,
              flagReason,
              trueHeight: isVerticalEdge ? spanLen : ghostRect.height,
              badgeOverride: verdict.badgeOverride,
            });
          }
        }
      }
    };

    const suppressInwardCoreInCore =
      panel.variant === 'core' &&
      options.draggedPanel?.variant === 'core' &&
      !effectivePolicy.allowCoreInCore;

    if (!suppressInwardCoreInCore) {
      // Emit ALL horizontal grid lines (0..numRows)
      for (let r = 0; r <= numRows; r++) {
        if (r < numRows) emitLineSide('horizontal', r, 'top');
        if (r > 0) emitLineSide('horizontal', r, 'bottom');
      }

      // Emit ALL vertical grid lines (0..numCols)
      for (let c = 0; c <= numCols; c++) {
        if (c < numCols) emitLineSide('vertical', c, 'left');
        if (c > 0) emitLineSide('vertical', c, 'right');
      }
    }

    // Recurse into child panel cells
    for (let i = 0; i < grid.cells.length; i++) {
      const cell = grid.cells[i];
      if (cell.kind === 'panel' && cell.panelId) {
        const child = panelsById.get(cell.panelId);
        if (child) walkPanelGrid(child, treeDepth + 1);
      }
    }
  };

  walkPanelGrid(rootPanel, 0);

  // PASS 1: Interior seam deduplication
  // Deduplicate opposite sides of an interior seam ONLY when at least one side touches a fixed
  // track (e.g. bottom of fixed 32px subheader vs top of flexible body -> keep the flexible side).
  // Flex-vs-flex interior dividers keep BOTH sides (`left` and `right`, or `top` and `bottom`)
  // on strictly opposite sides of `axisPos`, ensuring every docked panel gets identical 4-side bands.
  const seamScore = (z: RawSeamZone) => {
    let score = 0;
    if (!z.targetIsFixed) score += 100;
    if (!z.touchesPanel) score += 10;
    score += Math.min(9, z.trackSize / 100);
    return score;
  };

  const seamHasFixedSide = new Set<string>();
  const seamBest = new Map<string, RawSeamZone>();
  for (const z of rawZones) {
    if (z.isBoundary) continue;
    if (z.targetIsFixed) {
      seamHasFixedSide.add(z.seamSignature);
    }
    const prev = seamBest.get(z.seamSignature);
    if (!prev || seamScore(z) > seamScore(prev)) {
      seamBest.set(z.seamSignature, z);
    }
  }

  const deduped = rawZones.filter(
    (z) => z.isBoundary || !seamHasFixedSide.has(z.seamSignature) || seamBest.get(z.seamSignature) === z
  );

  // PASS 2: Concentric 1D Interval Sweep per direction
  const GAP = 2;
  interface PlacedBand {
    readonly z: RawSeamZone;
    readonly spanStart: number;
    readonly spanEnd: number;
    readonly bandMin: number;
    readonly bandMax: number;
    readonly ringIndex: number;
  }

  const placedBySide: Record<SeamSide, PlacedBand[]> = {
    left: [],
    right: [],
    top: [],
    bottom: [],
  };

  const sides: SeamSide[] = ['left', 'right', 'top', 'bottom'];
  for (const side of sides) {
    const isLowEnd = side === 'left' || side === 'top';

    const candidates = deduped
      .filter((z) => z.side === side)
      .sort((a, b) => {
        if (a.treeDepth !== b.treeDepth) return a.treeDepth - b.treeDepth;
        if (a.isBoundary !== b.isBoundary) return (b.isBoundary ? 1 : 0) - (a.isBoundary ? 1 : 0);
        if (a.spanCount !== b.spanCount) return b.spanCount - a.spanCount;
        if (Math.abs(a.spanLen - b.spanLen) > 2) return b.spanLen - a.spanLen;
        return a.spanStart - b.spanStart;
      });

    const placed = placedBySide[side];

    for (const z of candidates) {
      const baseThick = z.flagged ? 22 : Math.min(10, Math.max(7, Math.floor(z.trackSize * 0.14)));
      let thickness = baseThick;
      let bandMin = isLowEnd ? z.axisPos : z.axisPos - thickness;
      let bandMax = isLowEnd ? z.axisPos + thickness : z.axisPos;
      let ringIndex = 0;

      let moved = true;
      let guard = 0;
      while (moved && guard < 24) {
        moved = false;
        guard++;
        for (const p of placed) {
          const crossOverlap = Math.min(p.spanEnd, z.spanEnd) - Math.max(p.spanStart, z.spanStart);
          if (crossOverlap <= 4) continue;

          const perpOverlap = Math.min(p.bandMax, bandMax) - Math.max(p.bandMin, bandMin);
          if (perpOverlap > -GAP) {
            if (isLowEnd) {
              const nextMin = p.bandMax + GAP;
              if (nextMin > bandMin) {
                bandMin = nextMin;
                bandMax = bandMin + thickness;
                ringIndex++;
                moved = true;
              }
            } else {
              const nextMax = p.bandMin - GAP;
              if (nextMax < bandMax) {
                bandMax = nextMax;
                bandMin = bandMax - thickness;
                ringIndex++;
                moved = true;
              }
            }
          }
        }
      }

      const availFromAxis = isLowEnd
        ? Math.max(0, z.limitMax - z.axisPos)
        : Math.max(0, z.axisPos - z.limitMin);
      const maxInward = z.isBoundary
        ? Math.min(availFromAxis, Math.max(24, (z.limitMax - z.limitMin) * 0.48))
        : Math.min(availFromAxis, Math.max(18, z.trackSize * 0.42));

      if (isLowEnd && bandMax - z.axisPos > maxInward) {
        thickness = 6;
        bandMax = Math.min(z.axisPos + maxInward, bandMin + thickness);
        bandMin = bandMax - thickness;
      } else if (!isLowEnd && z.axisPos - bandMin > maxInward) {
        thickness = 6;
        bandMin = Math.max(z.axisPos - maxInward, bandMax - thickness);
        bandMax = bandMin + thickness;
      }

      if (bandMax - bandMin < 5) continue;

      placed.push({
        z,
        spanStart: z.spanStart,
        spanEnd: z.spanEnd,
        bandMin,
        bandMax,
        ringIndex,
      });
    }
  }

  // PASS 3: Clean corner trimming for intersecting horizontal/vertical boundaries
  const finalZones: SeamZone[] = [];
  const allLeft = placedBySide.left;
  const allRight = placedBySide.right;

  for (const side of sides) {
    for (const b of placedBySide[side]) {
      const z = b.z;
      let rect: Rect;

      if (z.isHorizEdge) {
        let x1 = b.spanStart;
        let x2 = b.spanEnd;

        for (const lb of allLeft) {
          if (lb.z.hostPanelId !== z.hostPanelId) continue;
          if (Math.abs(lb.z.axisPos - x1) > 4) continue;
          const yOverlap = Math.min(lb.spanEnd, b.bandMax) - Math.max(lb.spanStart, b.bandMin);
          if (yOverlap > 0) x1 = Math.max(x1, lb.bandMax + GAP);
        }
        for (const rb of allRight) {
          if (rb.z.hostPanelId !== z.hostPanelId) continue;
          if (Math.abs(rb.z.axisPos - x2) > 4) continue;
          const yOverlap = Math.min(rb.spanEnd, b.bandMax) - Math.max(rb.spanStart, b.bandMin);
          if (yOverlap > 0) x2 = Math.min(x2, rb.bandMin - GAP);
        }

        if (x2 - x1 < 14) {
          x1 = b.spanStart + 2;
          x2 = b.spanEnd - 2;
        }
        rect = { x: x1, y: b.bandMin, width: Math.max(8, x2 - x1), height: b.bandMax - b.bandMin };
      } else {
        rect = {
          x: b.bandMin,
          y: b.spanStart + (z.flagged ? 2 : 0),
          width: b.bandMax - b.bandMin,
          height: Math.max(8, b.spanEnd - b.spanStart - (z.flagged ? 4 : 0)),
        };
      }

      const { limitMin: _lm, limitMax: _lx, ...cleanZone } = z;
      finalZones.push({
        ...cleanZone,
        ringIndex: b.ringIndex,
        rect,
      });
    }
  }

  return finalZones;
}

/**
 * Pure Z-order-aware geometric hit-tester over computed SeamZones.
 * Returns null when the cursor is not over any 1P / 2P / 3P+ seam band (e.g. open space -> auto-float).
 */
export function hitTestSeamZones(
  px: number,
  py: number,
  zones: readonly SeamZone[],
  floatingRootRects: readonly FloatingRootRect[] = []
): SeamZone | null {
  let topmostFloatId: string | null = null;
  let highestZ = -1;

  for (let i = 0; i < floatingRootRects.length; i++) {
    const f = floatingRootRects[i];
    const r = f.rect;
    if (px >= r.x && px <= r.x + r.width && py >= r.y && py <= r.y + r.height && f.zIndex > highestZ) {
      highestZ = f.zIndex;
      topmostFloatId = f.panelId;
    }
  }

  const hits = zones.filter((z) => {
    if (topmostFloatId && z.rootId !== topmostFloatId) return false;
    return (
      px >= z.rect.x &&
      px <= z.rect.x + z.rect.width &&
      py >= z.rect.y &&
      py <= z.rect.y + z.rect.height
    );
  });

  if (hits.length === 0) return null;

  hits.sort((a, b) => {
    if (a.rootZ !== b.rootZ) return b.rootZ - a.rootZ;
    if (a.flagged !== b.flagged) return (b.flagged ? 1 : 0) - (a.flagged ? 1 : 0);
    return a.rect.width * a.rect.height - b.rect.width * b.rect.height;
  });

  return hits[0];
}

/**
 * Collects every concentric ring along the same edge covering the target zone's cross midpoint.
 */
export function getConcentricEdgeLadder(
  targetZone: SeamZone | null,
  zones: readonly SeamZone[]
): SeamZone[] {
  if (!targetZone) return [];

  const midCross = targetZone.isHorizEdge
    ? targetZone.rect.x + targetZone.rect.width / 2
    : targetZone.rect.y + targetZone.rect.height / 2;

  return zones
    .filter((z) => {
      if (z.rootId !== targetZone.rootId) return false;
      if (z.side !== targetZone.side) return false;
      const start = z.isHorizEdge ? z.rect.x : z.rect.y;
      const end = z.isHorizEdge ? z.rect.x + z.rect.width : z.rect.y + z.rect.height;
      if (midCross < start - 2 || midCross > end + 2) return false;
      const dist = z.isHorizEdge
        ? Math.abs(z.rect.y - targetZone.rect.y)
        : Math.abs(z.rect.x - targetZone.rect.x);
      return dist < 120;
    })
    .sort((a, b) => {
      if (a.treeDepth !== b.treeDepth) return a.treeDepth - b.treeDepth;
      return b.spanCount - a.spanCount;
    });
}

/**
 * Pure Z-order & depth-aware panel hit-tester for center-body tab stacking
 * and Docking Compass target anchoring.
 */
export function hitTestCenterTabPanel(
  px: number,
  py: number,
  panels: readonly CorePanelDescriptor[],
  panelRects: ReadonlyMap<string, Rect>,
  excludePanelId: string | null = null,
  floatingRootRects: readonly FloatingRootRect[] = []
): HoveredPanelTarget | null {
  let topmostFloatId: string | null = null;
  let highestZ = -1;

  for (let i = 0; i < floatingRootRects.length; i++) {
    const f = floatingRootRects[i];
    const r = f.rect;
    if (px >= r.x && px <= r.x + r.width && py >= r.y && py <= r.y + r.height && f.zIndex > highestZ) {
      highestZ = f.zIndex;
      topmostFloatId = f.panelId;
    }
  }

  const byId = new Map<string, CorePanelDescriptor>();
  for (let i = 0; i < panels.length; i++) {
    byId.set(panels[i].id, panels[i]);
  }

  const getDepthAndRoot = (p: CorePanelDescriptor): { depth: number; rootId: string } => {
    let cur: CorePanelDescriptor | undefined = p;
    let rootId = p.id;
    let depth = 0;
    while (cur?.parentId && depth < 32) {
      rootId = cur.parentId;
      cur = byId.get(cur.parentId);
      depth++;
    }
    return { depth, rootId };
  };

  let best: { panel: CorePanelDescriptor; rect: Rect; depth: number } | null = null;

  for (let i = 0; i < panels.length; i++) {
    const panel = panels[i];
    if (excludePanelId && panel.id === excludePanelId) continue;
    if (panel.state?.isSeamCluster) continue;
    const r = panelRects.get(panel.id);
    if (!r || r.width < 20 || r.height < 20) continue;
    if (px < r.x || px > r.x + r.width || py < r.y || py > r.y + r.height) continue;

    const { depth, rootId } = getDepthAndRoot(panel);
    if (topmostFloatId && panel.id !== topmostFloatId && rootId !== topmostFloatId) {
      continue;
    }
    if (!best || depth > best.depth || (depth === best.depth && r.width * r.height < best.rect.width * best.rect.height)) {
      best = { panel, rect: r, depth };
    }
  }

  if (!best) return null;
  const isAppFrame = best.panel.variant === 'app-frame' || best.panel.type === 'app-frame';
  return {
    panelId: best.panel.id,
    title: best.panel.title,
    rect: best.rect,
    canTabStack: !isAppFrame && !best.panel.state?.isSeamCluster,
  };
}
