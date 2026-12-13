import React from 'react';
import { Panel } from '../../../toolkit/types';
import { HeaderProps, registerHeaderVariant, unregisterHeaderVariant } from '../../../toolkit/PanelHeaders';
import { ControlButtonId } from '../../../toolkit/PanelControls';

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
  /** Optional allowed control buttons list */
  controlFilter?: ControlButtonId[];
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
 * Pre-registers Decoupled (Default), Unified, Compact-Unified, and Tab-First variants.
 */
export class HeaderRegistry {
  private registry = new Map<string, HeaderVariantDefinition>();
  private defaultVariant: string = 'decoupled';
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
    // 1. Decoupled Desktop Header (The Default 4-tier structural model)
    this.register({
      id: 'decoupled',
      name: 'Decoupled Desktop Header',
      description: 'Strict 4-tier hierarchy: Titlebar (floating OS drag) + Header (tabs) + Subheader (handle/tools).',
      hasTitlebar: true,
      hasSubheader: true,
      hasHeader: true,
    });

    // Alias 'default' to 'decoupled' for backward compatibility
    this.register({
      id: 'default',
      name: 'Default Desktop Header',
      description: 'Alias to Decoupled Desktop Header.',
      hasTitlebar: true,
      hasSubheader: true,
      hasHeader: true,
    });

    // 2. Unified Standard Header (Single row)
    this.register({
      id: 'unified',
      name: 'Unified Standard Bar',
      description: 'Single unified strip combining move drag, handle docking trigger, title, and dynamic controls.',
      hasTitlebar: false,
      hasSubheader: true,
      hasHeader: true,
      controlHost: 'subheader',
      controlFilter: ['close'],
    });

    // 3. Compact Unified Header
    this.register({
      id: 'compact-unified',
      name: 'Compact Unified Bar',
      description: 'Ultra-compact 24px toolbar with minimal footprint.',
      hasTitlebar: false,
      hasSubheader: true,
      hasHeader: true,
      controlHost: 'subheader',
    });

    // 4. Tab-First Header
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
      id: 'tabfirst',
      name: 'Tab-First Header (Alias)',
      description: 'Alias to tab-first header.',
      hasTitlebar: false,
      hasSubheader: false,
      hasHeader: true,
      controlHost: 'header',
    });

    // 5. App Shell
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

    // 6. Custom Bespoke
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

    // 7. Headless / None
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
    if (def.render) {
      registerHeaderVariant(def.id, def.render);
    }
    this.notify({ type: 'register', variantId: def.id, variant: def });
  }

  public unregister(id: string): void {
    const variant = this.registry.get(id);
    this.registry.delete(id);
    unregisterHeaderVariant(id);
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
