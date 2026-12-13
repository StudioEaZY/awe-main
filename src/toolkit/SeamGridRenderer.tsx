import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Panel } from './types';
import { SeamGrid } from './engine/types';
import { SeamTrackCoords } from './engine/seamZoneEngine';
import { PanelDragEvent } from './touchSlop';
import { useWorkspace } from './WorkspaceContext';
import PanelWrapper from './PanelWrapper';
import { snapToDevicePixel, toLocalDelta } from './dpi';

/**
 * Measures exact screen-space coordinates of every column & row seam in a live CSS Grid DOM element.
 */
export function measureSeamGridTracks(gridEl: HTMLElement | null, grid: SeamGrid): SeamTrackCoords | null {
  if (!gridEl) return null;
  const r = gridEl.getBoundingClientRect();
  if (r.width < 32 || r.height < 24) return null;

  const numCols = grid.colTracks.length;
  const numRows = grid.rowTracks.length;
  const colSamples: number[][] = Array.from({ length: numCols + 1 }, () => []);
  const rowSamples: number[][] = Array.from({ length: numRows + 1 }, () => []);

  colSamples[0].push(r.left);
  colSamples[numCols].push(r.right);
  rowSamples[0].push(r.top);
  rowSamples[numRows].push(r.bottom);

  const cellEls = gridEl.querySelectorAll<HTMLElement>(':scope > [data-role="grid-cell"]');
  const cellMap = new Map(grid.cells.map((c) => [c.id, c]));

  cellEls.forEach((el) => {
    const cell = cellMap.get(el.dataset.cellId || '');
    if (!cell) return;
    const cr = el.getBoundingClientRect();
    if (cell.c0 > 0) colSamples[cell.c0].push(cr.left);
    if (cell.c1 < numCols) colSamples[cell.c1].push(cr.right);
    if (cell.r0 > 0) rowSamples[cell.r0].push(cr.top);
    if (cell.r1 < numRows) rowSamples[cell.r1].push(cr.bottom);
  });

  const avg = (arr: number[], fallback: number) =>
    arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : fallback;

  const colPos: number[] = [];
  for (let c = 0; c <= numCols; c++) {
    colPos.push(avg(colSamples[c], r.left + (r.width * c) / numCols));
  }

  const rowPos: number[] = [];
  for (let row = 0; row <= numRows; row++) {
    rowPos.push(avg(rowSamples[row], r.top + (r.height * row) / numRows));
  }

  return {
    gridRect: { x: r.left, y: r.top, width: r.width, height: r.height },
    colPos,
    rowPos,
  };
}

interface SeamHandleDescriptor {
  readonly key: string;
  readonly trackType: 'col' | 'row';
  readonly seamIdx: number;
  readonly left: number;
  readonly top: number;
  readonly width?: number;
  readonly height?: number;
}

function canResizeSeam(tracks: SeamGrid['colTracks'], seamIdx: number): boolean {
  const prev = tracks[seamIdx - 1];
  const next = tracks[seamIdx];
  const isDiscreteSnapSeam =
    Boolean(prev?.lockedIntrinsic && prev.discreteSizes && prev.discreteSizes.length > 1) ||
    Boolean(next?.lockedIntrinsic && next.discreteSizes && next.discreteSizes.length > 1);

  if (isDiscreteSnapSeam) {
    return tracks.some((t) => t.fixedPx === null);
  }

  let hasFlexBefore = false;
  for (let i = seamIdx - 1; i >= 0; i--) {
    if (tracks[i].fixedPx === null) {
      hasFlexBefore = true;
      break;
    }
  }
  let hasFlexAfter = false;
  for (let i = seamIdx; i < tracks.length; i++) {
    if (tracks[i].fixedPx === null) {
      hasFlexAfter = true;
      break;
    }
  }
  if (!hasFlexBefore || !hasFlexAfter) return false;
  // Avoid redundant seam handles strictly between two adjacent fixed/intrinsic tracks
  if (tracks[seamIdx - 1].fixedPx !== null && tracks[seamIdx].fixedPx !== null) return false;
  return true;
}

