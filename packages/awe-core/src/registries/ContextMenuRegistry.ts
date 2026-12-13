import { Panel, PanelVariant, HeaderVariant } from '../types';

export type PanelGripType = 'full-width' | 'centered' | 'dots-3x3' | 'pill' | 'none' | (string & {});

export interface HeadlessMenuItemDef {
  id: string;
  label: string;
  icon?: string;
  shortcut?: string;
  section?: string;
  checked?: boolean;
  disabled?: boolean;
  danger?: boolean;
  dividerAfter?: boolean;
  onClick?: () => void;
  subitems?: HeadlessMenuItemDef[];
  customRender?: unknown;
  tearOffVariant?: 'standard' | 'core';
  tearOffHeaderVariant?: HeaderVariant;
  tearOffOrientation?: 'col' | 'row';
}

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
  customMenuItems?: (panel: Panel) => HeadlessMenuItemDef[];
}

export class ContextMenuRegistry {
  private defaultVariant: PanelVariant = 'standard';
  private defaultHeaderVariant: HeaderVariant = 'unified';
  private defaultGripType: PanelGripType = 'full-width';
  private sections = new Map<string, ContextMenuSectionDef>();
  private customItemProviders = new Set<(panel: Panel) => HeadlessMenuItemDef[]>();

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

  registerItemProvider(provider: (panel: Panel) => HeadlessMenuItemDef[]): () => void {
    this.customItemProviders.add(provider);
    return () => this.customItemProviders.delete(provider);
  }

  getProvidedItems(panel: Panel): HeadlessMenuItemDef[] {
    const items: HeadlessMenuItemDef[] = [];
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
