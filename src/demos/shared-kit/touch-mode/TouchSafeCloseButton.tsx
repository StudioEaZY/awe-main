import React, { useRef } from 'react';
import { X } from 'lucide-react';
import { getTouchSlop, hasExceededTouchSlop, isPrimaryPointer, PanelDragEvent } from '../../../toolkit/touchSlop';
import { useTouchMode } from './TouchModeContext';

export interface TouchSafeCloseButtonProps {
  panelId: string;
  onClose: (id: string) => void;
  title?: string;
  iconSize?: number;
  className?: string;
}

/**
 * TouchSafeCloseButton (Toolkit Extended)
 * Provides an ergonomically generous (32-36px) touch target boundary around panel close buttons.
 * Enforces deterministic tap gating:
 * - Cancels the close action if the user initiates a swipe or scroll across the button (> Touch Slop).
 * - Only executes when a deliberate tap is released cleanly inside the generous hitbox boundary.
 * - Prevents accidental window drag-start or drop release edge cases.
 */
export const TouchSafeCloseButton: React.FC<TouchSafeCloseButtonProps> = ({
  panelId,
  onClose,
  title = 'Close panel',
  iconSize = 11,
  className = '',
}) => {
  const { isTouchMode, triggerHaptic } = useTouchMode();
  const tapRef = useRef<{
    startX: number;
    startY: number;
    slop: number;
    isCancelled: boolean;
  }>({
    startX: 0,
    startY: 0,
    slop: 8,
    isCancelled: false,
  });

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!isPrimaryPointer(e)) return;
    e.stopPropagation(); // Shield parent header / window move handler

    tapRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      slop: getTouchSlop(e),
      isCancelled: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (tapRef.current.isCancelled) return;
    const dx = e.clientX - tapRef.current.startX;
    const dy = e.clientY - tapRef.current.startY;

    // If movement exceeds Touch Slop, user is performing a swipe/flick; cancel close
    if (hasExceededTouchSlop(dx, dy, tapRef.current.slop)) {
      tapRef.current.isCancelled = true;
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    e.stopPropagation();
    if (tapRef.current.isCancelled) return;

    // Check if pointerup is still within the button element bounds
    const rect = e.currentTarget.getBoundingClientRect();
    const isInside =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;

    if (isInside) {
      if (isTouchMode) {
        triggerHaptic(20);
      }
      onClose(panelId);
    }
  };

  return (
    <button
      type="button"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className={`relative inline-flex items-center justify-center transition-colors cursor-pointer select-none touch-none rounded ${
        isTouchMode
          ? 'w-8 h-8 -my-1 -mx-0.5 text-neutral-400 hover:text-white hover:bg-red-500'
          : 'p-0.5 text-neutral-400 hover:text-white hover:bg-red-500'
      } ${className}`}
      title={title}
      aria-label={title}
    >
      <X size={iconSize} className="pointer-events-none" />
      {/* Invisible expanded touch hitbox envelope in Touch Mode */}
      {isTouchMode && <span className="absolute inset-0 -m-1 pointer-events-none" />}
    </button>
  );
};

export default TouchSafeCloseButton;
