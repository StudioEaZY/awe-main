import type React from 'react';
import type { HeaderVariant, PanelCollapseSpec, PanelSizingSpec } from './engine/types';
import type { PanelBlueprint } from './PanelRegistry';
import { definePanel } from './PanelRegistry';

export interface CorePanelTemplateOptions {
  readonly type: string;
  readonly title: string;
  readonly component: React.ComponentType<any>;
  readonly description?: string;
  readonly icon?: string;
  readonly headerVariant?: HeaderVariant;
  /** Minimum docked width (`null` opts out to `0px`, default `140`). */
  readonly minWidth?: number | null;
  /** Minimum docked height (`null` opts out to `0px`, default `120`). */
  readonly minHeight?: number | null;
  readonly defaultFloatingSize?: { readonly width: number; readonly height: number };
  readonly tabs?: PanelBlueprint['tabs'];
  readonly controls?: PanelBlueprint['controls'];
  readonly collapse?: PanelCollapseSpec;
  readonly tags?: string[];
  readonly metadata?: Readonly<Record<string, any>>;
  readonly defaultState?: Readonly<Record<string, any>>;
}

/**
 * Canonical template for flexible viewport/inspector `Core` panels.
 * Stretches to fill docked tracks and allows inward docking by default.
 */
export function defineCorePanel(opts: CorePanelTemplateOptions): PanelBlueprint {
  const sizing: PanelSizingSpec = {
    dockedSizing: 'flex',
    minWidth: opts.minWidth !== undefined ? opts.minWidth : 140,
    minHeight: opts.minHeight !== undefined ? opts.minHeight : 120,
    defaultFloatingSize: opts.defaultFloatingSize ?? { width: 320, height: 340 },
  };
  return definePanel({
    type: opts.type,
    title: opts.title,
    description: opts.description,
    icon: opts.icon,
    variant: 'core',
    headerVariant: opts.headerVariant ?? 'default',
    component: opts.component,
    sizing,
    tabs: opts.tabs,
    controls: opts.controls,
    collapse: { deepCollapse: true, ...opts.collapse },
    tags: opts.tags,
    metadata: opts.metadata,
    defaultState: opts.defaultState,
  });
}

export interface StandardRailTemplateOptions {
  readonly type: string;
  readonly title: string;
  readonly component: React.ComponentType<any>;
  readonly description?: string;
  readonly icon?: string;
  readonly headerVariant?: HeaderVariant;
  /** Narrow docked width in vertical mode (default `46`). */
  readonly width?: number;
  /** Discrete snapped widths when docked vertically (e.g. `[46, 80]`). */
  readonly discreteWidths?: readonly number[];
  /** Intrinsic height when rotated into horizontal row mode (default `46`). */
  readonly rowHeight?: number;
  readonly defaultFloatingSize?: { readonly width: number; readonly height: number };
  readonly initialOrientation?: 'col' | 'row';
  readonly controls?: PanelBlueprint['controls'];
  readonly collapse?: PanelCollapseSpec;
  readonly tags?: string[];
  readonly metadata?: Readonly<Record<string, any>>;
  readonly defaultState?: Readonly<Record<string, any>>;
}

/**
 * Canonical template for compact `Standard` tool/action rails (Photoshop Tools pattern).
 * Locks to intrinsic/discrete track width when docked while staying freely resizable when floating.
 */
export function defineStandardRailPanel(opts: StandardRailTemplateOptions): PanelBlueprint {
  const baseW = opts.discreteWidths?.[0] ?? opts.width ?? 46;
  const rowH = opts.rowHeight ?? 46;
  const sizing: PanelSizingSpec = {
    dockedSizing: 'intrinsic',
    minWidth: baseW,
    minHeight: rowH,
    discreteWidths: opts.discreteWidths,
    discreteHeights: [rowH],
    defaultFloatingSize: opts.defaultFloatingSize ?? { width: baseW, height: 280 },
  };
  return definePanel({
    type: opts.type,
    title: opts.title,
    description: opts.description,
    icon: opts.icon,
    variant: 'standard',
    headerVariant: opts.headerVariant ?? 'unified',
    component: opts.component,
    sizing,
    controls: opts.controls,
    collapse: { defaultMode: 'header-only', deepCollapse: true, ...opts.collapse },
    tags: opts.tags,
    metadata: opts.metadata,
    defaultState: {
      orientation: opts.initialOrientation ?? 'col',
      ...opts.defaultState,
    },
  });
}

