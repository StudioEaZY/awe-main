/**
 * DPI & Scale-Agnostic Geometry Helpers (Toolkit Core)
 * Ensures pointer deltas, track measurements, and snap thresholds stay exact across
 * Windows/macOS DPI scaling (125%, 150%, 200%), browser zoom, and CSS transforms.
 */

export interface EffectiveScale {
  readonly scaleX: number;
  readonly scaleY: number;
  readonly dpr: number;
}

export function getDevicePixelRatio(): number {
  if (typeof window === 'undefined') return 1;
  const dpr = window.devicePixelRatio;
  return typeof dpr === 'number' && Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
}

export function getEffectiveScale(el?: HTMLElement | null): EffectiveScale {
  const dpr = getDevicePixelRatio();
  if (!el) return { scaleX: 1, scaleY: 1, dpr };

  const rect = el.getBoundingClientRect();
  const offsetW = el.offsetWidth;
  const offsetH = el.offsetHeight;

  const rawScaleX = offsetW > 0 && rect.width > 0 ? rect.width / offsetW : 1;
  const rawScaleY = offsetH > 0 && rect.height > 0 ? rect.height / offsetH : 1;

  // Treat tiny subpixel rounding variance (< 0.5%) as 1.0 to avoid jitter at 100% zoom
  const scaleX = Math.abs(rawScaleX - 1) < 0.005 ? 1 : rawScaleX;
  const scaleY = Math.abs(rawScaleY - 1) < 0.005 ? 1 : rawScaleY;

  return { scaleX, scaleY, dpr };
}

export function snapToDevicePixel(value: number, dpr = getDevicePixelRatio()): number {
  if (!Number.isFinite(value)) return value;
  return Math.round(value * dpr) / dpr;
}

export function toLocalDelta(
  dx: number,
  dy: number,
  el?: HTMLElement | null
): { readonly dx: number; readonly dy: number } {
  const { scaleX, scaleY } = getEffectiveScale(el);
  return {
    dx: scaleX !== 1 ? dx / scaleX : dx,
    dy: scaleY !== 1 ? dy / scaleY : dy,
  };
}
