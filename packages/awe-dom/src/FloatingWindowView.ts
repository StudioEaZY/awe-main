import {
  Panel,
  Rect,
  WorkspaceController,
  getTouchSlop,
  globalShapeRegistry,
  hasExceededTouchSlop,
  isPrimaryPointer,
  resolveShapeClipPath,
} from '@awe/core';
import { PanelContainerView } from './PanelContainerView';

const RESIZE_DIRECTIONS = ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'] as const;
const CORNER_DOT_DIRECTIONS = ['nw', 'ne', 'sw', 'se'] as const;

export interface FloatingWindowViewOptions {
  readonly controller: WorkspaceController;
  readonly containerView: PanelContainerView;
  readonly onDockPointerDown?: (panel: Panel, e: PointerEvent) => void;
}

/**
 * Pure Light-DOM Floating Window wrapper.
 * Uses GPU `transform: translate3d(...)` for 60/120fps drag and resize without VDOM re-renders,
 * and honors `ShapeRegistry` (`clip-path`, `lockAspectRatio`, `disableStandardResizeEdges`).
 */
export class FloatingWindowView {
  public readonly el: HTMLElement;
  private readonly controller: WorkspaceController;
  private readonly containerView: PanelContainerView;
  private readonly onDockPointerDown?: (panel: Panel, e: PointerEvent) => void;
  private readonly resizeHandles: HTMLElement[] = [];
  private readonly cornerDots: HTMLElement[] = [];
  private readonly viewAbort = new AbortController();
  private activeAbort: AbortController | null = null;
  private panel: Panel;

  constructor(panel: Panel, options: FloatingWindowViewOptions) {
    this.panel = panel;
    this.controller = options.controller;
    this.containerView = options.containerView;
    this.onDockPointerDown = options.onDockPointerDown;

    this.el = document.createElement('div');
    this.el.className = 'awe-floating-window awe-leaf';
    this.el.dataset.panelId = panel.id;
    this.el.appendChild(this.containerView.el);

    this.el.addEventListener(
      'pointerdown',
      (e: PointerEvent) => {
        const target = e.target as HTMLElement | null;
        if (
          target?.closest('[data-awe-dock-handle="true"], [data-dock-handle="true"]') &&
          this.el.dataset.customShape === 'true'
        ) {
          this.onDockPointerDown?.(this.panel, e);
          return;
        }
        const isMoveHandle = Boolean(target?.closest('[data-awe-move-handle="true"]'));
        const isCustomSurfaceDrag =
          this.el.dataset.customShape === 'true' &&
          !target?.closest(
            'button, input, textarea, select, a, [role="slider"], [data-no-drag], .awe-resize-handle, .awe-corner-dot'
          );
        if (isMoveHandle || isCustomSurfaceDrag) {
          this.startMove(e);
        }
      },
      { signal: this.viewAbort.signal }
    );

    for (const dir of RESIZE_DIRECTIONS) {
      const h = document.createElement('div');
      h.className = `awe-resize-handle awe-resize-handle--${dir}`;
      h.dataset.direction = dir;
      h.onpointerdown = (e) => this.startResize(dir, e);
      this.resizeHandles.push(h);
      this.el.appendChild(h);
    }

    for (const dir of CORNER_DOT_DIRECTIONS) {
      const dot = document.createElement('div');
      dot.className = 'awe-corner-dot';
      dot.style.cursor = dir === 'nw' || dir === 'se' ? 'nwse-resize' : 'nesw-resize';
      dot.style.display = 'none';
      if (dir.includes('n')) dot.style.top = 'calc(14.6% - 5px)';
      else dot.style.bottom = 'calc(14.6% - 5px)';
      if (dir.includes('w')) dot.style.left = 'calc(14.6% - 5px)';
      else dot.style.right = 'calc(14.6% - 5px)';
      dot.onpointerdown = (e) => this.startResize(dir, e);
      this.cornerDots.push(dot);
      this.el.appendChild(dot);
    }
  }

  public update(panel: Panel, isFocused: boolean): void {
    this.panel = panel;
    const pos = panel.floatingPos ?? { x: 140, y: 110, width: 340, height: 280, zIndex: 600 };

    const shapeAdapter = globalShapeRegistry.resolve(panel);
    const useCustomShape = globalShapeRegistry.shouldUseCustomShapeLayout(panel, true);
    const rect: Rect = { x: pos.x, y: pos.y, width: pos.width, height: pos.height };
    const clipPath = useCustomShape ? resolveShapeClipPath(shapeAdapter, rect, panel.state?.shapeParams) : undefined;
    const disableEdges = Boolean(useCustomShape && shapeAdapter.disableStandardResizeEdges);

    const fixedW = Boolean(panel.state?.fixedWidth);
    const fixedH = Boolean(panel.state?.fixedHeight);

    this.el.dataset.customShape = useCustomShape ? 'true' : 'false';
    this.el.dataset.fullscreen = panel.isFullScreen ? 'true' : 'false';
    this.el.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
    this.el.style.width = `${pos.width}px`;
    this.el.style.height = panel.isCollapsed ? 'auto' : `${pos.height}px`;
    this.el.style.zIndex = String(isFocused ? Math.max(pos.zIndex, 600) : pos.zIndex);
    this.el.style.clipPath = clipPath ?? '';

    for (const h of this.resizeHandles) {
      const dir = h.dataset.direction || '';
      const blockedByFixed =
        (fixedW && (dir === 'e' || dir === 'w' || dir.length === 2)) ||
        (fixedH && (dir === 'n' || dir === 's' || dir.length === 2));
      h.style.display = panel.isCollapsed || panel.isFullScreen || disableEdges || blockedByFixed ? 'none' : '';
    }
    for (const dot of this.cornerDots) {
      dot.style.display =
        !panel.isCollapsed && !panel.isFullScreen && disableEdges && !fixedW && !fixedH ? '' : 'none';
    }

    this.containerView.update(panel, true, isFocused);
  }

