import { WorkspaceEvent } from '../types';
import { EventBus } from '../registries/EventBus';

export interface PanelBounds {
  top: number;
  right: number;
  bottom: number;
  left: number;
  width: number;
  height: number;
  isFloating: boolean; // false means docked
  zone?: string;
  parentId?: string; // New: inner boundary detection
}

export class SpatialTracker {
  private elements: Map<string, HTMLElement> = new Map();
  private boundsCache: Map<string, PanelBounds> = new Map();
  private resizeObserver: ResizeObserver | null = null;
  private eventBus: EventBus;

  constructor(eventBus: EventBus) {
    this.eventBus = eventBus;
    if (typeof window !== 'undefined' && 'ResizeObserver' in window) {
      this.resizeObserver = new ResizeObserver((entries) => {
        let changed = false;
        for (const entry of entries) {
          const id = (entry.target as HTMLElement).dataset.panelId;
          if (id) {
            this.updateBounds(id);
            changed = true;
          }
        }
        if (changed) {
          this.eventBus.publish({ type: 'SPATIAL_GEOMETRY_UPDATED', payload: this.getAllBounds() });
        }
      });
    }
  }

  registerPanel(id: string, element: HTMLElement, isFloating: boolean, zone?: string, parentId?: string) {
    this.elements.set(id, element);
    element.dataset.panelId = id;
    
    // Initial compute
    this.updateBounds(id, isFloating, zone, parentId);

    if (this.resizeObserver) {
      this.resizeObserver.observe(element);
    }
  }

  unregisterPanel(id: string) {
    const el = this.elements.get(id);
    if (el && this.resizeObserver) {
      this.resizeObserver.unobserve(el);
    }
    this.elements.delete(id);
    this.boundsCache.delete(id);
    this.eventBus.publish({ type: 'SPATIAL_GEOMETRY_UPDATED', payload: this.getAllBounds() });
  }

  /**
   * Passive retrieval of current accurate bounds without causing React renders
   */
  getBounds(id: string): PanelBounds | undefined {
    // If we need the absolute latest, we could compute it directly:
    // return this.computeBounds(id);
    return this.boundsCache.get(id);
  }

  getAllBounds(): Record<string, PanelBounds> {
    const result: Record<string, PanelBounds> = {};
    this.boundsCache.forEach((bounds, id) => {
      result[id] = bounds;
    });
    return result;
  }

  private updateBounds(id: string, isFloating?: boolean, zone?: string, parentId?: string) {
    const el = this.elements.get(id);
    if (!el) return;

    const rect = el.getBoundingClientRect();
    
    // Retain previous state properties if not explicitly provided during update
    const prev = this.boundsCache.get(id);
    const floatingStatus = isFloating !== undefined ? isFloating : (prev ? prev.isFloating : false);
    const zoneStatus = zone !== undefined ? zone : (prev ? prev.zone : 'center');
    const parentStatus = parentId !== undefined ? parentId : (prev ? prev.parentId : undefined);

    const newBounds: PanelBounds = {
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
      left: rect.left,
      width: rect.width,
      height: rect.height,
      isFloating: floatingStatus,
      zone: zoneStatus,
      parentId: parentStatus
    };

    this.boundsCache.set(id, newBounds);
  }

  /**
   * Call this when floating windows are dragged or dropped to manually sync their bounds,
   * as position: absolute top/left changes may not trigger ResizeObserver.
   */
  syncPanelPosition(id: string) {
    this.updateBounds(id);
  }
}
