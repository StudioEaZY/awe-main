/**
 * Unified pointer and mouse event shape for drag, resize, and interaction triggers.
 * Framework-agnostic: accepts native DOM PointerEvent, MouseEvent, or synthetic UI events.
 */
export interface PointerLikeEvent {
  readonly pointerType?: string;
  readonly pointerId?: number;
  readonly clientX?: number;
  readonly clientY?: number;
  readonly screenX?: number;
  readonly screenY?: number;
  readonly button?: number;
  readonly buttons?: number;
}

export type PanelDragEvent = PointerLikeEvent;

/**
 * Standard Android-aligned Touch Slop values (in CSS pixels).
 * - touch: 8px
 * - pen: 4px
 * - mouse: 2px
 */
export const TOUCH_SLOP = {
  mouse: 2,
  pen: 4,
  touch: 8,
  default: 8,
} as const;

export function getPointerType(
  pointerTypeOrEvent?: string | PointerLikeEvent | null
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

export function getTouchSlop(
  pointerTypeOrEvent?: string | PointerLikeEvent | null
): number {
  if (!pointerTypeOrEvent) return TOUCH_SLOP.default;
  return TOUCH_SLOP[getPointerType(pointerTypeOrEvent)];
}

export function hasExceededTouchSlop(
  dx: number,
  dy: number,
  pointerTypeOrSlop: string | number | PointerLikeEvent = 'touch'
): boolean {
  const slop = typeof pointerTypeOrSlop === 'number'
    ? pointerTypeOrSlop
    : getTouchSlop(pointerTypeOrSlop);
  return Math.hypot(dx, dy) >= slop;
}

export function isPrimaryPointer(e: PointerLikeEvent): boolean {
  try {
    if (typeof e.buttons === 'number' && e.buttons !== 0) {
      return (e.buttons & 1) === 1;
    }
    if (typeof e.button === 'number' && e.button !== 0 && e.button !== -1) {
      return false;
    }
  } catch {
    // Graceful fallback for proxied events
  }
  return true;
}
