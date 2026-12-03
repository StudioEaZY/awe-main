import { ZoningDefinition, ZoningCategory } from './types';
import EaZYZoning from '../../toolkit/zoning/EaZYZoning';
import ClassicIdeZoning from './ClassicIdeZoning';
import TabbedStackZoning from './TabbedStackZoning';
import QuadrantZoningTemplate from './templates/QuadrantZoningTemplate';
import HorizontalStripZoningTemplate from './templates/HorizontalStripZoningTemplate';
import FloatingCanvasZoningTemplate from './templates/FloatingCanvasZoningTemplate';

/**
 * Registry for managing and discovering zoning engines and templates.
 */
export class ZoningRegistry {
  private zoningMap: Map<string, ZoningDefinition> = new Map();

  constructor() {
    this.registerDefaults();
  }

  /**
   * Registers a zoning engine or recipe template.
   */
  public register(def: ZoningDefinition): void {
    this.zoningMap.set(def.id, def);
  }

  /**
   * Retrieves a registered zoning definition by its unique ID.
   */
  public get(id: string): ZoningDefinition | undefined {
    return this.zoningMap.get(id);
  }

  /**
   * Returns all registered zoning definitions.
   */
  public getAll(): ZoningDefinition[] {
    return Array.from(this.zoningMap.values());
  }

  /**
   * Returns registered zoning definitions filtered by category.
   */
  public getByCategory(category: ZoningCategory): ZoningDefinition[] {
    return this.getAll().filter((z) => z.category === category);
  }

  /**
   * Returns the engine default zoning definition (EaZY Zoning).
   */
  public getDefault(): ZoningDefinition {
    const defaultZone = this.getAll().find((z) => z.isDefault);
    return defaultZone || this.zoningMap.get('eazy')!;
  }

  /**
   * Unregisters a zoning definition.
   */
  public unregister(id: string): boolean {
    return this.zoningMap.delete(id);
  }

  /**
   * Clears and resets default zoning registrations.
   */
  public resetDefaults(): void {
    this.zoningMap.clear();
    this.registerDefaults();
  }

  private registerDefaults(): void {
    // 1 Core Baremetal Engine Primitive
    this.register({
      id: 'eazy',
      name: 'EaZY Zoning (Engine Default)',
      category: 'core',
      description: 'Addressable node-based hierarchical layout with inward docking onto Core and proportional BSP splits.',
      component: EaZYZoning,
      isDefault: true,
      metadata: {
        author: 'AWE Core Team',
        version: '2.0.0',
        tags: ['core', 'baremetal', 'inward-docking', 'bsp-splits'],
      },
    });

    // 2 Operational-Grade Extended Engines
    this.register({
      id: 'classic-ide',
      name: 'Classic IDE Zoning',
      category: 'operational',
      description: 'Deterministic 4-zone peripheral layout (Left/Right sidebars, Bottom panel rack, Center Deck) with splitter math.',
      component: ClassicIdeZoning,
      metadata: {
        author: 'AWE Extended Suite',
        version: '2.0.0',
        tags: ['operational', 'sidebars', 'docking-rails', 'splitters'],
      },
    });

    this.register({
      id: 'tabbed-stack',
      name: 'Tabbed Stack Zoning',
      category: 'operational',
      description: 'Tab-first spatial layout where docked panels stack into responsive tab groups with auto-strip management.',
      component: TabbedStackZoning,
      metadata: {
        author: 'AWE Extended Suite',
        version: '2.0.0',
        tags: ['operational', 'tabbed', 'stack', 'workspace'],
      },
    });

    // 3 Recipe Templates (Boilerplates to learn from and customize)
    this.register({
      id: 'quadrant-grid',
      name: 'Quadrant 2x2 Grid Template',
      category: 'template',
      description: '2x2 symmetric grid split layout with 4-corner drop targets (NW, NE, SW, SE). Suitable for multi-view monitoring, quad-viewports, and comparison grids.',
      component: QuadrantZoningTemplate,
      metadata: {
        author: 'AWE Recipe Library',
        version: '1.0.0',
        tags: ['template', 'recipe', '2x2-grid', 'quadrant', 'multi-view'],
      },
    });

    this.register({
      id: 'horizontal-strip',
      name: 'Horizontal Strip Timeline Template',
      category: 'template',
      description: 'Multi-tier split layout with primary top container and stacked horizontal lanes (e.g. for event timelines, telemetry tracks, audio tracks, or queue monitors).',
      component: HorizontalStripZoningTemplate,
      metadata: {
        author: 'AWE Recipe Library',
        version: '1.0.0',
        tags: ['template', 'recipe', 'horizontal-split', 'multi-tier', 'timeline'],
      },
    });

    this.register({
      id: 'floating-canvas',
      name: 'Floating Canvas & Pin Rails Template',
      category: 'template',
      description: 'Spatial unconstrained canvas layout with perimeter magnetic docking pins and snap guides (e.g. for node graphs, flowcharts, or whiteboards).',
      component: FloatingCanvasZoningTemplate,
      metadata: {
        author: 'AWE Recipe Library',
        version: '1.0.0',
        tags: ['template', 'recipe', 'spatial-canvas', 'floating-canvas', 'magnetic-pins'],
      },
    });
  }
}


export const globalZoningRegistry = new ZoningRegistry();
