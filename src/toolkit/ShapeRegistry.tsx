import React from 'react';
import type { CorePanelDescriptor, Rect } from './engine/types';
import {
  NormalizedPoint,
  isPointInSpline,
  splineToSvgPath,
} from './splineMath';

export type ShapeGeometry =
  | { readonly kind: 'rect' }
  | { readonly kind: 'clip-path'; readonly value: string }
  | { readonly kind: 'svg-path'; readonly d: string; readonly viewBox: readonly [number, number] }
  | {
      readonly kind: 'spline';
      readonly controlPoints: readonly NormalizedPoint[];
      readonly closed?: boolean;
      readonly tension?: number;
    }
  | { readonly kind: 'custom'; readonly renderMask: (rect: Rect) => React.ReactNode };

export interface PanelShapeAdapter {
  readonly id: string;
  readonly name: string;
  readonly defaultDockedBehavior: 'revert-to-variant' | 'preserve-shape';
  /** Locked aspect ratio (e.g. `1` for 1:1 square/circle/regular polygon), or undefined for free resize. */
  readonly lockAspectRatio?: number;
  readonly disableStandardFrameChrome?: boolean;
  readonly disableStandardResizeEdges?: boolean;
  readonly disablePersistentLifetime?: boolean;
  readonly minSize?: { readonly width: number; readonly height: number };
  readonly collapsedSize?: { readonly width: number; readonly height: number };
  getGeometry(rect: Rect, params?: Readonly<Record<string, unknown>>): ShapeGeometry;
  containsPoint?(
    localX: number,
    localY: number,
    rect: Rect,
    params?: Readonly<Record<string, unknown>>
  ): boolean;
  renderChrome?(props: { panel: CorePanelDescriptor; rect: Rect }): React.ReactNode;
}

const RECT_SHAPE_ADAPTER: PanelShapeAdapter = {
  id: 'rect',
  name: 'Rectangle (Default)',
  defaultDockedBehavior: 'preserve-shape',
  getGeometry: () => ({ kind: 'rect' }),
  containsPoint: (x, y, rect) => x >= 0 && y >= 0 && x <= rect.width && y <= rect.height,
};

/**
 * Pluggable ShapeRegistry (Baremetal Core Utility)
 * Zero-Cost Opt-Out: defaults cleanly to `'rect'` with zero overhead.
 * Developers can register arbitrary SVG paths, polygons, splines, or custom mask renderers.
 */
export class ShapeRegistry {
  private readonly adapters = new Map<string, PanelShapeAdapter>();
  private readonly listeners = new Set<() => void>();

  constructor() {
    this.adapters.set('rect', RECT_SHAPE_ADAPTER);
  }

  register(adapter: PanelShapeAdapter): void {
    this.adapters.set(adapter.id, adapter);
    this.notify();
  }

  unregister(id: string): void {
    if (id === 'rect') return;
    if (this.adapters.delete(id)) {
      this.notify();
    }
  }

  get(id: string): PanelShapeAdapter | undefined {
    return this.adapters.get(id);
  }

  getAll(): PanelShapeAdapter[] {
    return Array.from(this.adapters.values());
  }

  resolveShapeId(panel: CorePanelDescriptor | undefined | null): string {
    if (!panel) return 'rect';
    if (typeof panel.state?.shape === 'string' && panel.state.shape.length > 0) {
      return panel.state.shape;
    }
    if (panel.state?.shapeGeometry) {
      return 'inline';
    }
    if (panel.state?.isCircle) {
      return 'circle';
    }
    return 'rect';
  }

  resolve(panel: CorePanelDescriptor | undefined | null): PanelShapeAdapter {
    const id = this.resolveShapeId(panel);
    if (id === 'inline' && panel?.state?.shapeGeometry) {
      const inlineGeo = panel.state.shapeGeometry as ShapeGeometry;
      return {
        id: 'inline',
        name: 'Inline Custom Shape',
        defaultDockedBehavior: panel.state?.dockedBehavior === 'keep-custom' || panel.state?.dockedBehavior === 'preserve-shape'
          ? 'preserve-shape'
          : 'revert-to-variant',
        disableStandardFrameChrome: Boolean(panel.state?.framelessShape),
        getGeometry: () => inlineGeo,
        containsPoint: (lx, ly, rect) => {
          if (inlineGeo.kind === 'spline') {
            return isPointInSpline(
              lx,
              ly,
              inlineGeo.controlPoints,
              rect,
              inlineGeo.closed ?? true,
              inlineGeo.tension ?? 0.5
            );
          }
          return lx >= 0 && ly >= 0 && lx <= rect.width && ly <= rect.height;
        },
      };
    }

    return this.adapters.get(id) ?? RECT_SHAPE_ADAPTER;
  }

  isCustomShape(panel: CorePanelDescriptor | undefined | null): boolean {
    return this.resolveShapeId(panel) !== 'rect';
  }

  shouldUseCustomShapeLayout(panel: CorePanelDescriptor | undefined | null, isFloating: boolean): boolean {
    const adapter = this.resolve(panel);
    if (adapter.id === 'rect') return false;
    if (isFloating) return true;
    const explicitDocked = panel?.state?.dockedBehavior as string | undefined;
    if (explicitDocked === 'keep-custom' || explicitDocked === 'preserve-shape') return true;
    if (explicitDocked === 'revert-to-variant') return false;
    return adapter.defaultDockedBehavior === 'preserve-shape';
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    for (const fn of this.listeners) {
      fn();
    }
  }
}

export const globalShapeRegistry = new ShapeRegistry();

/**
 * Resolves CSS clip-path string for any non-rect ShapeGeometry.
 */
export function resolveShapeClipPath(
  adapter: PanelShapeAdapter,
  rect: Rect,
  params?: Readonly<Record<string, unknown>>
): string | undefined {
  const geo = adapter.getGeometry(rect, params);
  if (geo.kind === 'clip-path') {
    return geo.value;
  }
  if (geo.kind === 'spline') {
    const path = splineToSvgPath(geo.controlPoints, rect, geo.closed ?? true, geo.tension ?? 0.5);
    return path ? `path('${path}')` : undefined;
  }
  if (geo.kind === 'svg-path') {
    return `path('${geo.d}')`;
  }
  return undefined;
}
