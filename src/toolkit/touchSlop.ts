import React from 'react';

/**
 * Unified pointer and mouse event type for drag, resize, and interaction triggers.
 * Accepts React.PointerEvent and React.MouseEvent interchangeably.
 */
export type PanelDragEvent = React.PointerEvent<any> | React.MouseEvent<any> | PointerEvent | MouseEvent;

/**
 * Standard Android-aligned Touch Slop values (in CSS pixels).
 *
 * "Because human fingers and pen are wider and less precise than pointers or mice,
 * even a deliberate 'tap' involves a tiny bit of natural finger wobble.
 * To prevent every slight wobble from accidentally triggering a swipe or scroll,
 * Android utilizes a core architecture concept called Touch Slop."
 *
 * - touch: 8px (Standard Android ViewConfiguration.getScaledTouchSlop())
 * - pen: 4px (Stylus contacts have micro-wobble before deliberate drag)
 * - mouse: 2px (Precision pointer, filters micro-jitter on click)
 */
export const TOUCH_SLOP = {
  mouse: 2,
  pen: 4,
  touch: 8,
  default: 8,
} as const;

/**
 * Resolves the pointer type string ('mouse' | 'touch' | 'pen') from an event or string.
 */
export function getPointerType(
  pointerTypeOrEvent?: string | React.PointerEvent<any> | React.MouseEvent<any> | PointerEvent | MouseEvent
): 'mouse' | 'touch' | 'pen' {
  if (!pointerTypeOrEvent) return 'mouse';
  if (typeof pointerTypeOrEvent === 'string') {
    if (pointerTypeOrEvent === 'touch') return 'touch';
    if (pointerTypeOrEvent === 'pen') return 'pen';
    return 'mouse';
  }
  if ('pointerType' in pointerTypeOrEvent && typeof pointerTypeOrEvent.pointerType === 'string') {
    const pt = pointerTypeOrEvent.pointerType;
    if (pt === 'touch') return 'touch';
    if (pt === 'pen') return 'pen';
    return 'mouse';
  }
  return 'mouse';
}

/**
 * Resolves the appropriate touch slop threshold based on event or pointerType.
 */
export function getTouchSlop(
  pointerTypeOrEvent?: string | React.PointerEvent<any> | React.MouseEvent<any> | PointerEvent | MouseEvent
): number {
  if (!pointerTypeOrEvent) return TOUCH_SLOP.default;
  const pt = getPointerType(pointerTypeOrEvent);
  return TOUCH_SLOP[pt];
}

/**
 * Checks if Euclidean distance exceeds the touch slop threshold.
 * Android ViewConfiguration uses Euclidean distance: hypot(dx, dy) >= slop.
 */
export function hasExceededTouchSlop(
  dx: number,
  dy: number,
  pointerTypeOrSlop: string | number | React.PointerEvent<any> | React.MouseEvent<any> | PointerEvent | MouseEvent = 'touch'
): boolean {
  const slop = typeof pointerTypeOrSlop === 'number'
    ? pointerTypeOrSlop
    : getTouchSlop(pointerTypeOrSlop);
  return Math.hypot(dx, dy) >= slop;
}

/**
 * Validates that an interaction event is a primary pointer (left mouse button or single touch/pen).
 */
export function isPrimaryPointer(e: React.PointerEvent<any> | React.MouseEvent<any> | PointerEvent | MouseEvent): boolean {
  try {
    if ('buttons' in e && typeof (e as MouseEvent).buttons === 'number' && (e as MouseEvent).buttons !== 0) {
      return ((e as MouseEvent).buttons & 1) === 1;
    }
    if ('button' in e && (e as MouseEvent).button !== 0 && (e as MouseEvent).button !== -1) return false;
  } catch {
    // Graceful fallback for synthetic or proxied event objects
  }
  return true;
}
