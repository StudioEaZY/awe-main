import {
  Panel,
  WorkspaceController,
  getTouchSlop,
  hasExceededTouchSlop,
  isPrimaryPointer,
} from '@awe/core';
import type { DragWindowTarget } from './SameOriginPopoutManager';

export interface DockDragSessionOptions {
  readonly controller: WorkspaceController;
  readonly onMoveFallback?: (panel: Panel, downEv: PointerEvent) => void;
  readonly getWindowTargets?: () => readonly DragWindowTarget[];
}

/**
 * Pure DOM Docking & Touch-Slop Gesture Controller (`AbortController`-managed).
 * Supports seamless bidirectional dragging across Main + any open same-origin Popout windows.
 */
export class TouchHoldController {
  private readonly controller: WorkspaceController;
  private readonly onMoveFallback?: (panel: Panel, downEv: PointerEvent) => void;
  private readonly getWindowTargets?: () => readonly DragWindowTarget[];
  private activeAbort: AbortController | null = null;

  constructor(options: DockDragSessionOptions) {
    this.controller = options.controller;
    this.onMoveFallback = options.onMoveFallback;
    this.getWindowTargets = options.getWindowTargets;
  }

  public startGripDrag(panel: Panel, downEv: PointerEvent): void {
    if (!isPrimaryPointer(downEv)) return;
    downEv.preventDefault();
    downEv.stopPropagation();

    this.activeAbort?.abort();
    const abort = new AbortController();
    this.activeAbort = abort;

    const sourceDoc = (downEv.target as HTMLElement | null)?.ownerDocument ?? document;
    const sourceWin = sourceDoc.defaultView ?? window;
    const captureEl = downEv.currentTarget as HTMLElement | null;
    try {
      captureEl?.setPointerCapture?.(downEv.pointerId);
    } catch {}

    const startX = downEv.clientX;
    const startY = downEv.clientY;
    const sourceOffsetX = downEv.screenX - downEv.clientX;
    const sourceOffsetY = downEv.screenY - downEv.clientY;
    const slop = getTouchSlop(downEv);
    const isTouch = downEv.pointerType === 'touch';
    let started = !isTouch;

    const getTargets = (): readonly DragWindowTarget[] => {
      const provided = this.getWindowTargets?.() ?? [];
      if (provided.length > 0) return provided;
      return [
        {
          rootId: 'app-root',
          win: sourceWin,
          doc: sourceDoc,
          containsScreenPoint: () => true,
          toLocalPoint: (sx, sy) => ({ x: sx - sourceOffsetX, y: sy - sourceOffsetY }),
        },
      ];
    };

    const resolveTargetForPointer = (ev: PointerEvent): {
      target: DragWindowTarget | undefined;
      x: number;
      y: number;
    } => {
      const targets = getTargets();
      const hit = targets.find((t) => !t.win.closed && t.containsScreenPoint(ev.screenX, ev.screenY));
      if (hit) {
        const pt = hit.toLocalPoint(ev.screenX, ev.screenY);
        return { target: hit, x: pt.x, y: pt.y };
      }
      const sourceTarget = targets.find((t) => t.doc === sourceDoc);
      if (sourceTarget) {
        const pt = sourceTarget.toLocalPoint(ev.screenX, ev.screenY);
        return { target: sourceTarget, x: pt.x, y: pt.y };
      }
      return {
        target: undefined,
        x: ev.screenX - sourceOffsetX,
        y: ev.screenY - sourceOffsetY,
      };
    };

    const engage = () => {
      started = true;
      for (const t of getTargets()) {
        if (!t.win.closed) {
          t.doc.documentElement.dataset.aweDragging = 'true';
        }
      }
      this.controller.startDockDrag(panel.id);
    };

    if (started) {
      engage();
    }

    const cleanupDraggingAttr = () => {
      try {
        captureEl?.releasePointerCapture?.(downEv.pointerId);
      } catch {}
      delete sourceDoc.documentElement.dataset.aweDragging;
      for (const t of getTargets()) {
        if (!t.win.closed) {
          delete t.doc.documentElement.dataset.aweDragging;
        }
      }
    };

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

      const resolved = resolveTargetForPointer(moveEv);
      const targetDoc = resolved.target?.doc ?? sourceDoc;
      const localX = resolved.x;
      const localY = resolved.y;

      const elAtPoint = targetDoc.elementFromPoint(localX, localY) as HTMLElement | null;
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

      this.controller.updateDockDragPointer(
        localX,
        localY,
        (id) => {
          const escaped = CSS.escape(id);
          const hostEl =
            targetDoc.querySelector<HTMLElement>(`[data-awe-panel-grid="${escaped}"]`) ??
            targetDoc.querySelector<HTMLElement>(`[data-panel-id="${escaped}"] .awe-panel-body`) ??
            targetDoc.querySelector<HTMLElement>(`[data-panel-id="${escaped}"]`);
          if (!hostEl) return null;
          const r = hostEl.getBoundingClientRect();
          return { x: r.left, y: r.top, width: r.width, height: r.height };
        },
        resolved.target?.rootId ?? null
      );
    };

    const onUp = (upEv: PointerEvent) => {
      abort.abort();
      cleanupDraggingAttr();
      if (started) {
        const resolved = resolveTargetForPointer(upEv);
        this.controller.commitDockDrag(resolved.x, resolved.y);
      }
    };

    const onCancel = () => {
      abort.abort();
      cleanupDraggingAttr();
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

    const listeningWindows = new Set<Window>([sourceWin]);
    for (const t of getTargets()) {
      if (!t.win.closed) listeningWindows.add(t.win);
    }
    for (const win of listeningWindows) {
      win.addEventListener('pointermove', onMove, { signal: abort.signal });
      win.addEventListener('pointerup', onUp, { signal: abort.signal });
      win.addEventListener('pointercancel', onCancel, { signal: abort.signal });
      win.addEventListener('keydown', onKeyDown, { signal: abort.signal });
      win.addEventListener('contextmenu', onContextMenu, { signal: abort.signal });
    }
  }

  public destroy(): void {
    this.activeAbort?.abort();
  }
}