function computeSeamHandles(coords: SeamTrackCoords, grid: SeamGrid): SeamHandleDescriptor[] {
  const handles: SeamHandleDescriptor[] = [];
  const { gridRect, colPos, rowPos } = coords;

  // Interior vertical seams (between col c-1 and c) - merge contiguous adjacent row segments
  for (let c = 1; c < grid.colTracks.length; c++) {
    if (!canResizeSeam(grid.colTracks, c)) continue;
    const x = colPos[c] - gridRect.x;
    let runStart = -1;
    const flushColRun = (rEnd: number) => {
      if (runStart === -1) return;
      const y0 = rowPos[runStart] - gridRect.y;
      const y1 = rowPos[rEnd] - gridRect.y;
      if (y1 - y0 >= 10) {
        handles.push({
          key: `v-${c}-${runStart}-${rEnd}`,
          trackType: 'col',
          seamIdx: c,
          left: x,
          top: y0,
          height: y1 - y0,
        });
      }
      runStart = -1;
    };

    for (let r = 0; r < grid.rowTracks.length; r++) {
      const hasLeft = grid.cells.some((cell) => cell.c1 === c && cell.r0 <= r && cell.r1 > r);
      const hasRight = grid.cells.some((cell) => cell.c0 === c && cell.r0 <= r && cell.r1 > r);
      if (hasLeft && hasRight) {
        if (runStart === -1) runStart = r;
      } else {
        flushColRun(r);
      }
    }
    flushColRun(grid.rowTracks.length);
  }

  // Interior horizontal seams (between rows r-1 and r, cascading past fixed subheaders) - merge contiguous col segments
  for (let r = 1; r < grid.rowTracks.length; r++) {
    if (!canResizeSeam(grid.rowTracks, r)) continue;
    const y = rowPos[r] - gridRect.y;
    let runStart = -1;
    const flushRowRun = (cEnd: number) => {
      if (runStart === -1) return;
      const x0 = colPos[runStart] - gridRect.x;
      const x1 = colPos[cEnd] - gridRect.x;
      if (x1 - x0 >= 10) {
        handles.push({
          key: `h-${r}-${runStart}-${cEnd}`,
          trackType: 'row',
          seamIdx: r,
          left: x0,
          top: y,
          width: x1 - x0,
        });
      }
      runStart = -1;
    };

    for (let c = 0; c < grid.colTracks.length; c++) {
      const hasTop = grid.cells.some((cell) => cell.r1 === r && cell.c0 <= c && cell.c1 > c);
      const hasBot = grid.cells.some((cell) => cell.r0 === r && cell.c0 <= c && cell.c1 > c);
      if (hasTop && hasBot) {
        if (runStart === -1) runStart = c;
      } else {
        flushRowRun(c);
      }
    }
    flushRowRun(grid.colTracks.length);
  }

  return handles;
}

export interface SeamGridRendererProps {
  readonly containerId: string;
  readonly grid: SeamGrid;
  readonly panels: readonly Panel[];
  readonly renderSubheaderCell?: () => React.ReactNode;
  readonly renderSelfBodyCell?: () => React.ReactNode;
  readonly onClose: (id: string) => void;
  readonly onUndock: (id: string, clientX?: number, clientY?: number, width?: number, height?: number) => void;
  readonly onToggleFullScreen?: (id: string) => void;
  readonly onToggleCollapse?: (id: string, opts?: { deep?: boolean }) => void;
  readonly onPopout?: (id: string, width?: number, height?: number) => void;
  readonly onDragStart?: (e: PanelDragEvent, panel: Panel) => void;
}

/**
 * SeamGridRenderer
 * Renders any panel's flat 2D Track-Grid (`colTracks`, `rowTracks`, `cells`) via CSS Grid
 * with live Divider Pushing (`minSize` cascade) interior seam resize handles.
 */
