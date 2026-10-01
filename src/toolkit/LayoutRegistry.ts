import { Panel } from './types';

export type LayoutSource = 'system' | 'developer' | 'user';

export interface LayoutPreset {
  id: string;
  name: string;
  source: LayoutSource;
  isSystem?: boolean;
  description?: string;
  leftWidth: number;
  rightWidth: number;
  bottomHeight: number;
  panels: Panel[];
}

/**
 * LayoutRegistry (Baremetal Core Registry 3)
 * Manages immutable system presets, developer starter templates, and mutable user layouts.
 * Enables instant in-memory and in-storage factory resets without page reloads.
 */
export class LayoutRegistry {
  private presets = new Map<string, LayoutPreset>();
  private defaultPresetId: string = '';
  private listeners = new Set<() => void>();

  register(preset: LayoutPreset, isDefault: boolean = false): void {
    this.presets.set(preset.id, {
      ...preset,
      // Deep clone panels to ensure immutable template isolation
      panels: JSON.parse(JSON.stringify(preset.panels)),
    });

    if (isDefault || !this.defaultPresetId) {
      this.defaultPresetId = preset.id;
    }
    this.notify();
  }

  registerMany(presets: LayoutPreset[], defaultId?: string): void {
    presets.forEach((p) => this.register(p, p.id === defaultId));
    if (defaultId) this.defaultPresetId = defaultId;
  }

  get(id: string): LayoutPreset | undefined {
    const preset = this.presets.get(id);
    if (!preset) return undefined;
    return {
      ...preset,
      panels: JSON.parse(JSON.stringify(preset.panels)),
    };
  }

  getDefault(): LayoutPreset | undefined {
    return this.get(this.defaultPresetId) || this.getAll()[0];
  }

  getAll(): LayoutPreset[] {
    return Array.from(this.presets.values()).map((p) => ({
      ...p,
      panels: JSON.parse(JSON.stringify(p.panels)),
    }));
  }

  getBySource(source: LayoutSource): LayoutPreset[] {
    return this.getAll().filter((p) => p.source === source);
  }

  unregister(id: string): boolean {
    const p = this.presets.get(id);
    if (p?.isSystem) return false; // Invariant: system presets cannot be deleted
    const deleted = this.presets.delete(id);
    if (deleted) this.notify();
    return deleted;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    this.listeners.forEach((fn) => {
      try {
        fn();
      } catch (err) {
        console.error('LayoutRegistry listener error:', err);
      }
    });
  }

  clearUserPresets(): void {
    const systemOnly = Array.from(this.presets.values()).filter((p) => p.source !== 'user');
    this.presets.clear();
    systemOnly.forEach((p) => this.presets.set(p.id, p));
    this.notify();
  }
}

export const globalLayoutRegistry = new LayoutRegistry();
export default globalLayoutRegistry;
