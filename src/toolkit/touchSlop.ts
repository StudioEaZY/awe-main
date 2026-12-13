import type React from 'react';
export {
  TOUCH_SLOP,
  getPointerType,
  getTouchSlop,
  hasExceededTouchSlop,
  isPrimaryPointer,
  type PointerLikeEvent,
} from '../../packages/awe-core/src/spatial/touchSlop';

/**
 * Legacy React shell event union (packages/awe-core remains 100% React-free).
 */
export type PanelDragEvent = React.PointerEvent<any> | React.MouseEvent<any> | PointerEvent | MouseEvent;