  public startMove(downEv: PointerEvent): void {
    if (!isPrimaryPointer(downEv)) return;
    downEv.stopPropagation();
    this.controller.focusPanel(this.panel.id);

    this.activeAbort?.abort();
    const abort = new AbortController();
    this.activeAbort = abort;

    const doc = this.el.ownerDocument;
    const win = doc.defaultView ?? window;
    const pos = this.panel.floatingPos ?? { x: 140, y: 110, width: 340, height: 280, zIndex: 600 };
    const startX = downEv.clientX;
    const startY = downEv.clientY;
    const initX = pos.x;
    const initY = pos.y;
    const slop = getTouchSlop(downEv);
    let dragging = downEv.pointerType === 'mouse';
    let curX = initX;
    let curY = initY;

    if (dragging) {
      doc.documentElement.dataset.aweDragging = 'true';
      this.controller.beginGesture(`Move "${this.panel.title}"`);
    }

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!dragging) {
        if (!hasExceededTouchSlop(dx, dy, slop)) return;
        dragging = true;
        doc.documentElement.dataset.aweDragging = 'true';
        this.controller.beginGesture(`Move "${this.panel.title}"`);
      }
      curX = Math.max(0, Math.round(initX + dx));
      curY = Math.max(0, Math.round(initY + dy));
      this.el.style.transform = `translate3d(${curX}px, ${curY}px, 0)`;
    };

    const finish = () => {
      abort.abort();
      delete doc.documentElement.dataset.aweDragging;
      if (dragging) {
        this.controller.moveFloatingPanel(this.panel.id, curX, curY, false);
        this.controller.commitGesture();
      }
    };

    win.addEventListener('pointermove', onMove, { signal: abort.signal });
    win.addEventListener('pointerup', finish, { signal: abort.signal });
    win.addEventListener('pointercancel', finish, { signal: abort.signal });
  }

  private startResize(direction: string, downEv: PointerEvent): void {
    if (!isPrimaryPointer(downEv)) return;
    downEv.preventDefault();
    downEv.stopPropagation();
    this.controller.focusPanel(this.panel.id);

    this.activeAbort?.abort();
    const abort = new AbortController();
    this.activeAbort = abort;

    const doc = this.el.ownerDocument;
    const win = doc.defaultView ?? window;
    const pos = this.panel.floatingPos ?? { x: 140, y: 110, width: 340, height: 280, zIndex: 600 };
    const fixedW = Boolean(this.panel.state?.fixedWidth);
    const fixedH = Boolean(this.panel.state?.fixedHeight);
    const shapeAdapter = globalShapeRegistry.resolve(this.panel);
    const useCustomShape = globalShapeRegistry.shouldUseCustomShapeLayout(this.panel, true);
    const lockRatio = useCustomShape ? shapeAdapter.lockAspectRatio : undefined;
    const minW = (useCustomShape && shapeAdapter.minSize?.width) || 160;
    const minH = (useCustomShape && shapeAdapter.minSize?.height) || 120;

    const startX = downEv.clientX;
    const startY = downEv.clientY;
    let curX = pos.x;
    let curY = pos.y;
    let curW = pos.width;
    let curH = pos.height;

    doc.documentElement.dataset.aweResizing = 'true';
    this.controller.beginGesture(`Resize "${this.panel.title}"`);

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      let nextW = pos.width;
      let nextH = pos.height;
      let nextX = pos.x;
      let nextY = pos.y;

      if (!fixedW) {
        if (direction.includes('e')) nextW = Math.max(minW, pos.width + dx);
        if (direction.includes('w')) {
          const w = Math.max(minW, pos.width - dx);
          nextX = pos.x + (pos.width - w);
          nextW = w;
        }
      }
      if (!fixedH) {
        if (direction.includes('s')) nextH = Math.max(minH, pos.height + dy);
        if (direction.includes('n')) {
          const h = Math.max(minH, pos.height - dy);
          nextY = pos.y + (pos.height - h);
          nextH = h;
        }
      }

      if (lockRatio && lockRatio > 0 && !fixedW && !fixedH) {
        const size = Math.max(minW, Math.max(nextW, nextH * lockRatio));
        nextW = size;
        nextH = Math.round(size / lockRatio);
      }

      curX = Math.round(nextX);
      curY = Math.round(nextY);
      curW = Math.round(nextW);
      curH = Math.round(nextH);

      this.el.style.transform = `translate3d(${curX}px, ${curY}px, 0)`;
      this.el.style.width = `${curW}px`;
      this.el.style.height = `${curH}px`;
    };

    const finish = () => {
      abort.abort();
      delete doc.documentElement.dataset.aweResizing;
      this.controller.resizeFloatingPanel(
        this.panel.id,
        { x: curX, y: curY, width: curW, height: curH },
        false
      );
      this.controller.commitGesture();
    };

    win.addEventListener('pointermove', onMove, { signal: abort.signal });
    win.addEventListener('pointerup', finish, { signal: abort.signal });
    win.addEventListener('pointercancel', finish, { signal: abort.signal });
  }

  public destroy(): void {
    this.viewAbort.abort();
    this.activeAbort?.abort();
    this.el.remove();
  }
}
