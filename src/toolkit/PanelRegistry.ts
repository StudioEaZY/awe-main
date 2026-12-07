import React from 'react';
import type {
  CorePanelBlueprint,
  CorePanelDescriptor,
  PanelSizingSpec,
} from './engine/types';

export type PanelCategory = 'core' | 'standard' | 'window' | 'app-frame' | (string & {});
export type PanelSource = 'developer' | 'user' | 'system' | (string & {});

export interface PanelConstraints {
  canUndock?: boolean;
  canClose?: boolean;
  canDockInward?: boolean;
  fixedWidth?: boolean;
  fixedHeight?: boolean;
}

export interface PanelBlueprint extends Omit<CorePanelBlueprint, 'variant'> {
  component: React.ComponentType<any>;
  category?: PanelCategory;
  variant?: PanelCategory;
  constraints?: PanelConstraints;
}

export interface PanelDefinition extends PanelBlueprint {
  category: PanelCategory;
  source: PanelSource;
  isUserEditable: boolean;
}

/**
 * Declarative panel authoring contract.
 * Centralizes role, header style, intrinsic/discrete sizing, shape, collapse, tabs,
 * handle location, controls opt-out, and default state in one place.
 */
export function definePanel(blueprint: PanelBlueprint): PanelBlueprint {
  const variant = blueprint.variant ?? blueprint.category ?? 'core';
  const defaultSizing: PanelSizingSpec | undefined = blueprint.sizing
    ? {
        dockedSizing:
          blueprint.sizing.dockedSizing ??
          (variant === 'standard' ? 'intrinsic' : variant === 'window' ? 'hybrid' : 'flex'),
        ...blueprint.sizing,
      }
    : undefined;

  return {
    ...blueprint,
    category: variant,
    variant,
    sizing: defaultSizing,
  };
}

/**
 * PanelRegistry (Baremetal Core Registry 1)
 * Central catalog of panel descriptors & `definePanel()` blueprints distinguishing
 * host developer panels, system structural containers, and user palettes.
 */
export class PanelRegistry {
  private definitions = new Map<string, PanelDefinition>();

  register(definition: PanelDefinition | PanelBlueprint): void;
  register(
    type: string,
    component: React.ComponentType<any>,
    category?: PanelCategory,
    options?: Partial<Omit<PanelDefinition, 'type' | 'component' | 'category'>>
  ): void;
  register(
    typeOrDef: string | PanelDefinition | PanelBlueprint,
    component?: React.ComponentType<any>,
    category: PanelCategory = 'core',
    options?: Partial<Omit<PanelDefinition, 'type' | 'component' | 'category'>>
  ): void {
    if (typeof typeOrDef === 'object' && typeOrDef !== null) {
      const def = typeOrDef;
      const resolvedCategory = (def.category ?? def.variant ?? 'core') as PanelCategory;
      const determinedSource: PanelSource =
        def.source || (resolvedCategory === 'app-frame' ? 'system' : 'developer');
      this.definitions.set(def.type, {
        ...def,
        category: resolvedCategory,
        variant: (def.variant ?? resolvedCategory) as PanelCategory,
        source: determinedSource,
        isUserEditable: def.isUserEditable ?? (determinedSource === 'user'),
      });
      return;
    }

    const type = typeOrDef as string;
    const determinedSource: PanelSource =
      options?.source || (category === 'app-frame' ? 'system' : 'developer');

    this.definitions.set(type, {
      type,
      title: options?.title || type,
      component: component!,
      category,
      variant: (options?.variant ?? category) as PanelCategory,
      source: determinedSource,
      tags: options?.tags,
      isUserEditable: options?.isUserEditable ?? (determinedSource === 'user'),
      icon: options?.icon,
      description: options?.description,
      headerVariant: options?.headerVariant,
      sizing: options?.sizing,
      shape: options?.shape,
      collapse: options?.collapse,
      tabs: options?.tabs,
      handle: options?.handle,
      controls: options?.controls,
      defaultState: options?.defaultState,
      constraints: options?.constraints,
      metadata: options?.metadata,
    });
  }

