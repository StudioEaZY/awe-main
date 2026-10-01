import { useRef, useCallback } from 'react';
import { Panel } from '../../toolkit/types';
import { PanelDragEvent, getTouchSlop, hasExceededTouchSlop, isPrimaryPointer } from '../../toolkit/touchSlop';
import { useTouchMode } from './TouchModeContext';

export interface UseTouchHoldGestureOptions {
  panel: Panel;
  onDockDragStart: (e: PanelDragEvent) => void;
  onMoveDragStart?: (e: PanelDragEvent) => void;
  isTouchModeOverride?: boolean;
  allowMoveFallback?: boolean;
}

/**
 * useTouchHoldGesture (Toolkit Extended)
 * Standardizes drag-start logic across all handle components.
 *
 * In Touch Mode:
 * - Implements a 400ms press-and-hold timer before dock-drop zones activate.
 * - Handles on grip initiate docking directly, suppressing window move dragging so panels can drop on self to cancel.
 * - Reaching 400ms without movement triggers haptic vibration and engages docking drop zones.
 */
export function useTouchHoldGesture({
  panel,
  onDockDragStart,
  onMoveDragStart,
  isTouchModeOverride,
  allowMoveFallback = false,
}: UseTouchHoldGestureOptions) {
  const {
    isTouchMode: globalTouchMode,
    holdDurationMs,
    startHoldRing,
    completeHoldRing,
    cancelHoldRing,
    triggerHaptic,
    triggerNotification,
  } = useTouchMode();

  const isTouchMode = isTouchModeOverride !== undefined ? isTouchModeOverride : globalTouchMode;

  const gestureRef = useRef<{
    timerId: any;
    startX: number;
    startY: number;
    slop: number;
    holdCompleted: boolean;
    gestureMoved: boolean;
    pointerId: number;
  }>({
    timerId: null,
    startX: 0,
    startY: 0,
    slop: 8,
    holdCompleted: false,
    gestureMoved: false,
    pointerId: -1,
  });

  const handlePointerDown = useCallback(
    (e: PanelDragEvent) => {
      if (!isPrimaryPointer(e)) return;
      e.stopPropagation();

      // If NOT in Touch Mode: immediately engage normal docking handle behavior
      if (!isTouchMode) {
        onDockDragStart(e);
        return;
      }

      const clientX = e.clientX;
      const clientY = e.clientY;
      const slop = getTouchSlop(e);
      const pointerId = 'pointerId' in e ? e.pointerId : -1;

      // Reset gesture tracking
      const g = gestureRef.current;
      if (g.timerId) clearTimeout(g.timerId);

      g.startX = clientX;
      g.startY = clientY;
      g.slop = slop;
      g.holdCompleted = false;
      g.gestureMoved = false;
      g.pointerId = pointerId;

      // Start the visual radial progress ring around the touch point
      startHoldRing(clientX, clientY, holdDurationMs);

      // Start 400ms hold timer
      g.timerId = setTimeout(() => {
        if (!g.gestureMoved) {
          g.holdCompleted = true;
          completeHoldRing();
          triggerHaptic([30, 20, 30]);
          triggerNotification(`Docking engaged for "${panel.title}". Drag to any zone to dock.`);
          cleanup();
          onDockDragStart(e);
        }
      }, holdDurationMs);

      const cleanup = () => {
        if (g.timerId) {
          clearTimeout(g.timerId);
          g.timerId = null;
        }
        cancelHoldRing();
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('contextmenu', onContextMenu);
      };

      const onKeyDown = (keyEv: KeyboardEvent) => {
        if (keyEv.key === 'Escape' || keyEv.key === 'Esc') {
          cleanup();
        }
      };

      const onContextMenu = () => {
        cleanup();
      };

      const onPointerMove = (moveEv: PointerEvent) => {
        if (g.pointerId !== -1 && moveEv.pointerId !== g.pointerId) return;

        const dx = moveEv.clientX - g.startX;
        const dy = moveEv.clientY - g.startY;

        if (!g.holdCompleted && !g.gestureMoved) {
          if (hasExceededTouchSlop(dx, dy, g.slop)) {
            if (g.timerId) {
              clearTimeout(g.timerId);
              g.timerId = null;
            }
            g.gestureMoved = true;
            cancelHoldRing();

            cleanup();
            if (allowMoveFallback && onMoveDragStart) {
              onMoveDragStart(e);
            } else {
              // Grip handle initiates docking drag directly, never forcing window move drag
              onDockDragStart(e);
            }
          }
        }
      };

      const onPointerUp = () => {
        cleanup();
      };

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('contextmenu', onContextMenu);
    },
    [
      isTouchMode,
      holdDurationMs,
      panel.title,
      onDockDragStart,
      onMoveDragStart,
      startHoldRing,
      completeHoldRing,
      cancelHoldRing,
      triggerHaptic,
      triggerNotification,
    ]
  );

  return {
    handlePointerDown,
    isTouchMode,
  };
}

export default useTouchHoldGesture;
