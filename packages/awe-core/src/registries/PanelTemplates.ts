import type { HeaderVariant, PanelCollapseSpec, PanelSizingSpec } from '../engine/types';
import type { PanelBlueprint } from './PanelRegistry';
import { definePanel } from './PanelRegistry';

export interface CorePanelTemplateOptions {
  readonly type: string;
  readonly title: string;
  readonly component?: any;
  readonly renderer?: PanelBlueprint['renderer'];
  readonly description?: string;
  readonly icon?: string;
  readonly headerVariant?: HeaderVariant;
  readonly minWidth?: number | null;
  readonly minHeight?: number | null;
  readonly defaultFloatingSize?: { readonly width: number; readonly height: number };
  readonly tabs?: PanelBlueprint['tabs'];
  readonly controls?: PanelBlueprint['controls'];
  readonly collapse?: PanelCollapseSpec;
  readonly tags?: string[];
  readonly metadata?: Readonly<Record<string, any>>;
  readonly defaultState?: Readonly<Record<string, any>>;
}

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
    renderer: opts.renderer,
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
  readonly component?: any;
  readonly renderer?: PanelBlueprint['renderer'];
  readonly description?: string;
  readonly icon?: string;
  readonly headerVariant?: HeaderVariant;
  readonly width?: number;
  readonly discreteWidths?: readonly number[];
  readonly rowHeight?: number;
  readonly defaultFloatingSize?: { readonly width: number; readonly height: number };
  readonly initialOrientation?: 'col' | 'row';
  readonly controls?: PanelBlueprint['controls'];
  readonly collapse?: PanelCollapseSpec;
  readonly tags?: string[];
  readonly metadata?: Readonly<Record<string, any>>;
  readonly defaultState?: Readonly<Record<string, any>>;
}

export function defineStandardRailPanel(opts: StandardRailTemplateOptions): PanelBlueprint {
  const w = opts.width ?? 46;
  const rowH = opts.rowHeight ?? 46;
  const discrete = opts.discreteWidths ?? [w, w * 2 - 12];
  const sizing: PanelSizingSpec = {
    dockedSizing: 'intrinsic',
    minWidth: Math.min(...discrete),
    minHeight: rowH,
    discreteWidths: discrete,
    defaultFloatingSize: opts.defaultFloatingSize ?? { width: w + 12, height: 340 },
  };
  return definePanel({
    type: opts.type,
    title: opts.title,
    description: opts.description,
    icon: opts.icon,
    variant: 'standard',
    headerVariant: opts.headerVariant ?? 'unified',
    component: opts.component,
    renderer: opts.renderer,
    sizing,
    controls: opts.controls,
    collapse: { deepCollapse: true, ...opts.collapse },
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
  readonly component?: any;
  readonly renderer?: PanelBlueprint['renderer'];
  readonly description?: string;
  readonly icon?: string;
  readonly headerVariant?: HeaderVariant;
  readonly height?: number;
  readonly minWidth?: number;
  readonly lockOrientation?: boolean;
  readonly discreteHeights?: readonly number[];
  readonly defaultFloatingSize?: { readonly width: number; readonly height: number };
  readonly controls?: PanelBlueprint['controls'];
  readonly collapse?: PanelCollapseSpec;
  readonly tags?: string[];
  readonly metadata?: Readonly<Record<string, any>>;
  readonly defaultState?: Readonly<Record<string, any>>;
}

export function defineStandardStripPanel(opts: StandardStripTemplateOptions): PanelBlueprint {
  const h = opts.height ?? 36;
  const minW = opts.minWidth ?? 48;
  const sizing: PanelSizingSpec = {
    dockedSizing: 'intrinsic',
    minWidth: minW,
    minHeight: h,
    discreteHeights: opts.discreteHeights ?? [h],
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
    renderer: opts.renderer,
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
  readonly component?: any;
  readonly renderer?: PanelBlueprint['renderer'];
  readonly description?: string;
  readonly icon?: string;
  readonly headerVariant?: HeaderVariant;
  readonly minWidth?: number;
  readonly minHeight?: number;
  readonly defaultFloatingSize?: { readonly width: number; readonly height: number };
  readonly handleLocation?: 'top' | 'bottom' | 'left' | 'right';
  readonly controls?: PanelBlueprint['controls'];
  readonly collapse?: PanelCollapseSpec;
  readonly tags?: string[];
  readonly metadata?: Readonly<Record<string, any>>;
  readonly defaultState?: Readonly<Record<string, any>>;
}

export function defineWindowPanel(opts: WindowPanelTemplateOptions): PanelBlueprint {
  const sizing: PanelSizingSpec = {
    dockedSizing: 'hybrid',
    minWidth: opts.minWidth ?? 180,
    minHeight: opts.minHeight ?? 140,
    defaultFloatingSize: opts.defaultFloatingSize ?? { width: 340, height: 300 },
  };
  return definePanel({
    type: opts.type,
    title: opts.title,
    description: opts.description,
    icon: opts.icon,
    variant: 'window',
    headerVariant: opts.headerVariant ?? 'default',
    component: opts.component,
    renderer: opts.renderer,
    sizing,
    handle: { defaultLocation: opts.handleLocation ?? 'top' },
    controls: opts.controls,
    collapse: { deepCollapse: true, ...opts.collapse },
    tags: opts.tags,
    metadata: opts.metadata,
    defaultState: opts.defaultState,
  });
}

export interface ShapedPanelTemplateOptions {
  readonly type: string;
  readonly title: string;
  readonly component?: any;
  readonly renderer?: PanelBlueprint['renderer'];
  readonly shapeId: string;
  readonly dockedBehavior?: 'revert-to-variant' | 'preserve-shape';
  readonly shapeParams?: Readonly<Record<string, unknown>>;
  readonly description?: string;
  readonly icon?: string;
  readonly defaultFloatingSize?: { readonly width: number; readonly height: number };
  readonly collapse?: PanelCollapseSpec;
  readonly tags?: string[];
  readonly metadata?: Readonly<Record<string, any>>;
  readonly defaultState?: Readonly<Record<string, any>>;
}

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
    renderer: opts.renderer,
    sizing: {
      dockedSizing: 'intrinsic',
      minWidth: 140,
      minHeight: 140,
      defaultFloatingSize: size,
    },
    shape: {
      id: opts.shapeId,
      dockedBehavior: opts.dockedBehavior ?? 'revert-to-variant',
      params: opts.shapeParams,
    },
    collapse: { defaultMode: 'radial-hub', ...opts.collapse },
    tags: opts.tags,
    metadata: opts.metadata,
    defaultState: opts.defaultState,
  });
}
