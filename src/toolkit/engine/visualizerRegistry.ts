/**
 * @file engine/visualizerRegistry.ts
 * @description Headless registry for pluggable docking & layout visualizers.
 * Supports activating one or multiple concurrent visualizers without modifying Core.
 * ZERO framework imports.
 */

import { VisualizerDescriptor } from './types';

export type VisualizerRegistryListener = (activeIds: readonly string[]) => void;

export class VisualizerRegistry {
  private readonly descriptors = new Map<string, VisualizerDescriptor>();
  private activeIds: string[] = [];
  private readonly listeners = new Set<VisualizerRegistryListener>();

  public register(descriptor: VisualizerDescriptor, activate = false): void {
    this.descriptors.set(descriptor.id, descriptor);
    if (activate && !this.activeIds.includes(descriptor.id)) {
      this.activeIds = [...this.activeIds, descriptor.id];
    }
    this.notify();
  }

  public unregister(id: string): void {
    const existed = this.descriptors.delete(id);
    const wasActive = this.activeIds.includes(id);
    if (wasActive) {
      this.activeIds = this.activeIds.filter((activeId) => activeId !== id);
    }
    if (existed || wasActive) {
      this.notify();
    }
  }

  public enable(id: string): void {
    if (!this.descriptors.has(id) || this.activeIds.includes(id)) return;
    this.activeIds = [...this.activeIds, id];
    this.notify();
  }

  public disable(id: string): void {
    if (!this.activeIds.includes(id)) return;
    this.activeIds = this.activeIds.filter((activeId) => activeId !== id);
    this.notify();
  }

  public toggle(id: string): void {
    if (this.activeIds.includes(id)) {
      this.disable(id);
    } else {
      this.enable(id);
    }
  }

  public setActiveIds(ids: readonly string[]): void {
    const next = ids.filter((id, idx) => this.descriptors.has(id) && ids.indexOf(id) === idx);
    if (next.length === this.activeIds.length && next.every((id, i) => id === this.activeIds[i])) {
      return;
    }
    this.activeIds = next;
    this.notify();
  }

  public getActiveIds(): readonly string[] {
    return this.activeIds;
  }

  public get(id: string): VisualizerDescriptor | undefined {
    return this.descriptors.get(id);
  }

  public getAll(): VisualizerDescriptor[] {
    return Array.from(this.descriptors.values()).sort(
      (a, b) => (a.priority ?? 0) - (b.priority ?? 0)
    );
  }

  public getActive(): VisualizerDescriptor[] {
    const out: VisualizerDescriptor[] = [];
    for (let i = 0; i < this.activeIds.length; i++) {
      const desc = this.descriptors.get(this.activeIds[i]);
      if (desc) out.push(desc);
    }
    out.sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0));
    return out;
  }

  public subscribe(listener: VisualizerRegistryListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener(this.activeIds);
    }
  }
}

export const globalVisualizerRegistry = new VisualizerRegistry();
