import {
  CorePanelBlueprint,
  CorePanelDescriptor,
  FloatingPosition,
  HeaderVariant,
  PanelCollapseSpec,
  PanelShapeSpec,
  PanelSizingSpec,
  PanelVariant,
  SeamGrid,
  ZoneType,
  WorkspaceEvent,
  EventHandler,
} from './engine/types';

export type {
  ZoneType,
  PanelVariant,
  HeaderVariant,
  FloatingPosition,
  SeamGrid,
  WorkspaceEvent,
  EventHandler,
  PanelSizingSpec,
  PanelShapeSpec,
  PanelCollapseSpec,
  CorePanelBlueprint,
};

/**
 * Runtime context passed to any framework-agnostic panel or slot renderer.
 */
export interface PanelMountContext {
  readonly panelId: string;
  readonly panelType: string;
  readonly panel: PanelDescriptor;
  readonly isFocused: boolean;
  readonly isCollapsed: boolean;
  readonly orientation: 'vertical' | 'horizontal';
  readonly zone: ZoneType;
  readonly activeTabId?: string;
  readonly controller?: unknown;
}

/**
 * Framework-agnostic DOM mounting contract.
 * Implemented by Vanilla TS, @awe/react (createPortal), @awe/svelte (mount), Vue, Solid, or Rust/WASM.
 */
export interface AweContentRenderer {
  mount(container: HTMLElement, ctx: PanelMountContext): void;
  update?(ctx: PanelMountContext): void;
  unmount?(): void;
}

export type AweRendererFactory = (ctx: PanelMountContext) => AweContentRenderer;

export interface PanelDescriptor extends CorePanelDescriptor {
  /** Framework-agnostic renderer or host-framework component reference (React, Svelte, etc.). */
  renderer?: AweContentRenderer | AweRendererFactory;
  component?: any;
  headerComponent?: any;
}

export type Panel = PanelDescriptor;

export type PopoutCloseBehavior = 'return' | 'close';
export type FloatingMode = 'auto' | 'in-window' | 'native-window';
export type PopoutFloatingBehavior = 'route-to-main' | 'popout-new-window' | 'local';

export interface Layout {
  id: string;
  name: string;
  panels: Panel[];
  leftWidth: number;
  rightWidth: number;
  bottomHeight: number;
  isSystem?: boolean;
}
