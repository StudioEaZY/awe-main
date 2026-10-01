import React from 'react';
import { Panel, PanelVariant, HeaderVariant } from '../toolkit/types';
import { PanelGripType } from '../toolkit/GripRegistry';
import { MenuItemDef } from './PanelContextMenu';

export interface ContextMenuSectionDef {
  id: string;
  title: string;
  order?: number;
}

export interface ContextMenuRegistryConfig {
  defaultVariant: PanelVariant;
  defaultHeaderVariant: HeaderVariant;
  defaultGripType: PanelGripType;
  customSections?: ContextMenuSectionDef[];
  customMenuItems?: (panel: Panel) => MenuItemDef[];
}

/**
 * ContextMenuRegistry (Toolkit Extended Registry)
 * Central catalog and configuration hub for Desktop Context Menus and Submenu Tear-Off Palettes.
 * Provides a decoupled single source of truth for:
 * 1. Default panel roles and header variants when cloning/tearing off submenus into floating windows.
 * 2. Visual handle textures for tear-off headers.
 * 3. Registration of global context menu action extensions and sections.
 */
export class ContextMenuRegistry {
  private defaultVariant: PanelVariant = 'standard';
  private defaultHeaderVariant: HeaderVariant = 'unified';
  private defaultGripType: PanelGripType = 'full-width';
  private sections = new Map<string, ContextMenuSectionDef>();
  private customItemProviders = new Set<(panel: Panel) => MenuItemDef[]>();

  constructor() {
    this.registerDefaultSections();
  }

  private registerDefaultSections() {
    this.registerSection({ id: 'MAIN', title: 'Panel Actions', order: 10 });
    this.registerSection({ id: 'VIEW', title: 'View & Orientation', order: 20 });
    this.registerSection({ id: 'EDIT', title: 'Edit & Configuration', order: 30 });
    this.registerSection({ id: 'ADD', title: 'Add & Create', order: 40 });
    this.registerSection({ id: 'DANGER', title: 'Destructive Actions', order: 90 });
  }

  /**
   * Set global tear-off panel defaults.
   */
  configure(config: Partial<ContextMenuRegistryConfig>): void {
    if (config.defaultVariant) this.defaultVariant = config.defaultVariant;
    if (config.defaultHeaderVariant) this.defaultHeaderVariant = config.defaultHeaderVariant;
    if (config.defaultGripType) this.defaultGripType = config.defaultGripType;
    if (config.customSections) {
      config.customSections.forEach((s) => this.registerSection(s));
    }
  }

  getDefaultVariant(): PanelVariant {
    return this.defaultVariant;
  }

  setDefaultVariant(variant: PanelVariant): void {
    this.defaultVariant = variant;
  }

  getDefaultHeaderVariant(): HeaderVariant {
    return this.defaultHeaderVariant;
  }

  setDefaultHeaderVariant(headerVariant: HeaderVariant): void {
    this.defaultHeaderVariant = headerVariant;
  }

  getDefaultGripType(): PanelGripType {
    return this.defaultGripType;
  }

  setDefaultGripType(gripType: PanelGripType): void {
    this.defaultGripType = gripType;
  }

  registerSection(section: ContextMenuSectionDef): void {
    this.sections.set(section.id, section);
  }

  getSections(): ContextMenuSectionDef[] {
    return Array.from(this.sections.values()).sort((a, b) => (a.order || 0) - (b.order || 0));
  }

  registerItemProvider(provider: (panel: Panel) => MenuItemDef[]): () => void {
    this.customItemProviders.add(provider);
    return () => this.customItemProviders.delete(provider);
  }

  getProvidedItems(panel: Panel): MenuItemDef[] {
    const items: MenuItemDef[] = [];
    for (const provider of this.customItemProviders) {
      const generated = provider(panel);
      if (Array.isArray(generated)) {
        items.push(...generated);
      }
    }
    return items;
  }
}

export const globalContextMenuRegistry = new ContextMenuRegistry();