export interface StandardStripTemplateOptions {
  readonly type: string;
  readonly title: string;
  readonly component: React.ComponentType<any>;
  readonly description?: string;
  readonly icon?: string;
  readonly headerVariant?: HeaderVariant;
  /** Fixed strip thickness in row mode (default `36`). */
  readonly height?: number;
  /** Very small minimum width so horizontal strips stay center-aligned without clipping (default `48`). */
  readonly minWidth?: number;
  readonly lockOrientation?: boolean;
  readonly defaultFloatingSize?: { readonly width: number; readonly height: number };
  readonly controls?: PanelBlueprint['controls'];
  readonly collapse?: PanelCollapseSpec;
  readonly tags?: string[];
  readonly metadata?: Readonly<Record<string, any>>;
  readonly defaultState?: Readonly<Record<string, any>>;
}

/**
 * Canonical template for horizontal status/telemetry strips (`Standard` role, row orientation).
 * Shrinks to a small horizontal minWidth cleanly while holding crisp vertical height.
 */
export function defineStandardStripPanel(opts: StandardStripTemplateOptions): PanelBlueprint {
  const height = opts.height ?? 36;
  const minWidth = opts.minWidth ?? 48;
  const sizing: PanelSizingSpec = {
    dockedSizing: 'intrinsic',
    minWidth,
    minHeight: height,
    discreteHeights: [height],
    defaultFloatingSize: opts.defaultFloatingSize ?? { width: 420, height: 64 },
  };
  return definePanel({
    type: opts.type,
    title: opts.title,
    description: opts.description,
    icon: opts.icon,
    variant: 'standard',
    headerVariant: opts.headerVariant ?? 'unified',
    component: opts.component,
    sizing,
    controls: opts.controls,
    collapse: { defaultMode: 'header-only', deepCollapse: true, ...opts.collapse },
    tags: opts.tags,
    metadata: opts.metadata,
    defaultState: {
      orientation: 'row',
      lockOrientation: opts.lockOrientation ?? true,
      ...opts.defaultState,
    },
  });
}

export interface WindowPanelTemplateOptions {
  readonly type: string;
  readonly title: string;
  readonly component: React.ComponentType<any>;
  readonly description?: string;
  readonly icon?: string;
  readonly headerVariant?: HeaderVariant;
  readonly defaultHandleLocation?: 'top' | 'bottom' | 'left' | 'right';
  readonly defaultFloatingSize?: { readonly width: number; readonly height: number };
  readonly controls?: PanelBlueprint['controls'];
  readonly collapse?: PanelCollapseSpec;
  readonly tags?: string[];
  readonly metadata?: Readonly<Record<string, any>>;
  readonly defaultState?: Readonly<Record<string, any>>;
}

/**
 * Canonical template for explicit `Group Window` containers (`variant: 'window'`).
 */
export function defineWindowPanel(opts: WindowPanelTemplateOptions): PanelBlueprint {
  return definePanel({
    type: opts.type,
    title: opts.title,
    description: opts.description,
    icon: opts.icon,
    variant: 'window',
    headerVariant: opts.headerVariant ?? 'default',
    component: opts.component,
    sizing: {
      dockedSizing: 'hybrid',
      defaultFloatingSize: opts.defaultFloatingSize ?? { width: 380, height: 320 },
    },
    handle: opts.defaultHandleLocation ? { defaultLocation: opts.defaultHandleLocation } : undefined,
    collapse: { deepCollapse: true, ...opts.collapse },
    tags: opts.tags,
    metadata: opts.metadata,
    defaultState: {
      hideOriginalOnGroup: true,
      ...opts.defaultState,
    },
  });
}

export interface ShapedPanelTemplateOptions {
  readonly type: string;
  readonly title: string;
  readonly component: React.ComponentType<any>;
  readonly shapeId: string;
  readonly dockedBehavior?: 'revert-to-variant' | 'preserve-shape';
  readonly shapeParams?: Readonly<Record<string, unknown>>;
  readonly description?: string;
  readonly icon?: string;
  readonly defaultFloatingSize?: { readonly width: number; readonly height: number };
  readonly controls?: PanelBlueprint['controls'];
  readonly tags?: string[];
  readonly metadata?: Readonly<Record<string, any>>;
  readonly defaultState?: Readonly<Record<string, any>>;
}

/**
 * Canonical template for custom-shaped floating widgets (`circle`, `hexagon`, `spline`, etc.).
 */
export function defineShapedPanel(opts: ShapedPanelTemplateOptions): PanelBlueprint {
  const size = opts.defaultFloatingSize ?? { width: 220, height: 220 };
  return definePanel({
    type: opts.type,
    title: opts.title,
    description: opts.description,
    icon: opts.icon,
    variant: 'standard',
    headerVariant: 'none',
    component: opts.component,
    sizing: {
      dockedSizing: 'intrinsic',
      minWidth: 120,
      minHeight: 120,
      defaultFloatingSize: size,
    },
    shape: {
      id: opts.shapeId,
      dockedBehavior: opts.dockedBehavior ?? 'revert-to-variant',
      params: opts.shapeParams,
    },
    controls: opts.controls,
    tags: opts.tags,
    metadata: opts.metadata,
    defaultState: opts.defaultState,
  });
}
