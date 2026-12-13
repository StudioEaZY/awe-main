import {
  Panel,
  WorkspaceController,
  getTouchSlop,
  hasExceededTouchSlop,
  isPrimaryPointer,
} from '@awe/core';

export interface DockDragSessionOptions {
  readonly controller: WorkspaceController;
  readonly onMoveFallback?: (panel: Panel, downEv: PointerEvent) => void;
}

/**
 * Pure DOM Docking & Touch-Slop Gesture Controller (`AbortController`-managed).
 * Handles immediate mouse/pen dock drags, touch slop thresholds, Escape / right-click cancellation,
 * and header-strip tab-stack hit-testing.
 */
export class TouchHoldController {
  private readonly controller: WorkspaceController;
  private readonly onMoveFallback?: (panel: Panel, downEv: PointerEvent) => void;
  private activeAbort: AbortController | null = null;

  constructor(options: DockDragSessionOptions) {
    this.controller = options.controller;
    this.onMoveFallback = options.onMoveFallback;
  }

  public startGripDrag(panel: Panel, downEv: PointerEvent): void {
    if (!isPrimaryPointer(downEv)) return;
    downEv.preventDefault();
    downEv.stopPropagation();

    this.activeAbort?.abort();
    const abort = new AbortController();
    this.activeAbort = abort;

    const startX = downEv.clientX;
    const startY = downEv.clientY;
    const slop = getTouchSlop(downEv);
    const isTouch = downEv.pointerType === 'touch';
    let started = !isTouch;

    const engage = () => {
      started = true;
      document.documentElement.dataset.aweDragging = 'true';
      this.controller.startDockDrag(panel.id);
    };

    if (started) {
      engage();
    }

    const onMove = (moveEv: PointerEvent) => {
      const dx = moveEv.clientX - startX;
      const dy = moveEv.clientY - startY;

      if (!started) {
        if (!hasExceededTouchSlop(dx, dy, slop)) return;
        if (isTouch && this.controller.getState().touchMode && panel.zone === 'floating' && this.onMoveFallback) {
          abort.abort();
          this.onMoveFallback(panel, downEv);
          return;
        }
        engage();
      }

      // Check tab-strip header hover first
      const elAtPoint = document.elementFromPoint(moveEv.clientX, moveEv.clientY) as HTMLElement | null;
      const headerHit = elAtPoint?.closest<HTMLElement>('[data-tab-drop-target]');
      const headerTargetId = headerHit?.dataset.tabDropTarget || null;
      const isOverTitlebar = Boolean(
        elAtPoint?.closest('.awe-panel-titlebar, .awe-panel-header')
      );

      if (isOverTitlebar && headerTargetId && headerTargetId !== panel.id) {
        this.controller.setHoveredTabTarget(headerTargetId);
      } else {
        this.controller.setHoveredTabTarget(null);
      }

      this.controller.updateDockDragPointer(moveEv.clientX, moveEv.clientY, (id) => {
        const escaped = CSS.escape(id);
        const hostEl =
          document.querySelector<HTMLElement>(`[data-awe-panel-grid="${escaped}"]`) ??
          document.querySelector<HTMLElement>(`[data-panel-id="${escaped}"] .awe-panel-body`) ??
          document.querySelector<HTMLElement>(`[data-panel-id="${escaped}"]`);
        if (!hostEl) return null;
        const r = hostEl.getBoundingClientRect();
        return { x: r.left, y: r.top, width: r.width, height: r.height };
      });
    };

    const onUp = (upEv: PointerEvent) => {
      abort.abort();
      delete document.documentElement.dataset.aweDragging;
      if (started) {
        this.controller.commitDockDrag(upEv.clientX, upEv.clientY);
      }
    };

    const onCancel = () => {
      abort.abort();
      delete document.documentElement.dataset.aweDragging;
      if (started) {
        this.controller.cancelDockDrag();
      }
    };

    const onKeyDown = (keyEv: KeyboardEvent) => {
      if (keyEv.key === 'Escape') {
        keyEv.preventDefault();
        onCancel();
      }
    };

    const onContextMenu = (ctxEv: MouseEvent) => {
      ctxEv.preventDefault();
      onCancel();
    };

    window.addEventListener('pointermove', onMove, { signal: abort.signal });
    window.addEventListener('pointerup', onUp, { signal: abort.signal });
    window.addEventListener('pointercancel', onCancel, { signal: abort.signal });
    window.addEventListener('keydown', onKeyDown, { signal: abort.signal });
    window.addEventListener('contextmenu', onContextMenu, { signal: abort.signal });
    window.addEventListener('blur', onCancel, { signal: abort.signal });
  }

  public destroy(): void {
    this.activeAbort?.abort();
  }
}
