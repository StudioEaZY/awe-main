import { useRef, useCallback, useContext } from 'react';
import { Panel } from '../../../toolkit/types';
import { PanelDragEvent, getTouchSlop, hasExceededTouchSlop, isPrimaryPointer } from '../../../toolkit/touchSlop';
import { WorkspaceContext } from '../../../toolkit/WorkspaceContext';
import { useTouchMode } from './TouchModeContext';

export interface UseTouchHoldGestureOptions {
  panel: Panel;
  onDockDragStart: (e: PanelDragEvent) => void;
  onMoveDragStart?: (e: PanelDragEvent) => void;
  onArmDock?: (panel: Panel | null) => void;
  isArmed?: boolean;
  isTouchModeOverride?: boolean;
  allowMoveFallback?: boolean;
}

/**
 * useTouchHoldGesture (Toolkit Extended)
 * Standardizes drag-start and armed docking logic across all panel handles.
 *
 * In Touch Mode (Armed Docking):
 * 1. Tapping the grip handle arms the panel for docking (`onArmDock`), illuminating all drop zones.
 * 2. Single-tap on any zone commits the dock. Tapping the grip/backdrop again disarms cleanly.
 * 3. Dragging while armed engages live spatial dock-drag.
 * 4. Dragging while NOT armed immediately falls back to window move drag (zero accidental docks).
 * Zero 400ms hold gate timer. Instantaneous, tactile, WCAG 2.5.7 compliant.
 */
export function useTouchHoldGesture({
  panel,
  onDockDragStart,
  onMoveDragStart,
  onArmDock,
  isArmed = false,
  isTouchModeOverride,
  allowMoveFallback = true,
}: UseTouchHoldGestureOptions) {
  const workspaceCtx = useContext(WorkspaceContext);
  const effectiveOnArmDock = onArmDock || workspaceCtx?.actions?.onArmDock;
  const effectiveIsArmed =
    isArmed ||
    Boolean(workspaceCtx?.draggedPanel && workspaceCtx.draggedPanel.id === panel.id);

  const {
    isTouchMode: globalTouchMode,
    isSimulatedTouch,
    triggerHaptic,
    triggerNotification,
  } = useTouchMode();

  const isTouchMode =
    isTouchModeOverride !== undefined
      ? isTouchModeOverride
      : (globalTouchMode ||
         isSimulatedTouch ||
         (typeof document !== 'undefined' &&
           (document.documentElement.getAttribute('data-awe-touch-mode') === 'true' ||
            document.documentElement.getAttribute('data-awe-simulated-touch') === 'true')));

  const gestureRef = useRef<{
    startX: number;
    startY: number;
    startTime: number;
    slop: number;
    gestureMoved: boolean;
    pointerId: number;
  }>({
    startX: 0,
    startY: 0,
    startTime: 0,
    slop: 8,
    gestureMoved: false,
    pointerId: -1,
  });

  const handlePointerDown = useCallback(
    (e: PanelDragEvent) => {
      if (!isPrimaryPointer(e)) return;
      e.stopPropagation();

      const isTouchActive = isTouchMode;

      // If NOT in Touch Mode: immediately engage normal desktop docking handle behavior for all pointers (mouse, touch, pen)
      if (!isTouchActive) {
        onDockDragStart(e);
        return;
      }

      const clientX = e.clientX;
      const clientY = e.clientY;
      const slop = getTouchSlop(e);
      const pointerId = 'pointerId' in e ? e.pointerId : -1;

      // Reset gesture tracking
      const g = gestureRef.current;
      g.startX = clientX;
      g.startY = clientY;
      g.startTime = Date.now();
      g.slop = slop;
      g.gestureMoved = false;
      g.pointerId = pointerId;

      const cleanupArmedListeners = () => {
        window.removeEventListener('pointermove', onArmedPointerMove);
        window.removeEventListener('pointerup', onArmedPointerUp);
        window.removeEventListener('pointercancel', onArmedPointerUp);
      };

      const onArmedPointerMove = (moveEv: PointerEvent) => {
        if (g.pointerId !== -1 && moveEv.pointerId !== g.pointerId) return;

        const dx = moveEv.clientX - g.startX;
        const dy = moveEv.clientY - g.startY;

        if (!g.gestureMoved && hasExceededTouchSlop(dx, dy, g.slop)) {
          g.gestureMoved = true;
          cleanupArmedListeners();

          if (effectiveIsArmed) {
            // Step 3: Armed panel dragged -> live spatial dock drag
            (moveEv as any).startImmediate = true;
            onDockDragStart(moveEv);
          } else {
            // Requirement 1: Dragging while not armed -> window move drag
            if (allowMoveFallback && onMoveDragStart) {
              (moveEv as any).isTouchMoveFallback = true;
              onMoveDragStart(moveEv);
            }
          }
        }
      };

      const onArmedPointerUp = (upEv: PointerEvent) => {
        cleanupArmedListeners();
        if (g.pointerId !== -1 && upEv.pointerId !== g.pointerId) return;

        // If pointer released without exceeding slop: It was a TAP!
        if (!g.gestureMoved) {
          const elapsed = Date.now() - g.startTime;
          if (elapsed < 600) {
            if (effectiveOnArmDock) {
              if (effectiveIsArmed) {
                // Tapping armed panel/grip cancels arming
                effectiveOnArmDock(null);
                triggerHaptic([15]);
                triggerNotification('Docking disarmed.');
              } else {
                // Tapping unarmed grip arms panel
                effectiveOnArmDock(panel);
                triggerHaptic([30, 20]);
                triggerNotification(`"${panel.title}" armed for docking. Tap any zone to dock.`);
              }
            }
          }
        }
      };

      window.addEventListener('pointermove', onArmedPointerMove);
      window.addEventListener('pointerup', onArmedPointerUp);
      window.addEventListener('pointercancel', onArmedPointerUp);
    },
    [
      isTouchMode,
      effectiveIsArmed,
      effectiveOnArmDock,
      panel,
      onDockDragStart,
      onMoveDragStart,
      allowMoveFallback,
      triggerHaptic,
      triggerNotification,
    ]
  );

  return {
    handlePointerDown,
    isTouchMode,
    isArmed: effectiveIsArmed,
  };
}

export default useTouchHoldGesture;