  /**
   * Instantiates a fresh CorePanelDescriptor strictly from a registered blueprint.
   */
  createPanelInstance(
    type: string,
    overrides: Partial<CorePanelDescriptor> & { zIndex?: number; offsetIndex?: number } = {}
  ): CorePanelDescriptor {
    const def = this.definitions.get(type);
    const variant = ((overrides.variant ?? def?.variant ?? def?.category ?? 'standard') === 'app-frame'
      ? 'app-frame'
      : (overrides.variant ?? def?.variant ?? def?.category ?? 'standard')) as CorePanelDescriptor['variant'];
    const headerVariant =
      overrides.headerVariant ??
      def?.headerVariant ??
      (variant === 'standard' ? 'unified' : 'default');
    const offset = (overrides.offsetIndex ?? 0) * 26;
    const defaultSize = def?.sizing?.defaultFloatingSize ?? { width: 340, height: 280 };

    const mergedState: Record<string, any> = {
      ...(def?.defaultState || {}),
      ...(overrides.state || {}),
    };

    if (def?.sizing) {
      mergedState.sizing = { ...(def.sizing || {}), ...(mergedState.sizing || {}) };
    }
    if (def?.shape) {
      mergedState.shape = mergedState.shape ?? def.shape.id;
      if (def.shape.dockedBehavior) {
        mergedState.dockedBehavior = mergedState.dockedBehavior ?? def.shape.dockedBehavior;
      }
      if (def.shape.params) {
        mergedState.shapeParams = { ...(def.shape.params || {}), ...(mergedState.shapeParams || {}) };
      }
    }
    if (def?.tabs?.defaultPosition && !mergedState.tabPosition) {
      mergedState.tabPosition = def.tabs.defaultPosition;
    }
    if (def?.handle?.defaultLocation && !mergedState.handleLocation) {
      mergedState.handleLocation = def.handle.defaultLocation;
    }
    if (def?.handle?.gripType && !mergedState.gripType) {
      mergedState.gripType = def.handle.gripType;
    }
    if (def?.controls !== undefined && mergedState.controlFilter === undefined) {
      mergedState.controlFilter = def.controls;
    }
    if (def?.collapse?.tabStackMode && !mergedState.tabStackCollapseMode) {
      mergedState.tabStackCollapseMode = def.collapse.tabStackMode;
    }
    if (def?.collapse?.deepCollapse !== undefined && mergedState.deepCollapseEnabled === undefined) {
      mergedState.deepCollapseEnabled = def.collapse.deepCollapse;
    }

    return {
      id: overrides.id || `${type}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      type,
      title: overrides.title ?? def?.title ?? type,
      zone: overrides.zone ?? 'floating',
      variant,
      headerVariant,
      collapseMode: overrides.collapseMode ?? def?.collapse?.defaultMode,
      floatingPos: overrides.floatingPos ?? {
        x: 180 + offset,
        y: 130 + offset,
        width: defaultSize.width,
        height: defaultSize.height,
        zIndex: overrides.zIndex ?? 650,
      },
      state: Object.keys(mergedState).length > 0 ? mergedState : undefined,
      parentId: overrides.parentId,
      childrenIds: overrides.childrenIds,
      customContent: overrides.customContent,
    };
  }

  get(type: string): React.ComponentType<any> | undefined {
    return this.definitions.get(type)?.component;
  }

  getCategory(type: string): PanelCategory | undefined {
    return this.definitions.get(type)?.category;
  }

  getDefinition(type: string): PanelDefinition | undefined {
    return this.definitions.get(type);
  }

  getSizing(type: string): PanelSizingSpec | undefined {
    return this.definitions.get(type)?.sizing;
  }

  getAllDefinitions(): PanelDefinition[] {
    return Array.from(this.definitions.values());
  }

  getBySource(source: PanelSource): PanelDefinition[] {
    return Array.from(this.definitions.values()).filter((d) => d.source === source);
  }

  getByTag(tag: string): PanelDefinition[] {
    return Array.from(this.definitions.values()).filter((d) => d.tags?.includes(tag));
  }

  getByCategory(category: PanelCategory): PanelDefinition[] {
    return Array.from(this.definitions.values()).filter((d) => d.category === category);
  }

  unregister(type: string): boolean {
    return this.definitions.delete(type);
  }

  clear() {
    this.definitions.clear();
  }
}

export const globalPanelRegistry = new PanelRegistry();
export default globalPanelRegistry;
