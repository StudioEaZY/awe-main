import React from 'react';

export type PanelCategory = 'core' | 'standard' | 'window' | 'app-frame' | (string & {});
export type PanelSource = 'developer' | 'user' | 'system' | (string & {});

export interface PanelConstraints {
  canUndock?: boolean;
  canClose?: boolean;
  canDockInward?: boolean;
  fixedWidth?: boolean;
  fixedHeight?: boolean;
}

export interface PanelDefinition {
  type: string;
  component: React.ComponentType<any>;
  category: PanelCategory;
  source: PanelSource;
  tags?: string[]; // Classification tags (e.g., ['tool', 'viewport', 'color', 'utility'])
  isUserEditable?: boolean; // Whether users can customize or remove this panel
  title?: string;
  icon?: string;
  description?: string;
  defaultState?: Record<string, any>;
  constraints?: PanelConstraints;
  metadata?: Record<string, any>; // Generic metadata dictionary for higher-level layers
}

/**
 * PanelRegistry (Baremetal Core Registry 1)
 * Central catalog of panel descriptors distinguishing host developer panels,
 * system structural containers, and user palettes.
 * Baremetal Core has zero coupling to plugin loaders or domain concepts.
 */
export class PanelRegistry {
  private definitions = new Map<string, PanelDefinition>();

  register(definition: PanelDefinition): void;
  register(
    type: string,
    component: React.ComponentType<any>,
    category?: PanelCategory,
    options?: Partial<Omit<PanelDefinition, 'type' | 'component' | 'category'>>
  ): void;
  register(
    typeOrDef: string | PanelDefinition,
    component?: React.ComponentType<any>,
    category: PanelCategory = 'core',
    options?: Partial<Omit<PanelDefinition, 'type' | 'component' | 'category'>>
  ): void {
    if (typeof typeOrDef === 'object' && typeOrDef !== null) {
      const def = typeOrDef;
      const determinedSource: PanelSource = def.source || (
        def.category === 'app-frame' ? 'system' : 'developer'
      );
      this.definitions.set(def.type, {
        ...def,
        source: determinedSource,
        isUserEditable: def.isUserEditable ?? (determinedSource === 'user'),
      });
      return;
    }

    const type = typeOrDef as string;
    const determinedSource: PanelSource = options?.source || (
      category === 'app-frame' ? 'system' : 'developer'
    );

    this.definitions.set(type, {
      type,
      component: component!,
      category,
      source: determinedSource,
      tags: options?.tags,
      isUserEditable: options?.isUserEditable ?? (determinedSource === 'user'),
      title: options?.title,
      icon: options?.icon,
      description: options?.description,
      defaultState: options?.defaultState,
      constraints: options?.constraints,
      metadata: options?.metadata,
    });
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