export const SeamGridRenderer: React.FC<SeamGridRendererProps> = ({
  containerId,
  grid,
  panels,
  renderSubheaderCell,
  renderSelfBodyCell,
  onClose,
  onUndock,
  onToggleFullScreen,
  onToggleCollapse,
  onPopout,
  onDragStart,
}) => {
  const gridRef = useRef<HTMLDivElement>(null);
  const latestGridRef = useRef<SeamGrid>(grid);
  latestGridRef.current = grid;
  const { actions, viewLifetimeManager } = useWorkspace();
  const [seamHandles, setSeamHandles] = useState<SeamHandleDescriptor[]>([]);
  const [activeSeamKey, setActiveSeamKey] = useState<string | null>(null);

  const panelById = new Map<string, Panel>();
  for (let i = 0; i < panels.length; i++) {
    panelById.set(panels[i].id, panels[i]);
  }

  const refreshSeams = useCallback(() => {
    const el = gridRef.current;
    if (!el) return;
    const coords = measureSeamGridTracks(el, grid);
    if (!coords) {
      setSeamHandles([]);
      return;
    }
    setSeamHandles(computeSeamHandles(coords, grid));
  }, [grid]);

  useLayoutEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    refreshSeams();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      refreshSeams();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [refreshSeams]);

  const handleSeamPointerDown = useCallback(
    (handle: SeamHandleDescriptor, e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();

      const el = gridRef.current;
      if (!el || !actions.onResizeSeamTrack) return;

      const rect = el.getBoundingClientRect();
      const { scaleX, scaleY } = {
        scaleX: el.offsetWidth > 0 ? rect.width / el.offsetWidth : 1,
        scaleY: el.offsetHeight > 0 ? rect.height / el.offsetHeight : 1,
      };
      const totalAxisPx = handle.trackType === 'col' ? rect.width / (scaleX || 1) : rect.height / (scaleY || 1);
      if (totalAxisPx <= 0) return;

      let prevCoord = handle.trackType === 'col' ? e.clientX : e.clientY;
      let discreteAccum = 0;
      const isCol = handle.trackType === 'col';
      const initTracks = isCol ? latestGridRef.current.colTracks : latestGridRef.current.rowTracks;
      const prevInitTrack = initTracks[handle.seamIdx - 1];
      const nextInitTrack = initTracks[handle.seamIdx];
      const isDiscreteSnapSeam =
        Boolean(prevInitTrack?.lockedIntrinsic && prevInitTrack.discreteSizes && prevInitTrack.discreteSizes.length > 1) ||
        Boolean(nextInitTrack?.lockedIntrinsic && nextInitTrack.discreteSizes && nextInitTrack.discreteSizes.length > 1);
      const anchorLowIds = latestGridRef.current.cells
        .filter((cell) => (isCol ? cell.c1 === handle.seamIdx : cell.r1 === handle.seamIdx))
        .map((cell) => cell.id);
      const anchorHighIds = latestGridRef.current.cells
        .filter((cell) => (isCol ? cell.c0 === handle.seamIdx : cell.r0 === handle.seamIdx))
        .map((cell) => cell.id);
      let liveSeamIdx = handle.seamIdx;

      setActiveSeamKey(handle.key);
      document.documentElement.setAttribute('data-awe-resizing', 'true');
      document.body.classList.add('select-none');
      viewLifetimeManager?.beginInteraction(`seam-${containerId}`);

      const onMove = (me: PointerEvent) => {
        const currentCoord = handle.trackType === 'col' ? me.clientX : me.clientY;
        const rawDelta = currentCoord - prevCoord;
        const local = toLocalDelta(
          handle.trackType === 'col' ? rawDelta : 0,
          handle.trackType === 'row' ? rawDelta : 0,
          el
        );
        const deltaPx = handle.trackType === 'col' ? local.dx : local.dy;
        if (Math.abs(deltaPx) < 0.5) return;
        prevCoord = currentCoord;

        if (isDiscreteSnapSeam) {
          discreteAccum += deltaPx;
          if (Math.abs(discreteAccum) < 18) return;
          actions.onResizeSeamTrack?.(containerId, handle.trackType, liveSeamIdx, discreteAccum, totalAxisPx);
          discreteAccum = 0;
          viewLifetimeManager?.syncAllRects();
          return;
        }

        // Re-resolve seam index from anchor cells so Disjoint Seam Crossing mid-drag tracks the exact same divider
        const curGrid = latestGridRef.current;
        if (anchorLowIds.length > 0) {
          const matchLow = curGrid.cells.find((c) => c.id === anchorLowIds[0]);
          if (matchLow) liveSeamIdx = isCol ? matchLow.c1 : matchLow.r1;
        } else if (anchorHighIds.length > 0) {
          const matchHigh = curGrid.cells.find((c) => c.id === anchorHighIds[0]);
          if (matchHigh) liveSeamIdx = isCol ? matchHigh.c0 : matchHigh.r0;
        }

        actions.onResizeSeamTrack?.(containerId, handle.trackType, liveSeamIdx, deltaPx, totalAxisPx);
        viewLifetimeManager?.syncAllRects();
      };

      const onUp = () => {
        setActiveSeamKey(null);
        document.documentElement.removeAttribute('data-awe-resizing');
        document.body.classList.remove('select-none');
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        viewLifetimeManager?.endInteraction(`seam-${containerId}`);
        refreshSeams();
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    },
    [actions, containerId, refreshSeams, viewLifetimeManager]
  );

  const hostPanel = panelById.get(containerId);
  const isWindowContainer = Boolean(hostPanel?.variant === 'window' && !hostPanel.state?.isSeamCluster);
  const panelCells = grid.cells.filter((c) => c.kind === 'panel' && c.panelId);
  const allChildrenStandard =
    isWindowContainer &&
    panelCells.length > 0 &&
    panelCells.every((c) => panelById.get(c.panelId!)?.variant === 'standard');

  const totalColFlex = grid.colTracks.reduce(
    (sum, t) => sum + (t.fixedPx === null ? (t.weight > 0 ? t.weight : 1) : 0),
    0
  );
  const colNorm = totalColFlex > 0 && totalColFlex < 1 ? 1 / totalColFlex : 1;

  const baseCols = grid.colTracks.map((t, colIdx) => {
    if (t.fixedPx !== null) {
      return t.lockedIntrinsic || t.collapsed
        ? `minmax(${t.fixedPx}px, ${t.fixedPx}px)`
        : `${t.fixedPx}px`;
    }
    const hasContained = grid.cells.some((c) => c.c0 === colIdx && c.c1 === colIdx + 1);
    const minPx = grid.colTracks.length === 1 || !hasContained ? 0 : (t.minPx ?? 0);
    const effWeight = (t.weight > 0 ? t.weight : 1) * colNorm;
    return minPx > 0 ? `minmax(${minPx}px, ${effWeight}fr)` : `minmax(0px, ${effWeight}fr)`;
  });
  if (allChildrenStandard && grid.colTracks.every((t) => t.fixedPx !== null)) {
    baseCols.push('minmax(0px, 1fr)');
  }

  const totalRowFlex = grid.rowTracks.reduce(
    (sum, t) => sum + (t.fixedPx === null ? (t.weight > 0 ? t.weight : 1) : 0),
    0
  );
  const rowNorm = totalRowFlex > 0 && totalRowFlex < 1 ? 1 / totalRowFlex : 1;

  const baseRows = grid.rowTracks.map((t, rowIdx) => {
    if (t.fixedPx === null) {
      const hasContained = grid.cells.some((c) => c.r0 === rowIdx && c.r1 === rowIdx + 1);
      const minPx = grid.rowTracks.length === 1 || !hasContained ? 0 : (t.minPx ?? 0);
      const effWeight = (t.weight > 0 ? t.weight : 1) * rowNorm;
      return minPx > 0 ? `minmax(${minPx}px, ${effWeight}fr)` : `minmax(0px, ${effWeight}fr)`;
    }
    const isSubheaderRow = grid.cells.some(
      (c) => c.kind === 'subheader' && c.r0 === rowIdx && c.r1 === rowIdx + 1
    );
    if (isSubheaderRow) return `minmax(${t.fixedPx}px, max-content)`;
    return t.lockedIntrinsic || t.collapsed
      ? `minmax(${t.fixedPx}px, ${t.fixedPx}px)`
      : `${t.fixedPx}px`;
  });
  if (
    allChildrenStandard &&
    grid.rowTracks.every((t, rowIdx) =>
      t.fixedPx !== null ||
      grid.cells.some((c) => c.kind === 'subheader' && c.r0 === rowIdx && c.r1 === rowIdx + 1)
    )
  ) {
    baseRows.push('minmax(0px, 1fr)');
  }

  return (
    <div
      ref={gridRef}
      data-role="panel-grid"
      data-panel-id={containerId}
      className="flex-1 w-full h-full min-w-0 min-h-0 relative overflow-hidden bg-neutral-200/40 dark:bg-neutral-900/50"
      style={{
        display: 'grid',
        gap: '2px',
        gridTemplateColumns: baseCols.join(' '),
        gridTemplateRows: baseRows.join(' '),
      }}
    >
      {grid.cells.map((cell) => {
        const cellStyle: React.CSSProperties = {
          gridColumn: `${cell.c0 + 1} / ${cell.c1 + 1}`,
          gridRow: `${cell.r0 + 1} / ${cell.r1 + 1}`,
        };

        let content: React.ReactNode = null;
        if (cell.kind === 'subheader') {
          content = renderSubheaderCell?.() ?? null;
        } else if (cell.kind === 'self-body') {
          content = renderSelfBodyCell?.() ?? null;
        } else if (cell.kind === 'panel' && cell.panelId) {
          const childPanel = panelById.get(cell.panelId);
          if (childPanel) {
            content = (
              <PanelWrapper
                key={childPanel.id}
                panel={childPanel}
                onClose={onClose}
                onUndock={onUndock}
                onToggleFullScreen={onToggleFullScreen}
                onToggleCollapse={onToggleCollapse}
                onPopout={onPopout}
                onDragStart={onDragStart}
              />
            );
          }
        }

        return (
          <div
            key={cell.id}
            data-role="grid-cell"
            data-cell-id={cell.id}
            data-cell-kind={cell.kind}
            data-host-panel-id={containerId}
            style={cellStyle}
            className="awe-leaf min-w-0 min-h-0 overflow-hidden flex"
          >
            {content}
          </div>
        );
      })}

      {/* Interactive Interior 2D Track Seam Resize Handles (with Divider Pushing cascade) */}
      {seamHandles.length > 0 && (
        <div
          data-role="seam-layer"
          className="pointer-events-none absolute inset-0 overflow-hidden z-20"
        >
          {seamHandles.map((h) => {
            const isVertical = h.trackType === 'col';
            const isActive = activeSeamKey === h.key;
            return (
              <div
                key={h.key}
                role="separator"
                data-awe-seam-handle="true"
                aria-orientation={isVertical ? 'vertical' : 'horizontal'}
                onPointerDown={(e) => handleSeamPointerDown(h, e)}
                style={
                  isVertical
                    ? {
                        position: 'absolute',
                        left: `${snapToDevicePixel(h.left - 4)}px`,
                        top: `${snapToDevicePixel(h.top)}px`,
                        width: '8px',
                        height: `${snapToDevicePixel(h.height ?? 0)}px`,
                      }
                    : {
                        position: 'absolute',
                        left: `${snapToDevicePixel(h.left)}px`,
                        top: `${snapToDevicePixel(h.top - 4)}px`,
                        width: `${snapToDevicePixel(h.width ?? 0)}px`,
                        height: '8px',
                      }
                }
                className={`pointer-events-auto transition-colors ${
                  isVertical ? 'cursor-col-resize' : 'cursor-row-resize'
                } ${isActive ? 'bg-sky-400/75' : 'hover:bg-sky-500/60'}`}
                title={isVertical ? 'Drag to resize column track (pushes neighbors at min size)' : 'Drag to resize row track (pushes neighbors at min size)'}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};

export default SeamGridRenderer;
