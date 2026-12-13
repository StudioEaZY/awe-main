import {
  Panel,
  Rect,
  SeamGrid,
  SeamTrack,
  WorkspaceController,
  computeSeamTrackCoords,
} from '@awe/core';
import { PanelContainerView } from './PanelContainerView';

export interface SeamGridViewOptions {
  readonly containerId: string;
  readonly controller: WorkspaceController;
  readonly getPanelView: (panel: Panel) => PanelContainerView;
}

function trackCssSize(track: SeamTrack): string {
  if (track.collapsed) return `${track.fixedPx ?? 16}px`;
  if (track.fixedPx !== null) return `${track.fixedPx}px`;
  const min = track.minPx ?? 0;
  return min > 0 ? `minmax(${min}px, ${Math.max(0.05, track.weight)}fr)` : `minmax(0px, ${Math.max(0.05, track.weight)}fr)`;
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
  if (tracks[seamIdx - 1].fixedPx !== null && tracks[seamIdx].fixedPx !== null) return false;
  return true;
}

/**
 * Pure Light-DOM SeamGrid View with 60fps pointer resize gutters.
 * Reuses existing PanelContainerView nodes across grid reconciliations so panel bodies never unmount.
 */
export class SeamGridView {
  public readonly el: HTMLElement;
  private readonly containerId: string;
  private readonly controller: WorkspaceController;
  private readonly getPanelView: (panel: Panel) => PanelContainerView;
  private readonly guttersEl: HTMLElement;
  private activeDragAbort: AbortController | null = null;
  private lastGrid: SeamGrid | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor(options: SeamGridViewOptions) {
    this.containerId = options.containerId;
    this.controller = options.controller;
    this.getPanelView = options.getPanelView;

    this.el = document.createElement('div');
    this.el.className = 'awe-seam-grid';
    this.el.dataset.aweGrid = 'true';
    this.el.dataset.awePanelGrid = this.containerId;
    this.el.dataset.role = 'panel-grid';
    this.el.dataset.panelId = this.containerId;

    this.guttersEl = document.createElement('div');
    this.guttersEl.style.position = 'absolute';
    this.guttersEl.style.inset = '0';
    this.guttersEl.style.pointerEvents = 'none';

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        if (this.lastGrid) {
          this.renderGutters(this.lastGrid);
        }
      });
      this.resizeObserver.observe(this.el);
    }
  }

  public measureRect(): Rect | null {
    const r = this.el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return null;
    return { x: r.left, y: r.top, width: r.width, height: r.height };
  }

  public render(
    grid: SeamGrid,
    panelsById: ReadonlyMap<string, Panel>,
    focusedPanelId: string | null,
    subGridsByPanelId: ReadonlyMap<string, SeamGridView>
  ): void {
    this.lastGrid = grid;
    this.el.style.gridTemplateColumns = grid.colTracks.map(trackCssSize).join(' ');
    this.el.style.gridTemplateRows = grid.rowTracks.map(trackCssSize).join(' ');

    const desiredChildren: HTMLElement[] = [];

    for (const cell of grid.cells) {
      if (cell.kind !== 'panel' || !cell.panelId) continue;
      const panel = panelsById.get(cell.panelId);
      if (!panel) continue;

      const cellEl = this.ensureCellElement(cell.id);
      cellEl.style.gridColumn = `${cell.c0 + 1} / ${cell.c1 + 1}`;
      cellEl.style.gridRow = `${cell.r0 + 1} / ${cell.r1 + 1}`;

      if (panel.isCollapsed && panel.state?.isDeepCollapsed) {
        cellEl.replaceChildren();
        const rail = document.createElement('button');
        rail.type = 'button';
        rail.className = 'awe-collapse-rail';
        rail.dataset.aweCollapseRail = 'true';
        rail.title = `Restore ${panel.title}`;
        rail.textContent = panel.title.slice(0, 1).toUpperCase();
        rail.onclick = () => this.controller.toggleCollapse(panel.id, { deep: true });
        cellEl.appendChild(rail);
      } else {
        const view = this.getPanelView(panel);
        view.update(panel, false, focusedPanelId === panel.id);
        if (view.el.parentElement !== cellEl) {
          cellEl.replaceChildren(view.el);
        }

        // If this docked panel itself hosts nested child panels, mount its sub-grid inside bodyHost
        const nestedGrid = subGridsByPanelId.get(panel.id);
        if (nestedGrid) {
          const bodyHost = view.getBodyHostEl();
          if (nestedGrid.el.parentElement !== bodyHost) {
            bodyHost.appendChild(nestedGrid.el);
          }
        }
      }

      desiredChildren.push(cellEl);
    }

    // Remove stale cell containers cleanly
    for (const existing of Array.from(this.el.children)) {
      if (existing === this.guttersEl) continue;
      if (!desiredChildren.includes(existing as HTMLElement)) {
        existing.remove();
      }
    }

    for (const cellEl of desiredChildren) {
      if (cellEl.parentElement !== this.el) {
        this.el.appendChild(cellEl);
      }
    }

    this.renderGutters(grid);
    if (this.guttersEl.parentElement !== this.el) {
      this.el.appendChild(this.guttersEl);
    }
  }

  private ensureCellElement(cellId: string): HTMLElement {
    const existing = this.el.querySelector<HTMLElement>(`:scope > [data-awe-cell-id="${CSS.escape(cellId)}"]`);
    if (existing) return existing;
    const cellEl = document.createElement('div');
    cellEl.className = 'awe-seam-cell';
    cellEl.dataset.aweCellId = cellId;
    return cellEl;
  }

  private renderGutters(grid: SeamGrid): void {
    this.guttersEl.replaceChildren();
    const rect = this.measureRect();
    const fallbackRect: Rect = rect ?? { x: 0, y: 0, width: 1000, height: 700 };
    const coords = computeSeamTrackCoords(grid, fallbackRect);
    const totalW = Math.max(1, fallbackRect.width);
    const totalH = Math.max(1, fallbackRect.height);

    // Interior vertical column seams
    for (let c = 1; c < grid.colTracks.length; c++) {
      if (!canResizeSeam(grid.colTracks, c)) continue;
      const leftPct = ((coords.colPos[c] - fallbackRect.x) / totalW) * 100;
      const gutter = document.createElement('div');
      gutter.className = 'awe-seam-gutter awe-seam-gutter--col';
      gutter.dataset.aweSeamHandle = 'true';
      gutter.style.left = `${leftPct}%`;
      gutter.style.pointerEvents = 'auto';
      gutter.onpointerdown = (e) => this.startGutterResize('col', c, e);
      this.guttersEl.appendChild(gutter);
    }

    // Interior horizontal row seams (skip fixed-height subheader line 1 if row 0 is fixed subheader)
    for (let r = 1; r < grid.rowTracks.length; r++) {
      const prevFixed = grid.rowTracks[r - 1]?.fixedPx !== null;
      if (prevFixed && r === 1 && grid.cells.some((cell) => cell.kind === 'subheader' && cell.r0 === 0)) {
        continue;
      }
      if (!canResizeSeam(grid.rowTracks, r)) continue;

      const topPct = ((coords.rowPos[r] - fallbackRect.y) / totalH) * 100;
      const gutter = document.createElement('div');
      gutter.className = 'awe-seam-gutter awe-seam-gutter--row';
      gutter.dataset.aweSeamHandle = 'true';
      gutter.style.top = `${topPct}%`;
      gutter.style.pointerEvents = 'auto';
      gutter.onpointerdown = (e) => this.startGutterResize('row', r, e);
      this.guttersEl.appendChild(gutter);
    }
  }

  private startGutterResize(axis: 'col' | 'row', seamIdx: number, downEv: PointerEvent): void {
    if (downEv.button !== 0) return;
    downEv.preventDefault();
    downEv.stopPropagation();

    this.activeDragAbort?.abort();
    const abort = new AbortController();
    this.activeDragAbort = abort;

    const doc = this.el.ownerDocument;
    const win = doc.defaultView ?? window;
    const rootEl = doc.documentElement;
    rootEl.dataset.aweResizing = 'true';
    this.controller.beginGesture('Resize Seam Track');

    let lastPos = axis === 'col' ? downEv.clientX : downEv.clientY;
    let discreteAccum = 0;
    const rect = this.measureRect();
    const totalAxisPx = axis === 'col' ? (rect?.width ?? 1000) : (rect?.height ?? 700);
    const tracks = axis === 'col' ? this.lastGrid?.colTracks : this.lastGrid?.rowTracks;
    const prevT = tracks?.[seamIdx - 1];
    const nextT = tracks?.[seamIdx];
    const isDiscreteSnapSeam =
      Boolean(prevT?.lockedIntrinsic && prevT.discreteSizes && prevT.discreteSizes.length > 1) ||
      Boolean(nextT?.lockedIntrinsic && nextT.discreteSizes && nextT.discreteSizes.length > 1);

    const onMove = (moveEv: PointerEvent) => {
      const currPos = axis === 'col' ? moveEv.clientX : moveEv.clientY;
      const delta = currPos - lastPos;
      if (Math.abs(delta) < 0.5) return;
      lastPos = currPos;
      if (isDiscreteSnapSeam) {
        discreteAccum += delta;
        if (Math.abs(discreteAccum) >= 18) {
          this.controller.resizeSeamTrack(this.containerId, axis, seamIdx, discreteAccum, totalAxisPx, false);
          discreteAccum = 0;
        }
        return;
      }
      this.controller.resizeSeamTrack(this.containerId, axis, seamIdx, delta, totalAxisPx, false);
    };

    const finish = () => {
      abort.abort();
      delete rootEl.dataset.aweResizing;
      this.controller.commitGesture();
    };

    win.addEventListener('pointermove', onMove, { signal: abort.signal });
    win.addEventListener('pointerup', finish, { signal: abort.signal });
    win.addEventListener('pointercancel', finish, { signal: abort.signal });
  }

  public destroy(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.activeDragAbort?.abort();
    this.el.remove();
  }
}
