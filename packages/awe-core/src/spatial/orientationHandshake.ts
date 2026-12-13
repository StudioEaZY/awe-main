import { globalEventBus } from '../registries/EventBus';
import type { CorePanelDescriptor, PanelSizingSpec } from '../engine/types';

export type PanelOrientation = 'row' | 'col';

export interface OrientationRequestPayload {
  panelId: string;
  targetOrientation: PanelOrientation;
}

export interface OrientationAckPayload {
  panelId: string;
  confirmedOrientation: PanelOrientation;
  measuredWidth: number;
  measuredHeight: number;
}

const REQ_TOPIC = 'awe:panel-orientation-req';
const ACK_TOPIC = 'awe:panel-orientation-ack';

/**
 * Zig-Style Synchronous Orientation Handshake Protocol
 * 
 * Flow:
 * 1. Caller invokes `requestOrientationChange(panelId, target, timeoutMs)`
 * 2. `awe:panel-orientation-req` is dispatched over EventBus
 * 3. Body component receives request, computes required dimension metrics
 * 4. Body dispatches `awe:panel-orientation-ack` with measured width/height
 * 5. Caller applies new layout container dimensions atomically
 */
export function requestOrientationChange(
  panelId: string,
  targetOrientation: PanelOrientation,
  onAck: (ack: OrientationAckPayload) => void,
  fallbackDimensions?: { width: number; height: number }
): () => void {
  let settled = false;

  const unsubscribe = globalEventBus.subscribe(ACK_TOPIC, (event: any) => {
    const data = event?.payload ?? event;
    if (data && data.panelId === panelId) {
      settled = true;
      unsubscribe();
      onAck(data as OrientationAckPayload);
    }
  });

  // Dispatch the request
  globalEventBus.publish({
    type: REQ_TOPIC,
    payload: {
      panelId,
      targetOrientation,
    },
  });

  // Fallback safety timer: if body does not ACK within 40ms, apply fallback dimension swap
  const timer = setTimeout(() => {
    if (!settled) {
      unsubscribe();
      const isRow = targetOrientation === 'row';
      const width = fallbackDimensions?.width ?? (isRow ? 380 : 220);
      const height = fallbackDimensions?.height ?? (isRow ? 120 : 380);
      onAck({
        panelId,
        confirmedOrientation: targetOrientation,
        measuredWidth: width,
        measuredHeight: height,
      });
    }
  }, 40);

  return () => {
    clearTimeout(timer);
    unsubscribe();
  };
}

/**
 * Registers an orientation listener on the Body component to acknowledge orientation changes
 * and reply with updated dimension metrics.
 */
export function registerOrientationBodyResponder(
  panelId: string,
  calculateDimensions: (target: PanelOrientation) => { width: number; height: number }
): () => void {
  return globalEventBus.subscribe(REQ_TOPIC, (event: any) => {
    const data = event?.payload ?? event;
    if (data && data.panelId === panelId) {
      const target = (data.targetOrientation || 'col') as PanelOrientation;
      const dims = calculateDimensions(target);
      globalEventBus.publish({
        type: ACK_TOPIC,
        payload: {
          panelId,
          confirmedOrientation: target,
          measuredWidth: dims.width,
          measuredHeight: dims.height,
        },
      });
    }
  });
}

/**
 * Resolves default floating dimensions when undocking a panel while preserving its current
 * row vs col orientation (swapping portrait intrinsic sizes into landscape when row-oriented).
 */
export function resolveFloatingSizeForUndock(
  panel: CorePanelDescriptor | undefined,
  explicitWidth?: number,
  explicitHeight?: number,
  fallback: { readonly width: number; readonly height: number } = { width: 340, height: 280 }
): { readonly width: number; readonly height: number } {
  if (typeof explicitWidth === 'number' && typeof explicitHeight === 'number') {
    return { width: explicitWidth, height: explicitHeight };
  }
  const sizing = panel?.state?.sizing as PanelSizingSpec | undefined;
  const isRow = panel?.state?.orientation === 'row' || panel?.state?.orientation === 'horizontal';
  const def = sizing?.defaultFloatingSize;
  let resolved: { readonly width: number; readonly height: number } = fallback;

  if (def) {
    if (
      panel?.variant === 'standard' &&
      ((isRow && def.width < def.height) || (!isRow && sizing?.dockedSizing === 'intrinsic' && def.width > def.height))
    ) {
      resolved = { width: def.height, height: def.width };
    } else {
      resolved = { width: def.width, height: def.height };
    }
  } else if (panel?.variant === 'standard' && isRow && sizing?.dockedSizing === 'intrinsic') {
    const activeIdx = typeof panel.state?.activeDiscreteIdx === 'number' ? panel.state.activeDiscreteIdx : 0;
    const h =
      typeof sizing.minHeight === 'number'
        ? sizing.minHeight
        : (sizing.discreteHeights?.[activeIdx] ?? sizing.discreteWidths?.[activeIdx] ?? sizing.minWidth ?? 46);
    const w = typeof sizing.minWidth === 'number' && sizing.minWidth > 80 ? sizing.minWidth : 420;
    resolved = { width: w, height: h };
  }

  return {
    width: explicitWidth ?? resolved.width,
    height: explicitHeight ?? resolved.height,
  };
}
