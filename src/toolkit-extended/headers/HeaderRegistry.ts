import React from 'react';
import { Panel } from '../../toolkit/types';
import { HeaderProps } from '../../toolkit/PanelHeaders';

export type ExtendedControlHost = 'titlebar' | 'subheader' | 'header' | 'grip' | 'none';

export interface HeaderVariantDefinition {
  id: string;
  name: string;
  description?: string;
  /** Whether this variant displays an UpperHeader (titlebar) when floating. Default: true */
  hasTitlebar?: boolean;
  /** Whether this variant features a subheader strip for handles/actions. Default: true */
  hasSubheader?: boolean;
  /** Whether this variant features a tab header strip. Default: true */
  hasHeader?: boolean;
  /** Explicit control host primitive override */
  controlHost?: ExtendedControlHost;
  /** Custom renderer component */
  render?: (props: HeaderProps) => React.ReactNode;
}

export type HeaderRegistryEventType = 'register' | 'unregister' | 'setDefault' | 'clear';

export interface HeaderRegistryEvent {
  type: HeaderRegistryEventType;
  variantId?: string;
  variant?: HeaderVariantDefinition;
}

export type HeaderRegistryListener = (event: HeaderRegistryEvent) => void;

/**
 * HeaderRegistry (Toolkit Extended)
 * Catalog of extended header layout variants and resolution presets.
 * Isolated in Extended so Core remains 100% baremetal and variant-agnostic.
 */
export class HeaderRegistry {
  private registry = new Map<string, HeaderVariantDefinition>();
  private defaultVariant: string = 'default';
  private listeners = new Set<HeaderRegistryListener>();

  constructor() {
    this.registerBuiltins();
  }

  public setDefaultVariant(id: string): void {
    this.defaultVariant = id;
    this.notify({ type: 'setDefault', variantId: id });
  }

  public getDefaultVariant(): string {
    return this.defaultVariant;
  }

  private registerBuiltins() {
    this.register({
      id: 'default',
      name: 'Default Desktop Header',
      description: 'Standard desktop pipeline: Titlebar when floating, Subheader when docked.',
      hasTitlebar: true,
      hasSubheader: true,
      hasHeader: true,
    });
    this.register({
      id: 'unified',
      name: 'Unified Compact Bar',
      description: 'Single compact 24px toolbar combining move drag, handle docking trigger, and title.',
      hasTitlebar: false,
      hasSubheader: true,
      hasHeader: true,
      controlHost: 'subheader',
    });
    this.register({
      id: 'tab-first',
      name: 'Tab-First Header',
      description: 'Tab strip acts as primary header and hosts controls directly.',
      hasTitlebar: false,
      hasSubheader: false,
      hasHeader: true,
      controlHost: 'header',
    });
    this.register({
      id: 'app-shell',
      name: 'App Shell Container',
      description: 'Dedicated root application shell. Suppresses internal panel headers.',
      hasTitlebar: false,
      hasSubheader: false,
      hasHeader: false,
      controlHost: 'none',
      render: () => null,
    });
    this.register({
      id: 'custom',
      name: 'Custom Bespoke Header',
      description: 'Suppresses default headers to allow developer-injected custom React chrome.',
      hasTitlebar: false,
      hasSubheader: false,
      hasHeader: false,
      controlHost: 'none',
      render: () => null,
    });
    this.register({
      id: 'none',
      name: 'Headless / No Header',
      description: 'Completely suppresses all header chrome for pure borderless body canvases.',
      hasTitlebar: false,
      hasSubheader: false,
      hasHeader: false,
      controlHost: 'none',
      render: () => null,
    });
  }

  public register(def: HeaderVariantDefinition): void {
    this.registry.set(def.id, def);
    this.notify({ type: 'register', variantId: def.id, variant: def });
  }

  public unregister(id: string): void {
    const variant = this.registry.get(id);
    this.registry.delete(id);
    this.notify({ type: 'unregister', variantId: id, variant });
  }

  public get(id: string): HeaderVariantDefinition | undefined {
    return this.registry.get(id);
  }

  public has(id: string): boolean {
    return this.registry.has(id);
  }

  public list(): HeaderVariantDefinition[] {
    return Array.from(this.registry.values());
  }

  public subscribe(listener: HeaderRegistryListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public clear(): void {
    this.registry.clear();
    this.registerBuiltins();
    this.notify({ type: 'clear' });
  }

  private notify(event: HeaderRegistryEvent): void {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch (err) {
        console.error('[HeaderRegistry] Listener error:', err);
      }
    }
  }
}

export const globalHeaderRegistry = new HeaderRegistry();
